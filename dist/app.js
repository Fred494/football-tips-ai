'use strict';
const main=document.querySelector('main');
const esc=x=>String(x??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=x=>typeof x==='number'?(x*100).toFixed(1)+'%':'—';
const pretty=d=>new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00Z'));
const dayNow=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function offset(day,n){const d=new Date(day+'T12:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function loadPref(){try{return JSON.parse(localStorage.getItem('edge-disabled'))||[];}catch{return [];}}
let data,disabled=new Set(loadPref());

const ranked=m=>m.prob!=null&&!m.stale;
const getLeague=id=>data.leagues.find(l=>l.code===id);
const result=(m,t)=>{const [h,a]=m.score;const d=(h-a)*(t===m.home?1:-1);return d>0?'W':d<0?'L':'D';};
function table(headers,rows){return '<div class="table-scroll"><table><thead><tr>'+headers.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';}
const row=(items,highlight=false)=>'<tr'+(highlight?' class="highlight"':'')+'>'+items.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>';
const number=x=>x==null?'—':x;
function formBox(matches,t,stats,long,international,scope){
  const context=scope||(international?'International matches':'League matches');
  return '<section class="box"><h3>'+esc(t)+' · Last ten</h3><p>'+context+' · '+stats.n+' available</p>'+
    table(['Date','Opponent','Venue','Score (H–A)','Result'],matches.map(m=>row([m.day,t===m.home?m.away:m.home,t===m.home?'Home':'Away',m.score.join('–'),result(m,t)])).join(''))+
    '<p>'+stats.w+'W / '+stats.d+'D / '+stats.l+'L · Goals '+stats.gf+'–'+stats.ga+' · '+stats.pts+' pts · '+number(stats.ppg)+' PPG</p><small>Last '+long.n+' matches · '+long.pts+' points</small></section>';
}
function card(m){
  const [h,a,hv,av,hr,ar]=m.stats;
  const rank=t=>{const n=m.table.findIndex(r=>r.team===t);return n>=0?'#'+(n+1):'—';};
  const comparison=[[m.international?'Group points/game':'Season points/game',h.ppg,a.ppg],['Goals/game',h.gpg,a.gpg],['Goals conceded/game',h.gapg,a.gapg],['Home vs away points/game',hv.ppg,av.ppg],['Home vs away win rate',hv.n?pct(hv.w/hv.n):null,av.n?pct(av.w/av.n):null],['Home vs away draw rate',hv.n?pct(hv.d/hv.n):null,av.n?pct(av.d/av.n):null],['Venue sample',hv.n,av.n],['Last ten points',hr.pts,ar.pts]];
  const explanation=(m.pick==='exception'?'<p>ARRISCADO · Top-five home team against a bottom-five visitor. The estimate shown is for 1X. This selection can be below the normal 87.5% threshold.</p>':'')+((ranked(m)?m.why:null)?.map(v=>'<p class="reason"><strong>'+esc(v.name)+'</strong> · '+v.value.toFixed(2)+'. '+(v.delta>=0?'+':'')+(v.delta*100).toFixed(1)+' percentage points versus the training median.</p>').join('')||(m.pick==='exception'?'':m.stale?'<p>The league feed has no verified result from the last 21 days. The estimate is excluded from the default ranking.</p>':'<p>Forecast withheld when either team lacks sufficient prior results or three current-season games, or when no model is available.</p>'));
  return '<details class="fixture'+(m.pick==='exception'?' fixture-exception':'')+'"><summary><div class="meta">'+esc(getLeague(m.league).name)+'<small>'+esc(m.kickoff?m.kickoff+' Lisbon time':'Kickoff time unavailable')+'</small></div>'+
    '<div class="teams"><span>'+crest(m.home,m.international)+'<strong>'+esc(m.home)+'</strong><small>'+rank(m.home)+'</small></span><span>'+crest(m.away,m.international)+'<strong>'+esc(m.away)+'</strong><small>'+rank(m.away)+'</small></span></div>'+
    '<div class="score"><span class="market">'+esc(m.market)+'</span> '+pct(m.prob)+(m.pick==='exception'?'<small class="exception-label">ARRISCADO</small>':'')+'<small>Match analysis <span aria-hidden="true">⌄</span></small></div></summary><div class="inside grid">'+
    '<section class="box full"><h3>Why this prediction?</h3>'+explanation+(m.why?'<small>Each factor is varied individually. Effects may overlap and are approximate.</small>':'')+'</section>'+
    (m.source?.startsWith('https://www.uefa.com/')?'<section class="box full"><a href="'+esc(m.source)+'">Official UEFA match page</a></section>':'')+playerBox(m)+
    qualificationBox(m)+
    (m.rankingFallback?'<section class="box full"><h3>UEFA coefficient forecast</h3><p>The full team history was insufficient. This estimate uses the separately tested coefficient model.</p>'+
      table(['Team','UEFA rank','Coefficient'],[row([m.home,m.rankingFallback.home.rank,m.rankingFallback.home.points]),
        row([m.away,m.rankingFallback.away.rank,m.rankingFallback.away.points])].join(''))+
      '<p>Ranking season '+esc(m.rankingFallback.season)+' · Available since '+esc(m.rankingFallback.available)+'</p></section>':'')+
    leaguePerformanceBox(m)+
    formBox(m.form[0],m.home,hr,m.long[0],m.international,m.formScope)+formBox(m.form[1],m.away,ar,m.long[1],m.international,m.formScope)+
    '<section class="box"><h3>Team performance</h3>'+table(['Metric',m.home,m.away],comparison.map(x=>row(x)).join(''))+'</section>'+
    '<section class="box"><h3>Probability breakdown</h3>'+(ranked(m)?table(['Outcome','Estimate'],['Home win','Draw','Away win','1X · Home or draw','X2 · Draw or away'].map((k,i)=>row([k,pct([...m.breakdown,1-m.breakdown[2],1-m.breakdown[0]][i])])).join('')):'<p>No estimate for this fixture.</p>')+'</section>'+
    '<section class="box full"><h3>Reconstructed standings</h3><p>'+esc(m.season)+' · Before '+esc(data.day)+' · Ordered by points, goal difference and goals scored. Official deductions and phase rules may differ.</p>'+table(['#','Team','P','W','D','L','GF','GA','GD','Pts','PPG'],m.table.map((r,i)=>row([i+1,r.team,r.n,r.w,r.d,r.l,r.gf,r.ga,r.gd,r.pts,r.ppg],[m.home,m.away].includes(r.team))).join(''))+'</section>'+
    (m.h2h.length?'<section class="box full"><h3>Recent meetings</h3>'+table(['Date','Home','Score','Away'],m.h2h.map(x=>row([x.day,x.home,x.score.join('–'),x.away])).join(''))+'</section>':'')+'</div></details>';
}
function playerBox(m){
  const entries=(m.players||[]).filter(Boolean);
  const message=m.playersUsed?'Verified player form and availability contributed to this forecast.':
    entries.length?'Available player reports are shown below. This forecast uses team data.':
      'Verified player ratings, injuries and suspensions are unavailable for this fixture. The forecast uses team data.';
  return '<section class="box full"><h3>Player form and availability</h3><p>'+esc(message)+'</p>'+
    entries.map(entry=>{
      const players=entry.players.filter(p=>p.status!=='available').concat(entry.players.filter(p=>p.status==='available').sort((a,b)=>b.rating-a.rating).slice(0,3));
      return '<h4>'+esc(entry.team)+'</h4><small>'+esc(entry.source)+' · '+esc(entry.observedAt)+'</small>'+
        table(['Player','Status','Recent rating','Minutes share'],players.map(p=>row([p.name,p.status,p.rating,pct(p.minutesShare)])).join(''));
    }).join('')+'</section>';
}
function hero(k,h,p){return '<section class="hero"><div class="kicker">'+esc(k)+'</div><h1>'+esc(h)+'</h1><p>'+esc(p)+'</p></section>';}
function tile(label,value){return '<div class="tile"><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small></div>';}
const qualifiesPick = p => p.market==='1X'?p.prob>.85:p.market==='X2'&&p.prob>=.875;
const minimumPick = () => data.pickMinimum ?? .875;
function beforeStart(m,today){
  if(m.day!==today) return m.day>today;
  if(!m.kickoff) return false;
  const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
  return m.kickoff>time;
}
function loadVisibleDays(){
  try {
    const saved=JSON.parse(localStorage.getItem('edge-visible-days'));
    return new Set(Array.isArray(saved)?saved:[]);
  } catch {return new Set();}
}
const visibleDays=loadVisibleDays();
const hiddenStartDays=new Set();
function dateSelected(day,start){
  return day===start?!hiddenStartDays.has(day):visibleDays.has(day);
}
const dateLabel=(day,options)=>new Intl.DateTimeFormat('en-GB',{...options,timeZone:'UTC'}).format(new Date(day+'T12:00Z'));
function clubKey(name){
 return name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
   .replace(/\b(fc|afc|cf|ac|sc|cd|sv|ud|calcio)\b/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
}
function crest(team,international=false,logo=null){
 if (!international && !logo && !data.crests?.[team]) {
   const key=clubKey(team);
   const matches=(data.leagues||[]).flatMap(l=>(l.displayTable?.groups||[]).flatMap(g=>g.rows))
     .filter(r=>r.logo&&[r.team,...r.aliases].some(n=>n&&clubKey(n)===key));
   const urls=[...new Set(matches.map(r=>r.logo))];
   if(urls.length===1) logo=urls[0];
 }

 const flag=international?nationCodes[team]:null;
 return logoBadge(team,flag?'https://flagcdn.com/w80/'+flag+'.png':(logo||data.crests?.[team]),flag?'flag-badge':'');
}
function refreshMatches(){
  const today=dayNow();
  const start=today;
  const groups=Array.from({length:4},(_,i)=>offset(start,i)).filter(day=>dateSelected(day,start));
  document.querySelector('#results').innerHTML=groups.map(day=>{
    const fixtures=data.matches.filter(m=>m.day===day&&!disabled.has(m.league));
    const picks=fixtures.filter(m=>m.pick&&beforeStart(m,today))
      .sort((a,b)=>b.prob-a.prob||a.home.localeCompare(b.home));
    let message='No picks meet the confidence threshold for this date.';
    if(!fixtures.length) message=day===today?'No fixtures are listed today in the available feeds.':'No fixtures are listed for this date in the available feeds.';
    else if(!fixtures.some(m=>ranked(m))) message='There are fixtures for this date, but the available data is insufficient to rank them.';
    return '<section class="day"><div class="day-title"><div><h2>'+(day===today?'Today':pretty(day))+'</h2>'+(day===today?'<span>'+pretty(day)+'</span>':'')+'</div><span class="count">'+picks.length+' '+(picks.length===1?'pick':'picks')+'</span></div>'+
      (picks.length?picks.map(card).join(''):'<div class="empty"><strong>'+esc(message)+'</strong><span>'+(day===today?'Select another date above to check its picks.':'Check another date or change your selected leagues.')+'</span></div>')+'</section>';
  }).join('')||'<p class="empty">Select a date above to see its picks.</p>';
  bindImageFallback(document.querySelector('#results'));
}
function predictions(){
  const today=dayNow();
  const start=today;
  const dates=Array.from({length:4},(_,i)=>offset(start,i));
  main.innerHTML=hero('Double chance · 1X / X2','Top match picks','Explore the strongest model predictions for today and the next three days.')+
    '<p class="history-updated">Last update · '+esc(new Intl.DateTimeFormat('en-GB',{
      dateStyle:'short',timeStyle:'short',timeZone:'Europe/Lisbon'
    }).format(new Date(data.updated)))+' (Lisbon) · Scheduled every 30 minutes</p>'+
    (data.day!==today?'<p class="notice">Forecast snapshot from '+esc(data.day)+'. A newer refresh is unavailable.</p>':'')+
    '<div class="date-grid" aria-label="Match dates">'+dates.map(day=>{
      const active=dateSelected(day,start);
      return '<button class="date-chip '+(active?'active':'')+'" data-day="'+day+'" aria-pressed="'+active+'"><span>'+esc(day===today?'Today':dateLabel(day,{weekday:'short'}))+'</span><strong>'+esc(dateLabel(day,{day:'numeric',month:'short'}))+'</strong></button>';
    }).join('')+'</div><p class="criteria">1X above 85%; X2 at 87.5% or higher, ranked by calibrated probability within each day. ARRISCADO marks every top-five home team facing a bottom-five opponent.</p><div id="results"></div>';
  document.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{
    const day=b.dataset.day;
    const selection=day===start?hiddenStartDays:visibleDays;
    if(selection.has(day))selection.delete(day);else selection.add(day);
    const active=dateSelected(day,start);
    try {localStorage.setItem('edge-visible-days',JSON.stringify([...visibleDays]));} catch {}
    b.setAttribute('aria-pressed',String(active));
    b.classList.toggle('active',active);
    refreshMatches();
  });
  refreshMatches();
  bindImageFallback(main);
}
const leagueLogos={'pt.1':'PPL','es.1':'PD','es.2':'SD','en.1':'PL','en.2':'ELC','fr.1':'FL1','fr.2':'FL2','it.1':'SA','it.2':'SB','de.1':'BL1','de.2':'BL2','uefa.cl':'CL','uefa.el':'EL'};
const nationCodes=Object.fromEntries(Object.entries({
 Portugal:'pt',Spain:'es',France:'fr',Italy:'it',Germany:'de',Netherlands:'nl',Belgium:'be',Croatia:'hr',Denmark:'dk',Norway:'no',Sweden:'se',Finland:'fi',Iceland:'is',Switzerland:'ch',Austria:'at',Poland:'pl',Romania:'ro',Bulgaria:'bg',Slovenia:'si',Slovakia:'sk','Czech Republic':'cz',Hungary:'hu',Serbia:'rs','Bosnia and Herzegovina':'ba',Montenegro:'me','North Macedonia':'mk',Albania:'al',Greece:'gr',Turkey:'tr',Kosovo:'xk',Ukraine:'ua',Belarus:'by',Moldova:'md',Georgia:'ge',Armenia:'am',Azerbaijan:'az',Kazakhstan:'kz',Israel:'il',Cyprus:'cy',Estonia:'ee',Latvia:'lv',Lithuania:'lt',Luxembourg:'lu',Malta:'mt','San Marino':'sm',Andorra:'ad',Gibraltar:'gi',Liechtenstein:'li','Faroe Islands':'fo','Republic of Ireland':'ie',England:'gb-eng',Scotland:'gb-sct',Wales:'gb-wls','Northern Ireland':'gb-nir',
 "Algeria":"dz",
 "Angola":"ao",
 "Benin":"bj",
 "Botswana":"bw",
 "Burkina Faso":"bf",
 "Burundi":"bi",
 "Cameroon":"cm",
 "Cape Verde":"cv",
 "Cabo Verde":"cv",
 "Central African Republic":"cf",
 "Chad":"td",
 "Comoros":"km",
 "Congo":"cg",
 "Republic of the Congo":"cg",
 "DR Congo":"cd",
 "Congo DR":"cd",
 "Djibouti":"dj",
 "Egypt":"eg",
 "Equatorial Guinea":"gq",
 "Eritrea":"er",
 "Eswatini":"sz",
 "Ethiopia":"et",
 "Gabon":"ga",
 "Gambia":"gm",
 "The Gambia":"gm",
 "Ghana":"gh",
 "Guinea":"gn",
 "Guinea-Bissau":"gw",
 "Ivory Coast":"ci",
 "Kenya":"ke",
 "Lesotho":"ls",
 "Liberia":"lr",
 "Libya":"ly",
 "Madagascar":"mg",
 "Malawi":"mw",
 "Mali":"ml",
 "Mauritania":"mr",
 "Mauritius":"mu",
 "Morocco":"ma",
 "Mozambique":"mz",
 "Namibia":"na",
 "Niger":"ne",
 "Nigeria":"ng",
 "Rwanda":"rw",
 "Senegal":"sn",
 "Seychelles":"sc",
 "Sierra Leone":"sl",
 "Somalia":"so",
 "South Africa":"za",
 "South Sudan":"ss",
 "Sudan":"sd",
 "Tanzania":"tz",
 "Togo":"tg",
 "Tunisia":"tn",
 "Uganda":"ug",
 "Zambia":"zm",
 "Zimbabwe":"zw",
 "São Tomé and Príncipe":"st",
 "Sao Tome and Principe":"st",
 "Argentina":"ar",
 "Bolivia":"bo",
 "Brazil":"br",
 "Chile":"cl",
 "Colombia":"co",
 "Ecuador":"ec",
 "Guyana":"gy",
 "Paraguay":"py",
 "Peru":"pe",
 "Suriname":"sr",
 "Uruguay":"uy",
 "Venezuela":"ve",
 "Canada":"ca",
 "United States":"us",
 "USA":"us",
 "Mexico":"mx",
 "Belize":"bz",
 "Costa Rica":"cr",
 "El Salvador":"sv",
 "Guatemala":"gt",
 "Honduras":"hn",
 "Nicaragua":"ni",
 "Panama":"pa",
 "Antigua and Barbuda":"ag",
 "Aruba":"aw",
 "Bahamas":"bs",
 "Barbados":"bb",
 "Bermuda":"bm",
 "British Virgin Islands":"vg",
 "Cayman Islands":"ky",
 "Cuba":"cu",
 "Curaçao":"cw",
 "Curacao":"cw",
 "Dominica":"dm",
 "Dominican Republic":"do",
 "Grenada":"gd",
 "Guadeloupe":"gp",
 "Haiti":"ht",
 "Jamaica":"jm",
 "Martinique":"mq",
 "Montserrat":"ms",
 "Puerto Rico":"pr",
 "Saint Kitts and Nevis":"kn",
 "Saint Lucia":"lc",
 "Saint Vincent and the Grenadines":"vc",
 "Trinidad and Tobago":"tt",
 "Turks and Caicos Islands":"tc",
 "United States Virgin Islands":"vi",
 "Anguilla":"ai",
 "Bonaire":"bq",
 "French Guiana":"gf",
 "Sint Maarten":"sx",
 "Saint Martin":"mf",
 "Côte d’Ivoire":"ci",
 "Côte d'Ivoire":"ci",
 "Cote d'Ivoire":"ci",
 "RD Congo":"cd",
 "United States of America":"us",
 "US Virgin Islands":"vi",
 "St. Kitts and Nevis":"kn",
 "St. Lucia":"lc",
 "St. Vincent and the Grenadines":"vc",
 "São Tomé e Príncipe":"st",
 "Sao Tome e Principe":"st"
}));
const leagueLinks={'uefa.cl':'https://www.uefa.com/uefachampionsleague/fixtures-results/','uefa.el':'https://www.uefa.com/uefaeuropaleague/fixtures-results/','uefa.ecl':'https://www.uefa.com/uefaconferenceleague/fixtures-results/'};
function logoBadge(label,source,classes=''){
 const initials=label.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();
 return '<span class="crest '+classes+'"><span aria-hidden="true">'+esc(initials)+'</span>'+(source?'<img src="'+esc(source)+'" alt="" loading="lazy">':'')+'</span>';
}
function leagueBadge(l){
 const logo=leagueLogos[l.code];
 return logoBadge(l.name,logo?'https://crests.football-data.org/'+logo+'.png':null,'league-badge');
}
function bindImageFallback(root){
 root.querySelectorAll('img').forEach(img=>{if(img.complete&&!img.naturalWidth)img.remove();else img.addEventListener('error',()=>img.remove(),{once:true});});
}
function leagueHit(code){
 return data.evaluation?.leagues?.[code]??data.internationalEvaluation?.leagues?.[code];
}
function rateLabel(rate){
 if(typeof rate!=='number') return '<span class="muted">Unavailable</span>';
 if(rate>.8) return '<span class="star-rate" title="Above 80% historical hit rate">★ '+pct(rate)+'</span>';
 return rate<.7?'<span class="danger-rate">⚠ '+pct(rate)+' · Below 70%</span>':'<span class="good-rate">'+pct(rate)+'</span>';
}
function qualificationBox(m){
 const q=m.qualification;
 if(!q || (q.home==='unknown' && q.away==='unknown')) return '';
 const change=m.qualificationWinChange;
 const side=['home','away'].filter(side=>change?.[side]<0);
 const adjustment=side.map(key=>'<p>'+esc(m[key])+' · Probabilidade de vitória reduzida em '+(Math.abs(change[key])*100).toFixed(1)+' pontos percentuais pelo apuramento já garantido.</p>').join('');
 const labels={qualified:'Já apurada',eliminated:'Eliminada',open:'Apuramento em aberto',unknown:'Por confirmar'};
 return '<section class="box full"><h3>Situação antes do jogo</h3><p>'+
   esc(m.home)+' · '+esc(labels[q.home])+' | '+esc(m.away)+' · '+esc(labels[q.away])+'</p>'+adjustment+'</section>';
}
function leaguePerformanceBox(m){
 const l=getLeague(m.league), e=leagueHit(l.code);
 return '<section class="box full"><h3>Performance by league</h3><div class="table-scroll"><table><thead><tr><th>League</th><th>Eligible picks</th><th>Eligible hit rate</th></tr></thead><tbody><tr><td>'+esc(l.name)+'</td><td>'+esc(e?.selectedN??'—')+'</td><td>'+rateLabel(e?.selected)+'</td></tr></tbody></table></div><p>Historical backtest results. Club competitions use monthly test windows. This is separate from the probability for this match.</p></section>';
}
function standingsTable(rows,limit,international){
 return table(['#','Team','P','W','D','L','DIFF','GLS','Last 5','PTS'],rows.slice(0,limit).map((r,i)=>
 '<tr><td>'+(r.rank||i+1)+'</td><td><span class="team-cell">'+crest(r.team,international,r.logo)+'<span>'+esc(r.team)+'</span></span></td>'+
 [r.n,r.w,r.d,r.l,r.gd,r.gf+':'+r.ga].map(v=>'<td>'+esc(v)+'</td>').join('')+
 '<td><span class="form-row">'+(r.form?.length?r.form:['—']).map(x=>'<span class="form-chip form-'+esc(x)+'">'+esc(x)+'</span>').join('')+'</span></td><td><strong>'+esc(r.pts)+'</strong></td></tr>').join(''));
}
function leagueCard(l){
 const published=l.displayTable;
 const formByTeam=new Map((l.table||[]).map(r=>[clubKey(r.team),r]));
 const publishedGroups=published?.groups.map(g=>({...g,rows:g.rows.map(r=>{
   const prior=[r.team,...r.aliases].filter(Boolean).map(t=>formByTeam.get(clubKey(t))).find(Boolean);
   return {...r,form:published.season===l.tableSeason&&prior?.n===r.n?prior.form:[]};
 })}));

 const primary=published?[]:l.table||[], groups=publishedGroups||l.tables||[], preview=primary.length?primary:groups[0]?.rows||[];
 const stamp=published?esc(published.season):l.tableSeason?esc(l.tableSeason):groups.length?esc(groups[0].label):'';
 const e=leagueHit(l.code);
 const reason=l.completed===0?'No verified scores in the connected feeds.':
   !l.upcoming?'Historical scores available. No upcoming fixture feed for this competition.':'';
 return '<article class="box league-card"><div class="league-heading">'+leagueBadge(l)+'<div><span class="kicker">'+esc(l.country)+'</span><h3>'+esc(l.name)+'</h3></div></div>'+
   '<label><input type="checkbox" data-code="'+esc(l.code)+'" '+(!disabled.has(l.code)?'checked':'')+'> Include in predictions</label>'+
   '<p>'+esc(l.completed)+' results · '+esc(l.upcoming)+' upcoming fixtures</p>'+
   (e?'<p class="league-rate">Historical hit rate · '+rateLabel(e.selected)+'</p>':'')+
   (preview.length?'<div class="table-scroll"><table><caption>'+stamp+' standings preview</caption><tbody>'+preview.slice(0,3).map((r,i)=>'<tr><td>'+(i+1)+'</td><td><span class="team-cell">'+crest(r.team,l.international,r.logo)+'<span>'+esc(r.team)+'</span></span></td><td>'+esc(r.pts)+' pts</td></tr>').join('')+'</tbody></table></div>':'')+
   '<details class="league-details"><summary>View '+(preview.length?'full standings':'coverage')+'</summary><div>'+
   (primary.length?'<p>'+esc(l.tableSeason)+' · Table reconstructed from available scores. Official tie-breaks, deductions and qualification rules may differ.</p>'+standingsTable(primary,Infinity,false):'')+
   groups.map(g=>'<h4>'+esc(g.label)+'</h4>'+standingsTable(g.rows,Infinity,l.international)).join('')+
   (published?'<p>'+esc(published.season)+' · <a href="'+esc(published.source)+'">Classificação publicada pela ESPN</a> · Consultada em '+esc(published.checkedOn)+'</p>':'')+
   (reason?'<p>'+esc(reason)+'</p>':'')+
   '<p>'+esc(l.fixtureStatus)+(l.fixturesChecked?' · '+esc(l.fixturesChecked.slice(0,10)):'')+(l.unresolved?' · '+esc(l.unresolved)+' recent scores missing':'')+'</p>'+
   '<p>'+esc(l.latest?'Latest verified result '+l.latest:'Latest result unavailable')+(l.scoreSource?' · '+esc(l.scoreSource):'')+'</p>'+
   (leagueLinks[l.code]?'<a href="'+leagueLinks[l.code]+'">Official UEFA fixtures and results</a>':'')+'</div></details></article>';
}
function leagues(){
 main.innerHTML=hero('Competition coverage','Your leagues','Compare standings, recent form and historical model performance.')+
   '<div class="coverage">'+[...data.leagues].sort((a,b)=>Number(b.priority)-Number(a.priority)).map(leagueCard).join('')+'</div>';
 main.querySelectorAll('[data-code]').forEach(el=>el.onchange=()=>{if(el.checked)disabled.delete(el.dataset.code);else disabled.add(el.dataset.code);localStorage.setItem('edge-disabled',JSON.stringify([...disabled]));});
 bindImageFallback(main);
}
function competitionPerformance(national){
 const competitions=data.leagues.filter(l=>Boolean(l.international)===national)
   .sort((a,b)=>(leagueHit(b.code)?.selected??-1)-(leagueHit(a.code)?.selected??-1)||a.name.localeCompare(b.name));
 const rows=competitions.map(l=>{
   const e=leagueHit(l.code);
   return '<tr><td>'+esc(l.name)+'</td><td>'+esc(e?.selectedN??'—')+'</td><td>'+rateLabel(e?.selected)+'</td></tr>';
 }).join('');
 return '<section class="box full"><h3>'+ (national?'National competitions':'Club competitions')+'</h3>'+
   table(['Competition','Eligible picks','Eligible hit rate'],rows)+
   '<p>'+(national?'A rate appears where verified regulation-time scores were available for testing.':'Ranked by historical hit rate in monthly tests using only earlier matches. Small samples can produce unusually high or low rates.')+'</p></section>';
}
function marketCalibration(clubs,nations){
 const sets=[['All clubs',clubs],['All national teams',nations],
   ...data.leagues.map(l=>[l.name,(l.international?nations:clubs)?.holdoutLeagues?.[l.code]])];
 const rows=sets.flatMap(([name,e])=>Object.entries(e?.markets??{}).map(([market,m])=>
   row([name,market,e.n,m.brier.toFixed(4),m.logLoss.toFixed(4),m.above,
        pct(m.hitAbove),m.bands.filter(b=>b.lo>=(market==='1X'?.85:.875)).map(b=>
          (b.lo*100).toFixed(1)+'–'+(b.hi*100).toFixed(1)+'%: '+pct(b.expected)+' / '+pct(b.observed)+' (n='+b.n+')'
        ).join(' · ')||'—'])));
 return '<details class="box full"><summary>Calibration by league and market</summary>'+
   table(['Competition','Market','Test matches','Brier','Log loss','Eligible','Eligible hit rate','Eligible bands · predicted / observed'],rows.join(''))+
   '<p>Test-period breakdown. Competition adjustments are used only when selected in validation and supported by enough prior results.</p></details>';
}
function qualificationTest(intl){
 const rows=intl.qualification||[];
 return '<h4>Qualification penalty test</h4>'+(rows.length?
   table(['Win reduction','Matches','Mean win probability','Observed win rate','Win Brier','1X2 log loss'],
     rows.map(m=>row([pct(m.penalty),m.n,pct(m.winExpected),pct(m.winObserved),m.winBrier.toFixed(4),m.logLoss])).join('')):
   '<p>No held-out match met the verified qualification criteria.</p>');
}
function activeCalibration(e){
 const names={temperature:'temperature scaling','outcome bias':'temperature and outcome offsets',
   competition:'temperature and regularized competition offsets'};
 if(!e.calibration) return '';
 const competitions=e.calibratedLeagues?.length?' · '+e.calibratedLeagues.length+' competition adjustments':'';
 return '<p>Active model: '+esc(e.name)+' · '+esc(names[e.calibration])+esc(competitions)+
   ' · Log loss '+esc(e.logLoss)+' · Brier '+esc(e.brier)+'</p>'+
   (e.incumbent?'<p>Previous selection rule on the same test: '+esc(e.incumbent.name)+
     ' · Log loss '+esc(e.incumbent.logLoss)+' · Brier '+esc(e.incumbent.brier)+'</p>':'');
}
function coefficientPerformance(){
 const e=data.coefficientEvaluation;
 if(!e) return '';
 if(!e.available) return '<section class="box full"><h3>UEFA ranking experiment</h3><p>'+esc(e.reason)+'</p></section>';
 return '<section class="box full"><h3>UEFA ranking experiment</h3><p>'+esc(e.name)+
   ' · '+(e.enabled?'Available for fixtures without a full team model':'Evaluation only')+
   ' · '+e.forecastsAdded+' forecasts added</p>'+
   table(['Test matches','Log loss','Brier','Eligible picks','Eligible hit rate'],
     row([e.n,e.logLoss,e.brier,e.selectedN,pct(e.selected)]))+
   '<p>Test dates '+esc(e.start)+' to '+esc(e.end)+'. Official season-end coefficients are used only after their recorded availability date. UEFA coefficients summarize five seasons. Match history is restricted to two years.</p></section>';
}
function performance(){
  const e=data.evaluation;
  const intl=data.internationalEvaluation;
  main.innerHTML=hero('Out-of-sample evaluation','Model performance','Historical forecasts tested on matches dated after training and calibration.')+
    (!e?'<p class="notice">Insufficient verified results to evaluate a model.</p>':
      '<p>'+esc(e.name)+' · Test window '+esc(e.start)+' to '+esc(e.end)+' · '+e.train+' training matches since '+esc(e.trainingStart)+' · '+e.validation+' calibration matches</p>'+
      '<div class="stats">'+tile('Test matches',e.n)+tile('Eligible picks',e.selectedN)+tile('Eligible hit rate',pct(e.selected))+tile('Multiclass log loss',e.logLoss)+tile('Multiclass Brier',e.brier)+'</div>'+
      '<div class="grid"><section class="box full"><h3>Calibration by probability band</h3>'+table(['Band','Matches','Mean forecast','Observed success'],e.bands.filter(b=>b.lo>=.85).map(b=>row([(b.lo*100).toFixed(1)+'–'+(b.hi*100).toFixed(1)+'%',b.n,pct(b.expected),pct(b.observed)])).join(''))+'</section>'+
      '<section class="box"><h3>Historical market thresholds</h3>'+table(['Qualifying matches','Hit rate','Matchdays with picks'],row([e.displayed.n,pct(e.displayed.hit),e.displayed.days+' / '+e.displayed.matchDays]))+'<p>'+e.displayed.exceptions+' ARRISCADO picks · '+pct(e.displayed.exceptionHit)+' observed hit rate.</p><p>Tests the probability rule on completed fixtures. Historical feed availability could not be replayed.</p></section>'+
      '<section class="box"><h3>Model comparison</h3>'+table(['Model','Training matches','Log loss','Brier'],e.models.map(m=>row([m.name,m.train,m.logLoss,m.brier])).join(''))+'</section>'+
      (e.ablations?'<section class="box full"><h3>Form and venue tests</h3>'+table(['Features','Log loss','Brier'],e.ablations.map(m=>row([m.name,m.logLoss,m.brier])).join(''))+'</section>':'')+
      competitionPerformance(false)+competitionPerformance(true)+marketCalibration(e,intl)+coefficientPerformance()+'</div>'+(intl?'<section class="box"><h3>National team model</h3><p>'+intl.n+' held-out international matches · '+intl.above+' above the threshold · '+pct(intl.hitAbove)+' hit rate</p>'+activeCalibration(intl)+table(['Model','Log loss','Brier'],(intl.models||[]).map(m=>row([m.name,m.logLoss,m.brier])).join(''))+qualificationTest(intl)+'</section>':''));
}
const historyStatus = { hit: 'Acertou', miss: 'Errou', pending: 'Por confirmar' };
const recentFirst = (a, b) => b.day.localeCompare(a.day) || a.home.localeCompare(b.home, 'pt');
const historySort = {
  newest: recentFirst,
  oldest: (a, b) => recentFirst(b, a),
  highest: (a, b) => b.prob - a.prob || recentFirst(a, b),
  lowest: (a, b) => a.prob - b.prob || recentFirst(a, b),
  hits: (a, b) => a.status.localeCompare(b.status) || recentFirst(a, b),
  misses: (a, b) => b.status.localeCompare(a.status) || recentFirst(a, b),
};
const historyOptions = entries => entries.map(([value, label]) =>
  '<option value="' + esc(value) + '">' + esc(label) + '</option>').join('');

function renderHistory(content, history) {
  const today = dayNow();
  const archived = history.picks.filter(pick => qualifiesPick(pick) && Object.hasOwn(historyStatus, pick.status) &&
    (pick.day < today || (pick.day === today &&
      (pick.status !== 'pending' || (pick.kickoff && !beforeStart(pick,today))))));
  const leagues = [...new Map(archived.map(pick => [pick.league, pick.leagueName]))]
    .sort((a, b) => a[1].localeCompare(b[1], 'pt'));
  content.innerHTML =
    '<div class="history-controls" role="group" aria-label="Filtros e ordenação do histórico">' +
    '<label>Liga<select data-history-league>' + historyOptions([['', 'Todas as ligas'], ...leagues]) + '</select></label>' +
    '<label>Equipa<select data-history-team></select></label>' +
    '<label>Ordenar por<select data-history-sort>' + historyOptions([
      ['newest', 'Data · mais recentes'], ['oldest', 'Data · mais antigos'],
      ['highest', 'Probabilidade · maior primeiro'], ['lowest', 'Probabilidade · menor primeiro'],
      ['hits', 'Estado · acertos primeiro'], ['misses', 'Estado · erros primeiro'],
    ]) + '</select></label></div>' +
    (history.updated ? '<p class="history-updated">Última atualização · ' + esc(new Intl.DateTimeFormat('pt-PT', {
      dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Lisbon'
    }).format(new Date(history.updated))) + ' (Lisboa)</p>' : '') +
    '<div data-history-results></div>';

  const league = content.querySelector('[data-history-league]');
  const team = content.querySelector('[data-history-team]');
  const order = content.querySelector('[data-history-sort]');
  const results = content.querySelector('[data-history-results]');

  function updateTeams() {
    const selected = team.value;
    const teams = [...new Set(archived
      .filter(pick => !league.value || pick.league === league.value)
      .flatMap(pick => [pick.home, pick.away]))].sort((a, b) => a.localeCompare(b, 'pt'));
    team.innerHTML = historyOptions([['', 'Todas as equipas'], ...teams.map(name => [name, name])]);
    team.value = teams.includes(selected) ? selected : '';
  }

  function updateResults() {
    const picks = archived.filter(pick =>
      (!league.value || pick.league === league.value) &&
      (!team.value || pick.home === team.value || pick.away === team.value))
      .sort(historySort[order.value] ?? recentFirst);
    const hits = picks.filter(pick => pick.status === 'hit').length;
    const misses = picks.filter(pick => pick.status === 'miss').length;
    const settled = hits + misses;
    const matches = picks.length ? table(['Data', 'Jogo', 'Liga', 'Palpite', 'Probabilidade', 'Resultado', 'Estado'],
      picks.map(pick => {
        const values = [new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeZone: 'UTC' }).format(new Date(pick.day + 'T12:00Z')),
          pick.home + ' – ' + pick.away, pick.leagueName, pick.market + (pick.exception ? ' · ARRISCADO' : ''), pct(pick.prob), pick.score?.join('–') ?? '—'];
        return '<tr>' + values.map((value,index) => '<td>' + (index===1?
          '<span class="team-cell">'+crest(pick.home,pick.league.startsWith('int.'))+esc(pick.home)+' – '+
          crest(pick.away,pick.league.startsWith('int.'))+esc(pick.away)+'</span>':esc(value)) + '</td>').join('') +
          '<td><span class="history-status history-' + pick.status + '">' + historyStatus[pick.status] + '</span></td></tr>';
      }).join('')) : '<p class="empty">' + (archived.length
        ? 'Nenhum palpite corresponde aos filtros.'
        : 'Os palpites das Top Picks aparecem aqui a partir da hora de início do jogo.') + '</p>';
    results.innerHTML = '<div class="stats">' + tile('Taxa de acerto', settled ? pct(hits / settled) : '—') +
      tile('Jogos concluídos', settled) + tile('Acertos', hits) + tile('Erros', misses) + tile('Por confirmar', picks.length - settled) + '</div>' + matches;
  }

  league.addEventListener('change', () => { updateTeams(); updateResults(); });
  team.addEventListener('change', updateResults);
  order.addEventListener('change', updateResults);
  updateTeams();
  updateResults();
}

let historyRequest;
async function historyPage() {
  main.innerHTML = hero('Resultados das Top Picks', 'Histórico', 'Palpites publicados com probabilidade original superior a 85% em 1X ou de pelo menos 87,5% em X2, avaliados pelo resultado aos 90 minutos.');
  const content = document.createElement('div');
  content.textContent = 'A carregar o histórico…';
  main.append(content);
  try {
    historyRequest ??= fetch('history.json?refresh=' + Date.now(), { cache: 'no-store' }).then(response => {
      if (!response.ok) throw Error('History unavailable');
      return response.json();
    }).catch(error => { historyRequest = null; throw error; });
    renderHistory(content, await historyRequest);
  } catch {
    content.textContent = 'Não foi possível carregar o histórico. Atualiza a página para tentar novamente.';
  }
}

function route(){
  const page=['#leagues','#performance','#historico'].includes(location.hash)?location.hash:'#predictions';
  document.querySelectorAll('nav a').forEach(a=>a.getAttribute('href')===page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  ({'#predictions':predictions,'#leagues':leagues,'#performance':performance,'#historico':historyPage})[page]();
}
fetch('snapshot.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Snapshot unavailable');return r.json();}).then(x=>{data=x;route();window.addEventListener('hashchange',route);}).catch(()=>{main.textContent='The forecast snapshot could not be loaded. Refresh to try again.';});


const REFRESH_INTERVAL = 5 * 60 * 1000;
let refreshing = false;
let lastRefreshAttempt = 0;
async function refreshPublishedData() {
  if (document.hidden || refreshing || Date.now() - lastRefreshAttempt < 60000) return;
  refreshing = true;
  lastRefreshAttempt = Date.now();
  try {
    const [snapshotResponse, historyResponse] = await Promise.all([
      fetch('snapshot.json?refresh=' + Date.now(), { cache: 'no-store' }),
      fetch('history.json?refresh=' + Date.now(), { cache: 'no-store' }),
    ]);
    if (!snapshotResponse.ok || !historyResponse.ok) return;
    const [snapshot, history] = await Promise.all([snapshotResponse.json(), historyResponse.json()]);
    if (!Array.isArray(snapshot.matches) || !Array.isArray(history.picks)) return;
    const previousHistory = historyRequest ? await historyRequest.catch(() => null) : null;
    const changed = snapshot.updated !== data?.updated || history.updated !== previousHistory?.updated;
    if (changed) {
      const controls = [...main.querySelectorAll('.history-controls select')].map(select => select.value);
      const expanded = new Set([...main.querySelectorAll('.fixture[open]')].map(fixture => fixture.querySelector('.teams').textContent));
      const scrollPosition = window.scrollY;
      data = snapshot;
      historyRequest = Promise.resolve(history);
      route();
      // History renders after its cached Promise resolves.
      await Promise.resolve();
      const selects = [...main.querySelectorAll('.history-controls select')];
      selects.forEach((select, index) => {
        if ([...select.options].some(option => option.value === controls[index])) {
          select.value = controls[index];
          select.dispatchEvent(new Event('change'));
        }
      });
      if (location.hash !== '#historico') {
        main.querySelectorAll('.fixture').forEach(fixture => {
          if (expanded.has(fixture.querySelector('.teams').textContent)) fixture.open = true;
        });
      }
      window.scrollTo(0, scrollPosition);
    }
  } catch {
    // Keep the last successful snapshot available and retry on the next interval.
  } finally {
    refreshing = false;
  }
}
setInterval(refreshPublishedData, REFRESH_INTERVAL);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshPublishedData();
});
window.addEventListener('focus', refreshPublishedData);
