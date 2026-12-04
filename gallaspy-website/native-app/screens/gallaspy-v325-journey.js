(() => {
  'use strict';
  const $=id=>document.getElementById(id), q=(s,r=document)=>r?.querySelector(s);
  const set=(n,t)=>{if(n&&n.textContent!==t)n.textContent=t;};
  const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
  const read=()=>{try {
    const storage=window.gallaspyGolfStorage,owner=storage?.owner();
    if(!owner||!storage.available())return null;
    const d=JSON.parse(storage.getItem('gallaspy-golf-draft-v1'));
    if(!d||typeof d.id!=='string'||!d.id||typeof d.course!=='string'||!d.course.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(d.date||'')||![9,18].includes(d.holeCount)||!Number.isInteger(d.selectedHole)||d.selectedHole<0||d.selectedHole>=d.holeCount||!Array.isArray(d.pars)||d.pars.length!==d.holeCount||!d.pars.every(p=>Number.isInteger(p)&&p>=3&&p<=6)||!Array.isArray(d.strokes)||d.strokes.length!==d.holeCount||!d.strokes.every(v=>v===null||Number.isInteger(v)&&v>=1&&v<=20))return null;
    if(d.courseSnapshot?.owner&&String(d.courseSnapshot.owner).toLowerCase()!==owner.toLowerCase())return null;
    const history=JSON.parse(storage.getItem('gallaspy-golf-rounds-v1')||'[]');
    if(!Array.isArray(history)||history.some(r=>r?.id===d.id))return null;
    return d;
  }catch{return null;}};
  const watch=(n,fn,opts={childList:true,subtree:true,characterData:true})=>{if(n)new MutationObserver(fn).observe(n,opts);};
  function init(){
    const nav=q('#nativePlayScreen .play-dashboard-nav'), score=q('[data-play-target="playScorecardLaunch"]',nav);
    const pocket=q('.gg229-course-planner',nav), picker=q('select',pocket);
    const title=q('span:not(.ng4-icon)',score), description=q('small',score), meta=q('.gg-course-preview',score);
    const sun=q('#playScorecard .gg-round-mode');
    const weather=q('.ng2-weather-launch',nav), forecast=el('small','gg325-forecast');
    if(weather)weather.append(forecast);
    const toggle=el('button','gg325-sunlight','Sunlight Mode');toggle.type='button';
    if(score&&sun){score.after(toggle);toggle.onclick=()=>{sun.click();render();};}
    if(pocket&&score)score.after(pocket);
    if(pocket&&toggle) pocket.after(toggle);
    let previousCourse='';
    function render(){
      const d=read(), next=window.gallaspyNextRound?.();
      set(title,d?'Resume round':'Start a round');set(description,d?'Continue your saved scorecard':'Open your personal scorecard');
      set(meta,d?((d.course||'Course not selected')+' · Hole '+(Number.isInteger(d.selectedHole)?Math.min(d.holeCount,Math.max(1,d.selectedHole+1)):1)):next?.course||'Choose your course and round length');
      if(picker&&next?.course&&(previousCourse!==next.course||![...picker.options].some(o=>o.value===next.course))){
        if(![...picker.options].some(o=>o.value===next.course)){const o=el('option','',next.course);o.value=next.course;picker.append(o);}
        picker.value=next.course;previousCourse=next.course;pocket.hidden=false;
      }else if(!next)previousCourse='';
      if(sun){const on=sun.getAttribute('aria-pressed')==='true';toggle.setAttribute('aria-pressed',String(on));set(toggle,'Sunlight Mode');toggle.setAttribute('aria-label','Sunlight Mode, '+(on?'On':'Off'));}
      const loc=$('weatherLocation'), time=loc?.dataset.forecastTime;
      const display=time&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(time)?time.slice(0,10)+' · '+time.slice(11,16)+' local':'Forecast time unavailable';
      set(forecast,(next?.course?'Next round: '+next.course+' · ':'')+'Regional forecast: '+(loc?.textContent||'Location unavailable')+' · '+display+' · Not a course/tee-time forecast');
    }
    function start(next){
      const d=read();
      if(!d&&window.gallaspyGolfStorage?.available()&&window.gallaspyFirstTee?.open){
        void window.gallaspyFirstTee.open(next?.course||'');
        return true;
      }
      if(!window.openGallaspyPlayFeature?.('playScorecardLaunch'))return false;
      (d?$('playContinueScorecard'):$('playStartScorecard'))?.click();
      return true;
    }
    window.gallaspyJourney={start,resumable:read};
    if(score)score.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();const next=window.gallaspyNextRound?.();const now=new Date();const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');start(next?.roundDate===today?next:null);},true);
    for(const event of ['gallaspy:draft-changed','gallaspy:rounds-changed','gallaspy:next-round-changed','gallaspy:auth-changed','gallaspy:personal-storage-changed'])window.addEventListener(event,render);
    watch($('nativePlayScreen'),render,{attributes:true,attributeFilter:['hidden']});watch(nav,render,{attributes:true,attributeFilter:['hidden']});
    watch($('weatherLocation'),render,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-forecast-time']});
    watch(meta,render);watch(picker,render);render();
    const compete=$('ggHomeCompete');
    for(const b of compete?.querySelectorAll('button')||[]){
      if(/^Explore all club events/i.test(b.textContent.trim()))set(b,'View signature events →');
      if(/^Register\s*[↗→]?$/i.test(b.textContent.trim())){set(b,'Register for Championship');const actions=b.closest('.ng3-event-actions');if(actions&&!actions.previousElementSibling?.classList.contains('gg325-event-status'))actions.before(el('span','gg325-event-status','View registration details'));}
    }
    for(const b of document.querySelectorAll('[data-gallaspy-web-route="/invitational/register"]')){set(b,'Register for Championship →');}
    const championship=q('.gg315-card[data-event="championship"]');if(championship&&!q('.gg325-event-status',championship))q('.gg315-open',championship)?.before(el('span','gg325-event-status','View registration details'));
    const pulse=q('#ggHomePlay .gg-club-activity'), official=$('homeNextRoundName'), status=$('homeNextRoundStatus');
    if(pulse&&official&&status){
      const item=el('p','gg325-pulse-live');pulse.append(item);q('.gg-activity-rows',pulse)?.classList.add('gg325-hide');q('.gg318-pulse-summary',pulse)?.classList.add('gg325-hide');
      const eventName = el('span', 'golf-feed-event-name');
      const eventStatus = el('span', 'golf-feed-event-status');
      item.append(eventName, eventStatus);
      const update=()=>{const state=status.textContent.trim();set(eventName,state?official.textContent.trim():'Check the latest club announcements and round registration.');set(eventStatus,state);eventStatus.hidden=!state;const section=official.closest('[aria-labelledby="homeRoundsTitle"]');if(section&&state)section.classList.add('gg325-hide');else section?.classList.remove('gg325-hide');};
      const action=q('button',pulse);if(action)pulse.append(action);watch(official,update);watch(status,update);update();
    }
    const filters=q('.gallaspy-community-media-filters'),refresh=$('communityRefreshPosts');
    if(filters&&refresh){filters.after(refresh);refresh.classList.add('gg325-feed-refresh');}
    const shop=$('nativeShopScreen');
    for(const b of shop?.querySelectorAll('[data-shop-exclusive]')||[]){if(b.dataset.shopExclusive==='members'){b.classList.add('gg325-standard');}else if(b.dataset.shopExclusive==='falcon-society'){b.classList.add('gg325-falcon');}}
    const cards=q('.shop-landing-categories',shop);if(cards)for(const b of cards.querySelectorAll('button[data-shop-landing-category]')){const arrow=q('.gg-collection-tag',b);set(arrow,'→');if(arrow)arrow.setAttribute('aria-hidden','true');}
    const entry=q('.native-shop-member-entry',shop);if(entry){const copy=q('p:not(.intro-label)',entry);set(copy,'Exclusive access for verified club members and founders.');const falcon=q('[data-shop-exclusive="falcon-society"]',entry);if(falcon&&!q('.gg325-falcon-copy',entry))falcon.before(el('p','gg325-falcon-copy','Separate Falcon Society approval is required.'));}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

(() => {
'use strict';
const $=id=>document.getElementById(id),el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
const btn=(cls,text,fn)=>{const n=el('button',cls,text);n.type='button';n.onclick=fn;return n;};
const impact=()=>{try{Promise.resolve(window.Capacitor?.Plugins?.Haptics?.impact({style:'LIGHT'})).catch(()=>{});}catch{}};
const dialog=el('dialog','gg56-briefing');dialog.setAttribute('aria-labelledby','gg56-title');
const header=el('header','gg56-head'),heading=el('h2','','Start a Round');heading.id='gg56-title';
header.append(heading,btn('gg56-close','×',()=>dialog.close()));header.lastChild.setAttribute('aria-label','Close round setup');
const body=el('div','gg56-body'),status=el('p','gg56-status','Choose your course');status.setAttribute('role','status');
const search=el('input','gg56-search');search.type='search';search.placeholder='Search or enter a course name';search.maxLength=100;search.setAttribute('aria-label','Search or enter a course name');
const rail=el('div','gg56-rail'),results=el('div','gg56-rail'),layouts=el('select'),tees=el('div','gg56-tees'),metrics=el('p','gg56-metrics','Yardage — · Rating — · Slope —'),lengths=el('div','gg56-pills');
layouts.setAttribute('aria-label','Course layout');layouts.hidden=true;
const nearbyStatus=el('p','gg56-status');nearbyStatus.setAttribute('role','status');
const mapCredit=el('a','gg56-map-credit','© OpenStreetMap contributors');
mapCredit.href='https://www.openstreetmap.org/copyright';mapCredit.target='_blank';mapCredit.rel='noopener noreferrer';mapCredit.hidden=true;
let nearby=[],locationRequest=0;

function renderNearby(){
 const query=search.value.trim().toLowerCase();
 rail.replaceChildren();
 for(const course of nearby.filter(item=>!query||item.name.toLowerCase().includes(query))){
  const option=btn('gg56-course',course.name+' · '+course.distanceMiles.toFixed(1)+' mi',()=>{
   search.value=course.name;
   renderNearby();
   void find(course.name);
  });
  rail.append(option);
 }
 mapCredit.hidden=!rail.childElementCount;
}
async function loadNearby(){
 const request=++locationRequest;
 nearbyStatus.textContent='Finding nearby courses…';
 try{
  await window.gallaspyDeviceLocation.refresh();
  if(request!==locationRequest||!dialog.open)return;
  const point=window.gallaspyDeviceLocation.snapshot();
  if(!point){nearbyStatus.textContent='Location unavailable. Search or enter a course name.';return;}
  const courses=await window.gallaspyNearbyCourses.fetchNearby(point);
  if(request!==locationRequest||!dialog.open)return;
  nearby=courses;
  renderNearby();
  nearbyStatus.textContent=courses.length?'Nearby courses · closest first':'No nearby courses found. Search or enter a course name.';
 }catch{
  if(request===locationRequest&&dialog.open)nearbyStatus.textContent='Nearby courses unavailable. Search or enter a course name.';
 }
}
const group=el('section','gg56-group'),players=el('div','gg56-players'),gameRow=el('div','gg56-pills'),settings=el('div','gg56-settings'),notice=el('p','gg56-note','Local personal scorecard. Guests and format settings are saved as planning metadata; shared scoring and settlements are not enabled.');
let generation=0,selected=null,tee=null,payload=null,layoutId=null,count=18,format='stroke',guestRows=[],owner=null,busy=false,carry=true,validation=false,autoPress=false;
function tokenOwner(token){try{const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(part)).sub||null;}catch{return null;}}
async function api(params){const token=await window.gallaspyAuth?.getCheckoutAccessToken?.();if(!token||tokenOwner(token)!==owner)throw Error('Sign in again to search courses.');const r=await fetch('https://thegallaspy.com/api/v1/courses?'+new URLSearchParams(params),{headers:{Authorization:'Bearer '+token},cache:'no-store'});const data=await r.json();if(!r.ok||!data.success)throw Error(data.error?.message||'Course directory unavailable.');return data;}
function mark(row,active){for(const b of row.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===active));}
function lengthsRender(){lengths.replaceChildren();for(const n of [18,9]){if(tee&&tee.holes.length<n)continue;const b=btn('',n===18?'18 Holes':'9 Holes',()=>{count=n;impact();lengthsRender();updateMetrics();});b.setAttribute('aria-pressed',String(count===n));lengths.append(b);}}
function updateMetrics(){const rows=tee?.holes?.slice(0,count);metrics.hidden=!rows;const ratings=count===18?tee?.ratings||[]:[];metrics.textContent=rows?rows.reduce((n,h)=>n+h.yards,0).toLocaleString()+' YD · PAR '+rows.reduce((n,h)=>n+h.par,0)+(ratings.length?' · '+ratings.map(r=>r.rating_category+' '+r.course_rating+'/'+r.slope_rating).join(' · '):' · Rating / slope unavailable'):'Yardage — · Rating — · Slope —';}
function resetCourse(){selected=tee=payload=layoutId=null;layouts.hidden=true;tees.replaceChildren();lengthsRender();updateMetrics();}
async function choose(c){const seq=++generation;resetCourse();selected=c;search.value=c.name;impact();launch.disabled=busy;renderNearby();status.textContent='Loading course layouts…';try{const data=await api({course_id:c.id});if(seq!==generation||!dialog.open)return;layouts.replaceChildren();const empty=el('option','','Choose layout');empty.value='';layouts.append(empty);for(const l of data.layouts||[]){if(!l.available)continue;const o=el('option','',l.layout_name+' · '+l.hole_count+' holes');o.value=l.id;layouts.append(o);}layouts.hidden=layouts.options.length<2;status.textContent=layouts.hidden?'No published layout. Manual scoring is available.':c.name;if(layouts.options.length===2){layouts.selectedIndex=1;await loadTees();}}catch(e){if(seq===generation)status.textContent=e.message;}}
async function loadTees(){const seq=++generation;tee=payload=null;tees.replaceChildren();updateMetrics();layoutId=layouts.value;if(!selected||!layoutId)return;status.textContent='Loading tee sets…';try{const data=await api({course_id:selected.id,layout_id:layoutId});if(seq!==generation||!dialog.open)return;payload=data;for(const t of data.tees||[]){if(!t.complete||![9,18].includes(t.holes?.length)||!t.holes.every((h,i)=>h.number===i+1&&Number.isInteger(h.yards)&&h.yards>0))continue;const b=btn('gg56-tee',t.name,()=>{tee=t;count=t.holes.length;mark(tees,b);impact();lengthsRender();updateMetrics();});tees.append(b);}status.textContent=tees.children.length?(data.provisional?'Provisional tees · personal scoring only':'Select your tee set'):'No complete tee data. Use manual scoring.';}catch(e){if(seq===generation)status.textContent=e.message;}}
layouts.onchange=loadTees;
async function find(q){const seq=++generation;resetCourse();results.replaceChildren();search.value=q;status.textContent='Searching course directory…';try{const data=await api({q});if(seq!==generation||!dialog.open)return;for(const c of data.courses||[]){const b=btn('gg56-course',c.name+' · '+[c.city,c.state].filter(Boolean).join(', '),()=>{mark(results,b);void choose(c);});results.append(b);}status.textContent=results.children.length?'Choose a matching course.':'No matching record. Manual scoring is available.';}catch(e){if(seq===generation)status.textContent=e.message+' Manual scoring is available.';}}
search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(search.value.trim().length>=2)void find(search.value.trim());}};
search.oninput=()=>{
 ++generation;
 resetCourse();
 results.replaceChildren();
 renderNearby();
 launch.disabled=busy||!search.value.trim();
 status.textContent=search.value.trim()?'Search the directory or launch a manual scorecard.':'Choose or enter a course.';
};
function renderPlayers(){players.replaceChildren(el('div','gg56-player','You · signed-in golfer'));for(const row of guestRows){const wrap=el('div','gg56-player');wrap.append(row.name,row.hcp,btn('','Remove',()=>{guestRows=guestRows.filter(r=>r!==row);renderPlayers();}));players.append(wrap);}if(guestRows.length<3)players.append(btn('gg56-add','+ Add guest',()=>{const name=el('input'),hcp=el('input');name.placeholder='Guest name';name.maxLength=60;name.setAttribute('aria-label','Guest name');hcp.type='number';hcp.min='-10';hcp.max='54';hcp.step='.1';hcp.placeholder='Handicap index (optional; plus = negative)';hcp.setAttribute('aria-label','Guest handicap index, negative for plus handicap');guestRows.push({name,hcp});renderPlayers();impact();}));}
function settingToggle(label,value,set){const b=btn('',label+': '+(value?'On':'Off'),()=>{set(!value);renderSettings();impact();});b.setAttribute('aria-pressed',String(value));return b;}
function renderSettings(){settings.replaceChildren();if(format==='skins')settings.append(settingToggle('Carryovers',carry,v=>carry=v),settingToggle('Par or better validation',validation,v=>validation=v));if(format==='nassau')settings.append(settingToggle('Auto-press at 2-down',autoPress,v=>autoPress=v));if(format!=='stroke')settings.append(el('p','gg56-note','Recreational format setup only. No wagers, point transfers, or automatic side-game results.'));}
for(const [id,label] of [['stroke','Stroke Play'],['skins','Skins'],['nassau','Nassau']]){const b=btn('',label,()=>{format=id;mark(gameRow,b);renderSettings();impact();});b.dataset.format=id;gameRow.append(b);}
const launch=btn('gg56-launch','Launch Round · Hole 1 →',async()=>{if(busy)return;const name=search.value.trim();if(!name){status.textContent='Choose or enter a course.';return;}const guests=[];for(const r of guestRows){const n=r.name.value.trim(),h=r.hcp.value.trim();if(!n||h&&(!Number.isFinite(Number(h))||Number(h)<-10||Number(h)>54)){status.textContent='Enter a name and valid optional handicap for each guest.';return;}guests.push({name:n,handicap:h?Number(h):null});}if(tee&&(!selected||!payload||payload.course?.name!==name)){status.textContent='Select your course and tees again.';return;}if(format==='nassau'&&count!==18){status.textContent='Nassau setup requires 18 holes.';return;}busy=true;launch.disabled=true;try{const snapshot=tee?{owner,courseId:selected.id,courseName:name,teeName:tee.name,teeId:tee.id,provisional:payload.provisional===true,holes:tee.holes.slice(0,count).map(h=>({number:h.number,par:h.par,yards:h.yards,hcp:Number.isInteger(h.hcp)?h.hcp:null}))}:null;const briefing={format,guests,scoring:'gross',holeSelection:count===18?'18':'front9',sideGameSettings:format==='skins'?{carryovers:carry,validation}:format==='nassau'?{autoPress}:null};if(!window.openGallaspyPlayFeature?.('playScorecardLaunch'))throw Error('Unable to open scorecard.');if(!await window.gallaspyLaunchBriefing?.({owner,courseName:name,holeCount:count,snapshot,briefing}))throw Error('Round not started. Your existing draft is unchanged.');impact();dialog.close();}catch(e){status.textContent=e.message;}finally{busy=false;launch.disabled=!search.value.trim();}});
group.append(el('h3','','Playing group'),players,el('p','gg56-note','Gross scoring · net scoring requires verified tee ratings and stroke indexes.'));
const searchRow=el('div','gg56-search-row');
searchRow.append(search,btn('gg56-find','Find course',()=>{if(search.value.trim().length>=2)void find(search.value.trim());}));
const details=el('details','gg56-options');
details.append(el('summary','','Playing group and format'),group,el('h3','','Game format'),gameRow,settings,notice);
body.append(el('h3','','Choose your course'),searchRow,nearbyStatus,rail,mapCredit,results,status,layouts,tees,metrics,el('h3','','Round length'),lengths,details);
dialog.append(header,body,launch);document.body.append(dialog);
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});dialog.addEventListener('close',()=>{if(!dialog.open){generation++;locationRequest++;}});
window.addEventListener('gallaspy:personal-storage-changed',()=>{generation++;if(dialog.open)dialog.close();owner=null;});
window.gallaspyFirstTee={async open(prefill=''){if(dialog.open||busy)return;const token=await window.gallaspyAuth?.getCheckoutAccessToken?.();owner=tokenOwner(token||'');if(!owner||!window.gallaspyGolfStorage?.available()){window.showNativeScreen?.('my-gallaspy');return;}generation++;details.open=false;count=18;format='stroke';guestRows=[];carry=true;validation=false;autoPress=false;resetCourse();results.replaceChildren();search.value=prefill;launch.disabled=!search.value.trim();nearby=[];renderNearby();status.textContent='Choose or enter a course.';mark(gameRow,gameRow.firstChild);renderPlayers();renderSettings();dialog.showModal();void loadNearby();if(prefill)void find(prefill);}};
const hud=el('p','gg56-game-hud');const form=$('playScorecard');form?.querySelector('.gg-tour-extras')?.append(hud);
function syncHud(){let d;try{d=JSON.parse(window.gallaspyGolfStorage.getItem('gallaspy-golf-draft-v1'));}catch{}const b=d?.briefing;hud.hidden=!b;if(b)hud.textContent=({stroke:'Stroke Play',skins:'Skins setup',nassau:'Nassau setup'})[b.format]+' · '+(1+(b.guests?.length||0))+' listed golfer(s) · Personal scoring only';}
for(const event of ['gallaspy:draft-changed','gallaspy:rounds-changed','gallaspy:personal-storage-changed'])window.addEventListener(event,syncHud);syncHud();
})();
