(() => {
  'use strict';
  const root=document.getElementById('playShotTracer'),stage=document.getElementById('shotTracerStage'),status=document.getElementById('shotTracerStatus');if(!root||!stage||!status||root.dataset.ggTracer)return;root.dataset.ggTracer='true';
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const heading=root.querySelector('h3');if(heading)heading.textContent='SHOT TRACER';
  const steps=make('div','gg-tracer-steps');steps.setAttribute('aria-label','Video editing workflow');
  const prepare=make('span','','01 CAPTURE'),edit=make('span','','02 EDIT');steps.append(prepare,edit);root.querySelector('.gallaspy-shot-tracer')?.before(steps);
  const refresh=()=>{const selected=!stage.hidden;prepare.setAttribute('aria-current',selected?'false':'step');edit.setAttribute('aria-current',selected?'step':'false');const message=status.textContent.toLowerCase();let state='neutral';if(/loading|processing|exporting|saving|analyzing/.test(message))state='working';else if(/error|failed|unable|couldn.t|too large|not supported/.test(message))state='error';else if(/saved|export complete/.test(message))state='success';status.dataset.ggState=state;};
  new MutationObserver(refresh).observe(stage,{attributes:true,attributeFilter:['hidden']});new MutationObserver(refresh).observe(status,{childList:true,subtree:true,characterData:true});status.setAttribute('aria-live','polite');refresh();
})();
