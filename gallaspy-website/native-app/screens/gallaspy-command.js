(() => {
  'use strict';
  const play=document.getElementById('nativePlayScreen');
  const nav=play?.querySelector('.play-dashboard-nav');
  if(!nav||nav.dataset.commandReady)return;
  nav.dataset.commandReady='true';
  const heading=play.querySelector('.play-heading');
  heading.querySelector('.intro-label').textContent='PLAY / THE GALLASPY';
  heading.querySelector('h2').textContent='Your game. Your move.';
  heading.querySelector('p:last-child').textContent='Find your group, sharpen your game and compete.';
  const find=(target,mode)=>nav.querySelector(mode?'[data-play-mode="'+mode+'"]':'[data-play-target="'+target+'"]');
  const host=find('', 'host');
  host.querySelector('span:not(.ng4-icon)').textContent='Host your own round';
  const label=(title,detail)=>{
    const h=document.createElement('h3');h.className='gd-command-label';h.textContent=title;
    const small=document.createElement('small');small.textContent=detail;h.append(small);return h;
  };
  const caddie=nav.querySelector('[data-play-caddie]');
  const groups=[
    [label('01 / Find & host','Make your next round happen'),host,find('','find'),find('playClubRounds'),find('','mine'),find('playGolfCalendar')],
    [label('02 / Play your round','Tools for every shot'),find('playScorecardLaunch'),caddie,find('playShotTracer'),find('playGolfRules'),find('playProgressSection')],
    [label('03 / Compete','The club competition stage')]
  ];
  for(const group of groups)for(const item of group)if(item)nav.append(item);
  for(const [view,title,detail,asset] of [
    ['championship','Championship I','June 21, 2027 · Metro Atlanta',''],
    ['cup','The Gallaspy Cup','Team Crest vs Team Falcon','']
  ]){
    const button=document.createElement('button');button.type='button';button.className='gd-command-event';
    const name=document.createElement('span');name.textContent=title;
    const sub=document.createElement('small');sub.textContent=detail;
    button.append(name,sub);button.addEventListener('click',()=>window.openGallaspyEventHub?.(view));nav.append(button);
  }
  // Balance the existing HOME shortcuts without changing their navigation handlers.
  const quick=document.querySelector('#nativeHomeScreen .ng4-quick');
  if(quick&&quick.children.length===4){
    const button=document.createElement('button');button.type='button';
    const name=document.createElement('strong');name.textContent='Shot Tracer';
    const sub=document.createElement('small');sub.textContent='Capture your highlights';
    const icon=nav.querySelector('[data-play-target="playShotTracer"] .ng4-icon')?.cloneNode(true);
    if(icon)button.append(icon);button.append(name,sub);
    button.addEventListener('click',()=>window.openGallaspyPlayFeature?.('playShotTracer'));quick.append(button);
  }
})();
