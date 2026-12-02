/* V4.1 interactive daylight dashboard. Existing handlers own navigation, checkout and access. */
(() => {
'use strict';
const $=id=>document.getElementById(id), q=(s,r=document)=>r?.querySelector(s);
const el=(tag,cls,copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy)n.textContent=copy;return n;};
const button=(cls,copy,fn)=>{const n=el('button',cls,copy);n.type='button';n.addEventListener('click',fn);return n;};
const openEvent=view=>window.openGallaspyEventHub?.(view);
function ticketDate(round){const raw=round.date||'';if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){const d=new Date(raw+'T12:00:00Z');if(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===raw)return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(d).toUpperCase();}return 'DATE TBD';}
function openBag(){document.querySelector('.tabbar [data-route="/my-gallaspy"]')?.click();const bag=q('#myDashboardNavigation [data-gg414-tile=bag]')||[...($('myDashboardNavigation')?.querySelectorAll('button')||[])].find(b=>/^my bag\b/i.test(b.textContent.trim()));if(bag)bag.click();else window.gallaspyMyDashboard?.showView('overview');}
function radar(){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 180 112');svg.classList.add('gg412-radar');
 const node=(tag,attrs)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n;};
 const pt=(i,r)=>[90+Math.sin(i*Math.PI*2/5)*r,55-Math.cos(i*Math.PI*2/5)*r];
 for(const radius of [12,24,36])node('polygon',{points:Array.from({length:5},(_,i)=>pt(i,radius).join(',')).join(' '),fill:'none',stroke:'#92dcb0','stroke-opacity':'.45'});
 for(let i=0;i<5;i++){const [x,y]=pt(i,36);node('line',{x1:90,y1:55,x2:x,y2:y,stroke:'#92dcb0','stroke-opacity':'.6'});const [tx,ty]=pt(i,48);node('text',{x:tx,y:ty+3,fill:'#e8f5ee','font-size':8,'text-anchor':'middle'}).textContent=['DIST','ACCUR','SPIN','LIE','WIND'][i];}
 return svg;
}
function init(){
 if(document.body.dataset.gg41)return;document.body.dataset.gg41='true';
 const home=$('nativeHomeScreen'), nav=q('#nativePlayScreen .play-dashboard-nav'), hub=$('ggScheduleHub'), shop=$('nativeShopScreen');
 const hero=q('.gg4-editorial-hero',home);
 if(hero){
  const tee=el('section','gg41-tee');tee.setAttribute('aria-label','Tee off');
  const turf=el('div','gg41-turf gg43-tee-art');turf.setAttribute('aria-hidden','true');const scene=el('img','gg43-tee-scene');scene.src='./assets/gallaspy-tee-platform.svg';scene.alt='';const mark=el('img','gg43-tee-mark');mark.src='./assets/falcon-G.png';mark.alt='';turf.append(scene,mark);tee.append(turf);
  const track=el('div','gg41-track'), slider=el('input','gg41-slider');slider.type='range';slider.min='0';slider.max='100';slider.value='0';slider.setAttribute('aria-label','Slide golf ball to tee off');track.append(el('span','','Slide golf ball to tee off'),slider);
  let launched=false;const launch=()=>{if(launched)return;launched=true;slider.value='0';try{const h=window.Capacitor?.Plugins?.Haptics;if(h?.impact)Promise.resolve(h.impact({style:'LIGHT'})).catch(()=>{});}catch{}try{if(typeof window.gallaspyJourney?.start==='function')window.gallaspyJourney.start(null);else window.openGallaspyPlayFeature?.('playScorecardLaunch');}finally{setTimeout(()=>{launched=false;},500);}};
  let pointer=null,startX=0,startValue=0;
  slider.style.touchAction='pan-y';
  slider.addEventListener('pointerdown',e=>{pointer=e.pointerId;startX=e.clientX;startValue=Number(slider.value);});
  slider.addEventListener('pointermove',e=>{if(pointer!==e.pointerId)return;const dx=e.clientX-startX;if(Math.abs(dx)>8){slider.setPointerCapture?.(e.pointerId);slider.value=String(Math.max(0,Math.min(100,startValue+dx/Math.max(1,slider.clientWidth-44)*100)));}});
  slider.addEventListener('pointerup',()=>{pointer=null;if(Number(slider.value)>=95)launch();else slider.value='0';});
  slider.addEventListener('pointercancel',()=>{pointer=null;slider.value='0';});
  slider.addEventListener('change',()=>{if(pointer===null&&Number(slider.value)>=95)launch();});
  tee.append(track);hero.after(tee);slider.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();launch();}});
  const copy=q('.gd-pulse-copy',hero)||hero;
  const heading=q('h1',copy);
  if(heading){heading.classList.add('gg42-welcome');heading.replaceChildren(el('span','','Welcome to '),el('span','','The Gallaspy'));}
  const brand=el('p','gg42-mantra','Golf · Community · Competition');copy.append(brand);
  const arrows=el('span','gg42-slide-arrows','›››');arrows.setAttribute('aria-hidden','true');track.prepend(arrows);
  const segments=q('.gg23-tabs',home);
  if(segments&&segments.parentElement===tee.parentElement)tee.after(segments);
  const eyebrow=q('.gg4-edition',hero);if(eyebrow)eyebrow.textContent='CLUBHOUSE';
  const nextRound=$('homeNextRoundName')?.closest('.home-club-card');
  const major=q('.ng3-championship',home);
  if(nextRound&&major){major.before(nextRound);nextRound.classList.add('gg5-next-round');const label=q('.home-club-card-label',nextRound);if(label)label.textContent='NEXT ROUND';else nextRound.prepend(el('p','home-club-card-label','NEXT ROUND'));}
  if(major){
   major.classList.add('gg5-spotlight');
   const header=q('.ng3-championship-header',major);const image=q('img',header);if(image)header.append(image);
   const timer=el('div','gg5-countdown');timer.setAttribute('aria-label','Countdown to championship day');const cells=[];
   for(const unit of ['DAYS','HRS','MIN','SEC']){const cell=el('div','gg5-count-cell'),value=el('strong','gg41-mono','—');cell.append(value,el('small','',unit));timer.append(cell);cells.push(value);}
   header?.after(timer);
   const target=/^\d{4}-\d{2}-\d{2}$/.test(major.dataset.eventDate||'')?Date.parse(major.dataset.eventDate+'T00:00:00-04:00'):NaN;
   const tick=()=>{if(!Number.isFinite(target))return;const t=Math.max(0,Math.floor((target-Date.now())/1000));[Math.floor(t/86400),Math.floor(t/3600)%24,Math.floor(t/60)%60,t%60].forEach((v,i)=>{const text=String(v).padStart(2,'0');if(cells[i].textContent!==text)cells[i].textContent=text;});};
   tick();setInterval(()=>{if(!document.hidden&&!home.hidden)tick();},1000);
   const register=q('.ng3-event-actions button',major);if(register)register.textContent='Register Now →';
  }
 }
 const clubName=q('.topbar .club-name');if(clubName)clubName.replaceChildren(el('span','','THE GALLASPY'),el('span','','GOLF CLUB'));
 const pill=q('.gg301-member-pill');if(pill){pill.classList.add('gg41-coin');const lid=el('span','gg41-coin-lid'),mark=el('img');mark.src='./assets/falcon-G.png';mark.alt='';lid.append(mark);lid.setAttribute('aria-hidden','true');pill.prepend(lid);}
 if(nav){
  const score=q('[data-play-target=playScorecardLaunch]',nav), caddie=q('[data-play-caddie]',nav),tracer=q('[data-play-target=playShotTracer]',nav),weather=q('.ng2-weather-launch',nav),prefs=q('.gg4-play-preferences',nav);
  const strip=el('div','gg41-conditions gg5-conditions');const weatherControl=weather||q('.ng2-weather-launch',$('nativePlayScreen'));if(weatherControl){strip.append(weatherControl);weatherControl.classList.add('gg51-weather');
  const temperature=q('.ng2-weather-preview',weatherControl),windSource=$('weatherWind');
  const wind=el('span','gg51-wind','Wind —');
  if(temperature)temperature.after(wind);
  const syncWind=()=>{const raw=windSource?.textContent.trim()||'—';const copy=/^wind\b/i.test(raw)?raw:'Wind '+raw;if(wind.textContent!==copy)wind.textContent=copy;};
  if(windSource)new MutationObserver(syncWind).observe(windSource,{childList:true,subtree:true,characterData:true});syncWind();
 }if(prefs)strip.append(prefs);nav.prepend(strip);const sunlight=q('.gg325-sunlight',strip);if(sunlight){sunlight.setAttribute('role','switch');const syncSun=()=>sunlight.setAttribute('aria-checked',String(sunlight.getAttribute('aria-pressed')==='true'));new MutationObserver(syncSun).observe(sunlight,{attributes:true,attributeFilter:['aria-pressed']});syncSun();}
  const grid=el('div','gg41-bento');strip.after(grid);
  if(score){score.classList.add('gg41-score-tile','gg51-round');grid.append(score);}
  const gps=button('gg41-gps gg51-gps','',()=>window.gallaspyJourney?.start(null));const green=el('img','gg43-green-art');green.src='./assets/gallaspy-green-preview.svg';green.alt='';
  const gpsReadout=el('span','gg51-gps-readout');for(const label of ['BACK','CENTER','FRONT']){const line=el('span','gg51-yardage');line.append(el('strong','gg41-mono','—'),el('small','',label));gpsReadout.append(line);}
  gps.append(el('strong','gg51-gps-title','COURSE PREVIEW'),green,gpsReadout,el('small','gg51-gps-note','Select course'));grid.append(gps);
  for(const [b,kind] of [[caddie,'radar'],[tracer,'arc']])if(b){b.classList.add('gg41-tech');const graphic=kind==='arc'?el('img','gg43-flight-art'):radar();if(kind==='arc'){graphic.src='./assets/gallaspy-flight-preview.svg';graphic.alt='';}graphic.setAttribute('aria-hidden','true');b.prepend(graphic);if(kind==='radar'){b.classList.add('gg51-caddie');const status=el('span','gg51-telemetry-footer');status.append(el('small','','RECOMMENDED CLUB'),el('strong','','Analyze shot →'));b.append(status);}
  if(kind==='arc'){b.classList.add('gg51-tracer');const status=el('span','gg51-tracer-metrics');for(const label of ['CARRY','APEX','CURVE']){const metric=el('span');metric.append(el('small','',label),el('strong','gg41-mono','—'));status.append(metric);}b.append(status,el('small','gg43-preview-label','Illustrative flight path'));}grid.append(b);}
  const carry=el('section','gg41-carry');carry.append(el('h3','','Club gapping'));const rail=el('div','gg41-carry-rail');rail.tabIndex=0;rail.setAttribute('aria-label','Saved club carry distances');carry.append(rail);grid.after(carry);
  const arrows=el('div','gg5-carry-controls');const left=button('gg5-carry-arrow','‹',()=>rail.scrollBy({left:-rail.clientWidth*.75,behavior:'smooth'})),right=button('gg5-carry-arrow','›',()=>rail.scrollBy({left:rail.clientWidth*.75,behavior:'smooth'}));left.setAttribute('aria-label','Previous clubs');right.setAttribute('aria-label','Next clubs');rail.before(arrows);arrows.append(left,rail,right);
  function renderCarry(){const bag=window.gallaspyCarry?.bag?.()||{};rail.replaceChildren();for(const club of ['DR','3W','5I','6I','7I','8I','9I','PW','56°','PT']){const saved=Number.isFinite(bag[club]);const card=saved?el('div','gg41-club'):button('gg41-club gg413-add-club','',openBag);card.append(el('small','',club));if(saved)card.append(el('strong','gg41-mono',bag[club]+' yd'),el('span','','Saved carry'));else{card.append(el('strong','','+ Add Club'));card.setAttribute('aria-label','Add '+club+' carry in My Bag');}rail.append(card);}}
  renderCarry();window.addEventListener('gallaspy:practice-changed',renderCarry);window.addEventListener('gallaspy:auth-changed',renderCarry);
 }
 if(hub){
  const daily=q('.gg-schedule-list',hub), next=q('.gg319-next',hub), heading=q('.gg-schedule-heading',hub), upcoming=q('.gg-schedule-upcoming',hub);
  if(daily&&heading){
   const tabs=el('div','gg41-segments'),majors=el('section','gg41-majors');majors.hidden=true;
   let mode='daily';const choose=(v,scroll=false)=>{mode=v;daily.hidden=false;majors.hidden=false;if(upcoming)upcoming.classList.toggle('gg41-schedule-suppressed',v==='majors');d.setAttribute('aria-pressed',String(v==='daily'));m.setAttribute('aria-pressed',String(v==='majors'));if(next)next.classList.add('gg41-schedule-suppressed');if(v==='daily'&&!scroll)loadTickets();if(scroll)(v==='majors'?majorHeading:daily).scrollIntoView({block:'start',behavior:'smooth'});};
   const tickets=el('section','gg412-tickets');tickets.append(el('h3','','Upcoming club rounds'));const ticketList=el('div','gg412-ticket-list');
   const filter=el('select','gg416-round-filter');filter.setAttribute('aria-label','Filter upcoming club rounds');
   for(const [value,label] of [['all','All rounds'],['REGISTRATION_OPEN','Open registration'],['WAITLIST','Waitlist']]){const option=el('option','',label);option.value=value;filter.append(option);}
   const filterStatus=el('p','gg416-filter-status');filterStatus.setAttribute('role','status');filterStatus.hidden=true;
   const applyFilter=()=>{const cards=[...ticketList.querySelectorAll('.gg412-ticket')];let count=0;for(const card of cards){card.hidden=filter.value!=='all'&&card.dataset.roundStatus!==filter.value;if(!card.hidden)count++;}filterStatus.hidden=!cards.length||filter.value==='all';filterStatus.textContent=count?count+' matching round'+(count===1?'':'s'):'No rounds match this filter.';};
   filter.addEventListener('change',applyFilter);tickets.append(filter,ticketList,filterStatus);
   const host=q('[data-gg-schedule-action=host]',daily);if(host){const copy=q('.gg-schedule-copy',host);if(copy){copy.replaceChildren(el('strong','','+ Host a Round (+200 PTS)'));host.setAttribute('aria-label','Host a round. Earn 200 points after approved verified completion.');}host.after(el('small','gg412-host-note','Points awarded after approved, verified completion.'),tickets);}
   let loading=false;async function loadTickets(){if(loading)return;loading=true;filter.disabled=true;filterStatus.hidden=true;ticketList.replaceChildren(el('p','','Loading rounds…'));try{const response=await fetch('https://thegallaspy.com/api/mobile/rounds',{cache:'no-store'});if(!response.ok)throw Error('rounds');const payload=await response.json();if(payload.success!==true||!Array.isArray(payload.rounds))throw Error('rounds');ticketList.replaceChildren();for(const round of payload.rounds.filter(r=>r&&typeof window.gallaspyIsArchivedRound==='function'&&!window.gallaspyIsArchivedRound(r))){const ticket=el('article','gg412-ticket'),date=el('div','gg412-date',ticketDate(round)),info=el('div','gg412-ticket-copy');info.append(el('strong','',round.venue?.name||'Course to be announced'),el('small','',round.name||'Gallaspy Round'),el('span','gg413-ticket-tags'));const tags=q('.gg413-ticket-tags',info);const time=typeof round.teeTime==='string'&&round.teeTime.trim()?round.teeTime.trim():'TEE TIME TBD';tags.append(el('span','gg413-tag',time),el('span','gg413-tag'+(round.status==='REGISTRATION_OPEN'?' gg413-open':''),round.status==='REGISTRATION_OPEN'?'OPEN':round.status==='WAITLIST'?'WAITLIST':String(round.status||'DETAILS TBD').replaceAll('_',' ')));ticket.dataset.roundStatus=String(round.status||'');ticket.append(date,info);const href=round.registrationHref;if(['REGISTRATION_OPEN','WAITLIST'].includes(round.status)&&typeof href==='string'&&href.startsWith('/')&&!href.startsWith('//'))ticket.append(button('gg412-register',round.status==='WAITLIST'?'WAITLIST ›':'REGISTER ›',()=>window.openClubRoute(href)));else ticket.append(el('small','gg412-register-state',String(round.status||'Details pending').replaceAll('_',' ')));ticketList.append(ticket);}if(!ticketList.children.length)ticketList.append(el('p','','No upcoming club rounds listed.'));}catch{ticketList.replaceChildren(el('p','','Unable to load rounds.'),button('gg412-retry','Retry',loadTickets));}finally{loading=false;filter.disabled=false;applyFilter();}}
   new MutationObserver(()=>{if(!hub.hidden&&!daily.hidden)loadTickets();}).observe(hub,{attributes:true,attributeFilter:['hidden']});if(!hub.hidden)loadTickets();
   const d=button('','Daily rounds',()=>choose('daily',true)),m=button('','Majors',()=>choose('majors',true));tabs.append(d,m);heading.after(tabs);const divider=el('div','gg5-schedule-turf');divider.setAttribute('aria-hidden','true');tabs.after(divider);const majorHeading=el('h3','gg5-major-heading','THE GALLASPY MAJORS');daily.after(majorHeading);majorHeading.after(majors);
   for(const [view,name,date,asset] of [['overview','Championship I','June 21, 2027 · Metro Atlanta','the-gallaspy-championship.png'],['cup','The Gallaspy Cup','October 23, 2027','the-gallaspy-cup.png'],['gala','Night at the Nest','December 11, 2027','night-at-the-nest.png']]){
    const card=el('article','gg41-major'),front=el('div','gg41-major-front'),back=el('div','gg41-major-back');back.inert=true;back.setAttribute('aria-hidden','true');card.dataset.event=view;
    const img=el('img');img.src='./assets/gallaspy-events/'+asset;img.alt='';front.append(img,el('h3','',name),el('p','gg41-mono',date),button('gg41-primary','Explore event →',()=>openEvent(view)));
    const flip=button('gg41-flip','Event information ↻',()=>{const showing=!card.classList.contains('gg41-flipped');front.inert=showing;back.inert=!showing;front.setAttribute('aria-hidden',String(showing));back.setAttribute('aria-hidden',String(!showing));flip.setAttribute('aria-expanded',String(showing));flip.textContent=showing?'Return to event ↻':'Event information ↻';card.classList.toggle('gg41-flipped',showing);});flip.setAttribute('aria-expanded','false');
    back.append(el('h3','','Event information'));
    if(view==='overview'){for(const term of ['sponsor','vendor','visitor']){const original=[...($('ggHomeCompete')?.querySelectorAll('button')||[])].find(b=>b.textContent.toLowerCase().includes(term));if(original)back.append(button('gg41-info-link',original.textContent,()=>original.click()));}}
    else back.append(el('p','','Explore official event details for participation and guest information.'),button('gg41-info-link','View official event →',()=>openEvent(view)));
    const faces=el('div','gg412-major-faces');faces.append(front,back);card.append(faces,flip);front.classList.add('gg412-tappable');front.addEventListener('click',e=>{if(!e.target.closest('button,a'))openEvent(view);});majors.append(card);
   }choose(mode);
  }
 }
 // V4.14: retain original controls in their original navigation context.
 if(nav){
  const shortcuts=el('div','gg414-play-shortcuts');shortcuts.setAttribute('role','group');shortcuts.setAttribute('aria-label','Golf tools');
  const rules=q('[data-play-target="playGolfRules"]',nav),progress=q('[data-play-target="playProgressSection"]',nav),range=q('.gg18-launch',nav);
  if(rules)shortcuts.append(rules);
  if(progress){progress.classList.add('gg414-retired');shortcuts.append(button('gg414-progress','My progress',()=>{q('.tabbar [data-route="/my-gallaspy"]')?.click();q('#myDashboardNavigation [data-my-view="golf"]')?.click();}));}
  if(range)shortcuts.append(range);
  nav.append(shortcuts);
  for(const b of nav.querySelectorAll(':scope > button'))if((/^(Host (your own |a )?round|Find a round|Gallaspy rounds|My rounds|Calendar|Championship I|The Gallaspy Cup|My progress)$/i.test((q('span:not(.ng4-icon)',b)?.textContent||[...b.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('')).trim())||['playFoursomes','playClubRounds','playGolfCalendar','playProgressSection'].includes(b.dataset.playTarget)))b.classList.add('gg414-retired');
 }
 const directory=$('myDashboardNavigation'),intro=$('myClubhouseIntro');
 if(directory&&intro){
  directory.classList.add('gg414-bento-directory');
  const originalBack=q('[data-my-view="overview"]',directory);
  const back=button('gg414-back','←',()=>originalBack?.click());back.setAttribute('aria-label','Back to profile');intro.prepend(back);
  const syncBack=()=>{back.hidden=!originalBack||originalBack.hidden;};
  new MutationObserver(syncBack).observe(directory,{attributes:true,attributeFilter:['class','hidden']});if(originalBack)new MutationObserver(syncBack).observe(originalBack,{attributes:true,attributeFilter:['hidden']});syncBack();
  const labels={golf:['My Golf','Scorecards & history'],passport:['Golf Passport','Courses & milestones'],bag:['My Bag','Club intelligence'],practice:['Practice','Range sessions'],points:['Club Points','Rewards & activity'],membership:['Membership','Club privileges'],flight:['Flight Log','Your year in golf']};
  const order=['flight','golf','passport','bag','practice','points','membership'];
  const tiles={};
  for(const b of directory.querySelectorAll(':scope > button')){
   if(b===originalBack)continue;
   const direct=[...b.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim().toLowerCase();
   const key=b.dataset.myView||({'my bag':'bag','practice':'practice','flight log':'flight'})[direct];
   if(!labels[key])continue;
   b.dataset.gg414Tile=key;b.classList.add('gg414-tile');tiles[key]=b;
   // Stable data keys preserve metadata lookup after wrapping the original label.
   for(const n of [...b.childNodes].filter(n=>n.nodeType===3)){if(n.textContent.trim()){const label=el('span','gg414-title',labels[key][0]);n.replaceWith(label);break;}}
   const sub=q('small',b);if(sub)sub.textContent=labels[key][1];else b.append(el('small','',labels[key][1]));
   const metric=el('span','gg414-metric','—');metric.setAttribute('aria-live','off');b.append(metric);
   b.setAttribute('aria-label',labels[key][0]);
  }
  for(const key of order)if(tiles[key])directory.append(tiles[key]);
  function refreshMetrics(){
   for(const [key,b] of Object.entries(tiles)){
    const old=q('.gg229-meta',b)?.textContent.trim(),metric=q('.gg414-metric',b);let value='—';
    if(key==='points'){const raw=$('myAvailablePoints')?.textContent.trim();value=/^\d[\d,]*$/.test(raw||'')?raw.replace(/,/g,'').padStart(4,'0')+' PTS':'—';}
    else if(key==='membership'){const status=$('myMembershipStatus')?.textContent.trim()||'—';value=/^FOUNDING (PRESIDENT|MEMBER|VICE PRESIDENT)$/i.test(status)?'FOUNDER':status;}
    else if(key==='flight')value=old||'View recap';
    else if(old)value=old.split(' ')[0];
    if(metric.textContent!==value)metric.textContent=value;
    b.setAttribute('aria-label',labels[key][0]+', '+value);
   }
  }
  const metricsObserver=new MutationObserver(records=>{if(records.some(r=>!((r.target.nodeType===1?r.target:r.target.parentElement)?.closest('.gg414-metric'))))refreshMetrics();});
  metricsObserver.observe(directory,{childList:true,subtree:true,characterData:true});
  for(const id of ['myAvailablePoints','myMembershipStatus'])if($(id))metricsObserver.observe($(id),{childList:true,subtree:true,characterData:true});
  for(const event of ['gallaspy:auth-changed','gallaspy:practice-changed','gallaspy:rounds-changed','gallaspy:personal-storage-changed'])window.addEventListener(event,refreshMetrics);
  refreshMetrics();
 }
 // V5 Player HQ: isolate the new visual content from legacy tile grids.
 const identity=$('myPlayerIdentity'),settings=$('myOpenSettings');
 if(settings){settings.replaceChildren();const gear=document.createElementNS('http://www.w3.org/2000/svg','svg');gear.setAttribute('viewBox','0 0 24 24');gear.setAttribute('aria-hidden','true');gear.innerHTML='<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6 2 3 3 .5 3 2-.5 3 2 2-2 2 .5 3-3 2-3 .5-2 3-2-3-3-.5-3-2 .5-3-2-2 2-2-.5-3 3-2 3-.5Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>';settings.append(gear);}
 if(identity){
  identity.classList.add('gg5-credential');
  const footer=q('.my-identity-footer',identity),points=$('myAvailablePoints');
  if(footer&&points){const cell=el('div','gg5-credential-points'),value=el('strong','gg41-mono','—');cell.append(el('span','','POINTS'),value);footer.append(cell);
   const sync=()=>{const raw=points.textContent.trim();value.textContent=/^\d[\d,]*$/.test(raw)?raw.replace(/,/g,'').padStart(4,'0'):'—';};new MutationObserver(sync).observe(points,{childList:true,subtree:true,characterData:true});sync();}
  const status=$('myIdentityStatus'),eyebrow=q('.my-identity-eyebrow',identity),head=q('#nativeMyGallaspyScreen .my-heading .intro-label');
  const syncRole=()=>{const founder=/^FOUNDING (PRESIDENT|MEMBER|VICE PRESIDENT)$/i.test(status?.textContent.trim()||'');if(eyebrow)eyebrow.textContent=founder?'OFFICIAL FOUNDER CREDENTIAL':'GALLASPY PLAYER CREDENTIAL';if(head)head.textContent=founder?'THE GALLASPY / FOUNDER HQ':'THE GALLASPY / PLAYER HQ';identity.classList.toggle('gg5-founder',founder);};
  if(status)new MutationObserver(syncRole).observe(status,{childList:true,subtree:true,characterData:true});syncRole();
 }
 if(directory){
  const descriptions={golf:'Scorecards & stats',passport:'Courses played',bag:'Club gapping',practice:'Range telemetry',points:'Redeem & ledger',membership:'Club privileges'};
  for(const tile of directory.querySelectorAll('.gg414-tile')){
   const key=tile.dataset.gg414Tile;if(key==='flight')continue;
   const visual=el('span','gg5-tile-content'),top=el('span','gg5-tile-top'),badge=el('span','gg5-tile-badge'),icon=q('svg',tile),metric=q('.gg414-metric',tile),title=q('.gg414-title',tile),desc=q('small',tile);
   if(!metric||!title||!desc)continue;
   if(icon)top.append(icon);top.append(badge);desc.textContent=descriptions[key]||desc.textContent;
   visual.append(top,metric,title,desc);
   for(const child of [...tile.children])child.classList.add('gg5-tile-legacy');
   tile.append(visual);tile.classList.add('gg5-tile');
   const syncBadge=()=>{const v=metric.textContent.trim();const label=({golf:v+' ROUNDS',passport:v+' COURSES',bag:v+' SET',practice:v+' SESSIONS',points:'REWARDS',membership:v==='FOUNDER'?'FOUNDER':'CLUB ACCESS'})[key]||'';if(badge.textContent!==label)badge.textContent=label;};
   new MutationObserver(syncBadge).observe(metric,{childList:true,characterData:true,subtree:true});syncBadge();
  }
 }
 const editorial=q('.shop-editorial',shop);if(editorial){editorial.classList.add('gg51-editorial');
  const landing=$('nativeShopLanding'),categories=q('.shop-landing-categories',landing),label=categories?.previousElementSibling;
  if(landing&&categories){landing.prepend(editorial);if(label?.matches('.intro-label'))editorial.after(label);}
  const mast=el('div','gg42-shop-mast');mast.append(el('p','','The Gallaspy Collection'),el('h2','','The Pro Shop.'),el('span','','Performance apparel. On and off the course.'));editorial.before(mast);

  const image=q('img',editorial),heading=q('h3',editorial),cta=q('button[data-shop-landing-category]',editorial);
  const swatches=el('div','gg41-swatches'),price=el('p','gg41-mono gg41-price');swatches.setAttribute('role','group');swatches.setAttribute('aria-label','Featured polo color');if(cta)cta.before(price,swatches);
  fetch('./data/apparel-catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(data=>{const products=(data.products||[]).filter(p=>p.collection==='men'&&p.mark==='Falcon'&&p.name==='Falcon Performance Polo'&&typeof p.image==='string'&&p.image.startsWith('/images/'));if(!products.length)return;
  for(const category of categories?.querySelectorAll('[data-shop-landing-category]')||[]){const count=(data.products||[]).filter(p=>p.collection===category.dataset.shopLandingCategory).length;const copy=q('.gg-collection-copy',category);if(copy&&count){const label=q('small',copy)||el('small');label.textContent=count+' ITEMS';if(!label.parentElement)copy.append(label);}}
  const select=p=>{if(image){image.src='https://thegallaspy.com'+p.image;image.alt=p.name+' · '+p.color;}if(heading)heading.textContent=p.name;price.textContent=p.price+' · '+p.color;for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.dataset.color===p.color));};for(const p of products){const b=button('gg41-swatch','',()=>select(p));b.dataset.color=p.color;b.setAttribute('aria-label',p.color);b.style.setProperty('--swatch',({'Navy':'#0b1221','Forest Green':'#185a37','White':'#fff'})[p.color]||'#aaa');swatches.append(b);}select(products.find(p=>p.color==='Navy')||products[0]);}).catch(()=>{swatches.hidden=true;price.hidden=true;});
 }
 const keys=[...(shop?.querySelectorAll('.native-shop-member-entry,.gg331-society-access')||[])];
 if(keys.length===2&&keys[0].parentElement===keys[1].parentElement){const stage=el('div','gg51-vault-stage');keys[0].before(stage);stage.append(...keys);}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const reset=key=>{key.style.removeProperty('--tilt-x');key.style.removeProperty('--tilt-y');};
 const tilt=(key,x,y)=>{if(reduced.matches)return;key.style.setProperty('--tilt-x',Math.max(-8,Math.min(8,x))+'deg');key.style.setProperty('--tilt-y',Math.max(-8,Math.min(8,y))+'deg');};
 for(const key of keys){
  key.classList.add('gg41-keycard');const action=q('[data-shop-exclusive]',key);if(action)action.classList.add('gg412-key-action');key.addEventListener('click',e=>{if(e.target.closest('button,a,input,select,textarea'))return;const action=q('[data-shop-exclusive]',key);if(action&&!action.disabled)action.click();});
  key.addEventListener('pointermove',e=>{if(e.pointerType==='touch'&&e.buttons===0)return;const r=key.getBoundingClientRect();if(r.width&&r.height)tilt(key,((e.clientY-r.top)/r.height-.5)*-12,((e.clientX-r.left)/r.width-.5)*12);});
  for(const type of ['pointerleave','pointerup','pointercancel','focusout'])key.addEventListener(type,()=>reset(key));
 }

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
