(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const q=(s,r=document)=>r?.querySelector(s);
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const btn=(label,action)=>{const b=el('button','',label);b.type='button';b.addEventListener('click',action);return b;};
  function init(){
    const hub=$('ggScheduleHub'), list=$('golfCalendarList');
    if(!hub||!list||hub.dataset.gg319)return;
    hub.dataset.gg319='true';
    const card=el('section','gg319-next');
    const state=el('small','gg319-kicker','YOUR NEXT ROUND'), name=el('h3','','Plan your next round'), detail=el('p','','Find an open group or host your own.');
    let selected=null;
    const action=btn('Find a round →',()=>selected?openPlan(selected):q('[data-gg-schedule-action=find]',hub)?.click());
    card.append(state,name,detail,action);
    const heading=q('.gg-schedule-heading',hub);heading?.after(card);
    const dialog=el('dialog','gg319-plan');
    dialog.setAttribute('aria-labelledby','gg319PlanTitle');
    const title=el('h2','','Game Plan');title.id='gg319PlanTitle';
    const course=el('h3'),time=el('p'),status=el('p','gg319-kicker');
    const close=btn('← Back',()=>dialog.close());
    let active=null;
    const pocket=btn('Open Caddie’s Pocket →',()=>{
      if(!active)return;
      dialog.close();
      window.gallaspyPocket?.open(active.course);
    });
    const start=btn('Open scorecard →',()=>{
      dialog.close();
      // Use the existing scorecard launch; do not overwrite a saved draft or start a new round automatically.
      window.gallaspyJourney?.start(active) || window.openGallaspyPlayFeature?.('playScorecardLaunch');
    });
    const manage=btn('Manage your rounds →',()=>{
      dialog.close();q('[data-gg-schedule-action=invites]',hub)?.click();
    });
    dialog.append(close,el('small','gg319-kicker','THE GALLASPY / ROUND PREPARATION'),title,course,time,status,
      el('section','gg319-plan-panel','Course forecast for this tee time is not available in this view. Check Playing Conditions separately.'),
      el('section','gg319-plan-panel','Review your available course notes and saved carries in Caddie’s Pocket. Confirm course details before play; offline readiness is not verified here.'),
      pocket,start,manage,el('p','','Tee times and green fees are arranged with the course. This is not a booking confirmation.'));
    document.body.append(dialog);
    function read(row){
      return {roundDate:row.dataset.roundDate||'',roundTime:row.dataset.roundTime||'',id:row.dataset.roundId||'',course:q('h5',row)?.textContent.trim()||'',date:q('.golf-calendar-date',row)?.textContent.trim()||'',time:q('.gg301-tee-time',row)?.textContent.trim()||'',status:q('.golf-calendar-state',row)?.textContent.trim()||''};
    }
    function openPlan(round){
      if(!round?.course)return;
      active=round;
      course.textContent=round.course;time.textContent=[round.date,round.time].filter(Boolean).join(' · ');status.textContent=round.status;
      if(typeof dialog.showModal==='function'&&!dialog.open)dialog.showModal();
    }
    window.gallaspyNextRound=()=>selected?{...selected}:null;
    function refresh(){
      const now=Date.now();
      const timestamp=r=>/^\d{4}-\d{2}-\d{2}$/.test(r.roundDate)&&/^\d{2}:\d{2}(:\d{2})?$/.test(r.roundTime)?new Date(r.roundDate+'T'+r.roundTime).getTime():NaN;
      selected=[...list.querySelectorAll('.golf-calendar-card')].map(read)
        .filter(r=>r.course&&['HOSTING','CONFIRMED'].includes(r.status)&&Number.isFinite(timestamp(r))&&timestamp(r)>=now)
        .sort((a,b)=>timestamp(a)-timestamp(b))[0]||null;
      name.textContent=selected?.course||'Plan your next round';
      detail.textContent=selected?[selected.date.replace(/,?\s+\d{4}$/, ''),selected.time.replace(/^TEE TIME\s*·\s*/i,'')].filter(Boolean).join(' · '):'Find an open group or host your own.';
      state.textContent=selected?'YOUR NEXT ROUND · '+selected.status:'YOUR NEXT ROUND';
      window.dispatchEvent(new Event('gallaspy:next-round-changed'));
      card.dataset.roundState=selected?'upcoming':'empty';
      action.textContent=selected?'Open Game Plan →':'Find a round →';
    }
    new MutationObserver(refresh).observe(list,{childList:true,subtree:true,characterData:true});refresh();
    // The existing Clubhouse button uses the same calendar source; route it to this exact record.
    document.addEventListener('click',event=>{
      const button=event.target.closest?.('.gg301-next-round button');
      if(!button||!selected||button.closest('.gg301-next-round')?.dataset.roundState==='active')return;
      event.preventDefault();event.stopImmediatePropagation();openPlan(selected);
    },true);
    const titles={foursomeHost:'Host a round',foursomeFind:'Find a round',foursomeMine:'My schedule'};
    for(const [id,label] of Object.entries(titles)){const b=$(id);if(b)b.textContent=label;}
    const courseInput=$('foursomeCourse');if(courseInput)courseInput.placeholder='Search or enter golf course';
    const clear=$('foursomeClearFilters');if(clear)clear.textContent='Clear filters';
    const hosting=$('foursomeHostForm'),wizard=q('.gg313-wizard',hosting);
    if(wizard){const fields=q('.play-fields',hosting);if(fields)fields.after(wizard);}
    window.addEventListener('gallaspy:auth-changed',event=>{active=null;if(dialog.open)dialog.close();if(event.detail?.signedIn===false){selected=null;refresh();}});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
