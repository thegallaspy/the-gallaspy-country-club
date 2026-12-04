(() => {
  'use strict';
  function init(){
    const recap=document.querySelector('.gg-recap');
    if(!recap||recap.dataset.gg320)return;
    recap.dataset.gg320='true';
    const receipt=document.createElement('div');receipt.className='gg320-receipt';
    const headline=document.createElement('strong');headline.textContent='Personal scorecard saved on this device';
    const details=document.createElement('span');details.textContent='Your personal golf history, Passport and grip tracking reflect completed scorecards. Club Points require eligible, verified club activity. A personal scorecard is not an official handicap record.';
    receipt.append(headline,details);
    recap.querySelector('canvas')?.before(receipt);
    const cloud=document.createElement('button');cloud.type='button';cloud.className='gg-r16-button gg320-cloud-link';cloud.textContent='View My Golf →';
    cloud.addEventListener('click',()=>{
      recap.close();
      document.querySelector('.tabbar [data-route="/my-gallaspy"]')?.click();
      if(!document.getElementById('mySettingsPanel')?.hidden)document.getElementById('myCloseSettings')?.click();
      document.querySelector('#myDashboardNavigation [data-my-view="golf"]')?.click();
    });
    recap.append(cloud);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

(() => {
'use strict';
const $=id=>document.getElementById(id), form=$('playScorecard'),play=$('nativePlayScreen');
if(!form||!play)return;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n;};
const btn=(cls,txt,fn)=>{const n=el('button',cls,txt);n.type='button';n.addEventListener('click',fn);return n;};
const draft=()=>{try{return JSON.parse(window.gallaspyGolfStorage.getItem('gallaspy-golf-draft-v1'));}catch{return null;}};
const active=()=>!form.hidden&&!play.hidden&&!!draft();
const panel=el('section','gg54-gps'),head=el('div','gg54-gps-head'),title=el('h3','','Live GPS'),course=el('p','gg54-course','Choose a course'),status=el('p','gg54-status','Enable GPS for verified green distances.');
status.setAttribute('role','status');
const art=el('div','gg54-gps-art'),caption=el('small','','Illustrative green · not a course map'),values=el('div','gg54-yardages'),slots={};
for(const name of ['BACK','CENTER','FRONT']){const cell=el('div','gg54-yard'),v=el('strong','','—');cell.append(el('small','',name),v);values.append(cell);slots[name]=v;}
art.append(values,caption);
const advice=el('p','gg54-advice','Carry-distance suggestion unavailable');
let watcher=null,serial=0,loadedId=null,map=null,position=null;
const targetPanel=el('section','gg55-target'),targetTitle=el('strong','','Layup planner'),targetLabel=el('p','','Enable GPS to plan a straight-line target.');
const range=el('input');range.type='range';range.min='0';range.max='100';range.value='50';range.disabled=true;range.setAttribute('aria-label','Target position along player-to-green line');
const targetRead=el('div','gg55-target-read'),from=el('strong','','—'),to=el('strong','','—');
for(const [label,value] of [['TO TARGET',from],['TARGET TO GREEN',to]]){const cell=el('div');cell.append(el('small','',label),value);targetRead.append(cell);}
targetPanel.append(targetTitle,targetLabel,range,targetRead);art.after(targetPanel);
let targetContext=null;
function resetTarget(){targetContext=null;range.disabled=true;from.textContent=to.textContent='—';targetLabel.textContent='Enable GPS to plan a straight-line target.';}
function drawTarget(){
 if(!targetContext)return;
 const {a,b}=targetContext,t=Number(range.value)/100,rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI;
 const p1=rad(a.latitude),l1=rad(a.longitude),p2=rad(b.latitude),l2=rad(b.longitude);
 const u=[Math.cos(p1)*Math.cos(l1),Math.cos(p1)*Math.sin(l1),Math.sin(p1)],v=[Math.cos(p2)*Math.cos(l2),Math.cos(p2)*Math.sin(l2),Math.sin(p2)];
 const angle=Math.acos(Math.max(-1,Math.min(1,u.reduce((n,x,i)=>n+x*v[i],0))));
 const point=angle<1e-8?u:u.map((x,i)=>(Math.sin((1-t)*angle)*x+Math.sin(t*angle)*v[i])/Math.sin(angle));
 const target={latitude:deg(Math.atan2(point[2],Math.hypot(point[0],point[1]))),longitude:deg(Math.atan2(point[1],point[0]))};
 from.textContent=Math.round(distance(a,target))+' yd';to.textContent=Math.round(distance(target,b))+' yd';
}
range.addEventListener('input',drawTarget);
const clear=()=>{Object.values(slots).forEach(n=>n.textContent='—');advice.textContent='Carry-distance suggestion unavailable';};
const distance=(a,b)=>{const rad=x=>x*Math.PI/180;const z=Math.sin(rad(b.latitude-a.latitude)/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(rad(b.longitude-a.longitude)/2)**2;return 2*6371008.8*Math.asin(Math.sqrt(Math.min(1,Math.max(0,z))))/.9144;};
function paint(){clear();resetTarget();const d=draft();if(!active()||!position||position.accuracy>35||Date.now()-position.time>30000||!map||d?.courseSnapshot?.courseId!==loadedId)return;
const hole=map.holes?.find(h=>h.number===d.selectedHole+1);if(!hole){status.textContent="No verified coordinates for this hole.";return;}
for(const name of Object.keys(slots)){const p=hole.features?.find(f=>f.feature_type==='green_'+name.toLowerCase()&&f.verified_at&&Number.isFinite(f.latitude)&&Number.isFinite(f.longitude));if(p)slots[name].textContent=Math.round(distance(position,p))+' yd';}
const center=hole.features?.find(f=>f.feature_type==='green_center'&&f.verified_at&&Number.isFinite(f.latitude)&&Number.isFinite(f.longitude));
if(center){const yd=distance(position,center);if(yd<=1500){targetContext={a:position,b:center};range.disabled=false;targetLabel.textContent='Drag along the player-to-green line · not a mapped safe landing area';drawTarget();}const bag=window.gallaspyCarry?.bag?.()||{},clubs=Object.entries(bag).filter(([k,v])=>Number.isFinite(v)&&v>0&&k!=='PT').sort((a,b)=>Math.abs(a[1]-yd)-Math.abs(b[1]-yd));if(clubs.length)advice.textContent='Nearest saved carry: '+clubs[0][0]+' · '+clubs[0][1]+' yd (straight-line distance, not plays-like)';status.textContent='GPS accuracy ±'+Math.round(position.accuracy)+' m · straight-line distances';}
else status.textContent='No verified green center for this hole.';
}
function stop(){serial++;if(watcher!==null)navigator.geolocation?.clearWatch(watcher);watcher=null;position=null;map=null;loadedId=null;clear();resetTarget();locate.textContent='Enable GPS';}
async function start(){if(!active())return;const d=draft(),id=d?.courseSnapshot?.courseId;if(!id||d.courseSnapshot.provisional||d.courseSnapshot.courseName!==d.course){status.textContent='Select a published course and tees to enable GPS.';return;}if(!navigator.geolocation){status.textContent='Location unavailable.';return;}stop();const generation=serial;locate.disabled=true;status.textContent='Loading verified course coordinates…';try{const response=await fetch('https://thegallaspy.com/api/mobile/course-map?course_id='+encodeURIComponent(id));const data=await response.json();if(generation!==serial||!active())return;if(!response.ok||!data.success||data.course?.id!==id||!Array.isArray(data.holes))throw Error('Verified course mapping unavailable.');map=data;loadedId=id;watcher=navigator.geolocation.watchPosition(p=>{if(generation!==serial||!active())return;position={latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,time:p.timestamp};if(!Number.isFinite(position.accuracy)||position.accuracy>35){clear();resetTarget();status.textContent='GPS accuracy too low. Move into open sky.';return;}paint();},()=>{if(generation===serial){stop();status.textContent='GPS unavailable. Check location permission.';}},{enableHighAccuracy:true,maximumAge:0,timeout:15000});locate.textContent='Stop GPS';status.textContent='Getting location…';}catch(e){if(generation===serial)status.textContent=e.message||'GPS unavailable.';}finally{locate.disabled=false;}}
const locate=btn('gg54-locate','Enable GPS',()=>{if(watcher!==null){stop();status.textContent='GPS paused.';}else void start();});
head.append(title,locate);panel.append(head,course,art,targetPanel,advice,status);
const editor=form.querySelector('.gallaspy-hole-editor');
const gpsDisclosure=el('details','gg-compact-gps');gpsDisclosure.append(el('summary','','GPS & target planner'),panel);if(editor)editor.after(gpsDisclosure);
const header=form.querySelector('.gg-round-toolbar');const pause=header?.querySelector('.gg-round-pause');if(pause){pause.textContent='↓';pause.setAttribute('aria-label','Minimize round and return to Play');}
const table=form.querySelector('.gallaspy-horizontal-scroll'),nine=form.querySelector('.gallaspy-nine-navigation'),total=form.querySelector('.gallaspy-scoreboard-total');
if(table&&nine&&total){const sheet=el('details','gg54-score-sheet');sheet.append(el('summary','','Full scorecard & totals ↑'));nine.before(sheet);sheet.append(nine,table,total);}
const presets=el('datalist');presets.id='gg54-course-presets';for(const name of ['Alfred "Tup" Holmes Golf Course','Charlie Yates Golf Course','Bobby Jones Golf Course','Chastain Park Golf Course','Browns Mill Golf Course']){const option=el('option');option.value=name;presets.append(option);}form.append(presets);$('playCourseName')?.setAttribute('list',presets.id);
const score=$('scoreboardSelectedScore');let wasActive=false;
function sync(){const on=active();document.body.classList.toggle('gg54-active',on);if(!on){if(wasActive)stop();wasActive=false;return;}const d=draft();course.textContent=d.course||'Choose your course';if(!wasActive){wasActive=true;status.textContent='Enable GPS for verified green distances.';}if(loadedId&&d.courseSnapshot?.courseId!==loadedId){stop();status.textContent='Course changed. Enable GPS again.';}const strokes=d.strokes?.[d.selectedHole],par=d.pars?.[d.selectedHole];if(score)score.dataset.gg54Result=!Number.isInteger(strokes)||!Number.isInteger(par)?'empty':strokes<=par-2?'eagle':strokes===par-1?'birdie':strokes===par?'par':'bogey';paint();}
for(const name of ['gallaspy:draft-changed','gallaspy:rounds-changed','gallaspy:personal-storage-changed','gallaspy:auth-changed'])window.addEventListener(name,sync);
new MutationObserver(sync).observe(form,{attributes:true,attributeFilter:['hidden']});new MutationObserver(sync).observe(play,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();status.textContent='GPS paused while app is in background.';}else sync();});
setInterval(()=>{if(active()&&watcher!==null)paint();},10000);
form.addEventListener('click',e=>{if(!e.isTrusted||!e.target.closest('#scoreboardPlus,#scoreboardMinus,#scoreboardNext,.gg-stat-option'))return;try{Promise.resolve(window.Capacitor?.Plugins?.Haptics?.impact({style:'LIGHT'})).catch(()=>{});}catch{}});
sync();
})();

(() => {
'use strict';
const $=id=>document.getElementById(id),form=$('playScorecard');
if(!form||form.querySelector('.gg55-stats'))return;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n;};
const read=()=>{try{return JSON.parse(window.gallaspyGolfStorage.getItem('gallaspy-golf-draft-v1'));}catch{return null;}};
const panel=el('section','gg55-stats'),summary=el('p','gg55-summary'),feedback=el('p','gg55-feedback');
feedback.setAttribute('role','status');
const groups=[
 ['putts','Putts',[[0,'0'],[1,'1'],[2,'2'],[3,'3+']]],
 ['fairway','Fairway',[['left','Left'],['hit','Hit'],['right','Right']]],
 ['gir','Green in regulation',[[null,'Auto'],[true,'Yes'],[false,'No']]],
 ['penalties','Penalties',[[0,'0'],[1,'1'],[2,'2'],[3,'3+']]]
];
const controls=[];
for(const [key,label,opts] of groups){
 const group=el('div','gg55-stat-group'),row=el('div','gg55-stat-row');
 row.setAttribute('role','group');row.setAttribute('aria-label',label);
 group.append(el('strong','gg55-stat-label',label),row);
 for(const [value,caption] of opts){
  const b=el('button','gg55-stat-button',caption);b.type='button';
  b.addEventListener('click',()=>{
   let chosen=value;
   if(value===3&&(key==='putts'||key==='penalties')){
    const answer=prompt('Enter exact '+label.toLowerCase()+' (3–20)','3');
    if(answer===null)return;
    if(!/^([3-9]|1[0-9]|20)$/.test(answer.trim())){feedback.textContent='Enter a whole number from 3 to 20.';return;}
    chosen=Number(answer);
   }
   const d=read(),previous=d?.holeStats?.[d.selectedHole]?.[key];
   if(key!=='gir'&&previous===chosen)chosen=null;
   if(!window.gallaspyHoleStats?.set(key,chosen)){feedback.textContent='Unable to save this statistic. Check the recorded strokes.';return;}
   feedback.textContent='Saved on this device.';
   try{Promise.resolve(window.Capacitor?.Plugins?.Haptics?.impact({style:'LIGHT'})).catch(()=>{});}catch{}
   render();
  });
  row.append(b);controls.push({key,value,b,group});
 }
 panel.append(group);
}
panel.append(summary,feedback);
const editor=form.querySelector('.gallaspy-hole-editor');
editor?.querySelector('.gallaspy-hole-navigation')?.before(panel);
if(!panel.isConnected)editor?.append(panel);
if(editor){
 const nav=editor.querySelector('.gallaspy-hole-navigation'),next=$('scoreboardNext');
 if(next){next.textContent='Next hole →';next.setAttribute('aria-label','Next hole');}
 const advanced=el('details','gg-compact-advanced');advanced.append(el('summary','','Advanced shot details'));
 const selectors='.gg-hole-telemetry,.gg-tactical-yardages,.gg-shot-capture,.gg18-pace,.gg19-panel,.gg-sidegame';
 // Keep legacy statistics and tools reachable: their existing saved-data handlers are unchanged.
 const relocate=()=>{for(const node of form.querySelectorAll(selectors)){if(node.closest('.gg-compact-advanced'))continue;advanced.append(node);}};
 if(nav)nav.after(advanced);else editor.append(advanced);
 relocate();
 new MutationObserver(records=>{if(records.some(record=>Array.from(record.addedNodes).some(node=>node.nodeType===1&&(node.matches(selectors)||node.querySelector(selectors)))))relocate();}).observe(form,{childList:true,subtree:true});
 const pad=el('div','gg-tour-target-pad'),green=el('div','gg-tour-green'),optional=el('details','gg-compact-optional-stats');optional.append(el('summary','','Penalties'));
 const statGroups=Array.from(panel.querySelectorAll('.gg55-stat-group'));
 const [putt,fairway,gir,penalty]=statGroups;
 if(fairway){fairway.classList.add('gg-tour-fairway');fairway.querySelectorAll('button').forEach((b,i)=>{b.textContent=['↖ Left','● Fairway','↗ Right'][i];});pad.append(fairway);}
 if(gir){gir.classList.add('gg-tour-gir');gir.querySelector('.gg55-stat-label').textContent='Green in regulation';green.append(gir);}
 if(putt)green.append(putt);
 pad.append(green);if(penalty)optional.append(penalty);panel.prepend(pad,optional);
 // Preserve round summary and full sheet while keeping hole entry first.
 form.classList.add('gg-compact-scorecard');
}

function gir(d,i){
 const x=d.holeStats?.[i]||{},s=d.strokes?.[i],p=d.pars?.[i];
 if(!Number.isInteger(s)||!Number.isInteger(p))return null;
 if(typeof x.gir==='boolean')return x.gir;
 return Number.isInteger(x.putts)&&x.putts<=s?s-x.putts<=p-2:null;
}
function render(){
 const d=read();if(!d||form.hidden){feedback.textContent='';return;}
 const i=d.selectedHole,x=d.holeStats?.[i]||{};
 for(const {key,value,b,group} of controls){
  group.hidden=key==='fairway'&&d.pars?.[i]<4;
  const v=x[key];b.setAttribute('aria-pressed',String(value===null?v===undefined:value===3&&(key==='putts'||key==='penalties')?Number.isInteger(v)&&v>=3:v===value));
  if(value===3&&(key==='putts'||key==='penalties'))b.textContent=Number.isInteger(v)&&v>=3?String(v):'3+';
 }
 let f=0,fh=0,g=0,gh=0,p=0,ph=0;
 for(let j=0;j<d.holeCount;j++){
  if(!Number.isInteger(d.strokes?.[j]))continue;
  const a=d.holeStats?.[j]||{};
  if(d.pars[j]>=4&&['left','hit','right'].includes(a.fairway)){f++;if(a.fairway==='hit')fh++;}
  const hit=gir(d,j);if(hit!==null){g++;if(hit)gh++;}
  if(Number.isInteger(a.putts)&&a.putts<=d.strokes[j]){p+=a.putts;ph++;}
 }
 const current=gir(d,i);
 summary.textContent='GIR: '+(current===null?'—':current?'Yes':'No')+' · FIR '+(f?Math.round(fh/f*100)+'%':'—')+' · GIR '+(g?Math.round(gh/g*100)+'%':'—')+' · Putts '+(ph?p+' ('+ph+' holes)':'—');
}
for(const name of ['gallaspy:draft-changed','gallaspy:rounds-changed','gallaspy:personal-storage-changed'])window.addEventListener(name,render);
new MutationObserver(render).observe(form,{attributes:true,attributeFilter:['hidden']});render();
})();

/* V5.24 Tour Caddie Telemetry Cockpit. Existing play.js owns all score mutations. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id),form=$('playScorecard'),play=$('nativePlayScreen');
 if(!form||!play||form.dataset.ggTour)return;
 // Mark the cockpit ready only after its controls have been installed.
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
 const button=(cls,txt,fn)=>{const n=el('button',cls,txt);n.type='button';n.addEventListener('click',fn);return n;};
 const read=()=>{try{return JSON.parse(window.gallaspyGolfStorage.getItem('gallaspy-golf-draft-v1'));}catch{return null;}};
 const haptic=()=>{try{Promise.resolve(window.Capacitor?.Plugins?.Haptics?.impact({style:'LIGHT'})).catch(()=>{});}catch{}};
 const editor=form.querySelector('.gallaspy-hole-editor'),selector=form.querySelector('.gg-v310-course-selector'),details=form.querySelector('.gallaspy-round-details');
 const score=$('scoreboardSelectedScore'),controls=form.querySelector('.gallaspy-score-controls'),save=$('playSaveRound');
 if(!editor||!score||!controls||!save)return;
 const stamp=el('section','gg-tour-stamp'),stampCopy=el('div','gg-tour-stamp-copy'),course=el('strong','','Choose course'),holeData=el('span','','—'),wind=el('small','','Wind forecast unavailable');
 stampCopy.append(el('small','','COURSE INTELLIGENCE'),course,holeData,wind);
 const edit=button('gg-tour-edit','Edit ✎',()=>{if(!selector)return;selector.hidden=!selector.hidden;edit.setAttribute('aria-expanded',String(!selector.hidden));if(!selector.hidden){if(details)details.open=true;selector.querySelector('input')?.focus({preventScroll:true});}});
 edit.setAttribute('aria-label','Edit course selection');edit.setAttribute('aria-expanded','false');stamp.append(stampCopy,edit);
 editor.before(stamp);
 const ribbon=el('div','gg-tour-ribbon'),ribbonValues={};
 for(const [key,label] of [['relative','TO PAR'],['holes','HOLES'],['timer','ELAPSED']]){const cell=el('div','gg-tour-ribbon-cell'),v=el('strong','','—');cell.append(el('small','',label),v);ribbon.append(cell);ribbonValues[key]=v;}
 stamp.after(ribbon);
 // The ribbon supersedes the old summary on the primary scoring surface.
 // Move the original nodes, not their values, so existing engine references remain valid.
 const sheet=form.querySelector('.gg54-score-sheet'),sheetSummary=sheet?.querySelector('summary');
 if(sheetSummary){const originalSummary=form.querySelector('.gallaspy-scoreboard-header'),originalStats=form.querySelector('.gallaspy-scoreboard-stats');if(originalSummary)sheetSummary.after(originalSummary);if(originalStats)(originalSummary||sheetSummary).after(originalStats);}

 const dial=el('button','gg-tour-dial');dial.type='button';dial.addEventListener('click',e=>{if(e.target===score||score.contains(e.target))return;const d=read();if(d&&d.strokes?.[d.selectedHole]==null)score.click();});
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 112 112');svg.setAttribute('aria-hidden','true');
 for(const [cls,stroke] of [['gg-tour-ring-base','#cbd5e1'],['gg-tour-ring-live','currentColor']]){const c=document.createElementNS(ns,'circle');c.setAttribute('class',cls);c.setAttribute('cx','56');c.setAttribute('cy','56');c.setAttribute('r','49');c.setAttribute('fill','none');c.setAttribute('stroke',stroke);c.setAttribute('stroke-width','5');svg.append(c);}
 score.before(dial);dial.append(svg,score);
 const badge=$('scoreboardHoleResult');if(badge)badge.classList.add('gg-tour-result');
 const nav=$('ggHoleJumper');
 if(nav){nav.classList.add('gg-tour-ruler');nav.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;haptic();const r=nav.getBoundingClientRect(),q=b.getBoundingClientRect();nav.scrollTo({left:nav.scrollLeft+(q.left+q.right-r.left-r.right)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});
  let startX=null,startScroll=0,swipe=false,timer;
  const begin=e=>{startX=e.clientX;startScroll=nav.scrollLeft;swipe=false;};
  nav.addEventListener('pointerdown',begin,{passive:true});
  nav.addEventListener('pointermove',e=>{if(startX!==null&&Math.abs(e.clientX-startX)>12)swipe=true;},{passive:true});
  nav.addEventListener('scroll',()=>{if(startX!==null&&Math.abs(nav.scrollLeft-startScroll)>12)swipe=true;if(!swipe)return;clearTimeout(timer);timer=setTimeout(()=>{if(!swipe)return;swipe=false;startX=null;const r=nav.getBoundingClientRect(),cx=(r.left+r.right)/2;const candidate=[...nav.children].reduce((best,b)=>{const q=b.getBoundingClientRect(),distance=Math.abs((q.left+q.right)/2-cx);return !best||distance<best.distance?{b,distance}:best;},null);if(candidate&&candidate.b.getAttribute('aria-current')!=='step')candidate.b.click();},160);},{passive:true});
  nav.addEventListener('pointerup',()=>{startX=null;});nav.addEventListener('pointercancel',()=>{startX=null;});
 }
 // Sign only by explicit completed drag or accessible confirmed activation.
 const sign=el('section','gg-tour-sign'),track=el('div','gg-tour-sign-track'),label=el('span','gg-tour-sign-label','Slide to Sign Scorecard →');
 const thumb=button('gg-tour-sign-thumb','✦',()=>{});thumb.setAttribute('aria-label','Sign completed scorecard');track.append(label,thumb);
 const note=el('small','gg-tour-sign-note','Complete every hole before signing.');note.setAttribute('role','status');sign.append(track,note);save.before(sign);
 let signed=false,signPointer=null,startSignX=0,signProgress=0,activeId=null,courseKey=null;
 const setProgress=p=>{signProgress=p;track.style.setProperty('--gg-sign-offset',Math.round(p*Math.max(0,track.clientWidth-thumb.offsetWidth-8))+'px');};
 const cancelSign=()=>{signPointer=null;setProgress(0);};
 function confirmSign(){
  const d=read();if(signed||save.disabled||!d)return;
  let access;try{access=window.gallaspyGolfStorage.capture();}catch{note.textContent='Sign in before signing your round.';return;}
  signed=true;cancelSign();
  let completed=false;
  const onComplete=e=>{if(e.detail?.completedRoundId===d.id)completed=true;};
  window.addEventListener('gallaspy:rounds-changed',onComplete);
  try{save.click();}finally{window.removeEventListener('gallaspy:rounds-changed',onComplete);}
  if(!completed){signed=false;render();return;}
  haptic();
  const recap=document.querySelector('.gg-recap');
  let cloudStatus;
  if(recap){
   recap.dataset.ggTourRound=d.id;
   const heading=recap.querySelector('h2');if(heading)heading.textContent='The 19th Hole';
   cloudStatus=recap.querySelector('.gg-tour-cloud-status');
   if(!cloudStatus){cloudStatus=el('p','gg-tour-cloud-status');cloudStatus.setAttribute('role','status');recap.querySelector('canvas')?.before(cloudStatus);}
   cloudStatus.textContent='Saved on this iPhone · Synchronizing cloud scorecard…';
  }
  const report=text=>{try{access.getItem('gallaspy-golf-rounds-v1');if(recap?.dataset.ggTourRound===d.id&&cloudStatus)cloudStatus.textContent=text;}catch{}};
  if(typeof window.gallaspyScorecardCloud?.syncSignedRound!=='function'){report('Saved locally. Open My Golf to synchronize.');return;}
  window.gallaspyScorecardCloud.syncSignedRound(d.id,access).then(()=>report('Scorecard synchronized · Personal score saved.')).catch(()=>report('Saved on this iPhone. Cloud sync unavailable; retry in My Golf.'));
 }
 function startSign(cx){if(save.disabled||signed)return false;startSignX=cx;setProgress(0);return true;}
 function moveSign(cx){setProgress(Math.max(0,Math.min(1,(cx-startSignX)/Math.max(1,track.clientWidth-thumb.offsetWidth-8))));}
 thumb.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0||!startSign(e.clientX))return;signPointer=e.pointerId;try{thumb.setPointerCapture(e.pointerId);}catch{}});
 thumb.addEventListener('pointermove',e=>{if(signPointer===e.pointerId)moveSign(e.clientX);});
 thumb.addEventListener('pointerup',e=>{if(signPointer!==e.pointerId)return;moveSign(e.clientX);if(signProgress>=.92)confirmSign();else cancelSign();});
 thumb.addEventListener('pointercancel',cancelSign);
 thumb.addEventListener('touchstart',e=>{if(e.touches.length!==1||!startSign(e.touches[0].clientX))return;signPointer='touch';},{passive:true});
 thumb.addEventListener('touchmove',e=>{if(signPointer!=='touch')return;if(e.cancelable)e.preventDefault();moveSign(e.touches[0].clientX);},{passive:false});
 thumb.addEventListener('touchend',e=>{if(signPointer!=='touch')return;if(e.cancelable)e.preventDefault();moveSign(e.changedTouches[0].clientX);if(signProgress>=.92)confirmSign();else cancelSign();},{passive:false});
 thumb.addEventListener('touchcancel',cancelSign);
 thumb.addEventListener('click',e=>{if(e.detail===0&&!save.disabled&&!signed&&confirm('Confirm this is your scorecard and save it to your Gallaspy account?'))confirmSign();});
 thumb.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat&&!save.disabled&&!signed&&confirm('Confirm this is your scorecard and save it to your Gallaspy account?'))confirmSign();}});
 function timerPaint(d){const created=Number(String(d?.id||'').split('-')[0]);const seconds=Number.isFinite(created)&&created>946684800000&&created<=Date.now()?Math.floor((Date.now()-created)/1000):null;ribbonValues.timer.textContent=seconds===null?'—':Math.floor(seconds/3600).toString().padStart(2,'0')+':'+Math.floor(seconds%3600/60).toString().padStart(2,'0');}
 function render(){
  const d=read();if(!d||form.hidden||play.hidden){cancelSign();activeId=null;courseKey=null;signed=false;stamp.hidden=true;ribbon.hidden=true;thumb.disabled=true;return;}stamp.hidden=false;ribbon.hidden=false;
  if(activeId!==d.id){activeId=d.id;signed=false;cancelSign();}
  const i=d.selectedHole||0,v=d.strokes?.[i],par=d.pars?.[i],diff=Number.isInteger(v)&&Number.isInteger(par)?v-par:null;
  course.textContent=d.course||'Choose course';
  if(selector&&courseKey!==d.course){courseKey=d.course;selector.hidden=!!d.course;edit.setAttribute('aria-expanded',String(!selector.hidden));}
  const teeData=$('ggV311TeeData'),yards=teeData&&!teeData.hidden?teeData.textContent.match(/(\d+) yd/)?.[1]:null;
  holeData.textContent='HOLE '+(i+1)+' · '+(yards?yards+' YD · ':'')+'PAR '+(par||'—');
  const region=$('weatherLocation'),forecast=region?.dataset.forecastTime,raw=$('weatherWind')?.textContent||'';
  const dir=raw.trim().match(/\b(NNE|ENE|ESE|SSE|SSW|WSW|WNW|NNW|NE|SE|SW|NW|N|E|S|W)$/i)?.[1]?.toUpperCase();
  const arrows={N:'↑',NNE:'↗',NE:'↗',ENE:'↗',E:'→',ESE:'↘',SE:'↘',SSE:'↘',S:'↓',SSW:'↙',SW:'↙',WSW:'↙',W:'←',WNW:'↖',NW:'↖',NNW:'↖'};
  wind.hidden=!(forecast&&dir);
  wind.textContent=forecast&&dir?'Regional forecast · '+arrows[dir]+' '+raw+' ('+region.textContent+')':'Wind forecast unavailable';
  const entered=(d.strokes||[]).map((n,j)=>({n,p:d.pars?.[j]})).filter(x=>Number.isInteger(x.n)&&Number.isInteger(x.p));
  const relative=entered.reduce((sum,x)=>sum+x.n-x.p,0);
  ribbonValues.relative.textContent=entered.length?(relative===0?'E':relative>0?'+'+relative:String(relative)):'—';
  ribbonValues.relative.dataset.result=relative<0?'under':relative>0?'over':'par';
  ribbonValues.holes.textContent=entered.length+'/'+d.holeCount;timerPaint(d);
  dial.dataset.result=diff===null?'unset':diff<=-2?'eagle':diff===-1?'birdie':diff===0?'par':'over';
  dial.setAttribute('aria-label',diff===null?'Set score to par '+par:'Recorded '+v+' strokes');
  if(badge){const text=diff===null?'TAP TO SET PAR':diff<=-2?'EAGLE':diff===-1?'BIRDIE':diff===0?'PAR':diff===1?'BOGEY':'DOUBLE+';if(badge.textContent!==text)badge.textContent=text;badge.dataset.result=dial.dataset.result;}
  const girGroup=form.querySelector('.gg-tour-gir');
  if(girGroup){const x=d.holeStats?.[i]||{},auto=typeof x.gir!=='boolean',g=auto&&Number.isInteger(v)&&Number.isInteger(x.putts)&&x.putts<=v?v-x.putts<=par-2:x.gir;girGroup.dataset.target=g===true?'hit':g===false?'miss':'unset';}
  thumb.disabled=save.disabled||signed||!window.gallaspyGolfStorage?.available();track.setAttribute('aria-disabled',String(thumb.disabled));note.textContent=save.disabled?'Complete every hole before signing.':'Signing confirms this is your scorecard and saves it to your Gallaspy account. Verified club activity earns points separately.';
 }
 for(const e of ['gallaspy:draft-changed','gallaspy:rounds-changed','gallaspy:personal-storage-changed','gallaspy:auth-changed'])window.addEventListener(e,render);
 for(const n of [form,play])new MutationObserver(render).observe(n,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(render).observe(save,{attributes:true,attributeFilter:['disabled']});
 const teeData=$('ggV311TeeData');if(teeData)new MutationObserver(render).observe(teeData,{attributes:true,attributeFilter:['hidden'],childList:true,characterData:true,subtree:true});
 if(badge)new MutationObserver(render).observe(badge,{childList:true,subtree:true,characterData:true});
 setInterval(()=>{if(!form.hidden&&!play.hidden)render();},1000);render();form.dataset.ggTour='true';save.classList.add('gg-tour-native-save');
 // V5.34: keep the active hole controls first; secondary tools remain available.
 const extras=el('details','gg-tour-extras');extras.append(el('summary','','Hole stats & round tools'));
 const gps=form.querySelector('.gg-compact-gps'),advanced=form.querySelector('.gg-compact-advanced'),penalties=form.querySelector('.gg-compact-optional-stats');
 editor.after(extras);
 const holeStats=form.querySelector('.gg55-stats'),caddie=form.querySelector('.gg-round-caddie');
 for(const node of [holeStats,penalties,caddie,gps,advanced,sheet,selector,details])if(node)extras.append(node);
 // Course edit must expose the original controls even when tools are collapsed.
 edit.addEventListener('click',()=>{if(selector&&!selector.hidden){extras.open=true;if(details)details.open=true;selector.scrollIntoView({block:'nearest'});}});
 form.classList.add('gg-v534-scorecard');
 const compactSync=()=>{const d=read();const on=!!d&&!form.hidden&&!play.hidden;form.classList.toggle('gg-v534-active',on);if(!on)extras.open=false;else if(!d.course)extras.open=true;};
 for(const e of ['gallaspy:draft-changed','gallaspy:personal-storage-changed','gallaspy:auth-changed'])window.addEventListener(e,compactSync);
 for(const n of [form,play])new MutationObserver(compactSync).observe(n,{attributes:true,attributeFilter:['hidden']});
 compactSync();

})();
