import copy
import unittest
from datetime import datetime, timezone
from sync_published_site import validate


class PublishedSyncTests(unittest.TestCase):
    def setUp(self):
        self.snapshot = dict(publicationKey='publication', pickPolicyVersion=2,
            updated=datetime.now(timezone.utc).isoformat(), topPickIds=['home', 'away'],
            matches=[dict(id='home', market='1X', prob=.850001), dict(id='away', market='X2', prob=.875)])
        self.history = dict(publicationKey='publication', updated=self.snapshot['updated'],
            picks=[dict(id='published', publicationVerified=True, prob=.91)])

    def test_matching_publication_and_thresholds(self):
        validate(self.snapshot, self.history)
        original = copy.deepcopy(self.history)
        self.snapshot['matches'][0]['prob'] = .99
        validate(self.snapshot, self.history)
        self.assertEqual(self.history, original)

    def test_mixed_or_outdated_publication_rejected(self):
        self.history['publicationKey'] = 'old'
        with self.assertRaises(ValueError): validate(self.snapshot, self.history)
        self.history['publicationKey'] = 'publication'
        self.snapshot['updated'] = self.history['updated'] = '2026-01-01T00:00:00+00:00'
        with self.assertRaises(ValueError): validate(self.snapshot, self.history)

    def test_low_probability_or_stale_pick_rejected(self):
        self.snapshot['matches'][0]['prob'] = .85
        with self.assertRaises(ValueError): validate(self.snapshot, self.history)
        self.snapshot['matches'][0]['prob'] = .9
        self.snapshot['matches'][1]['prob'] = .874999
        with self.assertRaises(ValueError): validate(self.snapshot, self.history)
        self.snapshot['matches'][1]['prob'] = .9
        self.snapshot['matches'][1]['stale'] = True
        with self.assertRaises(ValueError): validate(self.snapshot, self.history)

    def test_unpublished_or_duplicate_ledger_rejected(self):
        self.history['picks'].append(dict(self.history['picks'][0]))
        with self.assertRaises(ValueError): validate(self.snapshot, self.history)
        self.history['picks'].pop()
        self.history['picks'][0]['publicationVerified'] = False
        with self.assertRaises(ValueError): validate(self.snapshot, self.history)


if __name__ == '__main__':
    unittest.main()
