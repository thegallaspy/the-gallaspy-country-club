(() => {
  'use strict';
  const screen=document.getElementById('nativeEventScreen'), home=document.getElementById('ggHomeCompete');
  if(!screen||screen.dataset.annuals)return;
  const inner=screen.querySelector('.gallaspy-hub-inner'), hero=screen.querySelector('.gallaspy-hub-hero'), tabs=screen.querySelector('.gallaspy-hub-tabs'), back=screen.querySelector('#gallaspyHubBack'), content=document.getElementById('nativeContent'), original=window.openGallaspyEventHub;
  if(!inner||!hero||!tabs||!back||typeof original!=='function')return;
  screen.dataset.annuals='true';
  const events=[
    ['overview','01 / CHAMPIONSHIP & FESTIVAL','The Gallaspy™','June 21, 2027 · Metro Atlanta','Championship I, summer festival, players and partners.','the-gallaspy-championship.png','championship'],
    ['cup','02 / TEAM MATCH PLAY','The Gallaspy Cup™','October 23, 2027','Team Crest vs. Team Falcon · 8 singles matches.','the-gallaspy-cup.png','cup'],
    ['gala','03 / END-OF-YEAR GALA','Night at the Nest™','December 11, 2027','Season celebration, recognition and community.','night-at-the-nest.png','gala']
  ];
  const directory=document.createElement('section');directory.className='gg315-directory';directory.hidden=true;
  directory.innerHTML='<header class="gg315-intro"><p>2027 / SIGNATURE EVENTS</p><h1 tabindex="-1">Club events.</h1><span>Three defining moments. One Gallaspy season.</span></header><div class="gg315-list"></div><button type="button" class="gg315-calendar">2027 Club Calendar →</button><p class="gg315-feedback" role="status"></p>';
  const list=directory.querySelector('.gg315-list');
  for(const [view,kicker,title,date,desc,asset,style] of events){
    const button=document.createElement('button');button.type='button';button.className='gg315-card';button.dataset.event=style;button.dataset.portal=view;
    button.innerHTML='<div class="gg315-card-top"><span>'+kicker+'</span><img src="./assets/gallaspy-events/'+asset+'" alt=""></div><strong>'+title+'</strong><span class="gg315-date">'+date+'</span><span class="gg315-desc">'+desc+'</span><span class="gg315-open">Explore event <b aria-hidden="true">→</b></span>';
    button.addEventListener('click',()=>openPortal(view));list.append(button);
  }
  back.after(directory);
  directory.querySelector('.gg315-calendar').addEventListener('click',()=>{if(!navigator.onLine){directory.querySelector('.gg315-feedback').textContent='Connect to the internet to view the club calendar.';return;}window.openClubRoute?.('/calendar');});
  const panels=[...screen.querySelectorAll('[data-gallaspy-hub-panel]')];
  const selected=()=>tabs.querySelector('[aria-pressed=true]')?.dataset.gallaspyHubView||'overview';
  const reset=()=>{if(content){content.scrollTop=0;requestAnimationFrame(()=>{content.scrollTop=0;});}};
  function paint(view){directory.hidden=true;hero.hidden=false;const kind=view==='cup'?'cup':view==='gala'?'gala':'championship';screen.dataset.portal=kind;tabs.hidden=kind!=='championship';for(const tab of tabs.querySelectorAll('[data-gallaspy-hub-view]'))tab.hidden=['cup','gala'].includes(tab.dataset.gallaspyHubView);back.textContent=typeof window.gallaspyScheduleEventReturn==='function'?'← Back to Club Majors':'← All club events';if(kind==='gala')screen.querySelector('#gallaspyHubTitle').textContent='NIGHT AT THE NEST™';}
  function openPortal(view){
    original(view);
    paint(view);
    reset();
    if(typeof window.gallaspyScheduleEventReturn==='function'){
      requestAnimationFrame(()=>{
        if(screen.hidden||typeof window.gallaspyScheduleEventReturn!=='function')return;
        for(const tab of document.querySelectorAll('.tabbar .tab')){
          const active=tab.classList.contains('gg-schedule-tab');
          tab.classList.toggle('active',active);
          if(active)tab.setAttribute('aria-current','page');
          else tab.removeAttribute('aria-current');
        }
      });
    }
  }
  function openDirectory(){screen.dataset.portal='directory';hero.hidden=true;tabs.hidden=true;panels.forEach(p=>p.hidden=true);directory.hidden=false;back.textContent='← Back to Clubhouse';window.showNativeScreen('events');directory.querySelector('h1').focus({preventScroll:true});reset();}
  window.openGallaspyEventHub=(view)=>view==='annuals'?openDirectory():openPortal(view||'overview');
  screen.addEventListener('click',e=>{const button=e.target.closest('button');if(!button)return;if(button===back){e.preventDefault();e.stopImmediatePropagation();if(typeof window.gallaspyScheduleEventReturn==='function'){const restore=window.gallaspyScheduleEventReturn;window.gallaspyScheduleEventReturn=null;restore();}else if(screen.dataset.portal==='directory')window.showNativeScreen('home');else openDirectory();return;}if(button.dataset.gallaspyHubView){e.preventDefault();e.stopImmediatePropagation();openPortal(button.dataset.gallaspyHubView);}},true);
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.closest('#ggHomeCompete')&&/explore all club (events|annuals)|view club events/i.test(b.textContent)){e.preventDefault();e.stopImmediatePropagation();openDirectory();}else if(!screen.contains(b)&&b.dataset.gallaspyHubView){e.preventDefault();e.stopImmediatePropagation();openPortal(b.dataset.gallaspyHubView);}},true);
  for(const b of home?.querySelectorAll('button')||[])if(/explore all club events/i.test(b.textContent))b.textContent='View club events →';
  const overview=panels.find(p=>p.dataset.gallaspyHubPanel==='overview');
  overview?.querySelector('[data-gallaspy-hub-view=cup]')?.remove();
  overview?.querySelector('.gallaspy-hub-card-logo')?.remove();
  // Keep the existing save/export and competition actions. Collapse preview-only placeholder rows.
  const cup=panels.find(p=>p.dataset.gallaspyHubPanel==='cup');
  const pending=cup?.querySelector('.gg22-board .gg22-list');if(pending&&[...pending.children].every(r=>r.textContent.includes('Pairing pending')))pending.hidden=true;
  for(const b of screen.querySelectorAll('.gg22-actions button'))if(b.textContent==='Save calendar date')b.textContent='Add to calendar';
  new MutationObserver(()=>{
    if(screen.hidden)window.gallaspyScheduleEventReturn=null;
  }).observe(screen,{attributes:true,attributeFilter:['hidden']});
  paint(selected());
})();
