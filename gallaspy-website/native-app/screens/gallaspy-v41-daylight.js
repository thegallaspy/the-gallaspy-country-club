/* V4.1 interactive daylight dashboard. Existing handlers own navigation, checkout and access. */
(() => {
'use strict';
const $=id=>document.getElementById(id), q=(s,r=document)=>r?.querySelector(s);
const el=(tag,cls,copy)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(copy)n.textContent=copy;return n;};
const button=(cls,copy,fn)=>{const n=el('button',cls,copy);n.type='button';n.addEventListener('click',fn);return n;};
const openEvent=view=>window.openGallaspyEventHub?.(view);
function init(){
 if(document.body.dataset.gg41)return;document.body.dataset.gg41='true';
 const home=$('nativeHomeScreen'), nav=q('#nativePlayScreen .play-dashboard-nav'), hub=$('ggScheduleHub'), shop=$('nativeShopScreen');
 const hero=q('.gg4-editorial-hero',home);
 const teeArt=()=>{
  const turf=el('div','gg41-turf gg43-tee-art');turf.setAttribute('aria-hidden','true');
  const scene=el('img','gg43-tee-scene');scene.src='./assets/gallaspy-tee-platform.svg';scene.alt='';
  const mark=el('img','gg43-tee-mark');mark.src='./assets/falcon-G.png';mark.alt='';
  turf.append(scene,mark);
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
 if(hero){
  const tee=el('section','gg41-tee');tee.setAttribute('aria-label','Tee off');
  tee.append(teeArt());
  const track=el('div','gg41-track'), slider=el('input','gg41-slider');slider.type='range';slider.min='0';slider.max='100';slider.value='0';slider.setAttribute('aria-label','Slide golf ball to tee off');track.append(el('span','','Slide golf ball to tee off'),slider);
  let launched=false;const launch=()=>{if(launched)return;launched=true;slider.value='0';try{if(typeof window.gallaspyJourney?.start==='function')window.gallaspyJourney.start(null);else window.openGallaspyPlayFeature?.('playScorecardLaunch');}finally{setTimeout(()=>{launched=false;},500);}};
  slider.addEventListener('change',()=>{if(Number(slider.value)>=95)launch();else slider.value='0';});
  tee.append(track,button('gg41-tee-access','Open scorecard',launch));hero.after(tee);slider.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();launch();}});
  const copy=q('.gd-pulse-copy',hero)||hero;
  const edition=q('.gg4-edition',hero);if(edition)edition.textContent='Clubhouse';
  const heading=q('h1',copy);
  if(heading){heading.classList.add('gg42-welcome');heading.replaceChildren(el('span','','Welcome to'),el('span','','The Gallaspy'));}
  const brand=el('p','gg42-mantra','Golf · Community · Competition');copy.append(brand);
  const arrows=el('span','gg42-slide-arrows','›››');arrows.setAttribute('aria-hidden','true');track.prepend(arrows);
  const segments=q('.gg23-tabs',home);
  if(segments)tee.after(segments);
  const round=q('[aria-labelledby="homeRoundsTitle"]',home);
  if(round){
   round.classList.add('gg413-featured-round');
   const roundCard=q('.home-club-card',round);
   roundCard?.prepend(el('p','gg413-eyebrow','Next round'));
   const openRounds=q('.home-club-card [data-home-play]',round);
   if(openRounds){openRounds.textContent='→';openRounds.setAttribute('aria-label','View Gallaspy rounds');}
   const personal=q('.gg301-next-round',home);
   if(personal)round.before(personal);
  }
  const community=q('.home-community-section',home), competition=$('ggHomeCompete');
  if(community&&competition)competition.after(community);
  const event=q('.ng3-championship',home);
  if(event){
   const headline=q('.ng3-championship-copy h2',event), subtitle=q('.ng3-championship-copy p',event);
   if(headline&&subtitle){headline.textContent=subtitle.textContent;subtitle.remove();}
   q('.ng3-championship-copy',event)?.prepend(el('p','gg413-event-brand','The Gallaspy™'));
  }
 }
 const pill=q('.gg301-member-pill');if(pill){pill.classList.add('gg41-coin');const lid=el('span','gg41-coin-lid'),mark=el('img');mark.src='./assets/falcon-G.png';mark.alt='';lid.append(mark);lid.setAttribute('aria-hidden','true');pill.prepend(lid);}
 if(nav){
  const score=q('[data-play-target=playScorecardLaunch]',nav), caddie=q('[data-play-caddie]',nav),tracer=q('[data-play-target=playShotTracer]',nav),weather=q('.ng2-weather-launch',nav),prefs=q('.gg4-play-preferences',nav);
  const strip=el('div','gg41-conditions');if(weather)strip.append(weather);if(prefs)strip.append(prefs);nav.prepend(strip);
  const grid=el('div','gg41-bento');strip.after(grid);
  const gps=button('gg41-gps','',()=>window.gallaspyJourney?.start(null));const green=el('img','gg43-green-art');green.src='./assets/gallaspy-green-preview.svg';green.alt='';gps.append(el('strong','','Course preview'),green,el('small','','Open scorecard · manual yardages'));grid.append(gps);
  for(const [b,kind] of [[caddie,'radar'],[score,'score'],[tracer,'arc']])if(b){if(kind==='score'){b.classList.add('gg41-score-tile');grid.append(b);continue;}b.classList.add('gg41-tech');const graphic=kind==='arc'?el('img','gg43-flight-art'):el('i','gg41-radar');if(kind==='arc'){graphic.src='./assets/gallaspy-flight-preview.svg';graphic.alt='';}graphic.setAttribute('aria-hidden','true');b.prepend(graphic);if(kind==='arc')b.append(el('small','gg43-preview-label','Illustrative flight path'));grid.append(b);}
  const carry=el('section','gg41-carry');const carryHeader=el('header','gg413-carry-heading');
  const range=q('.gg18-range',nav);
  carryHeader.append(el('h3','','Club gapping'));
  if(range)carryHeader.append(button('gg413-carry-action','Set club distances →',()=>range.click()));
  carry.append(carryHeader);const rail=el('div','gg41-carry-rail');rail.tabIndex=0;rail.setAttribute('aria-label','Saved club carry distances');carry.append(rail);grid.after(carry);
  function renderCarry(){const bag=window.gallaspyCarry?.bag?.()||{};rail.replaceChildren();const hasCarry=Object.values(bag).some(Number.isFinite);rail.hidden=!hasCarry;const action=q('.gg413-carry-action',carryHeader);if(action)action.textContent=hasCarry?'View gapping →':'Set club distances →';if(!hasCarry)return;for(const club of ['DR','3W','5I','6I','7I','8I','9I','PW','56°','PT']){const card=el('div','gg41-club');card.append(el('small','',club),el('strong','gg41-mono',Number.isFinite(bag[club])?bag[club]+' yd':'—'),el('span','',Number.isFinite(bag[club])?'Saved carry':'Not set'));rail.append(card);}}
  renderCarry();window.addEventListener('gallaspy:practice-changed',renderCarry);window.addEventListener('gallaspy:auth-changed',renderCarry);
 }
 if(hub){
  const daily=q('.gg-schedule-list',hub), next=q('.gg319-next',hub), heading=q('.gg-schedule-heading',hub), upcoming=q('.gg-schedule-upcoming',hub);
  if(daily&&heading){
   const tabs=el('div','gg41-segments'),majors=el('section','gg41-majors');majors.setAttribute('aria-label','The Gallaspy Majors');
   let mode='daily';const choose=v=>{mode=v;courseArt.hidden=v!=='daily';daily.hidden=v!=='daily';if(upcoming)upcoming.classList.toggle('gg41-schedule-suppressed',v==='majors');d.setAttribute('aria-pressed',String(v==='daily'));m.setAttribute('aria-pressed',String(v==='majors'));if(next&&v==='majors')next.classList.add('gg41-schedule-suppressed');else next?.classList.remove('gg41-schedule-suppressed');};
   const courseArt=teeArt();courseArt.classList.add('gg413-schedule-turf');
   const tickets=el('section','gg412-tickets');tickets.append(el('h3','','Upcoming club rounds'));const ticketList=el('div','gg412-ticket-list');tickets.append(ticketList);
   const host=q('[data-gg-schedule-action=host]',daily);if(host){const copy=q('.gg-schedule-copy',host);if(copy){copy.replaceChildren(el('strong','','+ Host a Round (+200 PTS)'));host.setAttribute('aria-label','Host a round. Earn 200 points after approved verified completion.');}host.before(tickets);host.after(el('small','gg412-host-note','Points awarded after approved, verified completion.'));}
   let loading=false;async function loadTickets(){if(loading)return;loading=true;ticketList.replaceChildren(el('p','','Loading rounds…'));try{const response=await fetch('https://thegallaspy.com/api/mobile/rounds',{cache:'no-store'});if(!response.ok)throw Error('rounds');const payload=await response.json();if(payload.success!==true||!Array.isArray(payload.rounds))throw Error('rounds');ticketList.replaceChildren();for(const round of payload.rounds.filter(r=>r&&typeof window.gallaspyIsArchivedRound==='function'&&!window.gallaspyIsArchivedRound(r))){const ticket=el('article','gg412-ticket'),date=el('div','gg412-date',round.dateLabel||round.date||'Date TBD'),info=el('div','gg412-ticket-copy');info.append(el('h4','',round.name||'Gallaspy Round'));if(round.venue?.name)info.append(el('small','',round.venue.name));ticket.append(date,info);const href=round.registrationHref;if(['REGISTRATION_OPEN','WAITLIST'].includes(round.status)&&typeof href==='string'&&href.startsWith('/')&&!href.startsWith('//'))ticket.append(button('gg412-register',round.status==='WAITLIST'?'Join waitlist →':'Register →',()=>window.openClubRoute(href)));else ticket.append(el('small','gg412-register-state',String(round.status||'Details pending').replaceAll('_',' ')));ticketList.append(ticket);}if(!ticketList.children.length)ticketList.append(el('p','','No upcoming club rounds listed.'));}catch{ticketList.replaceChildren(el('p','','Unable to load rounds.'),button('gg412-retry','Retry',loadTickets));}finally{loading=false;}}
   new MutationObserver(()=>{if(!hub.hidden&&!daily.hidden)loadTickets();}).observe(hub,{attributes:true,attributeFilter:['hidden']});if(!hub.hidden)loadTickets();
   const d=button('','Daily rounds',()=>choose('daily')),m=button('','Majors',()=>choose('majors'));tabs.append(d,m);const majorsTitle=el('h3','gg413-eyebrow','The Gallaspy Majors');
   heading.after(tabs,courseArt);daily.after(majorsTitle,majors);
   for(const [view,name,date,asset] of [['overview','Championship I','June 21, 2027 · Metro Atlanta','the-gallaspy-championship.png'],['cup','The Gallaspy Cup','October 23, 2027','the-gallaspy-cup.png'],['gala','Night at the Nest','December 11, 2027','night-at-the-nest.png']]){
    const card=el('article','gg41-major'),front=el('div','gg41-major-front'),back=el('div','gg41-major-back');back.hidden=true;card.dataset.event=view;
    const img=el('img');img.src='./assets/gallaspy-events/'+asset;img.alt='';front.append(img,el('h3','',name),el('p','gg41-mono',date),button('gg41-primary','Explore event →',()=>openEvent(view)));
    const flip=button('gg41-flip','Event information ↻',()=>{const showing=back.hidden;front.hidden=showing;back.hidden=!showing;flip.setAttribute('aria-expanded',String(showing));flip.textContent=showing?'Return to event ↻':'Event information ↻';card.classList.toggle('gg41-flipped',showing);});flip.setAttribute('aria-expanded','false');
    back.append(el('h3','','Event information'));
    if(view==='overview'){for(const term of ['sponsor','vendor','visitor']){const original=[...($('ggHomeCompete')?.querySelectorAll('button')||[])].find(b=>b.textContent.toLowerCase().includes(term));if(original)back.append(button('gg41-info-link',original.textContent,()=>original.click()));}}
    else back.append(el('p','','Explore official event details for participation and guest information.'),button('gg41-info-link','View official event →',()=>openEvent(view)));
    card.append(front,back,flip);front.classList.add('gg412-tappable');front.addEventListener('click',e=>{if(!e.target.closest('button,a'))openEvent(view);});majors.append(card);
   }choose(mode);
  }
 }
 const editorial=q('.shop-editorial',shop);if(editorial){
  const landing=$('nativeShopLanding'),categories=q('.shop-landing-categories',landing),label=categories?.previousElementSibling;
  if(landing&&categories){landing.prepend(editorial);if(label?.matches('.intro-label'))editorial.after(label);}
  const mast=el('div','gg42-shop-mast');mast.append(el('p','','The Gallaspy Collection'),el('h2','','The Pro Shop.'),el('span','','Performance apparel. On and off the course.'));editorial.before(mast);

  const image=q('img',editorial),heading=q('h3',editorial),cta=q('button[data-shop-landing-category]',editorial);
  const localPolo='./assets/gallaspy-events/navy-falcon-mens-polo.png';
  if(image)image.src=localPolo;
  const swatches=el('div','gg41-swatches'),price=el('p','gg41-mono gg41-price');swatches.setAttribute('role','group');swatches.setAttribute('aria-label','Featured polo color');if(cta)cta.before(price,swatches);
  fetch('./data/apparel-catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(data=>{const products=(data.products||[]).filter(p=>p.collection==='men'&&p.mark==='Falcon'&&p.name==='Falcon Performance Polo'&&typeof p.image==='string'&&p.image.startsWith('/images/'));if(!products.length)return;const select=p=>{if(image){image.src=p.color==='Navy'?localPolo:'https://thegallaspy.com'+p.image;image.alt=p.name+' · '+p.color;}if(heading)heading.textContent=p.name;price.textContent=p.price+' · '+p.color;for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.dataset.color===p.color));};for(const p of products){const b=button('gg41-swatch','',()=>select(p));b.dataset.color=p.color;b.setAttribute('aria-label',p.color);b.style.setProperty('--swatch',({'Navy':'#0b1221','Forest Green':'#185a37','White':'#fff'})[p.color]||'#aaa');swatches.append(b);}select(products.find(p=>p.color==='Navy')||products[0]);}).catch(()=>{swatches.hidden=true;price.hidden=true;});
 }
 const keys=[...(shop?.querySelectorAll('.native-shop-member-entry,.gg331-society-access')||[])];
 if(keys.length===2&&keys[0].parentElement===keys[1].parentElement){
  const lockerRow=el('section','gg413-lockers');lockerRow.setAttribute('aria-label','Club collections');
  keys[0].before(lockerRow);lockerRow.append(...keys);
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const reset=key=>{key.style.removeProperty('--tilt-x');key.style.removeProperty('--tilt-y');};
 const tilt=(key,x,y)=>{if(reduced.matches)return;key.style.setProperty('--tilt-x',Math.max(-8,Math.min(8,x))+'deg');key.style.setProperty('--tilt-y',Math.max(-8,Math.min(8,y))+'deg');};
 for(const key of keys){
  key.classList.add('gg41-keycard');key.addEventListener('click',e=>{if(e.target.closest('button,a,input,select,textarea'))return;const action=q('[data-shop-exclusive]',key);if(action&&!action.disabled)action.click();});
  key.addEventListener('pointermove',e=>{if(e.pointerType==='touch'&&e.buttons===0)return;const r=key.getBoundingClientRect();if(r.width&&r.height)tilt(key,((e.clientY-r.top)/r.height-.5)*-12,((e.clientX-r.left)/r.width-.5)*12);});
  for(const type of ['pointerleave','pointerup','pointercancel','focusout'])key.addEventListener(type,()=>reset(key));
 }

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
