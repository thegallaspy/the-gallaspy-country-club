/* V3.13 — scheduling workflow helpers. */
(() => {
  'use strict';
  const normalize=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
  const slot=(r,p)=>['open','full'].includes(r.status)&&normalize(r.course_name)===normalize(p.course_name)&&r.round_date===p.round_date&&String(r.tee_time).slice(0,5)===String(p.tee_time).slice(0,5);
  async function publish(auth,payload){
    const token=await auth.getCheckoutAccessToken();if(!token)throw Error('Sign in to publish a round.');
    const guard=async()=>{if(await auth.getCheckoutAccessToken()!==token)throw Error('Session changed. Review your round before retrying.');};
    const find=async()=>{await guard();const result=await auth.foursomeRequest('/mine');await guard();if(!Array.isArray(result.hosting))throw Error('Unable to verify your existing rounds. Try again.');return result.hosting.find(r=>slot(r,payload));};
    const existing=await find();if(existing)return {foursome:existing,reused:true};
    await guard();try{return await auth.foursomeRequest('', 'POST',payload);}catch(error){const saved=await find();if(saved)return {foursome:saved,reused:true};throw error;}
  }
  const isRecap=p=>typeof p?.body==='string'&&/^Round recap · /i.test(p.body.trim());
  if(typeof module==='object'&&module.exports){module.exports={slot,publish,isRecap};return;}
  window.gallaspyWorkflow={publish,isRecap};
  function init(){
    const hub=document.getElementById('ggScheduleHub'),tile=hub?.querySelector('[data-gg-schedule-action="invites"]');if(!hub||!tile)return;
    const badge=document.createElement('small');badge.className='gg313-invite-count';badge.hidden=true;tile.append(badge);
    let epoch=0;async function refresh(){const rev=++epoch;badge.hidden=true;if(hub.hidden)return;try{const token=await window.gallaspyAuth.getCheckoutAccessToken();if(!token)return;const result=await window.gallaspyAuth.foursomeRequest('/mine');if(rev!==epoch||await window.gallaspyAuth.getCheckoutAccessToken()!==token)return;const pending=(result.hosting||[]).filter(r=>r.status==='open').reduce((n,r)=>n+(r.requests||[]).filter(x=>x.status==='pending').length,0);if(pending){badge.textContent=pending+' pending';badge.hidden=false;}}catch{}}
    new MutationObserver(()=>{if(!hub.hidden){void refresh();void window.loadGallaspyGolfCalendar?.();}}).observe(hub,{attributes:true,attributeFilter:['hidden']});
    window.addEventListener('gallaspy:auth-changed',()=>{epoch++;badge.hidden=true;void refresh();});
    window.addEventListener('gallaspy:round-schedule-changed',()=>{void refresh();void window.loadGallaspyGolfCalendar?.();});
    void refresh();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
