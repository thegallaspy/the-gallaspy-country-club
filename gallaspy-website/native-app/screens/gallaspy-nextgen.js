(() => {
  'use strict';
  const home=document.getElementById('nativeHomeScreen');
  const kicker=home?.querySelector('.gallaspy-event-kicker');
  if(kicker){kicker.textContent='CLUB ANNUALS';kicker.parentElement.setAttribute('aria-label','Club Annuals');}
  const snapshot=home?.querySelector('.home-snapshot');
  const annuals=home?.querySelector('.gallaspy-event-entry');
  if(snapshot && annuals) annuals.before(snapshot);
  const composer=document.querySelector('#nativeCommunityScreen .community-composer');
  if(composer){
    const toggle=document.createElement('button');
    toggle.type='button';toggle.className='ng-compose-toggle';toggle.textContent='Share your game  +';
    composer.id='ngCommunityComposer';toggle.setAttribute('aria-controls',composer.id);toggle.setAttribute('aria-expanded','false');
    composer.before(toggle);composer.hidden=true;
    toggle.addEventListener('click',()=>{
      composer.hidden=!composer.hidden;toggle.setAttribute('aria-expanded',String(!composer.hidden));
      toggle.textContent=composer.hidden?'Share your game  +':'Close composer  −';
      if(!composer.hidden)document.getElementById('communityPostBody')?.focus();
    });
  }
  const shop=document.querySelector('#nativeShopScreen .shop-editorial img');
  if(shop)shop.src='./assets/gallaspy-events/navy-falcon-mens-polo.png';
  const tools=home?.querySelectorAll('.course-home-tile');
  tools?.forEach(tile=>{
    if(tile.querySelector('.course-home-tile-icon'))return;
    const icon=document.createElement('span');icon.className='course-home-tile-icon';icon.setAttribute('aria-hidden','true');
    icon.innerHTML=tile.dataset.homePlay==='playShotTracer'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 20C8 3 15 3 21 14M17 14h4v-4"/><circle cx="3" cy="20" r="1"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/></svg>';
    tile.prepend(icon);
  });
  document.querySelectorAll('.gallaspy-event-entry img').forEach(img=>{
    const fallback=()=>{img.hidden=true;};img.addEventListener('error',fallback);if(img.complete&&!img.naturalWidth)fallback();
  });
  // Keep the original interactive elements and their listeners; change the screen architecture.
  const make=(tag,cls,txt)=>{const e=document.createElement(tag);e.className=cls;if(txt)e.textContent=txt;return e;};
  const main=document.getElementById('nativeContent');
  const homeRoot=home?.querySelector('.course-home');
  if(homeRoot){
    const sections=[['today','Today',['.course-home-heading','.course-home-feature','.home-community-section','.home-snapshot']],['tools','Golf tools',['.course-home-label','.course-home-grid']],['club','Club life',['.gallaspy-event-entry','[aria-labelledby="homeRoundsTitle"]','.course-home-profile']]];
    const nav=make('nav','ng2-segments');nav.setAttribute('aria-label','Home sections');
    const panels=[];
    for(const [key,label,selectors] of sections){
      const panel=make('section','ng2-home-panel');panel.dataset.ng2Page=key;
      for(const sel of selectors){const el=homeRoot.querySelector(sel);if(el)panel.append(el);}
      const button=make('button','',label);button.type='button';button.dataset.ng2Tab=key;nav.append(button);panels.push(panel);
    }
    homeRoot.prepend(nav,...panels);
    function select(key){panels.forEach(p=>p.hidden=p.dataset.ng2Page!==key);nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ng2Tab===key)));if(main)main.scrollTop=0;}
    nav.addEventListener('click',e=>{const b=e.target.closest('[data-ng2-tab]');if(b)select(b.dataset.ng2Tab);});select('today');
    const latest=homeRoot.querySelector('[aria-labelledby="homeRoundsTitle"]');const today=panels[0];if(latest)today.append(latest);
    homeRoot.querySelector('.clubhouse-daily-links')?.remove();
    homeRoot.querySelector('[aria-labelledby="homeRewardsTitle"]')?.remove();
    const daily=make('button','ng3-daily-weather');daily.type='button';
    daily.innerHTML='<span class="ng3-day"><small>TODAY</small><strong></strong><span class="ng3-weather-location"></span></span><span class="ng3-weather-reading"><span class="ng3-weather-icon" aria-hidden="true">—</span><strong class="ng3-temp">—</strong><small class="ng3-condition">Loading forecast…</small><small>Hourly forecast →</small></span>';
    today.prepend(daily);
    const updateDate=()=>{daily.querySelector('.ng3-day strong').textContent=new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date());};
    const updateWeather=()=>{const read=id=>document.getElementById(id)?.textContent.trim()||'—';const c=read('weatherConditions');daily.querySelector('.ng3-weather-location').textContent=read('weatherLocation');daily.querySelector('.ng3-temp').textContent=read('weatherTemperature');daily.querySelector('.ng3-condition').textContent=c;daily.querySelector('.ng3-weather-icon').textContent=/thunder/i.test(c)?'ϟ':/rain|shower|drizzle/i.test(c)?'☂':/snow/i.test(c)?'❄':/partly/i.test(c)?'⛅':/cloud|overcast|fog/i.test(c)?'☁':/sun|clear/i.test(c)?'☀':'—';};
    ['weatherLocation','weatherTemperature','weatherConditions'].forEach(id=>{const node=document.getElementById(id);if(node)new MutationObserver(updateWeather).observe(node,{childList:true,subtree:true,characterData:true});});
    daily.addEventListener('click',()=>window.openGallaspyPlayFeature?.('playWeather'));updateDate();updateWeather();
    let lastWeatherRefresh=Date.now();const refreshToday=()=>{updateDate();if(Date.now()-lastWeatherRefresh>15*60*1000){const refresh=document.getElementById('weatherRefresh');if(refresh&&!refresh.disabled){lastWeatherRefresh=Date.now();refresh.click();}}};
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshToday();});window.addEventListener('pageshow',refreshToday);setInterval(()=>{if(!document.hidden)refreshToday();},60000);
    const championship=annuals?.querySelector('.gallaspy-event-feature');
    if(championship){const featured=make('section','ng3-championship');featured.setAttribute('aria-label','Upcoming signature event');featured.dataset.eventDate=championship.dataset.eventDate||'';const mark=make('p','ng3-feature-label','UPCOMING CLUB ANNUAL');const header=make('div','ng3-championship-header');const logo=championship.querySelector('img')?.cloneNode(true);if(logo)header.append(logo);const copy=make('div','ng3-championship-copy');copy.append(make('h2','','THE GALLASPY™'),make('p','','Championship I & Summer Festival'),make('small','',championship.querySelector('.gallaspy-signature-event-detail')?.textContent.trim()||'See event details'));header.append(copy);const actions=make('div','ng3-event-actions');championship.querySelectorAll('button').forEach((original,i)=>{const button=make('button','', ['Register','Become a sponsor','Become a vendor','Visitor info','Event details'][i]||original.textContent);button.type='button';button.addEventListener('click',()=>original.click());actions.append(button);});featured.append(mark,header,actions);daily.after(featured);const heading=today.querySelector('.course-home-heading');if(heading)featured.before(heading);const community=today.querySelector('.home-community-section');if(community)featured.after(community);}
    annuals?.querySelectorAll('article').forEach((article,index)=>{const id=make('span','ng2-event-number',`0${index+1} / 2027`);article.prepend(id);});
  }
  const play=document.getElementById('nativePlayScreen');
  const playNav=play?.querySelector('.play-dashboard-nav');
  if(playNav){
    const headings={playClubRounds:'ROUND',playFoursomes:'GROUP',playGolfCalendar:'DATE',playGolfRules:'RULES',playShotTracer:'TRACE',playScorecardLaunch:'SCORE',playProgressSection:'STATS'};
    playNav.querySelectorAll('button').forEach(b=>{const mark=make('span','ng2-tool-mark',b.dataset.playCaddie!==undefined?'AI':headings[b.dataset.playTarget]||'GOLF');mark.setAttribute('aria-hidden','true');b.prepend(mark);});
    const weather=document.getElementById('playWeather');
    if(weather){
      const link=make('button','ng2-weather-launch');link.type='button';link.innerHTML='<span class="ng2-weather-small-icon" aria-hidden="true">☀</span><span><small>PLAYING CONDITIONS</small><strong>Round forecast</strong></span><strong class="ng2-weather-preview">—</strong><span aria-hidden="true">›</span>';
      playNav.before(link);
      const sync=()=>{link.hidden=playNav.hidden;const temp=document.getElementById('weatherTemperature');link.querySelector('.ng2-weather-preview').textContent=temp?.textContent||'—';};
      new MutationObserver(sync).observe(playNav,{attributes:true,attributeFilter:['hidden']});
      const temp=document.getElementById('weatherTemperature');if(temp)new MutationObserver(sync).observe(temp,{childList:true,characterData:true,subtree:true});
      link.addEventListener('click',()=>window.openGallaspyPlayFeature?.('playWeather'));sync();
      const top=weather.querySelector('.weather-top');const icon=make('div','ng2-weather-symbol','☀');icon.setAttribute('aria-hidden','true');top?.append(icon);
      const conditions=document.getElementById('weatherConditions');const refreshIcon=()=>{const c=conditions?.textContent.toLowerCase()||'';icon.textContent=/thunder/.test(c)?'ϟ':/rain|shower|drizzle/.test(c)?'☂':/snow/.test(c)?'❄':/cloud|overcast|fog/.test(c)?'☁':/sun|clear/.test(c)?'☀':'—';weather.dataset.sky=/rain|thunder|snow/.test(c)?'wet':/cloud|fog/.test(c)?'cloud':'clear';};if(conditions)new MutationObserver(refreshIcon).observe(conditions,{childList:true,subtree:true,characterData:true});refreshIcon();
      const hourly=document.getElementById('weatherHourly');const draw=()=>{const entries=[...hourly.children];const values=entries.map(e=>Number.parseFloat(e.querySelector('strong')?.textContent));const finite=values.filter(Number.isFinite);const low=Math.min(...finite),high=Math.max(...finite);entries.forEach((e,i)=>{e.style.setProperty('--ng2-temp',Number.isFinite(values[i])?`${24+(values[i]-low)/Math.max(1,high-low)*46}px`:'24px');});};if(hourly)new MutationObserver(draw).observe(hourly,{childList:true});draw();
    }
  }
  const my=document.getElementById('nativeMyGallaspyScreen');
  const myNav=my?.querySelector('.my-v2-navigation');
  if(myNav){const rewards=make('section','ng3-profile-rewards');rewards.innerHTML='<small>GALLASPY REWARDS</small><div><span><strong class="ng3-point-balance">—</strong><small> AVAILABLE CLUB POINTS</small></span><button type="button">My rewards →</button></div><p>Earn points through verified rounds and eligible purchases.</p>';myNav.before(rewards);const points=myNav.querySelector('[data-my-view="points"]');rewards.querySelector('button').addEventListener('click',()=>points?.click());const balance=document.getElementById('myAvailablePoints');const sync=()=>{rewards.querySelector('.ng3-point-balance').textContent=balance?.textContent||'—';rewards.hidden=myNav.classList.contains('my-v3-detail-open');};if(balance)new MutationObserver(sync).observe(balance,{childList:true,subtree:true,characterData:true});new MutationObserver(sync).observe(myNav,{attributes:true,attributeFilter:['class']});sync();}
  if(myNav){myNav.querySelectorAll('button').forEach(b=>{const i=make('span','ng2-profile-mark',({overview:'01',golf:'02',points:'03',passport:'04',membership:'05'})[b.dataset.myView]||'');i.setAttribute('aria-hidden','true');b.prepend(i);});}
  const categories=document.querySelector('.shop-landing-categories');if(categories){const pics={men:'navy-falcon-mens-polo.png',women:'nextgen-women.webp',headwear:'nextgen-hat.webp'};categories.querySelectorAll('button').forEach(b=>{const img=make('img','ng2-category-image');img.src='./assets/gallaspy-events/'+pics[b.dataset.shopLandingCategory];img.alt='';b.prepend(img);});}
  // R4: compact presentation, using existing navigation and authenticated data.
  const icons={find:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',host:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M19 8v8m-4-4h8"/>',group:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5"/>',flag:'<path d="M5 22V3m0 1 14 2-14 7"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-14 4h3m4 0h3"/>',book:'<path d="M12 6C8 3 5 3 3 4v15c4-1 6 0 9 2 3-2 5-3 9-2V4c-2-1-5-1-9 2v15"/>',trace:'<path d="M3 20c5-16 12-17 18-5m-5-1 5 1-1-5"/><circle cx="3" cy="20" r="1"/>',score:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8m-8 5h8m-8 5h4"/>',stats:'<path d="M3 3v18h18M7 17l5-6 4 3 5-8"/>',profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',points:'<path d="M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v2a5 5 0 0 0 4 5m8-7h4v2a5 5 0 0 1-4 5m-4 2v5m-5 2h10"/>',membership:'<path d="M12 3 20 6v6c0 5-4 8-8 10-4-2-8-5-8-10V6zM8 12l3 3 5-6"/>'};
  const icon=(key)=>{const el=make('span','ng4-icon');el.setAttribute('aria-hidden','true');el.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[key]||icons.flag}</svg>`;return el;};
  const today=homeRoot?.querySelector('[data-ng2-page="today"]');
  if(today){
    const heading=today.querySelector('.course-home-heading');const daily=today.querySelector('.ng3-daily-weather');const welcome=heading?.querySelector('#homePersonalWelcome');
    if(welcome&&daily){daily.querySelector('.ng3-day').prepend(welcome);const falcon=heading.querySelector('.home-rotating-falcon');if(falcon){falcon.classList.add('ng4-daily-falcon');daily.querySelector('.ng3-day').prepend(falcon);}heading.hidden=true;}
    const quick=make('div','ng4-quick');for(const [mode,label,key,detail] of [['find','Find a round','find','Discover open groups and playing partners'],['host','Host a round','host','+200 Club Points for approved hosting after verified completion']]){const b=make('button','');b.type='button';b.append(icon(key),make('strong','',label),make('small','',detail));b.addEventListener('click',()=>{if(window.openGallaspyPlayFeature?.('playFoursomes'))document.getElementById(mode==='host'?'foursomeHost':'foursomeFind')?.click();});quick.append(b);}
    daily?.after(quick);today.querySelector('.course-home-feature')?.setAttribute('hidden','');today.querySelector('.home-snapshot')?.setAttribute('hidden','');
    const featured=today.querySelector('.ng3-championship');if(featured){const count=make('p','ng4-countdown');const update=()=>{const now=new Date();const target=Date.parse((featured.dataset.eventDate||'')+'T00:00:00Z');const days=Number.isFinite(target)?Math.max(0,Math.ceil((target-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000)):0;count.textContent=days?`${days} DAYS TO CHAMPIONSHIP I`:'';count.hidden=!days;};featured.querySelector('.ng3-championship-header')?.after(count);update();setInterval(update,60000);}
    const community=today.querySelector('.home-community-section');const feed=document.getElementById('communityFeed');
    if(community&&feed){const preview=make('div','ng4-community-preview');const card=community.querySelector('.home-community-card');card?.querySelector('h3')?.remove();card?.querySelector('.home-club-card-label')?.remove();card?.querySelector('p')?.remove();card?.prepend(preview);let signedIn=false;let awaiting=false;let last=0;const render=()=>{preview.replaceChildren();if(!signedIn||awaiting){preview.append(make('p','','Connect with fellow golfers.'));return;}const post=feed.querySelector('article.community-post');if(!post){preview.append(make('p','','Open Community to join the conversation.'));return;}const author=post.querySelector('.community-post-author')?.textContent||'Gallaspy golfer';const body=post.querySelector('.community-post-body')?.textContent||'Shared a post';preview.append(make('strong','',author),make('p','',body.slice(0,160)));};const refresh=()=>{if(!signedIn||home.hidden||Date.now()-last<120000)return;last=Date.now();awaiting=true;render();document.getElementById('communityRefreshPosts')?.click();};new MutationObserver(()=>{if(!signedIn)return;awaiting=false;render();}).observe(feed,{childList:true,subtree:true});window.addEventListener('gallaspy:auth-changed',e=>{signedIn=Boolean(e.detail?.signedIn);awaiting=true;last=0;preview.replaceChildren();if(signedIn)refresh();else render();});new MutationObserver(refresh).observe(home,{attributes:true,attributeFilter:['hidden']});render();}
  }
  playNav?.querySelectorAll('button').forEach(b=>{b.querySelector('.ng2-tool-mark')?.remove();const key=b.dataset.playMode||({playClubRounds:'flag',playGolfCalendar:'calendar',playGolfRules:'book',playShotTracer:'trace',playScorecardLaunch:'score',playProgressSection:'stats'})[b.dataset.playTarget]||'flag';b.prepend(icon(key==='mine'?'group':key));});
  if(myNav){const rewards=my?.querySelector('.ng3-profile-rewards');const identity=document.getElementById('myPlayerIdentity');if(rewards&&identity)identity.after(rewards);myNav.querySelectorAll('button').forEach(b=>{b.querySelector('.ng2-profile-mark')?.remove();if(b.dataset.myView!=='overview')b.prepend(icon(({golf:'score',points:'points',passport:'book',membership:'membership'})[b.dataset.myView]));else b.textContent='← Back to profile';});}
  const signout=document.getElementById('gallaspyHeaderSignOut');const settings=document.getElementById('mySettingsPanel');if(signout&&settings){const shortcut=make('button','ng4-profile-shortcut');shortcut.type='button';shortcut.setAttribute('aria-label','Open My Gallaspy');shortcut.append(icon('profile'));signout.before(shortcut);shortcut.addEventListener('click',()=>{window.showNativeScreen?.('my-gallaspy');window.gallaspyMyDashboard?.showView('overview');});signout.hidden=true;const exit=make('button','ng4-settings-signout','Sign out');exit.type='button';exit.addEventListener('click',()=>signout.click());settings.append(exit);}
  // R5: use the existing profile and scorecard state, never synthetic metrics.
  const avatar=document.querySelector('.my-identity-avatar');
  const shortcut=document.querySelector('.ng4-profile-shortcut');
  if(avatar&&shortcut){
    const photo=make('img','ng5-header-avatar');photo.alt='';photo.hidden=true;shortcut.append(photo);
    const sync=()=>{const source=avatar.querySelector('img:not([hidden])');const url=source?.getAttribute('src');photo.hidden=!url;shortcut.classList.toggle('ng5-has-avatar',Boolean(url));if(url&&photo.getAttribute('src')!==url)photo.src=url;else if(!url)photo.removeAttribute('src');};
    photo.addEventListener('error',()=>{photo.hidden=true;shortcut.classList.remove('ng5-has-avatar');});new MutationObserver(sync).observe(avatar,{subtree:true,childList:true,attributes:true,attributeFilter:['src','hidden']});sync();
  }
  const status=document.getElementById('myIdentityStatus');
  if(status){const badge=icon('membership');badge.classList.add('ng5-verified');status.before(badge);const sync=()=>{badge.hidden=!['VERIFIED GALLASPY PLAYER','FOUNDING PRESIDENT'].includes(status.textContent.trim().toUpperCase());};new MutationObserver(sync).observe(status,{childList:true,characterData:true,subtree:true});sync();}
  const performance=document.getElementById('myGolfPerformance');const played=document.getElementById('myRoundsPlayed');
  if(performance&&played){performance.querySelector('h3').textContent='Your game';const start=make('button','ng5-first-round');start.type='button';start.append(icon('score'),make('span','','Start your first scorecard'),make('span','','→'));start.addEventListener('click',()=>window.openGallaspyPlayFeature?.('playScorecardLaunch'));performance.append(start);const sync=()=>{start.hidden=played.textContent.trim()!=='0';};new MutationObserver(sync).observe(played,{childList:true,subtree:true,characterData:true});sync();}
  const rewards=my?.querySelector('.ng3-profile-rewards');
  if(rewards){const balance=rewards.querySelector('.ng3-point-balance');const source=document.getElementById('myAvailablePoints');let frame=0;let previous=null;const reduce=matchMedia('(prefers-reduced-motion: reduce)');const animate=()=>{cancelAnimationFrame(frame);const raw=source?.textContent.trim()||'—';const n=/^\d[\d,]*$/.test(raw)?Number(raw.replace(/,/g,'')):NaN;if(!Number.isSafeInteger(n)||reduce.matches||my.hidden||previous===n){balance.textContent=raw;previous=Number.isSafeInteger(n)?n:null;return;}const from=previous??0;previous=n;const start=performanceNow();function tick(now){const t=Math.min(1,(now-start)/420);balance.textContent=Math.round(from+(n-from)*(1-Math.pow(1-t,3))).toLocaleString('en-US');if(t<1)frame=requestAnimationFrame(tick);}frame=requestAnimationFrame(tick);};const performanceNow=()=>window.performance.now();if(source)new MutationObserver(animate).observe(source,{childList:true,subtree:true,characterData:true});animate();}
  const tabs=document.querySelector('.tabbar .tabs');if(tabs){const buttons=[...tabs.querySelectorAll('.tab')];const marker=make('span','ng5-tab-indicator');marker.setAttribute('aria-hidden','true');tabs.append(marker);const sync=()=>{const i=buttons.findIndex(b=>b.classList.contains('active'));marker.hidden=i<0;if(i>=0)marker.style.setProperty('--ng5-tab',String(i));};const observer=new MutationObserver(sync);buttons.forEach(b=>observer.observe(b,{attributes:true,attributeFilter:['class']}));sync();}
  const preview=today?.querySelector('.ng4-community-preview');const feed5=document.getElementById('communityFeed');
  if(preview&&feed5){const decorate=()=>{if(!preview.querySelector(':scope > strong')||preview.querySelector('.ng5-post-meta'))return;const post=feed5.querySelector('article.community-post');if(!post)return;const author=preview.querySelector(':scope > strong');const meta=make('div','ng5-post-meta');const source=post.querySelector('.community-post-avatar');const photo=source?.querySelector('img');const circle=make('span','ng5-post-avatar',source?.textContent.trim().charAt(0)||'G');if(photo){const img=make('img','');img.alt='';img.referrerPolicy='no-referrer';img.src=photo.src;img.addEventListener('error',()=>img.remove());circle.append(img);}const info=make('div','');const time=post.querySelector('.community-post-time')?.textContent;author.before(meta);info.append(author);if(time)info.append(make('small','',time));meta.append(circle,info);};new MutationObserver(decorate).observe(preview,{childList:true});decorate();}
  // R6: fewer nested surfaces, useful daily actions and accessible disclosure.
  if(today){
    const quick=today.querySelector('.ng4-quick');
    for(const [label,key,detail,action] of [
      ['Scorecard','score','Track your round',()=>window.openGallaspyPlayFeature?.('playScorecardLaunch')],
      ['AI Caddie','flag','On-course advice',()=>window.showNativeScreen?.('ai-caddie')]
    ]){const button=make('button','');button.type='button';button.append(icon(key),make('strong','',label),make('small','',detail));button.addEventListener('click',action);quick?.append(button);}
    const round=today.querySelector('[aria-labelledby="homeRoundsTitle"]');
    if(round){round.querySelector('.home-club-card-label')?.remove();const featured=today.querySelector('.ng3-championship');if(featured)featured.before(round);}
    const label=home?.querySelector('.course-home-tile[data-home-community] small');if(label)label.textContent='Connect, post and share your game';
    const host=quick?.querySelector('button:nth-child(2) strong');if(host)host.textContent='Host a round';
  }
  const membership=document.getElementById('myMembershipSection');
  if(membership){const group=membership.querySelector('.membership-benefit-group');if(group){const disclosure=make('details','ng6-disclosure');const summary=make('summary','','View all membership benefits');group.before(disclosure);disclosure.append(summary,group);}}
  document.documentElement.dataset.gallaspyDesign='nextgen-2027-r6';
  console.info('Gallaspy NextGen 2027 r6 loaded');
})();
