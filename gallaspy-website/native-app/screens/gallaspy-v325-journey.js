(() => {
  'use strict';
  const $=id=>document.getElementById(id), q=(s,r=document)=>r?.querySelector(s);
  const set=(n,t)=>{if(n&&n.textContent!==t)n.textContent=t;};
  const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
  const read=()=>{try {const d=JSON.parse(localStorage.getItem('gallaspy-golf-draft-v1'));return d&&typeof d==='object'&&d.id&&[9,18].includes(d.holeCount)?d:null;}catch{return null;}};
  const watch=(n,fn,opts={childList:true,subtree:true,characterData:true})=>{if(n)new MutationObserver(fn).observe(n,opts);};
  function init(){
    const nav=q('#nativePlayScreen .play-dashboard-nav'), score=q('[data-play-target="playScorecardLaunch"]',nav);
    const title=q('span:not(.ng4-icon)',score), description=q('small',score), meta=q('.gg-course-preview',score);
    const sun=q('#playScorecard .gg-round-mode');
    const weather=q('#nativePlayScreen .ng2-weather-launch');
    const weatherTitle=q('span:nth-child(2) strong',weather);
    const forecast=el('small','gg325-forecast','');
    q('span:nth-child(2)',weather)?.append(forecast);

    let pocketDetail;
    if (score && typeof window.gallaspyPocket?.open === 'function') {
      const link=el('button','gg325-pocket','Caddie’s Pocket');
      link.type='button';
      pocketDetail=el('small','gg325-pocket-detail','Course guide');
      link.append(pocketDetail);
      link.addEventListener('click',()=>window.gallaspyPocket.open(window.gallaspyNextRound?.()?.course || ''));
      score.after(link);
      nav.classList.add('gg325-has-pocket');
    }

    const toggle=el('button','gg325-sunlight','High-contrast scorecard');
    toggle.type='button';
    toggle.setAttribute('role','switch');
    if(sun){
      q('#nativePlayScreen .play-heading')?.append(toggle);
      toggle.addEventListener('click',()=>sun.click());
    }
    function render(){
      const d=read(), next=window.gallaspyNextRound?.();
      set(pocketDetail,next?.course || 'Course guide');
      set(title,d?'Resume round':'Start round');set(description,d?'Continue your saved scorecard':'Open your personal scorecard');
      set(meta,d?((d.course||'Course not selected')+' · Hole '+(Number.isInteger(d.selectedHole)?Math.min(d.holeCount,Math.max(1,d.selectedHole+1)):1)):next?.course||'Choose your course and round length');
      if(sun)toggle.setAttribute('aria-checked',String(sun.getAttribute('aria-pressed')==='true'));
      const loc=$('weatherLocation'), time=loc?.dataset.forecastTime;
      const match=/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(time||'');
      const date=match&&new Date(match[1]+'T12:00:00Z');
      const hour=match&&Number(match[2]);
      const display=date&&Number.isFinite(date.getTime())&&hour<24
        ? new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(date)
          + ', '+(hour%12||12)+':'+match[3]+(hour<12?' AM':' PM')+' local'
        : 'Forecast time unavailable';
      set(weatherTitle,'Area forecast');
      set(forecast,[loc?.textContent.trim(),display].filter(Boolean).join(' · '));
    }
    function start(next){
      const d=read();
      if(!window.openGallaspyPlayFeature?.('playScorecardLaunch'))return false;
      if(d){$('playContinueScorecard')?.click();return true;}
      $('playStartScorecard')?.click();
      if(!$('playScorecard')?.hidden&&next?.course){const course=$('playCourseName'),date=$('playRoundDate');if(course){course.value=next.course;course.dispatchEvent(new Event('input',{bubbles:true}));}if(date&&/^\d{4}-\d{2}-\d{2}$/.test(next.roundDate||'')){date.value=next.roundDate;date.dispatchEvent(new Event('change',{bubbles:true}));}}
      return true;
    }
    window.gallaspyJourney={start};
    if(score)score.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();start(window.gallaspyNextRound?.());},true);
    for(const event of ['gallaspy:draft-changed','gallaspy:rounds-changed','gallaspy:next-round-changed','gallaspy:auth-changed'])window.addEventListener(event,render);
    watch($('nativePlayScreen'),render,{attributes:true,attributeFilter:['hidden']});watch(nav,render,{attributes:true,attributeFilter:['hidden']});
    watch($('weatherLocation'),render,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-forecast-time']});
    watch(meta,render);watch(sun,render,{attributes:true,attributeFilter:['aria-pressed']});render();
    const compete=$('ggHomeCompete');
    for(const b of compete?.querySelectorAll('button')||[]){
      if(/^Explore all club events/i.test(b.textContent.trim()))set(b,'View signature events →');
      if(/^Register\s*[↗→]?$/i.test(b.textContent.trim())){set(b,'Join priority list');const actions=b.closest('.ng3-event-actions');if(actions&&!actions.previousElementSibling?.classList.contains('gg325-event-status'))actions.before(el('span','gg325-event-status','Priority registration · Official entry pending'));}
    }
    for(const b of document.querySelectorAll('[data-gallaspy-web-route="/invitational/register"]')){set(b,'Join priority list →');}
    const championship=q('.gg315-card[data-event="championship"]');if(championship&&!q('.gg325-event-status',championship))q('.gg315-open',championship)?.before(el('span','gg325-event-status','Priority registration'));
    const pulse=q('#ggHomePlay .gg-club-activity'), official=$('homeNextRoundName'), status=$('homeNextRoundStatus');
    if(pulse&&official&&status){
      const item=el('p','gg325-pulse-live');pulse.append(item);q('.gg-activity-rows',pulse)?.classList.add('gg325-hide');q('.gg318-pulse-summary',pulse)?.classList.add('gg325-hide');
      const section=official.closest('[aria-labelledby="homeRoundsTitle"]');
      const roundAction=q('.home-club-card button',section);
      const roundDetails=$('homeNextRoundDetails');
      const dialog=el('dialog','gg319-plan');
      const detailTitle=el('h2','','Featured club round');
      detailTitle.id='gg325RoundDetailsTitle';
      dialog.setAttribute('aria-labelledby',detailTitle.id);
      const dateAndVenue=el('p','');
      const roundStatus=el('p','gg319-kicker');
      const close=el('button','','Close');
      const register=el('button','','');
      const details=el('button','gg325-round-details','View round details →');
      for(const button of [close,register,details])button.type='button';
      close.addEventListener('click',()=>dialog.close());
      register.addEventListener('click',()=>{dialog.close();roundAction?.click();});
      details.addEventListener('click',()=>{
        set(detailTitle,official.textContent.trim());
        set(dateAndVenue,roundDetails?.textContent.trim()||'');
        set(roundStatus,status.textContent.trim());
        const label=roundAction?.textContent.trim()||'';
        register.hidden=!/^(Register for round|Join waitlist)\b/i.test(label);
        set(register,label);
        if(!dialog.open)dialog.showModal();
      });
      dialog.append(close,detailTitle,dateAndVenue,roundStatus,register);
      document.body.append(dialog);
      pulse.append(details);
      const allRounds=q('button:not(.gg325-round-details)',pulse);
      if(allRounds){allRounds.classList.add('gg325-all-rounds');pulse.append(allRounds);}
      const update=()=>{
        const state=status.textContent.trim();
        set(item,state?official.textContent.trim()+' · '+state:'Check the latest club announcements and round registration.');
        details.hidden=!state;
        section?.classList.toggle('gg325-hide',Boolean(state));
      };
      watch(official,update);watch(status,update);update();
    }
    const filters=q('.gallaspy-community-media-filters'),refresh=$('communityRefreshPosts');
    if(filters&&refresh){filters.after(refresh);refresh.classList.add('gg325-feed-refresh');}
    const shop=$('nativeShopScreen');
    for(const b of shop?.querySelectorAll('[data-shop-exclusive]')||[]){if(b.dataset.shopExclusive==='members'){set(b,'Enter Members Locker →');b.classList.add('gg325-standard');}else if(b.dataset.shopExclusive==='falcon-society'){set(b,'Falcon Society Collection →');b.classList.add('gg325-falcon');}}
    const cards=q('.shop-landing-categories',shop);if(cards)for(const b of cards.querySelectorAll('button[data-shop-landing-category]')){const arrow=q('.gg-collection-tag',b);set(arrow,'→');if(arrow)arrow.setAttribute('aria-hidden','true');}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
