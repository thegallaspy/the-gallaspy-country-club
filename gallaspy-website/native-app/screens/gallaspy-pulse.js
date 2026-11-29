(() => {
  const home=document.getElementById('nativeHomeScreen');
  const pulse=home?.querySelector('[data-ng2-page="today"]');
  if(!pulse || pulse.dataset.pulseReady) return;
  pulse.dataset.pulseReady='true';
  const make=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e;};
  const button=(label,detail,action)=>{
    const b=make('button','gd-pulse-action');b.type='button';
    b.append(make('strong','',label),make('small','',detail),make('span','gd-pulse-arrow','↗'));
    b.lastChild.setAttribute('aria-hidden','true');b.addEventListener('click',action);return b;
  };
  const daily=pulse.querySelector('.ng3-daily-weather');
  const quick=pulse.querySelector('.ng4-quick');
  const community=pulse.querySelector('.home-community-section');
  const round=pulse.querySelector('[aria-labelledby="homeRoundsTitle"]');
  const event=pulse.querySelector('.ng3-championship');
  const hero=make('header','gd-pulse-hero');
  const copy=make('div','gd-pulse-copy');
  copy.append(make('p','gd-pulse-eyebrow','THE GALLASPY / YOUR CLUBHOUSE'),make('h1','','The Pulse.'),make('p','gd-pulse-tagline','Play. Compete. Gather.'));
  const mark=make('img','gd-pulse-falcon');mark.src='./assets/gallaspy-events/falcon-G.png';mark.alt='';hero.append(copy,mark);
  const welcome=document.getElementById('homePersonalWelcome');
  if(welcome)copy.append(welcome);
  const oldMark=daily?.querySelector('.ng4-daily-falcon');if(oldMark)oldMark.hidden=true;
  pulse.prepend(hero);
  const nav=home.querySelector('[data-ng2-tab="today"]');if(nav)nav.textContent='Pulse';
  if(quick){
    const host=quick.querySelector('button:nth-child(2)');
    if(host){host.querySelector('strong').textContent='Host your own round';host.querySelector('small').textContent='+200 points after verified completion';}
    quick.before(make('h2','gd-pulse-label','Get on the course'));
  }
  if(community){
    community.querySelector('h2')?.replaceChildren(document.createTextNode('From the clubhouse'));
    const actions=make('div','gd-pulse-social');
    actions.append(button('Share your game','Photos, videos and updates',()=>{
      const open=community.querySelector('button[data-home-community]')||home.querySelector('[data-home-community]');
      open?.click();
      // Use the established composer toggle; never bypass the community access gate.
      const toggle=document.querySelector('.ng-compose-toggle');
      if(toggle && toggle.getAttribute('aria-expanded')==='false')toggle.click();
    }),button('Discover golfers','Find people to play with',()=>{
      const open=community.querySelector('button[data-home-community]')||home.querySelector('[data-home-community]');open?.click();
      const details=document.getElementById('communityGolferSearch')?.closest('details');if(details)details.open=true;
    }));
    community.append(actions);
  }
  if(event)event.before(make('h2','gd-pulse-label','On the calendar'));
  if(round && event)event.before(round);
  if(community && quick)quick.after(community);
  const account=make('div','gd-pulse-account');
  account.append(button('My rounds','Invitations and hosted rounds',()=>{
    if(window.openGallaspyPlayFeature?.('playFoursomes'))document.getElementById('foursomeMine')?.click();
  }),button('My rewards','View verified Club Points',()=>{
    window.showNativeScreen?.('my-gallaspy');window.gallaspyMyDashboard?.showView('points');
  }));
  if(community)community.after(account);else pulse.append(account);
})();
