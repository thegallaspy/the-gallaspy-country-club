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
    const cloud=document.createElement('button');cloud.type='button';cloud.className='gg-r16-button gg320-cloud-link';cloud.textContent='View My Golf & cloud scorecards →';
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
const clear=()=>{Object.values(slots).forEach(n=>n.textContent='—');advice.textContent='Carry-distance suggestion unavailable';};
const distance=(a,b)=>{const rad=x=>x*Math.PI/180;const z=Math.sin(rad(b.latitude-a.latitude)/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(rad(b.longitude-a.longitude)/2)**2;return 2*6371008.8*Math.asin(Math.sqrt(Math.min(1,Math.max(0,z))))/.9144;};
function paint(){clear();const d=draft();if(!active()||!position||position.accuracy>35||Date.now()-position.time>30000||!map||d?.courseSnapshot?.courseId!==loadedId)return;
const hole=map.holes?.find(h=>h.number===d.selectedHole+1);if(!hole)return;
for(const name of Object.keys(slots)){const p=hole.features?.find(f=>f.feature_type==='green_'+name.toLowerCase()&&f.verified_at&&Number.isFinite(f.latitude)&&Number.isFinite(f.longitude));if(p)slots[name].textContent=Math.round(distance(position,p))+' yd';}
const center=hole.features?.find(f=>f.feature_type==='green_center'&&f.verified_at&&Number.isFinite(f.latitude)&&Number.isFinite(f.longitude));
if(center){const yd=distance(position,center),bag=window.gallaspyCarry?.bag?.()||{},clubs=Object.entries(bag).filter(([k,v])=>Number.isFinite(v)&&v>0&&k!=='PT').sort((a,b)=>Math.abs(a[1]-yd)-Math.abs(b[1]-yd));if(clubs.length)advice.textContent='Nearest saved carry: '+clubs[0][0]+' · '+clubs[0][1]+' yd (straight-line distance, not plays-like)';status.textContent='GPS accuracy ±'+Math.round(position.accuracy)+' m · straight-line distances';}
else status.textContent='No verified green center for this hole.';
}
function stop(){serial++;if(watcher!==null)navigator.geolocation?.clearWatch(watcher);watcher=null;position=null;map=null;loadedId=null;clear();locate.textContent='Enable GPS';}
async function start(){if(!active())return;const d=draft(),id=d?.courseSnapshot?.courseId;if(!id||d.courseSnapshot.provisional||d.courseSnapshot.courseName!==d.course){status.textContent='Select a published course and tees to enable GPS.';return;}if(!navigator.geolocation){status.textContent='Location unavailable.';return;}stop();const generation=serial;locate.disabled=true;status.textContent='Loading verified course coordinates…';try{const response=await fetch('https://thegallaspy.com/api/mobile/course-map?course_id='+encodeURIComponent(id));const data=await response.json();if(generation!==serial||!active())return;if(!response.ok||!data.success||data.course?.id!==id||!Array.isArray(data.holes))throw Error('Verified course mapping unavailable.');map=data;loadedId=id;watcher=navigator.geolocation.watchPosition(p=>{if(generation!==serial||!active())return;position={latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,time:p.timestamp};if(!Number.isFinite(position.accuracy)||position.accuracy>35){clear();status.textContent='GPS accuracy too low. Move into open sky.';return;}paint();},()=>{if(generation===serial){stop();status.textContent='GPS unavailable. Check location permission.';}},{enableHighAccuracy:true,maximumAge:0,timeout:15000});locate.textContent='Stop GPS';status.textContent='Getting location…';}catch(e){if(generation===serial)status.textContent=e.message||'GPS unavailable.';}finally{locate.disabled=false;}}
const locate=btn('gg54-locate','Enable GPS',()=>{if(watcher!==null){stop();status.textContent='GPS paused.';}else void start();});
head.append(title,locate);panel.append(head,course,art,advice,status);
const editor=form.querySelector('.gallaspy-hole-editor');editor?.before(panel);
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
