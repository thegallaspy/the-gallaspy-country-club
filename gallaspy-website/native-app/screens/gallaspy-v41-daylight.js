/* V4.1 interactive daylight dashboard. Existing handlers own navigation, checkout and access. */
(() => {
'use strict';
const $=id=>document.getElementById(id), q=(s,r=document)=>r?.querySelector(s);
const el=(tag,cls,copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy)n.textContent=copy;return n;};
const button=(cls,copy,fn)=>{const n=el('button',cls,copy);n.type='button';n.addEventListener('click',fn);return n;};
const openEvent=view=>window.openGallaspyEventHub?.(view);
const startRound=()=>{if(typeof window.gallaspyJourney?.start==='function')return window.gallaspyJourney.start(null);return window.openGallaspyPlayFeature?.('playScorecardLaunch');};
function lightImpact(){
 try{Promise.resolve(window.Capacitor?.Plugins?.Haptics?.impact({style:'LIGHT'})).catch(()=>{});}catch{}
}
function spotlightCountdown(event){
 const countdown=q('.ng4-countdown',event);
 if(!countdown||!/^\d{4}-\d{2}-\d{2}$/.test(event.dataset.eventDate||''))return;
 // A date-only event counts down to the beginning of the published day in Atlanta.
 const noon=Date.parse(event.dataset.eventDate+'T12:00:00Z');
 const localParts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const localAtNoon=Object.fromEntries(localParts.formatToParts(noon).map(({type,value})=>[type,Number(value)]));
 const target=noon-(localAtNoon.hour*60+localAtNoon.minute)*60000;
 const update=()=>{
  const seconds=Math.max(0,Math.floor((target-Date.now())/1000));[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].forEach((v,i)=>{const copy=String(v).padStart(2,'0');if(cells[i].textContent!==copy)cells[i].textContent=copy;});badge.hidden=seconds<=0;
 };
 const badge=el('div','gg415-countdown gg41-mono');const cells=['DAYS','HRS','MIN','SEC'].map(unit=>{const cell=el('span','gg-ref-count-cell'),value=el('strong','','—');cell.append(value,el('small','',unit));badge.append(cell);return value;});countdown.after(badge);
 countdown.classList.add('gg415-legacy-countdown');
 update();setInterval(()=>{if(!document.hidden)update();},1000);
}
function ticketDate(round){const raw=round.date||'';if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){const d=new Date(raw+'T12:00:00Z');if(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===raw)return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(d).toUpperCase();}return 'DATE TBD';}
function openBag(){document.querySelector('.tabbar [data-route="/my-gallaspy"]')?.click();const bag=q('#myDashboardNavigation [data-gg414-tile=bag]')||[...($('myDashboardNavigation')?.querySelectorAll('button')||[])].find(b=>/^my bag\b/i.test(b.textContent.trim()));if(bag)bag.click();else window.gallaspyMyDashboard?.showView('overview');}
function courseGpsPanel(onState=()=>{}){
 const endpoint='https://thegallaspy.com/api/mobile/course-map';
 const dialog=el('dialog','gg415-gps-dialog');
 dialog.setAttribute('aria-label','Live GPS yardages');
 const course=el('select'),hole=el('select'),status=el('p','gg415-gps-status');
 course.setAttribute('aria-label','Verified course');hole.setAttribute('aria-label','Hole');
 status.setAttribute('role','status');
 const values=el('dl','gg415-gps-values gg41-mono');
 const slots=new Map(['Front','Center','Back'].map(name=>{
  const value=el('dd','','—');const cell=el('div');
  cell.append(el('dt','',name),value);values.append(cell);
  return [name,value];
 }));
 let holes=[],revision=0,locationRevision=0,loading=false;
 function option(value,name){
  const item=el('option','',name);item.value=value;return item;
 }
 async function request(url){
  const response=await fetch(url,{headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('Course maps unavailable.');
  const result=await response.json();
  if(!result.success)throw Error('Course maps unavailable.');
  return result;
 }
 function clear(){
  for(const value of slots.values())value.textContent='—';
  onState('GPS setup · Choose course',[]);
 }
 function updateHole(){
  locationRevision++;
  clear();
  const active=holes.find(item=>String(item.number)===hole.value);
  locate.disabled=!active?.features?.some(point=>/^green_(front|center|back)$/.test(point.feature_type));
  status.textContent=locate.disabled?'No verified green points for this hole.':'Hole '+active.number+' · Par '+active.par;
 }
 async function loadCourses(){
  if(loading||course.options.length>1)return;
  loading=true;course.disabled=true;status.textContent='Loading verified courses…';
  try{
   const result=await request(endpoint);
   for(const item of result.courses||[]){
    if(typeof item.id==='string'&&typeof item.name==='string')course.append(option(item.id,[item.name,item.city,item.state].filter(Boolean).join(' · ')));
   }
   status.textContent=course.options.length>1?'Choose a course to see available holes.':'No verified GPS courses are available.';
  }catch{status.textContent='Course maps are temporarily unavailable.';}
  finally{loading=false;course.disabled=false;}
 }
 const locate=button('gg415-locate','Update yardages',()=>{
  if(!navigator.geolocation){status.textContent='Location is unavailable on this device.';return;}
  const active=holes.find(item=>String(item.number)===hole.value);
  if(!active)return;
  const capture=++locationRevision;clear();status.textContent='Getting your location…';onState('Getting location…',[]);
  navigator.geolocation.getCurrentPosition(({coords})=>{
   if(!dialog.open||capture!==locationRevision)return;
   const radians=degrees=>degrees*Math.PI/180;
   if(!Number.isFinite(coords.accuracy)||coords.accuracy>50){
    clear();status.textContent='GPS accuracy is too low. Move into the open and try again.';return;
   }
   for(const [name,value] of slots){
    const point=active.features.find(item=>item.feature_type==='green_'+name.toLowerCase());
    if(!point||!Number.isFinite(point.latitude)||!Number.isFinite(point.longitude))continue;
    const a=Math.sin(radians(point.latitude-coords.latitude)/2)**2+
      Math.cos(radians(point.latitude))*Math.cos(radians(coords.latitude))*Math.sin(radians(point.longitude-coords.longitude)/2)**2;
    value.textContent=Math.round(2*6371008.8*Math.asin(Math.sqrt(Math.min(1,a)))/0.9144)+' yd';
   }
   status.textContent='Hole '+active.number+' · Par '+active.par+' · GPS accuracy ±'+Math.round(coords.accuracy)+' m';onState('Hole '+active.number+' · Measured just now',[...slots].filter(([,v])=>v.textContent!=='—').map(([name,v])=>[name,v.textContent]));
  },error=>{
   if(dialog.open&&capture===locationRevision){clear();status.textContent=error?.code===1?'Location permission denied. Enable location in Settings.':error?.code===3?'Location request timed out. Try again.':'Location unavailable. Try again.';onState(error?.code===1?'Location permission denied':'GPS unavailable',[]);}
  },{enableHighAccuracy:true,timeout:12000,maximumAge:0});
 });
 locate.disabled=true;hole.disabled=true;course.append(option('','Choose a course'));hole.append(option('','Choose a hole'));
 course.addEventListener('change',async()=>{
  const requestId=++revision;
  holes=[];hole.replaceChildren(option('','Choose a hole'));hole.disabled=true;locate.disabled=true;locationRevision++;clear();
  if(!course.value){status.textContent='Choose a course to see available holes.';return;}
  status.textContent='Loading verified holes…';
  try{
   const result=await request(endpoint+'?course_id='+encodeURIComponent(course.value));
   if(requestId!==revision)return;
   holes=(result.holes||[]).filter(item=>Number.isInteger(item.number)&&Array.isArray(item.features));
   for(const item of holes)hole.append(option(String(item.number),'Hole '+item.number));
   hole.disabled=!holes.length;
   if(holes.length){hole.value=String(holes[0].number);updateHole();}
   else status.textContent='No verified holes for this course.';
  }catch{if(requestId===revision)status.textContent='Unable to load this course map.';}
 });
 hole.addEventListener('change',updateHole);
 dialog.addEventListener('close',()=>{locationRevision++;clear();if(hole.value)updateHole();});
 dialog.append(button('gg415-close','Close',()=>dialog.close()),el('h2','','Live GPS yardages'),course,hole,values,status,locate,
  button('gg415-close','Open scorecard →',()=>{dialog.close();startRound();}));
 document.body.append(dialog);
 // Load the public course list only after the player opens the GPS tool.
 new MutationObserver(()=>{if(dialog.open)void loadCourses();}).observe(dialog,{attributes:true,attributeFilter:['open']});
 return dialog;
}
function radar(){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 196 126');svg.classList.add('gg412-radar');
 const node=(tag,attrs)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n;};
 const pt=(i,r)=>[98+Math.sin(i*Math.PI*2/5)*r,63-Math.cos(i*Math.PI*2/5)*r];
 for(const radius of [12,24,36])node('polygon',{points:Array.from({length:5},(_,i)=>pt(i,radius).join(',')).join(' '),fill:'none',stroke:'#92dcb0','stroke-opacity':'.45'});
 for(let i=0;i<5;i++){const [x,y]=pt(i,36);node('line',{x1:98,y1:63,x2:x,y2:y,stroke:'#92dcb0','stroke-opacity':'.6'});const [tx,ty]=pt(i,48);node('text',{x:tx,y:ty+3,fill:'#CBD5E1','font-size':10,'font-weight':700,'font-family':'JetBrains Mono, monospace','text-anchor':'middle'}).textContent=['DIST','ACCUR','SPIN','LIE','WIND'][i];}
 return svg;
}
function init(){
 if(document.body.dataset.gg41)return;document.body.dataset.gg41='true';
 const home=$('nativeHomeScreen'), nav=q('#nativePlayScreen .play-dashboard-nav'), hub=$('ggScheduleHub'), shop=$('nativeShopScreen');
 const hero=q('.gg4-editorial-hero',home);
 const teeArt=()=>{
  const turf=el('div','gg41-turf gg43-tee-art');turf.setAttribute('aria-hidden','true');
  const scene=el('img','gg43-tee-scene');scene.src='./assets/gallaspy-tee-platform.svg';scene.alt='';
  turf.append(scene);
  // Use the photographic asset only after it loads; retain original official-mark fallback.
  // Never display a generated approximation of the club mark.
  const grass=el('div','gg-ref-photo-grass');const tee=el('span','gg-ref-wood-tee');const texture=new Image();texture.onload=()=>{turf.append(grass,tee);turf.classList.add('gg-ref-grass-ready');};texture.src='./assets/3d/turf-tee-hero.png';
  const ball=el('img','gg-unbranded-hero-ball');ball.alt='';ball.src='./assets/3d/golf-ball-slider-thumb.png';
  ball.onload=()=>{turf.classList.add('gg-unbranded-turf');turf.append(ball);};
  // The original scene remains the fallback; the plain photographic ball covers its ball.
  return turf;
 };
 const playIcon=q('.tabbar [data-route="/play"] svg');
 playIcon?.setAttribute('aria-hidden','true');
 playIcon?.replaceChildren();
 if(playIcon){
  const triangle=document.createElementNS('http://www.w3.org/2000/svg','path');
  triangle.setAttribute('d','M8 4.5v15l12-7.5z');
  playIcon.append(triangle);
 }
 const scheduleTitle=q('.gg-schedule-heading h2',hub);
 if(scheduleTitle)scheduleTitle.textContent='Plan your next round';
 const scheduleLabel=q('.gg-schedule-kicker',hub);
 if(scheduleLabel)scheduleLabel.textContent='Schedule';
 const scheduleTag=q('.gg-schedule-heading p:not(.gg-schedule-kicker)',hub);if(scheduleTag)scheduleTag.textContent='Rounds · Majors · Community';
 if(hero){
  const tee=el('section','gg41-tee');tee.setAttribute('aria-label','Tee off');
  tee.classList.add('gg-strike-hero');
  const art=teeArt();tee.append(art);
  const track=el('div','gg41-track gg-strike-track'),label=el('span','gg-strike-label','Pull back to swing');
  const handle=el('button','gg-strike-driver');handle.type='button';handle.setAttribute('aria-label','Tee off');
  const driver=el('img','gg-strike-image');driver.alt='';
  const fallback=el('span','gg-strike-fallback');fallback.setAttribute('aria-hidden','true');
  fallback.innerHTML='<svg viewBox="0 0 100 100" width="100%" height="100%"><defs><linearGradient id="ggDriverMetal" x2="0" y2="1"><stop stop-color="#aab7c5"/><stop offset=".45" stop-color="#f1f5f9"/><stop offset="1" stop-color="#536273"/></linearGradient></defs><path d="M18 5L65 69" stroke="#172638" stroke-width="7" stroke-linecap="round"/><path d="M43 63Q68 49 87 65L91 83Q76 97 47 87Q34 78 43 63" fill="#101d2d" stroke="#8194a5" stroke-width="2"/><path d="M81 62Q93 67 92 83L83 88Z" fill="url(#ggDriverMetal)"/></svg>';
  driver.hidden=true;driver.addEventListener('load',()=>{driver.hidden=false;fallback.hidden=true;});driver.addEventListener('error',()=>{if(!driver.dataset.mirrorFallback){driver.dataset.mirrorFallback='true';driver.src='./assets/3d/clubhouse-driver.png';return;}driver.hidden=true;fallback.hidden=false;});driver.src='./assets/3d/clubhouse-driver-left.png';
  const clubMotion=el('span','gg-strike-club-motion');clubMotion.append(fallback,driver);handle.append(clubMotion);track.append(label);tee.append(track,handle);hero.after(tee);
  const ball=el('img','gg-strike-ball');ball.alt='';ball.addEventListener('error',()=>{if(!ball.dataset.fallback){ball.dataset.fallback='1';ball.src='./assets/3d/golf-ball-slider-thumb.png';}});ball.src='./assets/3d/clubhouse-tee-ball.png';
  const turf=el('img','gg-strike-turf');turf.alt='';turf.hidden=true;
  turf.addEventListener('load',()=>{turf.hidden=false;art.classList.add('gg-strike-custom-turf');});turf.src='./assets/3d/clubhouse-turf-tee.png';
  const shadow=el('span','gg-strike-shadow');const trace=document.createElementNS('http://www.w3.org/2000/svg','svg');trace.classList.add('gg-strike-trace');trace.setAttribute('aria-hidden','true');const line=document.createElementNS(trace.namespaceURI,'path');trace.append(line);
  const ballMotion=el('span','gg-strike-ball-motion');ballMotion.append(ball);art.append(turf,shadow,ballMotion);tee.append(trace);
  let pointer=null,x=0,y=0,progress=0,locked=false,dragged=false,ignoreClickUntil=0,animations=[],generation=0;
  const report=message=>{if(message.startsWith('ERROR'))console.warn('Tee-off:',message);};
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const maxAngle=38,threshold=.65,pullDistance=()=>Math.max(32,Math.min(54,tee.clientWidth*.14));
  const transform=(a=0,b=0,angle=0)=>'translate('+a+'px,'+b+'px) rotate('+angle+'deg)';
  const animate=(node,frames,options)=>{
   const token=generation, duration=options.duration||200;
   node.style.removeProperty('transform');
   const nums=t=>Array.from(String(t||'').matchAll(/-?\d+(?:\.\d+)?/g),m=>Number(m[0]));
   const parsed=frames.map((f,i)=>({ ...f,offset:f.offset??i/(frames.length-1)}));
   return new Promise(resolve=>{let began=null;function tick(now){
    if(token!==generation){resolve();return;}began??=now;const p=Math.min(1,(now-began)/duration);
    let k=0;while(k<parsed.length-2&&p>parsed[k+1].offset)k++;
    const a=parsed[k],b=parsed[k+1],t=Math.max(0,Math.min(1,(p-a.offset)/Math.max(.001,b.offset-a.offset))),lerp=(x,y)=>x+(y-x)*t;
    if(a.transform||b.transform){const get=f=>{const str=f.transform||'',tr=str.match(/translate\(([^)]+)\)/),rot=str.match(/rotate\(([^)]+)\)/),sc=str.match(/scale\(([^)]+)\)/);return [...(tr?nums(tr[1]):[0,0]),rot?nums(rot[1])[0]:0,sc?nums(sc[1])[0]:1];};const u=get(a),v=get(b);node.style.setProperty('transform',transform(lerp(u[0],v[0]),lerp(u[1],v[1]),lerp(u[2],v[2]))+' scale('+lerp(u[3],v[3])+')','important');}
    if(a.opacity!==undefined||b.opacity!==undefined)node.style.setProperty('opacity',String(lerp(a.opacity??1,b.opacity??1)),'important');
    if(a.strokeDashoffset!==undefined||b.strokeDashoffset!==undefined)node.style.strokeDashoffset=String(lerp(a.strokeDashoffset??1,b.strokeDashoffset??0));
    if(p<1)requestAnimationFrame(tick);else resolve();
   }requestAnimationFrame(tick);});
  };
  const pose=p=>transform(28*p,-24*p,maxAngle*p);
  function place(){
   if(locked||dragged||home.hidden||tee.hidden)return;
   const ballRect=ball.getBoundingClientRect(),trackRect=tee.getBoundingClientRect(),w=clubMotion.offsetWidth,h=clubMotion.offsetHeight;
   if(!ballRect.width||!w||!h)return;
   // Position the head to the right and slightly below the ball; reserve room for the arc.
   const desiredX=ballRect.right+9,desiredY=ballRect.top+ballRect.height*.78+12;
   handle.style.setProperty('--gg-swing-left',(desiredX-trackRect.left-w*.04)+'px');
   handle.style.setProperty('--gg-swing-top',(desiredY-trackRect.top-h*.57)+'px');
  }
  const draw=()=>{clubMotion.style.setProperty('transform',pose(progress),'important');label.style.opacity=String(1-progress*.6);report('PULL '+Math.round(progress*100)+'% · '+Math.round(maxAngle*progress)+'°');};
  function release(){const id=pointer;pointer=null;if(typeof id==='number'&&handle.hasPointerCapture?.(id))handle.releasePointerCapture(id);}
  function reset(){generation++;touchId=null;release();for(const a of animations)a.cancel();animations=[];progress=0;locked=false;dragged=false;handle.style.transform='';clubMotion.style.removeProperty('transform');clubMotion.style.removeProperty('opacity');ballMotion.style.removeProperty('transform');ballMotion.style.removeProperty('opacity');shadow.style.removeProperty('opacity');line.style.removeProperty('opacity');line.style.removeProperty('stroke-dashoffset');label.style.opacity='';handle.removeAttribute('aria-disabled');tee.classList.remove('gg-strike-dragging','gg-strike-playing');line.removeAttribute('d');place();}
  function abort(){if(locked)return;release();progress=0;dragged=false;tee.classList.remove('gg-strike-dragging');draw();place();}
  async function launch(automatic=false){
   if(locked||(performance.now()<ignoreClickUntil&&pointer===null))return;
   locked=true;report('STRIKE');const token=++generation;release();handle.setAttribute('aria-disabled','true');tee.classList.remove('gg-strike-dragging');tee.classList.add('gg-strike-playing');label.style.opacity='.25';
   try{
    if(reduced()){
     lightImpact();if(typeof ballMotion.animate==='function')await animate(ballMotion,[{opacity:1},{opacity:.12}],{duration:120,fill:'forwards'});else await new Promise(resolve=>setTimeout(resolve,120));
    }else{
     if(automatic){await animate(clubMotion,[{transform:pose(0)},{transform:pose(.85)}],{duration:220,easing:'ease-out',fill:'forwards'});if(token!==generation)return;progress=.85;}
     // Measure the unrotated frame without changing the on-screen frame between paints.
     const initial=pose(progress);
     for(const a of animations)a.cancel();animations=[];
     clubMotion.style.removeProperty('transform');clubMotion.style.transform='none';
     const face=(driver.hidden?fallback:driver).getBoundingClientRect(),b=ball.getBoundingClientRect(),r=tee.getBoundingClientRect();
     const mirror=driver.hidden||driver.dataset.mirrorFallback;
     const ax=mirror ? .06 : .04,ay=mirror ? .69 : .57;
     const dx=b.left+b.width*.94-(face.left+face.width*ax),dy=b.top+b.height*.66-(face.top+face.height*ay);
     clubMotion.style.transform=initial;
     await animate(clubMotion,[{transform:initial},{transform:transform(dx,dy,0)}],{duration:190,easing:'cubic-bezier(.5,.04,.8,.45)',fill:'forwards'});
     if(token!==generation)return;
     report('IMPACT');lightImpact();
     const fx=-Math.max(12,b.left-r.left-10),fy=-Math.min(92,Math.max(32,b.top-r.top+30));
     const bx=b.left+b.width/2-r.left,by=b.top+b.height/2-r.top;
     trace.setAttribute('viewBox','0 0 '+r.width+' '+r.height);line.setAttribute('d','M'+bx+' '+by+' Q'+(bx+fx*.42)+' '+(by+fy*1.4)+' '+(bx+fx)+' '+(by+fy));line.setAttribute('pathLength','1');
     await Promise.all([
      animate(clubMotion,[{transform:transform(dx,dy,0)},{transform:transform(dx-18,dy+7,18)},{transform:transform(dx-29,dy-14,32),opacity:0}],{duration:240,easing:'ease-out',fill:'forwards'}),
      animate(ballMotion,[{transform:'translate(0,0) scale(1)',opacity:1},{transform:transform(fx*.45,fy*.8)+' scale(.62)',offset:.45},{transform:transform(fx,fy)+' scale(.12)',opacity:0}],{duration:420,easing:'ease-out',fill:'forwards'}),
      animate(shadow,[{opacity:.7},{opacity:0}],{duration:130,fill:'forwards'}),
      animate(line,[{strokeDashoffset:1,opacity:1},{strokeDashoffset:0,opacity:1,offset:.7},{strokeDashoffset:0,opacity:0}],{duration:420,fill:'forwards'})
     ]);
    }
    if(token===generation){report('OPENING ROUND');await Promise.resolve(startRound());}
   }catch(error){report('ERROR '+String(error?.message||error).slice(0,90));console.warn('Tee-off action unavailable',error);}finally{if(token===generation){reset();ignoreClickUntil=performance.now()+500;}}
  }
  // iOS uses an explicit touch stream. Capture on the document so a moving
  // artwork or WebKit's implicit pointer capture cannot interrupt the drag.
  const hit=(cx,cy)=>{const r=tee.getBoundingClientRect(),b=ball.getBoundingClientRect();return r.width>0&&cx>=r.left&&cx<=r.right&&cy>=Math.min(b.top-30,r.top)&&cy<=r.bottom;};
  function begin(id,cx,cy){if(locked||pointer!==null||performance.now()<ignoreClickUntil)return false;pointer=id;x=cx;y=cy;dragged=false;progress=0;report('GRAB '+Math.round(cx)+','+Math.round(cy));return true;}
  function move(cx,cy){const dx=cx-x,dy=cy-y;if(!dragged){if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)){abort();return false;}if(Math.abs(dx)<3)return false;dragged=true;tee.classList.add('gg-strike-dragging');}progress=Math.max(0,Math.min(1,dx/pullDistance()));draw();return true;}
  function finish(cx,cy){if(dragged){progress=Math.max(0,Math.min(1,(cx-x)/pullDistance()));draw();if(progress>=threshold){void launch();return;}}else if(Math.abs(cx-x)<7&&Math.abs(cy-y)<7){void launch(true);return;}ignoreClickUntil=performance.now()+350;abort();}
  let touchId=null;
  const visible=()=>!home.hidden&&!tee.hidden&&tee.getClientRects().length>0;
  document.addEventListener('touchstart',e=>{if(!visible()||e.touches.length!==1||touchId!==null)return;const t=e.changedTouches[0];if(!t)return;const bounds=tee.getBoundingClientRect();if(!hit(t.clientX,t.clientY)){if(t.clientY>=bounds.top&&t.clientY<=bounds.bottom)report('TOUCH OUTSIDE CLUB');return;}if(begin('touch',t.clientX,t.clientY))touchId=t.identifier;},{capture:true,passive:true});
  document.addEventListener('touchmove',e=>{if(pointer!=='touch'||touchId===null)return;const t=Array.from(e.changedTouches).find(t=>t.identifier===touchId);if(!t)return;if(move(t.clientX,t.clientY)&&e.cancelable)e.preventDefault();if(pointer===null)touchId=null;},{capture:true,passive:false});
  document.addEventListener('touchend',e=>{if(touchId===null)return;const t=Array.from(e.changedTouches).find(t=>t.identifier===touchId);if(!t)return;touchId=null;if(pointer==='touch'){if(e.cancelable)e.preventDefault();finish(t.clientX,t.clientY);}},{capture:true,passive:false});
  document.addEventListener('touchcancel',()=>{if(pointer==='touch'){abort();report('TOUCH CANCELLED');}touchId=null;},{capture:true,passive:true});
  document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||!visible()||e.button!==0||!hit(e.clientX,e.clientY))return;begin(e.pointerId,e.clientX,e.clientY);},true);
  document.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&pointer===e.pointerId)move(e.clientX,e.clientY);},true);
  document.addEventListener('pointerup',e=>{if(e.pointerType!=='touch'&&pointer===e.pointerId)finish(e.clientX,e.clientY);},true);
  document.addEventListener('pointercancel',e=>{if(pointer===e.pointerId)abort();},true);
  handle.addEventListener('click',e=>{if(!locked&&pointer===null&&performance.now()>=ignoreClickUntil)void launch(true);});
  handle.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)void launch(true);}});
  for(const node of [driver,ball,turf])node.addEventListener('load',place);
  if(typeof ResizeObserver==='function')new ResizeObserver(place).observe(tee);
  requestAnimationFrame(place);
  window.addEventListener('pagehide',reset);document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
  const screenObserver=new MutationObserver(()=>{if(home.hidden||tee.hidden)reset();else place();});screenObserver.observe(home,{attributes:true,attributeFilter:['hidden']});screenObserver.observe(tee,{attributes:true,attributeFilter:['hidden']});
  const copy=q('.gd-pulse-copy',hero)||hero;
  const edition=q('.gg4-edition',hero);if(edition)edition.textContent='Clubhouse';
  const heading=q('h1',copy);
  if(heading){heading.classList.add('gg42-welcome');heading.replaceChildren(el('span','','Welcome to '),el('span','','The Gallaspy'));}
  const brand=el('p','gg42-mantra','Golf · Community · Competition');copy.append(brand);
  const arrows=el('span','gg42-slide-arrows','›››');arrows.setAttribute('aria-hidden','true');track.prepend(arrows);
  const segments=q('.gg23-tabs',home);
  if(segments)tee.after(segments);
  const round=q('[aria-labelledby="homeRoundsTitle"]',home);
  if(round){
   round.classList.add('gg413-featured-round');
   const roundCard=q('.home-club-card',round);
   roundCard?.prepend(el('p','gg413-eyebrow','Next round'));if(roundCard){const flag=el('span','gg-ref-round-flag','⚑');flag.setAttribute('aria-hidden','true');roundCard.prepend(flag);}
   const openRounds=q('.home-club-card [data-home-play]',round);
   if(openRounds){openRounds.textContent='→';openRounds.setAttribute('aria-label','View Gallaspy rounds');}
   const personal=q('.gg301-next-round',home);
   if(personal)round.before(personal);
  }
  const community=q('.home-community-section',home), competition=$('ggHomeCompete');
  if(community&&competition)competition.after(community);if(competition){competition.classList.remove('gg-majors-schedule-only');competition.hidden=false;}if(community){const title=q('#homeCommunityTitle',community);if(title)title.textContent='Around the Club';const action=q('[data-home-community]',community);if(action){action.textContent='View all →';q('.home-section-heading',community)?.append(action);}}
  const event=q('.ng3-championship',home);
  if(event){
   event.hidden=false;event.classList.remove('gg-majors-schedule-only');event.classList.add('gg-compact-championship');
   const copy=q('.ng3-championship-copy',event),headline=q('h2',copy),subtitle=q('p',copy);
   if(headline){headline.textContent='Championship I & Summer Festival';if(subtitle)subtitle.hidden=true;}
   if(copy&&!q('.gg413-event-brand',copy))copy.prepend(el('p','gg413-event-brand','THE GALLASPY™'));
   spotlightCountdown(event);
   const actions=q('.ng3-event-actions',event),register=q('button',actions),countdown=q('.gg415-countdown',event);
   if(register){register.textContent='Register now →';register.classList.add('gg-compact-register');
    // Replace the old pass action while keeping the established registration route.
    const replacement=register.cloneNode(false);replacement.textContent='Register now →';replacement.removeAttribute('data-gallaspy-hub-view');replacement.removeAttribute('data-gallaspy-web-route');replacement.type='button';
    replacement.addEventListener('click',()=>{if(typeof window.openClubRoute==='function')window.openClubRoute('/invitational/register');else openEvent('championship');});register.replaceWith(replacement);
    const row=el('div','gg-compact-event-row');actions.before(row);if(countdown)row.append(countdown);row.append(replacement);
    if(!actions.children.length)actions.hidden=true;
   }
   const more=q('.gg4-event-more',event);const portal=button('gg-compact-portal','Enter event portal →',()=>openEvent('overview'));
   if(more){more.before(portal);more.hidden=true;}else event.append(portal);
  }
 }
 const clubName=q('.topbar .club-name');if(clubName)clubName.replaceChildren(el('span','','THE GALLASPY'),el('span','','GOLF CLUB'));
 const pill=q('.gg301-member-pill');if(pill){pill.classList.add('gg41-coin');const lid=el('span','gg41-coin-lid'),mark=el('img');mark.src='./assets/falcon-G.png';mark.alt='';lid.append(mark);lid.setAttribute('aria-hidden','true');pill.prepend(lid);}
 if(nav){
  const score=q('[data-play-target=playScorecardLaunch]',nav), caddie=q('[data-play-caddie]',nav),tracer=q('[data-play-target=playShotTracer]',nav),weather=q('.ng2-weather-launch',nav),prefs=q('.gg4-play-preferences',nav);
  const strip=el('div','gg41-conditions gg-ref-weather');const weatherControl=weather||q('.ng2-weather-launch',$('nativePlayScreen'));if(weatherControl){strip.append(weatherControl);const temp=q('.ng2-weather-preview',weatherControl),source=$('weatherWind');const wind=el('span','gg-ref-wind','Wind —');temp?.after(wind);const sync=()=>{const raw=source?.textContent.trim()||'—';const value=/^wind\b/i.test(raw)?raw:'Wind '+raw;if(wind.textContent!==value)wind.textContent=value;};if(source)new MutationObserver(sync).observe(source,{childList:true,subtree:true,characterData:true});sync();}nav.prepend(strip);if(prefs)strip.after(prefs);const sunlight=q('.gg325-sunlight',prefs||nav);if(sunlight){sunlight.classList.add('gg-state-sunlight');if(prefs)prefs.classList.add('gg-state-sunlight-row');}if(sunlight){sunlight.setAttribute('role','switch');const syncSun=()=>sunlight.setAttribute('aria-checked',String(sunlight.getAttribute('aria-pressed')==='true'));new MutationObserver(syncSun).observe(sunlight,{attributes:true,attributeFilter:['aria-pressed']});syncSun();}
  const grid=el('div','gg41-bento gg-state-bento');(prefs||strip).after(grid);if(score){score.classList.add('gg-state-round-lead');nav.prepend(score);}
  const gps=button('gg41-gps','',()=>gpsPanel.showModal()),gpsState=el('small','gg-state-gps-status','Choose course · Enable location'),distances=el('span','gg-ref-gps-placeholder');distances.hidden=true;
  const gpsPanel=courseGpsPanel((state,values)=>{gpsState.textContent=state;distances.replaceChildren();for(const [label,value] of values){const item=el('span','gg-ref-gps-distance');item.append(el('b','gg41-mono',value),el('small','',label));distances.append(item);}distances.hidden=!values.length;});
  const green=el('img','gg43-green-art');green.src='./assets/gallaspy-green-preview.svg';green.alt='';gps.append(el('strong','','Live GPS'),green,gpsState,distances);grid.append(gps);
  window.addEventListener('gallaspy:personal-storage-changed',()=>{if(gpsPanel.open)gpsPanel.close();gpsState.textContent='Choose course · Enable location';distances.replaceChildren();distances.hidden=true;});
  for(const [b,kind] of [[caddie,'radar'],[tracer,'arc']])if(b){if(kind==='score'){b.classList.add('gg41-score-tile');grid.append(b);continue;}b.classList.add('gg41-tech');const graphic=kind==='arc'?el('img','gg43-flight-art'):radar();if(kind==='arc'){graphic.src='./assets/gallaspy-flight-preview.svg';graphic.alt='';}graphic.setAttribute('aria-hidden','true');b.prepend(graphic);if(kind==='radar'){
    const recommendation=el('small','gg412-chart-state','Open Caddie for a recommendation');
    b.append(recommendation);
    const answer=$('caddieAnswer');
    const renderAdvice=()=>{
     const advice=answer?.textContent.trim();
     const club=advice?.match(/^(?:[* ]*(?:recommended club|club recommendation)\s*[:–—-]\s*[* ]*)([^\n.;]{2,35})/im)?.[1]?.trim();
     const ready=$('caddieResponse')&&!$('caddieResponse').hidden&&/^Your recommendation is ready/i.test($('caddieStatus')?.textContent||'');recommendation.textContent=ready&&advice?(club||'Recommendation ready →'):'Open Caddie · Enter shot details';
    };
    for(const node of [answer,$('caddieStatus')])if(node)new MutationObserver(renderAdvice).observe(node,{childList:true,subtree:true,characterData:true});
    window.addEventListener('gallaspy:auth-changed',()=>{recommendation.textContent='Open Caddie for a recommendation';});
   }if(kind==='arc'){
    b.classList.add('gg415-tracer');
    const flight=document.createElementNS('http://www.w3.org/2000/svg','svg');
    flight.setAttribute('viewBox','0 0 200 96');flight.setAttribute('aria-hidden','true');flight.classList.add('gg415-tracer-arc');
    const path=document.createElementNS(flight.namespaceURI,'path');path.setAttribute('d','M12 80 Q72 -37 185 64');path.setAttribute('pathLength','1');
    flight.append(path);b.prepend(flight);
    b.append(el('small','gg43-preview-label','Illustrative flight path'));
   }grid.append(b);}
  const bagTile=button('gg-state-bag','',openBag),bagState=el('small','','Set up club carry distances');bagTile.append(el('strong','','My Bag'),bagState);grid.append(bagTile);
  for(const tile of grid.children){const arrow=el('span','gg-polish-tile-arrow','↗');arrow.setAttribute('aria-hidden','true');tile.append(arrow);}
  const carry=el('section','gg41-carry');carry.append(el('h3','','Club gapping'));const rail=el('div','gg41-carry-rail');rail.tabIndex=0;rail.setAttribute('aria-label','Saved club carry distances');const carryHeading=q('h3',carry);const calibrate=button('gg-ref-calibrate','Calibrate clubs →',openBag);carryHeading?.after(calibrate);carry.append(rail);grid.after(carry);
  function renderCarry(){const bag=window.gallaspyCarry?.bag?.()||{};rail.replaceChildren();for(const club of ['DR','3W','5I','6I','7I','8I','9I','PW','56°','PT']){if(!Number.isFinite(bag[club])||bag[club]<=0)continue;const card=el('div','gg41-club');const names={DR:'Driver','3W':'3 Wood','5I':'5 Iron','6I':'6 Iron','7I':'7 Iron','8I':'8 Iron','9I':'9 Iron',PW:'Pitching Wedge','56°':'Sand Wedge',PT:'Putter'};card.append(el('small','',club),el('span','',names[club]||club),el('strong','gg41-mono',bag[club]+' yd'));rail.append(card);}const hasClubs=rail.children.length>0;bagState.textContent=hasClubs?rail.children.length+' calibrated clubs · View bag':'Set up club carry distances';carry.hidden=!hasClubs;calibrate.textContent=hasClubs?'Edit My Bag →':'Set up My Bag →';if(!hasClubs)rail.append(el('small','gg-compact-carry-empty','Add your carry distances for personalized club suggestions.'));}
  renderCarry();window.addEventListener('gallaspy:practice-changed',renderCarry);window.addEventListener('gallaspy:auth-changed',renderCarry);window.addEventListener('gallaspy:personal-storage-changed',renderCarry);
 }
 if(hub){
  const daily=q('.gg-schedule-list',hub), next=q('.gg319-next',hub), heading=q('.gg-schedule-heading',hub), upcoming=q('.gg-schedule-upcoming',hub);
  if(daily&&heading){
   const tabs=el('div','gg41-segments'),majors=el('section','gg41-majors');majors.hidden=true;majors.setAttribute('aria-label','The Gallaspy Majors');majors.tabIndex=0;
   let mode='daily',majorScroll=0;majors.addEventListener('scroll',()=>{if(!majors.hidden&&majors.clientWidth)majorScroll=majors.scrollLeft;},{passive:true});const choose=v=>{mode=v;daily.hidden=v!=='daily';majors.hidden=v!=='majors';majorsTitle.hidden=v!=='majors';if(upcoming)upcoming.classList.toggle('gg41-schedule-suppressed',v==='majors');d.setAttribute('aria-pressed',String(v==='daily'));m.setAttribute('aria-pressed',String(v==='majors'));if(next)next.hidden=v!=='daily';if(v==='daily')loadTickets();else requestAnimationFrame(()=>{majors.scrollLeft=majorScroll;});};
   const tickets=el('section','gg412-tickets');const disclosure=el('details','gg-round-disclosure');disclosure.append(el('summary','','View upcoming club rounds'));const ticketList=el('div','gg412-ticket-list');disclosure.append(ticketList);tickets.append(disclosure);
   const host=q('[data-gg-schedule-action=host]',daily);if(host){host.classList.add('gg-compact-host');
    const copy=q('.gg-schedule-copy',host);if(copy)copy.replaceChildren(el('strong','','+ Host a round (+200 PTS)'));
    host.setAttribute('aria-label','Host a round. Earn 200 points after approved verified completion.');
    const actions=el('div','gg415-schedule-actions');
    const filter=el('select','gg415-filter');filter.setAttribute('aria-label','Filter club rounds');for(const [v,t] of [['all','All rounds'],['REGISTRATION_OPEN','Open'],['WAITLIST','Waitlist']]){const o=el('option','',t);o.value=v;filter.append(o);}const apply=()=>{for(const t of ticketList.querySelectorAll('.gg412-ticket'))t.hidden=filter.value!=='all'&&t.dataset.roundStatus!==filter.value;};filter.addEventListener('change',apply);
    actions.append(host);disclosure.insertBefore(filter,ticketList);ticketList.addEventListener('gg-ref-tickets-loaded',apply);
    daily.prepend(actions,el('small','gg412-host-note','Points awarded after approved, verified completion.'));daily.append(tickets);
   }
   let loading=false;async function loadTickets(){if(loading)return;loading=true;ticketList.replaceChildren(el('p','','Loading rounds…'));try{const response=await fetch('https://thegallaspy.com/api/mobile/rounds',{cache:'no-store'});if(!response.ok)throw Error('rounds');const payload=await response.json();if(payload.success!==true||!Array.isArray(payload.rounds))throw Error('rounds');ticketList.replaceChildren();for(const round of payload.rounds.filter(r=>r&&typeof window.gallaspyIsArchivedRound==='function'&&!window.gallaspyIsArchivedRound(r)).sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999')))){const ticket=el('article','gg412-ticket'),date=el('div','gg412-date',ticketDate(round)),info=el('div','gg412-ticket-copy');info.append(el('h4','',round.name||'Gallaspy Round'),el('small','',[round.venue?.name,round.venue?.city].filter(Boolean).join(' · ')),el('span','gg413-ticket-tags'));const tags=q('.gg413-ticket-tags',info);if(round.status)tags.append(el('span','gg413-tag'+(round.status==='REGISTRATION_OPEN'?' gg413-open':''),String(round.status).replaceAll('_',' ')));
    tags.append(el('span','gg413-tag',typeof round.teeTime==='string'&&round.teeTime.trim()?round.teeTime:'TEE TIME TBD'));ticket.dataset.roundStatus=String(round.status||'');ticket.append(date,info);const href=round.registrationHref;if(['REGISTRATION_OPEN','WAITLIST'].includes(round.status)&&typeof href==='string'&&href.startsWith('/')&&!href.startsWith('//'))ticket.append(button('gg412-register',round.status==='WAITLIST'?'Waitlist →':'Register →',()=>window.openClubRoute(href)));else ticket.append(el('small','gg412-register-state',String(round.status||'Details pending').replaceAll('_',' ')));ticketList.append(ticket);}if(!ticketList.children.length)ticketList.append(el('p','','No upcoming club rounds listed.'));ticketList.dispatchEvent(new Event('gg-ref-tickets-loaded'));}catch{ticketList.replaceChildren(el('p','','Unable to load rounds.'),button('gg412-retry','Retry',loadTickets));}finally{loading=false;}}
   new MutationObserver(()=>{if(!hub.hidden&&!daily.hidden)loadTickets();}).observe(hub,{attributes:true,attributeFilter:['hidden']});if(!hub.hidden)loadTickets();
   const d=button('','Rounds',()=>choose('daily')),m=button('','Club Majors',()=>choose('majors'));tabs.append(d,m);const majorsTitle=el('h3','gg413-eyebrow','The Gallaspy Majors');
   heading.after(tabs);if(next){next.classList.remove('gg41-schedule-suppressed');tabs.after(next);}daily.after(majorsTitle,majors);const guidance=q('.gg-schedule-note',hub);if(guidance){const actionRow=q('.gg415-schedule-actions',daily);if(actionRow)actionRow.after(guidance);}
   for(const [view,name,date,asset] of [['overview','Championship I','June 21, 2027 · Metro Atlanta','the-gallaspy-championship.png'],['cup','The Gallaspy Cup','October 23, 2027','the-gallaspy-cup.png'],['gala','Night at the Nest','December 11, 2027','night-at-the-nest.png']]){
    const card=el('article','gg41-major'),front=el('div','gg41-major-front'),back=el('div','gg41-major-back');back.inert=true;back.setAttribute('aria-hidden','true');card.dataset.event=view;
    const img=el('img');img.src='./assets/gallaspy-events/'+asset;img.alt='';const logo=el('div','gg-polish-major-logo');logo.append(img);front.append(logo,el('h3','',name),el('p','gg41-mono',date));
    const eventDate={'overview':'2027-06-21','cup':'2027-10-23','gala':'2027-12-11'}[view];front.dataset.eventDate=eventDate;front.append(el('span','ng4-countdown'));spotlightCountdown(front);front.append(el('small','gg-state-event-status',view==='overview'?'Registration details in event portal':view==='cup'?'Team details pending':'Venue & admission details pending'),button('gg41-primary','Explore event →',()=>{window.gallaspyScheduleEventReturn=()=>{q('.tabbar .gg-schedule-tab')?.click();choose('majors');};openEvent(view);}));
    const flip=button('gg41-flip','Event information ↻',()=>{const showing=!card.classList.contains('gg41-flipped');front.inert=showing;back.inert=!showing;front.setAttribute('aria-hidden',String(showing));back.setAttribute('aria-hidden',String(!showing));flip.setAttribute('aria-expanded',String(showing));flip.textContent=showing?'Return to event ↻':'Event information ↻';card.classList.toggle('gg41-flipped',showing);});flip.setAttribute('aria-expanded','false');
    back.append(el('h3','','Event information'));
    if(view==='overview'){back.append(button('gg41-info-link','Register now →',()=>{if(typeof window.openClubRoute==='function')window.openClubRoute('/invitational/register');else openEvent('championship');}));for(const [target,label] of [['championship','Player information & rules'],['sponsors','Sponsorship'],['vendors','Vendor opportunities'],['visitors','Visitor information']])back.append(button('gg41-info-link',label,()=>openEvent(target)));}
    else back.append(el('p','','Explore official event details for participation and guest information.'),button('gg41-info-link','View official event →',()=>openEvent(view)));
    const faces=el('div','gg412-major-faces');faces.append(front);card.append(faces);majors.append(card);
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
 // Keep native form controls and existing click listeners; group fields for compact mobile entry.
 const caddieScreen=$('nativeAiCaddieScreen'), caddieBack=$('caddieBackHome');
 if(caddieBack){caddieBack.textContent='←';caddieBack.setAttribute('aria-label','Back');}
 if(caddieScreen){
  caddieScreen.classList.add('gg-compact-caddie');
  const fields=['caddieDistance','caddieLie','caddieWind'].map(id=>({input:$(id),label:q('label[for="'+id+'"]',caddieScreen)}));
  const parent=fields[0].input?.parentElement;
  if(parent&&fields.every(({input,label})=>input?.parentElement===parent&&label?.parentElement===parent)){
   const grid=el('div','gg-compact-caddie-fields');
   fields[0].label.before(grid);
   for(const {input,label} of fields){const field=el('div','gg-compact-caddie-field');field.append(label,input);grid.append(field);}
  }
 }
 const tracerScreen=$('playShotTracer');if(tracerScreen)tracerScreen.classList.add('gg-compact-tracer');
 const settings=$('myOpenSettings');if(settings){settings.textContent='⚙';settings.setAttribute('aria-label','Open player settings');}
 const playerIdentity=$('myPlayerIdentity');if(playerIdentity)playerIdentity.classList.add('gg-compact-identity');const setup=q('.gg322-setup');if(setup)setup.classList.add('gg-compact-setup');
 const directory=$('myDashboardNavigation'),intro=$('myClubhouseIntro');
 if(directory&&intro){
  directory.classList.add('gg414-bento-directory');
  const originalBack=q('[data-my-view="overview"]',directory);
  const back=button('gg414-back','←',()=>originalBack?.click());back.setAttribute('aria-label','Back to profile');intro.prepend(back);
  const syncBack=()=>{const visible=!!originalBack&&!originalBack.hidden;back.hidden=!visible;intro.classList.toggle('gg-journey-back-visible',visible);if(originalBack)originalBack.classList.toggle('gg-journey-original-back',visible);};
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
  tiles.flight?.addEventListener('click',event=>{
   if(!/first round/i.test(q('.gg229-meta',tiles.flight)?.textContent||''))return;
   event.stopImmediatePropagation();
   startRound();
  },true);
  function refreshMetrics(){
   for(const [key,b] of Object.entries(tiles)){
    const old=q('.gg229-meta',b)?.textContent.trim(),metric=q('.gg414-metric',b);let value='—';
    if(key==='points'){const raw=$('myAvailablePoints')?.textContent.trim();value=/^\d[\d,]*$/.test(raw||'')?raw.replace(/,/g,'').padStart(4,'0')+' PTS':'—';}
    else if(key==='membership')value=$('myMembershipStatus')?.textContent.trim()||'—';
    else if(key==='flight')value=/first round/i.test(old||'')?'Start round →':'View recap →';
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
 if(directory){for(const tile of directory.querySelectorAll('.gg414-tile')){if(tile.dataset.gg414Tile==='flight')continue;const icon=q('svg',tile),title=q('.gg414-title',tile),metric=q('.gg414-metric',tile),desc=q('small',tile);if(!title||!metric||!desc)continue;const visual=el('span','gg-ref-tile');if(icon)visual.append(icon);visual.append(title,desc,metric);for(const n of [...tile.children])n.classList.add('gg-ref-legacy');tile.append(visual);}}
 // V5.22: retain performance modules in their original node, below the primary navigation.
 const performance=$('myGolfPerformance');
 if(directory&&performance){
  const disclosure=el('details','gg-compact-performance');
  disclosure.append(el('summary','','Performance analytics'));
  directory.after(disclosure);disclosure.append(performance);
  // Existing dashboard navigation remains authoritative for overview visibility.
  const syncPerformance=()=>{disclosure.hidden=performance.hidden;if(performance.hidden)disclosure.open=false;};
  new MutationObserver(syncPerformance).observe(performance,{attributes:true,attributeFilter:['hidden']});syncPerformance();
  const flight=directory.querySelector('[data-gg414-tile="flight"]');
  if(flight){const banner=q('.gg24-banner',performance);if(banner)banner.classList.add('gg-hq-redundant-flight');}
  const greeting=$('myPlayerGreeting');if(greeting)greeting.classList.add('gg-hq-redundant-greeting');
  const shortcuts=$('myRoundShortcuts');
  if(shortcuts){const rounds=el('details','gg-compact-round-shortcuts');rounds.append(el('summary','','Manage golf rounds'));shortcuts.before(rounds);rounds.append(shortcuts);const syncRounds=()=>{rounds.hidden=shortcuts.hidden;if(shortcuts.hidden)rounds.open=false;};new MutationObserver(syncRounds).observe(shortcuts,{attributes:true,attributeFilter:['hidden']});syncRounds();}
 }
 const editorial=q('.shop-editorial',shop);if(editorial){
  const landing=$('nativeShopLanding'),categories=q('.shop-landing-categories',landing),label=categories?.previousElementSibling;
  if(landing&&categories){landing.prepend(editorial);if(label?.matches('.intro-label'))editorial.after(label);}
  const mast=el('div','gg42-shop-mast');mast.append(el('p','','Pro Shop'),el('h2','','The Pro Shop.'),el('span','','Performance apparel. On and off the course.'));editorial.before(mast);

  const image=q('img',editorial),heading=q('h3',editorial),cta=q('button[data-shop-landing-category]',editorial);if(cta){cta.classList.add('gg-polish-explore');cta.replaceChildren(el('span','','Explore collection'),el('span','gg-polish-explore-arrow','→'));}if(heading)heading.textContent='Falcon Performance Polo';
  const poloImages={
   Navy:'navy-falcon-mens-polo.png',
   'Forest Green':'forest-green-falcon-mens-polo.webp',
   White:'white-falcon-mens-polo.webp'
  };
  editorial.classList.add('gg-compact-retail');if(categories)categories.classList.add('gg-compact-collections');
  const localPolo='./assets/gallaspy-events/'+poloImages.Navy; if(image){image.classList.add('gg-ref-floating-polo');const stage=el('span','gg-ref-orbit');stage.setAttribute('aria-hidden','true');image.after(stage);}
  if(image)image.src=localPolo;
  const swatches=el('div','gg41-swatches'),price=el('p','gg41-mono gg41-price');swatches.setAttribute('role','group');swatches.setAttribute('aria-label','Featured polo color');if(cta)cta.before(price,swatches);
  fetch('./data/apparel-catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(data=>{const products=(data.products||[]).filter(p=>p.collection==='men'&&p.mark==='Falcon'&&p.name==='Falcon Performance Polo'&&typeof p.image==='string'&&p.image.startsWith('/images/'));for(const category of categories?.querySelectorAll('[data-shop-landing-category]')||[]){const count=(data.products||[]).filter(p=>p.collection===category.dataset.shopLandingCategory).length;const copy=q('.gg-collection-copy',category);if(copy&&count){const label=q('small',copy)||el('small');label.textContent=count+' ITEMS';if(!label.parentElement)copy.append(label);}}if(!products.length)return;let featured;const quickAdd=button('gg415-quick-add','Quick add →',()=>{if(featured&&window.gallaspyShopCatalog?.open(featured.slug)){landing.hidden=true;$('nativeShopCatalog').hidden=false;$('nativeShopDetail')?.scrollIntoView({block:'start'});$('nativeShopSize')?.focus({preventScroll:true});}});cta?.after(quickAdd);const select=p=>{featured=p;if(image){const url=poloImages[p.color]?'./assets/gallaspy-events/'+poloImages[p.color]:'https://thegallaspy.com'+p.image;const preloader=new Image();preloader.onload=()=>{if(featured!==p)return;image.src=url;image.alt=p.name+' · '+p.color;if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&image.animate){image.getAnimations?.().forEach(a=>a.cancel());image.animate([{opacity:.35},{opacity:1}],{duration:240,easing:'ease-out'});}};preloader.onerror=()=>{if(featured===p){image.alt=p.name+' · '+p.color+' — image unavailable';image.src='https://thegallaspy.com'+p.image;}};preloader.src=url;}if(heading)heading.textContent=p.name;price.textContent=p.price+' · '+p.color;quickAdd.setAttribute('aria-label','Choose size for '+p.name+' in '+p.color);for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.dataset.color===p.color));};for(const p of products.filter((p,i,all)=>all.findIndex(item=>item.color===p.color)===i)){const b=button('gg41-swatch','',()=>{lightImpact();select(p);});b.dataset.color=p.color;b.setAttribute('aria-label',p.color);b.style.setProperty('--swatch',({'Navy':'#0b1221','Forest Green':'#185a37','White':'#fff'})[p.color]||'#aaa');swatches.append(b);}select(products.find(p=>p.color==='Navy')||products[0]);}).catch(()=>{swatches.hidden=true;price.hidden=true;});
 }
 const keys=[...(shop?.querySelectorAll('.native-shop-member-entry,.gg331-society-access')||[])];
 if(keys.length===2&&keys[0].parentElement===keys[1].parentElement){
  const lockerRow=el('section','gg413-lockers');lockerRow.setAttribute('aria-label','Club collections');
  keys[0].before(lockerRow);lockerRow.append(...keys);
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const reset=key=>{key.style.removeProperty('--tilt-x');key.style.removeProperty('--tilt-y');};
 const tilt=(key,x,y)=>{if(reduced.matches)return;key.style.setProperty('--tilt-x',Math.max(-8,Math.min(8,x))+'deg');key.style.setProperty('--tilt-y',Math.max(-8,Math.min(8,y))+'deg');};
 if(keys.length)window.addEventListener('deviceorientation',event=>{
  if(shop.hidden||!Number.isFinite(event.beta)||!Number.isFinite(event.gamma))return;
  for(const key of keys)if(!key.hidden)tilt(key,(event.beta-45)/8,event.gamma/8);
 },{passive:true});
 for(const key of keys){
  if(key.matches('.gg331-society-access')){
   const lock=el('span','gg415-lock-dials','••••');lock.setAttribute('aria-hidden','true');key.prepend(lock);
  }
  key.classList.add('gg41-keycard');const action=q('[data-shop-exclusive]',key);if(action)action.classList.add('gg412-key-action');key.addEventListener('click',e=>{if(e.target.closest('button,a,input,select,textarea'))return;const action=q('[data-shop-exclusive]',key);if(action&&!action.disabled)action.click();});
  key.addEventListener('pointermove',e=>{if(e.pointerType==='touch'&&e.buttons===0)return;const r=key.getBoundingClientRect();if(r.width&&r.height)tilt(key,((e.clientY-r.top)/r.height-.5)*-12,((e.clientX-r.left)/r.width-.5)*12);});
  for(const type of ['pointerleave','pointerup','pointercancel','focusout'])key.addEventListener(type,()=>reset(key));
 }

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
