"""Publish the canonical public dashboard on GitHub Pages without retraining it.

Only public web assets are copied. Source files, credentials and unpublished
predictions are never transferred. A failed sync leaves the live Pages intact.
"""
import json
import math
import re
import shutil
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ORIGIN = 'https://football-edge-ai.thinberyl8.chatgpt.site'
ROOT = Path(__file__).resolve().parent


def read_public(path):
    parts = urlsplit(path)
    normalized = PurePosixPath(parts.path)
    if (parts.scheme or parts.netloc or parts.path.startswith('/') or
            '..' in normalized.parts or not parts.path):
        raise ValueError('Asset must be a relative public path')
    for attempt in range(3):
        try:
            request = Request(ORIGIN + '/' + path, headers={
                'User-Agent': 'FootballEdgeAI-PagesSync/1.0', 'Cache-Control': 'no-cache'})
            with urlopen(request, timeout=30) as response:
                if urlsplit(response.url).netloc != urlsplit(ORIGIN).netloc:
                    raise ValueError('Unexpected public asset redirect')
                payload = response.read(16 * 1024 * 1024 + 1)
                if len(payload) > 16 * 1024 * 1024:
                    raise ValueError('Unexpected asset size')
                return payload
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def validate(snapshot, history):
    key = snapshot.get('publicationKey')
    if not key or key != history.get('publicationKey') or snapshot.get('updated') != history.get('updated'):
        raise ValueError('Forecast and ledger publication keys differ')
    if snapshot.get('pickPolicyVersion', 0) < 2:
        raise ValueError('Canonical dashboard has an outdated selection policy')
    updated = datetime.fromisoformat(snapshot['updated'])
    age = datetime.now(timezone.utc) - updated
    if not timedelta(minutes=-5) <= age <= timedelta(days=2):
        raise ValueError('Canonical publication is not fresh enough to deploy')
    matches = snapshot['matches']
    ids = snapshot['topPickIds']
    by_id = {m['id']: m for m in matches}
    if len(by_id) != len(matches) or len(set(ids)) != len(ids):
        raise ValueError('Duplicate fixture or Top Pick IDs')
    for mid in ids:
        m = by_id[mid]
        p = m.get('prob')
        if not isinstance(p, (int, float)) or not math.isfinite(p) or not 0 <= p <= 1:
            raise ValueError('Invalid Top Pick probability')
        if m.get('stale') or not (m.get('market') == '1X' and p > .85 or
                                  m.get('market') == 'X2' and p >= .875):
            raise ValueError('Top Pick violates the published probability rule')
    picks = history['picks']
    if len({p['id'] for p in picks}) != len(picks):
        raise ValueError('Duplicate ledger IDs')
    if any(p.get('publicationVerified') is not True for p in picks):
        raise ValueError('Unverified recommendation in the canonical ledger')


def sync():
    # Stage everything first; only the validated complete directory is deployed.
    with tempfile.TemporaryDirectory(prefix='pages-sync-') as tmp:
        stage = Path(tmp) / 'dist'
        stage.mkdir()
        paths = ['index.html', 'app.js', 'style.css', 'snapshot.json', 'history.json']
        with ThreadPoolExecutor(max_workers=5) as pool:
            payloads = dict(zip(paths, pool.map(read_public, paths)))
        snapshot, history = (json.loads(payloads[p]) for p in ('snapshot.json', 'history.json'))
        validate(snapshot, history)
        # Local badges are part of the publication, not optional remote fallbacks.
        crests = {v for v in snapshot.get('crests', {}).values()
                  if isinstance(v, str) and v.startswith('crests/')}
        if any(not re.fullmatch(r'crests/[a-zA-Z0-9._-]+', v) for v in crests):
            raise ValueError('Unexpected badge path')
        with ThreadPoolExecutor(max_workers=6) as pool:
            payloads.update(zip(sorted(crests), pool.map(read_public, sorted(crests))))
        check = json.loads(read_public('snapshot.json'))
        if check.get('publicationKey') != snapshot['publicationKey']:
            raise ValueError('Publication changed during synchronization; retry the workflow')
        for path, payload in payloads.items():
            destination = stage / path
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(payload)
        output = ROOT / 'dist'
        if output.exists():
            shutil.rmtree(output)
        shutil.copytree(stage, output)
        print(f"Synced {snapshot['updated']}: {len(snapshot['topPickIds'])} offered picks, "
              f"{len(history['picks'])} ledger entries, {len(crests)} local badges; "
              f"publication {snapshot['publicationKey']}")


if __name__ == '__main__':
    sync()
