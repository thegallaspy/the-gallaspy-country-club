/* V2.23 — reuse authenticated Community and public-profile routes. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id),q=(s,r=document)=>r?.querySelector(s);
  const home=$('nativeHomeScreen'),feed=$('nativeCommunityScreen'),timeline=$('communityTimelineView');
  if(!home||!feed||!timeline||home.dataset.gg23)return;
  home.dataset.gg23='true';
  const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);return b;};
  const openHome=()=>{window.showNativeScreen?.('home');q('[data-ng2-tab=today]',home)?.click();};
  const openFeed=()=>{window.showNativeScreen?.('community');const back=$('communityPublicProfileBack');if(back&&!back.closest('[hidden]'))back.click();};
  const tabs=q('.ng2-segments',home);
  if(tabs){
    tabs.classList.add('gg23-tabs');tabs.setAttribute('aria-label','Clubhouse navigation');
    const overview=q('[data-ng2-tab=today]',tabs);
    if(overview){overview.textContent='CLUBHOUSE';overview.setAttribute('aria-current','page');}
    for(const name of ['tools','club']){const old=q('[data-ng2-tab='+name+']',tabs);if(old)old.hidden=true;}
    tabs.append(button('FEED',openFeed));overview?.click();
  }
  const bar=document.createElement('nav');bar.className='gg23-tabs';bar.setAttribute('aria-label','Clubhouse navigation');
  const active=button('FEED',()=>{});active.setAttribute('aria-current','page');bar.append(button('CLUBHOUSE',openHome),active);timeline.prepend(bar);
  const title=q('.community-title',timeline);if(title)title.textContent='FEED';
  const heading=q('.community-feed-heading',timeline);if(heading)heading.textContent='Around the Club';
  const search=$('communityGolferSearch'),query=$('communityGolferQuery'),old=search?.closest('details');
  if(old){const panel=document.createElement('section');panel.className='gg23-discover';panel.setAttribute('aria-label','Find golfers');const label=document.createElement('h3');label.textContent='Find golfers';panel.append(label,search,$('communityGolferStatus'),$('communityGolferResults'));old.remove();
    const anchor=q('.gg-community-kicker',timeline)||q('.community-header',timeline)||bar;anchor.after(panel);
    query.placeholder='Search by @username';query.setAttribute('autocapitalize','none');query.setAttribute('spellcheck','false');
  }
  const partner=q('#ggScheduleHub [data-gg-schedule-action=partners]');
  if(partner){const detail=q('small',partner);if(detail)detail.textContent='Search golfer profiles';partner.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();openFeed();requestAnimationFrame(()=>query?.scrollIntoView({block:'center'}));},true);}
  const schedule=q('#ggScheduleHub .gg-schedule-list'),host=q('[data-gg-schedule-action=host]',schedule);if(host)schedule.prepend(host);
  const compete=$('ggHomeCompete');if(compete){const link=[...compete.querySelectorAll('button')].find(b=>b.textContent.trim()==='Explore all club events →');if(link){link.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();window.openGallaspyEventHub?.('overview');},true);}}
  const gather=$('ggHomeGather');if(gather)gather.hidden=true;
  const golf=$('myRecentRounds')?.closest('.my-panel'),passport=$('myGolfPassport'),overview=$('myGolfPerformance');
  if(golf&&passport&&overview){
    const profile=$('nativeMyGallaspyScreen');const bag=q('.gg-bag',profile),wear=q('.gg18-wear',profile),tags=q('.gg18-passport',profile);
    const extras=[...profile.querySelectorAll('.gg19-panel')];const practice=extras.find(x=>q('h3',x)?.textContent==='Measured practice history'),notebook=extras.find(x=>q('h3',x)?.textContent==='Course notebook');
    for(const node of [bag,practice,wear])if(node){golf.append(node);node.hidden=false;}
    for(const node of [tags,notebook])if(node){passport.append(node);node.hidden=false;}
  }
})();
