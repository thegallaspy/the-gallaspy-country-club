(() => {
  'use strict';
  const card=document.getElementById('playScorecard');if(!card||card.dataset.ggOncourse)return;card.dataset.ggOncourse='true';
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const toolbar=make('div','gg-round-toolbar');
  const pause=make('button','gg-round-pause','← BACK TO PLAY');pause.type='button';pause.addEventListener('click',()=>{document.querySelector('#nativePlayScreen .gallaspy-play-back')?.click();});
  const mode=make('button','gg-round-mode','SUNLIGHT MODE');mode.type='button';let sunlight=true;try{sunlight=localStorage.getItem('gallaspy-scorecard-sunlight')!=='false';}catch{}
  const apply=()=>{card.classList.toggle('gg-round-day',sunlight);mode.setAttribute('aria-pressed',String(sunlight));mode.textContent=sunlight?'SUNLIGHT ON':'SUNLIGHT OFF';};
  mode.addEventListener('click',()=>{sunlight=!sunlight;try{localStorage.setItem('gallaspy-scorecard-sunlight',String(sunlight));}catch{}apply();});
  toolbar.append(pause,mode);card.prepend(toolbar);apply();
  const status=document.getElementById('playScoreMessage');if(status)status.setAttribute('role','status');
  const relative=document.getElementById('scoreboardToPar'),result=document.getElementById('scoreboardHoleResult');
  const update=()=>{if(relative){const raw=relative.textContent.trim().replace('−','-');const v=raw==='E'?0:/^[+-]?\d+$/.test(raw)?Number(raw):NaN;if(Number.isFinite(v))relative.dataset.ggScore=v<0?'under':v===0?'par':'over';else delete relative.dataset.ggScore;}};
  if(relative)new MutationObserver(update).observe(relative,{childList:true,subtree:true,characterData:true});update();
  if(result)result.setAttribute('aria-live','polite');
})();
