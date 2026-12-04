(() => {
  'use strict';
  const play=document.getElementById('nativePlayScreen');
  const nav=play?.querySelector('.play-dashboard-nav');
  if(!nav||nav.dataset.commandReady)return;
  nav.dataset.commandReady='true';
  const heading=play.querySelector('.play-heading');
  heading.querySelector('.intro-label').textContent='PLAY / THE GALLASPY';
  heading.querySelector('h2').textContent='Play';
  heading.querySelector('p:last-child').textContent='Score your round and use on-course tools.';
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
