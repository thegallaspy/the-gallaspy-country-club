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
  const shadow=el('span','gg-strike-shadow');const trace=document.createElementNS('http://www.w3.org/2000/svg','svg');trace.classList.add('gg-strike-trace');trace.setAttribute('aria-hidden','true');const line=document.createElementNS(trace.namespaceURI,'path');line.setAttribute('pathLength','1');trace.append(line);
  const ballMotion=el('span','gg-strike-ball-motion');ballMotion.append(ball);art.append(turf,shadow,ballMotion);tee.append(trace);
  // One gesture surface and one renderer. No animation of legacy wrappers.
  const surface=el('button','gg-swing-surface');surface.type='button';surface.setAttribute('aria-label','Pull back and release to tee off');tee.append(surface);
  handle.tabIndex=-1;handle.setAttribute('aria-hidden','true');
  let gesture=null,busy=false,epoch=0,p=0,ignoreClick=0;
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paint=(node,x,y,angle=0,scale=1,opacity=1)=>{
   node.style.setProperty('transform','translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg) scale('+scale+')','important');
   node.style.setProperty('opacity',String(opacity),'important');
  };
  // Express the swing in clubface coordinates, compensating for rotation around the shaft.
  let anchor={x:0,y:0},pivot={x:0,y:0};
  function facePose(x,y,angle,opacity=1){
   const radians=angle*Math.PI/180,c=Math.cos(radians),sn=Math.sin(radians);
   const vx=anchor.x-pivot.x,vy=anchor.y-pivot.y;
   paint(handle,x-(vx*c-vy*sn-vx),y-(vx*sn+vy*c-vy),angle,1,opacity);
  }
  const releaseThreshold=.65;
  function pose(t){
   facePose(44*t,-14*t*t,-28*t);
   label.textContent=t>=releaseThreshold?'Release to swing':'Pull back to swing';
   label.style.opacity=String(t>=releaseThreshold?1:1-t*.5);
  }
  function place(){
   if(busy||gesture||home.hidden||tee.hidden)return;
   const b=ball.getBoundingClientRect(),r=tee.getBoundingClientRect(),w=handle.offsetWidth,h=handle.offsetHeight;
   if(!b.width||!w||!h)return;
   const face=(driver.hidden?fallback:driver).getBoundingClientRect(),mirror=driver.hidden||driver.dataset.mirrorFallback;
   const hr=handle.getBoundingClientRect(),ax=face.left-hr.left+face.width*(mirror ? .06 : .04),ay=face.top-hr.top+face.height*(mirror ? .69 : .57);
   anchor={x:ax,y:ay};const origin=getComputedStyle(handle).transformOrigin.split(' ').map(parseFloat);pivot={x:Number.isFinite(origin[0])?origin[0]:w*.85,y:Number.isFinite(origin[1])?origin[1]:h*.1};
   handle.style.setProperty('left',(b.right+7-r.left-ax)+'px','important');
   handle.style.setProperty('top',(b.top+b.height*.62-r.top-ay)+'px','important');
   handle.style.setProperty('bottom','auto','important');
   surface.style.setProperty('left',Math.max(0,b.left-r.left-10)+'px','important');
   surface.style.setProperty('top',Math.max(0,b.top-r.top-35)+'px','important');
   surface.style.setProperty('right','0','important');surface.style.setProperty('bottom','0','important');
  }
  function reset(){epoch++;gesture=null;busy=false;p=0;pose(0);paint(ballMotion,0,0);shadow.style.removeProperty('opacity');line.removeAttribute('d');surface.removeAttribute('aria-disabled');place();}
  const tween=(duration,fn,token)=>new Promise(resolve=>{let start;function frame(now){if(token!==epoch){resolve(false);return;}start??=now;const t=Math.min(1,(now-start)/duration);fn(t);if(t<1)requestAnimationFrame(frame);else resolve(true);}requestAnimationFrame(frame);});
  async function swing(auto=false){
   if(busy)return;busy=true;gesture=null;surface.setAttribute('aria-disabled','true');const token=++epoch;
   try{
    if(reduced()){lightImpact();if(!await tween(130,t=>paint(ballMotion,0,0,0,1,1-t),token))return;}
    else{
     if(auto){if(!await tween(240,t=>pose(t*.9),token))return;p=.9;}
     const from=p;pose(0);
     const face=(driver.hidden?fallback:driver).getBoundingClientRect(),b=ball.getBoundingClientRect(),r=tee.getBoundingClientRect();
     const mirror=driver.hidden||driver.dataset.mirrorFallback;
     const dx=b.right-2-(face.left+face.width*(mirror ? .06 : .04)),dy=b.top+b.height*.62-(face.top+face.height*(mirror ? .69 : .57));
     pose(from);
     if(!await tween(200,t=>{const k=t*t;facePose(44*from*(1-k)+dx*k,-14*from*from*(1-k)+dy*k,-28*from*(1-k));},token))return;
     label.textContent='Teeing off';
     lightImpact();
     const bx=b.left+b.width/2-r.left,by=b.top+b.height/2-r.top;
     // Keep the tracer inside the scene and draw it behind the moving ball.
     const fx=-Math.min(125,bx-12),fy=-Math.min(90,Math.max(0,by-12));
     const lift=Math.min(20,Math.max(0,(by+fy-6)/2));
     const carry=Math.max(64,b.width+16);
     trace.setAttribute('viewBox','0 0 '+r.width+' '+r.height);
     line.setAttribute('d','M'+bx+' '+by+' Q'+(bx+fx/2)+' '+(by+fy/2-2*lift)+' '+(bx+fx)+' '+(by+fy));
     line.style.strokeDashoffset='1';
     if(!await tween(400,t=>{
      const through=1-Math.pow(1-t,3);
      facePose(dx-carry*through,dy-25*through,38*through,1-Math.max(0,t-.72)/.28);
      paint(ballMotion,fx*t,fy*t-4*lift*t*(1-t),0,1-.64*t,1-Math.max(0,t-.65)/.35);
      line.style.strokeDashoffset=String(1-t);
      shadow.style.opacity=String(1-t);
     },token))return;
    }
    if(token===epoch)await Promise.resolve(startRound());
   }catch(error){console.warn('Tee off failed',error);}finally{if(token===epoch){reset();ignoreClick=window.performance.now()+650;}}
  }
  function begin(id,cx,cy){if(busy||gesture)return;gesture={id,x:cx,y:cy};p=0;}
  function move(id,cx){if(gesture?.id!==id)return;p=Math.max(0,Math.min(1,(cx-gesture.x)/Math.max(30,Math.min(55,tee.clientWidth*.15))));pose(p);}
  function finish(id,cx,cy){if(gesture?.id!==id)return;const tap=Math.hypot(cx-gesture.x,cy-gesture.y)<6;move(id,cx);gesture=null;ignoreClick=window.performance.now()+650;if(p>=releaseThreshold||tap){void swing(tap);}else{const from=p,token=++epoch;busy=true;void tween(180,t=>pose(from*(1-t)),token).then(ok=>{if(ok)reset();});}}
  surface.addEventListener('touchstart',e=>{if(e.touches.length!==1||busy)return;e.preventDefault();const t=e.changedTouches[0];begin(t.identifier,t.clientX,t.clientY);},{passive:false});
  surface.addEventListener('touchmove',e=>{if(!gesture)return;e.preventDefault();for(const t of e.changedTouches)move(t.identifier,t.clientX);},{passive:false});
  surface.addEventListener('touchend',e=>{e.preventDefault();for(const t of e.changedTouches)finish(t.identifier,t.clientX,t.clientY);},{passive:false});
  surface.addEventListener('touchcancel',reset);
  surface.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0)return;begin(e.pointerId,e.clientX,e.clientY);try{surface.setPointerCapture(e.pointerId);}catch{}});
  surface.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')move(e.pointerId,e.clientX);});
  surface.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')finish(e.pointerId,e.clientX,e.clientY);});
  surface.addEventListener('pointercancel',e=>{if(e.pointerType!=='touch')reset();});
  surface.addEventListener('click',()=>{if(window.performance.now()>=ignoreClick)void swing(true);});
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
  if(community&&competition)competition.after(community);if(competition){competition.classList.remove('gg-majors-schedule-only');competition.hidden=false;}if(competition){for(const child of competition.children){if(!child.matches('.ng3-championship')&&!child.querySelector('.ng3-championship')&&(child.matches('h2,h3,p,button')||child.classList.contains('gg4-event-more'))){child.hidden=true;child.classList.add('gg-v529-retired-event-copy');}}}if(community){const title=q('#homeCommunityTitle',community);if(title)title.textContent='Around the Club';const action=q('[data-home-community]',community);if(action){action.textContent='View all →';q('.home-section-heading',community)?.append(action);}}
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
  for(const [b,kind] of [[caddie,'radar'],[tracer,'arc']])if(b){if(kind==='score'){b.classList.add('gg41-score-tile');grid.append(b);continue;}b.classList.add('gg41-tech');const graphic=kind==='arc'?el('img','gg43-flight-art'):radar();if(kind==='radar')b.classList.add('gg-caddie-tile-v531');if(kind==='arc'){graphic.src='./assets/gallaspy-flight-preview.svg';graphic.alt='';}graphic.setAttribute('aria-hidden','true');b.prepend(graphic);if(kind==='radar'){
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
  const bagTile=button('gg-state-bag','',openBag),bagState=el('small','','Set up club carry distances');const bagIcon=el('span','gg-bag-symbol-v528');bagIcon.setAttribute('aria-hidden','true');bagIcon.innerHTML='<svg viewBox="0 0 90 90" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M30 29L24 78Q45 86 66 78L60 29Z M30 29Q45 22 60 29 M37 26L28 7H15 M45 25V5H57 M53 26L66 10H77 M34 53H56V72H34Z M64 38Q80 48 67 66"/></svg>';bagTile.append(bagIcon,el('strong','','My Bag'),bagState);grid.append(bagTile);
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
   majors.className='gg-major-directory-v528';
   for(const [view,name,date,asset,status] of [
    ['overview','Championship I','June 21, 2027 · Metro Atlanta','the-gallaspy-championship.png','Player registration & event details'],
    ['cup','The Gallaspy Cup','October 23, 2027','the-gallaspy-cup.png','Team match play · Details pending'],
    ['gala','Night at the Nest','December 11, 2027','night-at-the-nest.png','Venue & admission details pending']]){
    const card=button('gg-major-row-v528','',()=>{window.gallaspyScheduleEventReturn=()=>{q('.tabbar .gg-schedule-tab')?.click();choose('majors');};openEvent(view);});
    card.dataset.event=view;
    const image=el('img','gg-major-mark-v528');image.src='./assets/gallaspy-events/'+asset;image.alt='';
    const info=el('span','gg-major-copy-v528');info.append(el('strong','',name),el('span','',date),el('small','',status));
    card.append(info,image,el('span','gg-major-open-v528','Explore event →'));majors.append(card);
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
 const caddieScreen=$('nativeAiCaddieScreen');
 if(caddieScreen){
  caddieScreen.classList.add('gg-compact-caddie');
  const fields=['caddieDistance','caddieLie','caddieWind'].map(id=>({input:$(id),label:q('label[for="'+id+'"]',caddieScreen)}));
  const parent=fields[0].input?.parentElement;
  if(parent&&fields.every(({input,label})=>input?.parentElement===parent&&label?.parentElement===parent)){
   const context=q('.gg-caddie-context',caddieScreen);
   const ask=$('caddieAskButton'),status=$('caddieStatus');
   if(context&&ask&&status){
    const optionalPanel=context.parentElement;
    const strategy=q('.gg-strategy',optionalPanel);
    const grid=el('div','gg-compact-caddie-fields');
    const [distance,...conditions]=fields;
    const inputGroup=el('div','gg-compact-caddie-field');
    inputGroup.append(distance.label,distance.input);
    for(const {input,label} of conditions){
     const field=el('div','gg-compact-caddie-field');
     field.append(label,input);
     grid.append(field);
    }
    q('summary',context).textContent='Shot conditions and strategy';
    q('summary',context).after(grid);
    if(strategy)context.append(strategy);
    parent.append(inputGroup,ask,status,context);
    if(!optionalPanel.children.length)optionalPanel.remove();
    const hud=q('.gg-yardage-hud',caddieScreen);
    if(hud)$('caddieResponse')?.after(hud);
   }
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
  editorial.classList.add('gg-compact-retail');if(categories){categories.classList.add('gg-compact-collections');for(const b of categories.querySelectorAll('[data-shop-landing-category]')){const name={men:'Men',women:'Women',headwear:'Hats'}[b.dataset.shopLandingCategory];if(!name)continue;const old=q('.gg-collection-copy',b);if(old)old.hidden=true;const caption=el('span','gg-studio-caption-v528',name+' →');b.append(caption);b.setAttribute('aria-label','Shop '+name);}}
  const localPolo='./assets/gallaspy-events/'+poloImages.Navy; if(image){image.classList.add('gg-ref-floating-polo');const stage=el('span','gg-ref-orbit');stage.setAttribute('aria-hidden','true');image.after(stage);}
  if(image)image.src=localPolo;
  const swatches=el('div','gg41-swatches'),price=el('p','gg41-mono gg41-price');swatches.setAttribute('role','group');swatches.setAttribute('aria-label','Featured polo color');if(cta)cta.before(price,swatches);
  fetch('./data/apparel-catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(data=>{const products=(data.products||[]).filter(p=>p.collection==='men'&&p.mark==='Falcon'&&p.name==='Falcon Performance Polo'&&typeof p.image==='string'&&p.image.startsWith('/images/'));for(const category of categories?.querySelectorAll('[data-shop-landing-category]')||[]){const count=(data.products||[]).filter(p=>p.collection===category.dataset.shopLandingCategory).length;const copy=q('.gg-collection-copy',category);if(copy&&count){const label=q('small',copy)||el('small');label.textContent=count+' ITEMS';if(!label.parentElement)copy.append(label);}}if(!products.length)return;let featured;const quickAdd=button('gg415-quick-add','Choose size →',()=>{if(featured&&window.gallaspyShopCatalog?.open(featured.slug)){landing.hidden=true;$('nativeShopCatalog').hidden=false;$('nativeShopDetail')?.scrollIntoView({block:'start'});$('nativeShopSize')?.focus({preventScroll:true});}});cta?.before(quickAdd);quickAdd.classList.add('gg-v532-primary-buy');const select=p=>{featured=p;if(image){const url=poloImages[p.color]?'./assets/gallaspy-events/'+poloImages[p.color]:'https://thegallaspy.com'+p.image;const preloader=new Image();preloader.onload=()=>{if(featured!==p)return;image.src=url;image.alt=p.name+' · '+p.color;if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&image.animate){image.getAnimations?.().forEach(a=>a.cancel());image.animate([{opacity:.35},{opacity:1}],{duration:240,easing:'ease-out'});}};preloader.onerror=()=>{if(featured===p){image.alt=p.name+' · '+p.color+' — image unavailable';image.src='https://thegallaspy.com'+p.image;}};preloader.src=url;}if(heading)heading.textContent=p.name;price.textContent=p.price+' · '+p.color;quickAdd.textContent=(p.sizes?.length?'Choose size':'View product')+' →';quickAdd.setAttribute('aria-label',quickAdd.textContent+' '+p.name+' in '+p.color);for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.dataset.color===p.color));};for(const p of products.filter((p,i,all)=>all.findIndex(item=>item.color===p.color)===i)){const b=button('gg41-swatch','',()=>{lightImpact();select(p);});b.dataset.color=p.color;b.setAttribute('aria-label',p.color);b.style.setProperty('--swatch',({'Navy':'#0b1221','Forest Green':'#185a37','White':'#fff'})[p.color]||'#aaa');swatches.append(b);}select(products.find(p=>p.color==='Navy')||products[0]);}).catch(()=>{swatches.hidden=true;price.hidden=true;});
 }
 const bagButton=$('nativeShopViewBag'),bagCount=$('nativeShopBagCount');if(bagButton&&bagCount){const updateBagLabel=()=>{const count=Number(bagCount.textContent);bagButton.setAttribute('aria-label','Shopping bag, '+(Number.isFinite(count)?count:0)+' items');};new MutationObserver(updateBagLabel).observe(bagCount,{childList:true,subtree:true,characterData:true});updateBagLabel();}
 const settingsGlyphButton=$('myOpenSettings');if(settingsGlyphButton){settingsGlyphButton.replaceChildren();const glyph=document.createElementNS('http://www.w3.org/2000/svg','svg');glyph.setAttribute('viewBox','0 0 24 24');glyph.setAttribute('fill','none');glyph.setAttribute('stroke','currentColor');glyph.setAttribute('stroke-width','1.7');glyph.setAttribute('aria-hidden','true');glyph.innerHTML='<circle cx="12" cy="12" r="3"/><path d="M10 3h4l.8 3 2 .9 2.8-1.5 2 3.5-2.2 2.2v2l2.2 2.2-2 3.5-2.8-1.5-2 .9-.8 3h-4l-.8-3-2-.9-2.8 1.5-2-3.5 2.2-2.2v-2L2.4 8.9l2-3.5 2.8 1.5 2-.9z"/>';settingsGlyphButton.append(glyph);settingsGlyphButton.setAttribute('aria-label','Player settings');settingsGlyphButton.classList.add('gg-v529-settings');}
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

/* V5.29: local decorative assets, no changes to data or navigation. */
(() => {
'use strict';
const root='./assets/3d/';
function mount(target,file,kind,placement='prepend',fallback=null){
 if(!target)return;
 const existing=target.querySelector(':scope > [data-gg-art="'+kind+'"]');if(existing){if(existing.complete&&existing.naturalWidth){target.classList.add('gg-has-art-'+kind);if(fallback)fallback.hidden=true;}return;}
 const img=document.createElement('img');img.className='gg-art-v529 gg-art-'+kind;img.dataset.ggArt=kind;
 img.alt='';img.setAttribute('aria-hidden','true');img.decoding='async';img.hidden=true;
 img.addEventListener('load',()=>{img.hidden=false;target.classList.add('gg-has-art-'+kind);if(fallback)fallback.hidden=true;},{once:true});
 img.addEventListener('error',()=>{img.hidden=true;target.classList.remove('gg-has-art-'+kind);if(fallback)fallback.hidden=false;},{once:true});
 target[placement](img);img.src=root+file;
}
function decorate(){
 const screen=document.querySelector('#nativeAiCaddieScreen .caddie-screen')||document.getElementById('nativeAiCaddieScreen');
 if(screen&&!screen.querySelector('.gg-caddie-art-v529')){
  const hero=document.createElement('div');hero.className='gg-caddie-art-v529';
  screen.append(hero);
  mount(hero,'ai-caddie-hero.png','caddie');
 }
 const caddieTile=document.querySelector('.gg-caddie-tile-v531');
 mount(caddieTile,'ai-caddie-hero.png','caddie-tile');
 const bagTile=document.querySelector('.gg-state-bag');
 mount(bagTile,'my-bag-clubs.png','tile', 'prepend',bagTile?.querySelector('.gg-bag-symbol-v528'));
 const files={bag:'my-bag-clubs.png',passport:'golf-passport-crest.png',practice:'practice-launch-monitor.png',flight:'flight-log-trophy.png'};
 for(const [key,file] of Object.entries(files)){
  const tile=document.querySelector('#myDashboardNavigation [data-gg414-tile="'+key+'"]');mount(tile,file,key==='flight'?'flight-banner':'journey','prepend',tile?.querySelector('.gg-ref-tile > svg'));
 }
 for(const node of document.querySelectorAll('#nativeMyGallaspyScreen .gg-bag'))mount(node,files.bag,'header');
 mount(document.getElementById('myGolfPassport'),files.passport,'header');
 mount(document.querySelector('.gg18-range'),files.practice,'header');
 mount(document.querySelector('.gg24-flight'),files.flight,'flight-header');
 mount(document.querySelector('.gg24-banner'),files.flight,'flight-banner');
}
function start(){
 decorate();
 // Dynamic dialogs and late-created Journey tiles are mounted without modifying existing handlers.
 let queued=false;
 new MutationObserver(records=>{
  if(queued||!records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&!n.matches('[data-gg-art],.gg-caddie-art-v529'))))return;
  queued=true;requestAnimationFrame(()=>{queued=false;decorate();});
 }).observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

/* V5.30: additive surface effects; no navigation, storage or action mutations. */
(() => {
'use strict';
const assets=['./assets/falcon-G.png',...['ai-caddie-hero','my-bag-clubs','golf-passport-crest','practice-launch-monitor','flight-log-trophy','clubhouse-turf-tee','clubhouse-tee-ball','clubhouse-driver'].map(n=>'./assets/3d/'+n+'.png')];
const cache=[];
function preload(){
 for(const src of assets){const img=new Image();img.decoding='async';img.src=src;cache.push(img);if(img.decode)img.decode().catch(()=>{});}
}
const selector='#nativeContent :is(.gg41-bento>button,.gg414-tile,.gg415-swatch,.gg-major-row-v528,.gg-compact-register,.gg-compact-portal,.gg-state-round-lead,.gg-compact-host,.gg415-quick-add,.gg-polish-explore,.gg41-segments>button,.gg23-tabs>button,.gg412-key-action,.native-shop-bag-trigger,.native-shop-product),.tabbar button.tab';
const target=e=>e.target instanceof Element?e.target.closest(selector):null;
const active=new Map();
const clear=id=>{const b=active.get(id);if(b){b.classList.remove('gg-tactile-down');active.delete(id);}};
document.addEventListener('pointerdown',e=>{const b=target(e);if(!b||b.disabled||b.closest('[aria-disabled=true],.gg-strike-hero')||e.button!==0)return;clear(e.pointerId);active.set(e.pointerId,b);b.classList.add('gg-tactile-down');},{passive:true,capture:true});
for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,e=>clear(e.pointerId),true);
document.addEventListener('scroll',()=>{for(const id of active.keys())clear(id);},{passive:true,capture:true});
window.addEventListener('blur',()=>{for(const id of active.keys())clear(id);});
let last=0;
document.addEventListener('click',e=>{const b=target(e);if(!e.isTrusted||!b||b.disabled||b.closest('[aria-disabled=true],.gg-strike-hero')||window.performance.now()-last<100)return;last=window.performance.now();try{Promise.resolve(window.Capacitor?.Plugins?.Haptics?.impact({style:'LIGHT'})).catch(()=>{});}catch{}},{capture:true,passive:true});
function init(){
 preload();
 const coin=document.querySelector('.topbar .gg41-coin'),credential=document.getElementById('myPlayerIdentity');
 for(const node of [coin,credential])if(node&&!node.querySelector(':scope > .gg-metal-sheen-v530')){const sheen=document.createElement('span');sheen.className='gg-metal-sheen-v530';sheen.setAttribute('aria-hidden','true');node.append(sheen);}
 const sun=document.querySelector('#playScorecard .gg-round-mode');
 if(sun){const sync=()=>document.body.classList.toggle('gg-sunlight-v530',sun.getAttribute('aria-pressed')==='true');new MutationObserver(sync).observe(sun,{attributes:true,attributeFilter:['aria-pressed']});sync();}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
