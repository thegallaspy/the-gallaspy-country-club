(() => {
  'use strict';
  const $=id=>document.getElementById(id),screen=$('nativeAiCaddieScreen'),root=screen?.querySelector('.caddie-screen'),button=$('caddieAskButton'),distance=$('caddieDistance'),status=$('caddieStatus'),response=$('caddieResponse'),answer=$('caddieAnswer'),back=$('caddieBackHome');
  if(!root||!button||!distance||!status||!response||!answer||!back||root.dataset.ggCaddie)return;
  root.dataset.ggCaddie='true';
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  root.querySelector('h2').textContent='AI CADDIE';root.querySelector('.caddie-intro').textContent='Get practical shot advice for practice or casual play. Check the applicable competition rules before using assistance during a round.';
  const shotPanel=distance.closest('.caddie-panel'),question=$('caddieQuestion'),questionPanel=question?.closest('.caddie-panel');
  shotPanel?.querySelector('h3')?.replaceChildren(document.createTextNode('Set your shot'));
  const hud=root.querySelector('.gg-yardage-hud');if(hud){const signal=make('div','gg-caddie-signal');signal.append(make('span','gg-caddie-dot'),make('span','','MANUAL DISTANCE'));hud.prepend(signal);hud.querySelector('.gg-hud-label')?.remove();}
  if(questionPanel&&question){questionPanel.querySelector('h3')?.remove();questionPanel.querySelector('.intro-label')?.remove();const label=questionPanel.querySelector('label[for="caddieQuestion"]');const details=make('details','gg-caddie-context');details.append(make('summary','','Add context (optional)'));if(label)details.append(label);details.append(question);questionPanel.prepend(details);}
  response.querySelector('.intro-label')?.replaceChildren(document.createTextNode('AI RECOMMENDATION'));
  const busy=()=>{const waiting=button.disabled&&button.textContent.includes('THINKING');root.classList.toggle('gg-caddie-busy',waiting);button.setAttribute('aria-busy',String(waiting));const message=status.textContent.trim();let kind='neutral';if(waiting)kind='loading';else if(!response.hidden&&message.includes('ready'))kind='success';else if(message&&!/Enter your shot details/.test(message))kind='notice';status.dataset.ggState=kind;};
  const observer=new MutationObserver(busy);observer.observe(button,{attributes:true,attributeFilter:['disabled'],childList:true});observer.observe(status,{childList:true,subtree:true,characterData:true});observer.observe(response,{attributes:true,attributeFilter:['hidden']});busy();
  let returnTo='home';const card=$('playScorecard');
  const launch=()=>{returnTo='round';window.showNativeScreen?.('ai-caddie');};
  if(card){const control=make('button','gg-round-caddie','AI CADDIE  ↗');control.type='button';control.addEventListener('click',launch);card.querySelector('.gg-round-toolbar')?.after(control);}
  document.querySelector('#nativePlayScreen [data-play-caddie]')?.addEventListener('click',()=>{returnTo='play';},true);
  const syncScreen=()=>{const visible=!screen.hidden;document.body.classList.toggle('gg-caddie-in-round',visible&&returnTo==='round');if(visible)back.textContent=returnTo==='round'?'← BACK TO SCORECARD':returnTo==='play'?'← BACK TO PLAY':'← BACK TO HOME';else returnTo='home';};
  new MutationObserver(syncScreen).observe(screen,{attributes:true,attributeFilter:['hidden']});
  back.addEventListener('click',event=>{if(returnTo==='home')return;event.preventDefault();event.stopImmediatePropagation();window.showNativeScreen?.('play');returnTo='home';syncScreen();},true);
})();
