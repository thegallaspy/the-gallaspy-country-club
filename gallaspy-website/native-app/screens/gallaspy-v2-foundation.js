(() => {
  'use strict';
  if(document.body.dataset.ggFoundation) return;
  document.body.dataset.ggFoundation='true';
  const $=id=>document.getElementById(id);
  const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  const home=$('nativeHomeScreen');
  const hero=home?.querySelector('.gd-pulse-copy');
  if(hero){
    const h=hero.querySelector('h1');
    if(h){h.className='gg-brand-lockup';h.replaceChildren(make('span','gg-play','PLAY.'),make('span','gg-compete','COMPETE.'),make('span','gg-gather','GATHER.'));}
    hero.querySelector('.gd-pulse-tagline')?.remove();
    hero.querySelector('.gd-pulse-eyebrow')?.remove();
  }
  const today=home?.querySelector('[data-ng2-tab="today"]');if(today)today.textContent='Clubhouse';
  const tabs=document.querySelector('.tabbar .tabs');
  const playTab=tabs?.querySelector('[data-route="/play"]');
  const labels=[['[data-home]','Clubhouse'],['[data-route="/shop"]','Pro Shop'],['[data-route="/my-gallaspy"]','My Gallaspy']];
  for(const [selector,label] of labels){const tab=tabs?.querySelector(selector);if(tab){tab.querySelector('.tab-label').textContent=label;tab.setAttribute('aria-label',label);}}
  const play=$('nativePlayScreen'),calendar=$('playGolfCalendar'),scorecard=$('playScorecard');
  let schedule;
  if(playTab){
    schedule=make('button','tab gg-schedule-tab');schedule.type='button';schedule.setAttribute('aria-label','Schedule');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    for(const d of ['M4 6h16v15H4z','M7 3v6m10-6v6M4 11h16','M8 15h2m4 0h2m-8 3h2']){const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',d);svg.append(p);}
    schedule.append(svg,make('span','tab-label','Schedule'));playTab.before(schedule);
    schedule.addEventListener('click',()=>{window.openGallaspyPlayFeature?.('playGolfCalendar');sync();});
    playTab.addEventListener('click',()=>{if(calendar&&!calendar.hidden)play?.querySelector('.gallaspy-play-back')?.click();sync();});
  }
  const setCurrent=(el,current)=>{if(!el)return;el.classList.toggle('active',current);if(current)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');};
  const result=$('scoreboardHoleResult'),caddie=$('nativeAiCaddieScreen');
  function sync(){
    const scheduleOpen=Boolean(play&&!play.hidden&&calendar&&!calendar.hidden);
    if(schedule){setCurrent(schedule,scheduleOpen);if(scheduleOpen)setCurrent(playTab,false);else if(play&&!play.hidden)setCurrent(playTab,true);}
    if(caddie&&!caddie.hidden){for(const tab of tabs?.querySelectorAll('.tab')||[])setCurrent(tab,tab===playTab);}
    document.body.classList.toggle('gg-on-course',Boolean(play&&!play.hidden&&scorecard&&!scorecard.hidden));
    if(result){const s=Number($('scoreboardSelectedScore')?.textContent),p=Number($('scoreboardSelectedPar')?.textContent);if(s>0&&p>0)result.dataset.ggScore=s<p?'under':s===p?'par':'over';else delete result.dataset.ggScore;}
  }
  const visibilityObserver=new MutationObserver(sync);
  for(const el of [play,calendar,scorecard,caddie])if(el)visibilityObserver.observe(el,{attributes:true,attributeFilter:['hidden']});
  if(result)new MutationObserver(sync).observe(result,{childList:true,characterData:true,subtree:true});
  const distance=$('caddieDistance');
  if(distance){
    const hud=make('section','gg-yardage-hud');hud.setAttribute('aria-label','Manual yardage display');
    const n=make('strong','gg-yardage-value','—'),reading=make('div','');reading.append(n,make('span','gg-yardage-unit','YDS'));
    const mode=make('button','gg-sunlight-toggle','SUNLIGHT MODE');mode.type='button';mode.setAttribute('aria-pressed','false');
    let sunlight=false;try{sunlight=localStorage.getItem('gallaspy-sunlight-mode')==='true';}catch{}
    const applyMode=()=>{document.body.classList.toggle('gg-sunlight',sunlight);mode.setAttribute('aria-pressed',String(sunlight));mode.textContent=sunlight?'SUNLIGHT MODE ON':'SUNLIGHT MODE OFF';};
    mode.addEventListener('click',()=>{sunlight=!sunlight;try{localStorage.setItem('gallaspy-sunlight-mode',String(sunlight));}catch{}applyMode();});
    const refresh=()=>{const value=distance.valueAsNumber;n.textContent=Number.isFinite(value)&&value>=1&&value<=600?String(Math.round(value)):'—';};
    hud.append(make('span','gg-hud-label','TARGET DISTANCE / MANUAL'),reading,make('p','gg-hud-note','Enter your measured distance below.'),mode);
    distance.closest('.caddie-panel')?.before(hud);distance.addEventListener('input',refresh);distance.addEventListener('change',refresh);refresh();applyMode();
  }
  sync();
})();
