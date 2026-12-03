(() => {
  'use strict';
  const $=id=>document.getElementById(id), play=$('nativePlayScreen');
  const nav=play?.querySelector('.play-dashboard-nav'),heading=play?.querySelector('.play-heading'),back=play?.querySelector('.gallaspy-play-back');
  const scheduleTab=document.querySelector('.tabbar .gg-schedule-tab'),playTab=document.querySelector('.tabbar [data-route="/play"]');
  if(!play||!nav||!heading||!back||!scheduleTab||!playTab||$('ggScheduleHub'))return;
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const coordination=['playFoursomes','playGolfCalendar','playClubRounds'].map($).filter(Boolean);
  const hub=make('section','gg-schedule-hub');hub.id='ggScheduleHub';hub.hidden=true;hub.setAttribute('aria-labelledby','ggScheduleTitle');
  const head=make('header','gg-schedule-heading');const title=make('h2','','SCHEDULE');title.id='ggScheduleTitle';head.append(make('p','gg-schedule-kicker','THE GALLASPY / GOLF COORDINATION'),title,make('p','','Make your next round happen.'));hub.append(head);
  const entries=[['host','Host a round','+200 Club Points for approved hosting after verified completion','playFoursomes','foursomeHost','plus'],['find','Find a round','Discover open groups and golf partners','playFoursomes','foursomeFind','search'],['invites','Your rounds','Hosting, confirmed rounds, invitations and requests','playFoursomes','foursomeMine','mail'],['partners','Golf Partners','Find golfers and open groups','playFoursomes','foursomeFind','people'],['calendar','Upcoming rounds','See your confirmed rounds','playGolfCalendar','','calendar'],['club','Gallaspy Rounds','Official club-organized golf','playClubRounds','','flag']];
  const paths={plus:['M12 5v14M5 12h14','M3 3h18v18H3z'],search:['M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14z','m15 15 6 6'],mail:['M3 5h18v14H3z','m3 6 9 7 9-7'],people:['M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z','M2 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 5 5v2'],calendar:['M3 5h18v16H3z','M7 3v5m10-5v5M3 11h18M7 15h3m4 0h3'],flag:['M5 21V3m0 1 15 2-15 7']};
  function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');for(const d of paths[name]){const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',d);svg.append(p);}return svg;}
  let mode='play';
  const setTab=(tab,active)=>{tab.classList.toggle('active',active);if(active)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');};
  const sync=()=>{const visible=!play.hidden;const feature=coordination.find(el=>!el.hidden);if(visible&&feature)mode='schedule';else if(visible&&!nav.hidden&&mode!=='schedule')mode='play';else if(visible&&nav.hidden&&!feature)mode='play';const schedule=visible&&mode==='schedule';play.classList.toggle('gg-schedule-mode',schedule);hub.hidden=!schedule||Boolean(feature)||nav.hidden;if(visible){setTab(scheduleTab,schedule);setTab(playTab,!schedule);}else setTab(scheduleTab,false);back.setAttribute('aria-label',schedule?'Back to Schedule':'Back to Play');};
  const open=(target,sub)=>{mode='schedule';if(window.openGallaspyPlayFeature?.(target)){if(sub)$(sub)?.click();sync();requestAnimationFrame(()=>{$('nativeContent')?.scrollTo({top:0,behavior:'auto'});});}};
  const list=make('div','gg-schedule-list');for(const [key,label,detail,target,sub,symbol] of entries){const b=make('button','gg-schedule-entry');b.type='button';b.dataset.ggScheduleAction=key;const col=make('span','gg-schedule-copy');col.append(make('strong','',label),make('small','',detail));b.append(icon(symbol),col,make('span','gg-schedule-arrow','↗'));b.addEventListener('click',()=>open(target,sub));list.append(b);}hub.append(list);
  // Retain shortcut nodes and their handlers for other screens; the hub exposes three primary actions.
  for(const key of ['calendar','partners']){const shortcut=list.querySelector('[data-gg-schedule-action='+key+']');if(shortcut)shortcut.classList.add('gg-secondary-schedule-shortcut');}
  hub.append(make('p','gg-schedule-note','Coordinate golf rounds and invitations. Tee times and green fees remain arranged with the course; this is not a tee-time booking service.'));
  nav.before(hub);
  const choose=(next,event)=>{event.preventDefault();event.stopImmediatePropagation();mode=next;window.showNativeScreen?.('play');back.click();sync();document.getElementById('nativeContent')?.scrollTo({top:0,behavior:'auto'});};
  scheduleTab.addEventListener('click',event=>choose('schedule',event),true);playTab.addEventListener('click',event=>choose('play',event),true);
  back.addEventListener('click',()=>sync());
  const observer=new MutationObserver(sync);for(const el of [play,nav,...coordination])observer.observe(el,{attributes:true,attributeFilter:['hidden']});
  heading.querySelector('h2').textContent='PLAY';heading.querySelector('.intro-label').textContent='THE GALLASPY / PERFORMANCE';heading.querySelector('p:last-child').textContent='Tools for your game, from the first tee to the final score.';
  const score=nav.querySelector('[data-play-target="playScorecardLaunch"]');if(score){score.querySelector('span:not(.ng4-icon)').textContent='Start or continue round';score.querySelector('small').textContent='Open your personal scorecard';nav.prepend(score);}
  sync();
})();
