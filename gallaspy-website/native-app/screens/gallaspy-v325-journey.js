(() => {
  'use strict';
  const $=id=>document.getElementById(id), q=(s,r=document)=>r?.querySelector(s);
  const set=(n,t)=>{if(n&&n.textContent!==t)n.textContent=t;};
  const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
  const read=()=>{try {const d=JSON.parse(window.gallaspyGolfStorage.getItem('gallaspy-golf-draft-v1'));return d&&typeof d==='object'&&d.id&&[9,18].includes(d.holeCount)?d:null;}catch{return null;}};
  const watch=(n,fn,opts={childList:true,subtree:true,characterData:true})=>{if(n)new MutationObserver(fn).observe(n,opts);};
  function init(){
    const nav=q('#nativePlayScreen .play-dashboard-nav'), score=q('[data-play-target="playScorecardLaunch"]',nav);
    const pocket=q('.gg229-course-planner',nav), picker=q('select',pocket);
    const title=q('span:not(.ng4-icon)',score), description=q('small',score), meta=q('.gg-course-preview',score);
    const sun=q('#playScorecard .gg-round-mode');
    const weather=q('.ng2-weather-launch',nav), forecast=el('small','gg325-forecast');
    if(weather)weather.append(forecast);
    const toggle=el('button','gg325-sunlight','Sunlight Mode');toggle.type='button';
    if(score&&sun){score.after(toggle);toggle.onclick=()=>{sun.click();render();};}
    if(pocket&&score)score.after(pocket);
    if(pocket&&toggle) pocket.after(toggle);
    let previousCourse='';
    function render(){
      const d=read(), next=window.gallaspyNextRound?.();
      set(title,d?'Resume round':'Start round');set(description,d?'Continue your saved scorecard':'Open your personal scorecard');
      set(meta,d?((d.course||'Course not selected')+' · Hole '+(Number.isInteger(d.selectedHole)?Math.min(d.holeCount,Math.max(1,d.selectedHole+1)):1)):next?.course||'Choose your course and round length');
      if(picker&&next?.course&&(previousCourse!==next.course||![...picker.options].some(o=>o.value===next.course))){
        if(![...picker.options].some(o=>o.value===next.course)){const o=el('option','',next.course);o.value=next.course;picker.append(o);}
        picker.value=next.course;previousCourse=next.course;pocket.hidden=false;
      }else if(!next)previousCourse='';
      if(sun){const on=sun.getAttribute('aria-pressed')==='true';toggle.setAttribute('aria-pressed',String(on));set(toggle,'Scorecard Sunlight Mode · '+(on?'On':'Off'));}
      const loc=$('weatherLocation'), time=loc?.dataset.forecastTime;
      const display=time&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(time)?time.slice(0,10)+' · '+time.slice(11,16)+' local':'Forecast time unavailable';
      set(forecast,(next?.course?'Next round: '+next.course+' · ':'')+'Regional forecast: '+(loc?.textContent||'Location unavailable')+' · '+display+' · Not a course/tee-time forecast');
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
    if(score)score.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();const next=window.gallaspyNextRound?.();const now=new Date();const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');start(next?.roundDate===today?next:null);},true);
    for(const event of ['gallaspy:draft-changed','gallaspy:rounds-changed','gallaspy:next-round-changed','gallaspy:auth-changed','gallaspy:personal-storage-changed'])window.addEventListener(event,render);
    watch($('nativePlayScreen'),render,{attributes:true,attributeFilter:['hidden']});watch(nav,render,{attributes:true,attributeFilter:['hidden']});
    watch($('weatherLocation'),render,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-forecast-time']});
    watch(meta,render);watch(picker,render);render();
    const compete=$('ggHomeCompete');
    for(const b of compete?.querySelectorAll('button')||[]){
      if(/^Explore all club events/i.test(b.textContent.trim()))set(b,'View signature events →');
      if(/^Register\s*[↗→]?$/i.test(b.textContent.trim())){set(b,'Register for Championship');const actions=b.closest('.ng3-event-actions');if(actions&&!actions.previousElementSibling?.classList.contains('gg325-event-status'))actions.before(el('span','gg325-event-status','View registration details'));}
    }
    for(const b of document.querySelectorAll('[data-gallaspy-web-route="/invitational/register"]')){set(b,'Register for Championship →');}
    const championship=q('.gg315-card[data-event="championship"]');if(championship&&!q('.gg325-event-status',championship))q('.gg315-open',championship)?.before(el('span','gg325-event-status','View registration details'));
    const pulse=q('#ggHomePlay .gg-club-activity'), official=$('homeNextRoundName'), status=$('homeNextRoundStatus');
    if(pulse&&official&&status){
      const item=el('p','gg325-pulse-live');pulse.append(item);q('.gg-activity-rows',pulse)?.classList.add('gg325-hide');q('.gg318-pulse-summary',pulse)?.classList.add('gg325-hide');
      const eventName = el('span', 'golf-feed-event-name');
      const eventStatus = el('span', 'golf-feed-event-status');
      item.append(eventName, eventStatus);
      const update=()=>{const state=status.textContent.trim();set(eventName,state?official.textContent.trim():'Check the latest club announcements and round registration.');set(eventStatus,state);eventStatus.hidden=!state;const section=official.closest('[aria-labelledby="homeRoundsTitle"]');if(section&&state)section.classList.add('gg325-hide');else section?.classList.remove('gg325-hide');};
      const action=q('button',pulse);if(action)pulse.append(action);watch(official,update);watch(status,update);update();
    }
    const filters=q('.gallaspy-community-media-filters'),refresh=$('communityRefreshPosts');
    if(filters&&refresh){filters.after(refresh);refresh.classList.add('gg325-feed-refresh');}
    const shop=$('nativeShopScreen');
    for(const b of shop?.querySelectorAll('[data-shop-exclusive]')||[]){if(b.dataset.shopExclusive==='members'){b.classList.add('gg325-standard');}else if(b.dataset.shopExclusive==='falcon-society'){b.classList.add('gg325-falcon');}}
    const cards=q('.shop-landing-categories',shop);if(cards)for(const b of cards.querySelectorAll('button[data-shop-landing-category]')){const arrow=q('.gg-collection-tag',b);set(arrow,'→');if(arrow)arrow.setAttribute('aria-hidden','true');}
    const entry=q('.native-shop-member-entry',shop);if(entry){const copy=q('p:not(.intro-label)',entry);set(copy,'Exclusive access for verified club members and founders.');const falcon=q('[data-shop-exclusive="falcon-society"]',entry);if(falcon&&!q('.gg325-falcon-copy',entry))falcon.before(el('p','gg325-falcon-copy','Separate Falcon Society approval is required.'));}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
