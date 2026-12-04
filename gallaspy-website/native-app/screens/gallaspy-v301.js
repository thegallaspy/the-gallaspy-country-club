(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  function init() {
    const header = document.querySelector('.topbar');
    if (!header || header.querySelector('.gg301-member-pill')) return;
    const pill = make('button','gg301-member-pill');
    pill.type = 'button';
    const avatar = make('span','gg301-avatar');
    const fallback = make('span','','G');
    const photo = make('img'); photo.alt = ''; photo.hidden = true;
    avatar.append(fallback,photo);
    const balance = make('span','gg301-balance');
    const points = make('strong','','—');
    balance.append(points,make('small','','PTS'));
    pill.append(avatar,balance); header.append(pill);
    pill.addEventListener('click', () => {
      document.querySelector('.tabbar [data-route="/my-gallaspy"]')?.click();
      if (!$('mySettingsPanel')?.hidden) $('myCloseSettings')?.click();
      const ledger = document.querySelector('#myDashboardNavigation [data-my-view="points"]');
      if (ledger) ledger.click(); else window.gallaspyMyDashboard?.showView('points');
    });
    const source = $('myAvailablePoints');
    const imageSource = document.querySelector('.my-identity-avatar');
    let signedOut = false;
    function sync() {
      const raw = signedOut ? '—' : source?.textContent.trim();
      points.textContent = /^\d[\d,]*$/.test(raw || '') ? raw.replace(/,/g,'').replace(/^0+(?=\d)/,'').replace(/\B(?=(\d{3})+(?!\d))/g,',') : '—';
      pill.setAttribute('aria-label', 'Open Club Points ledger: ' + (points.textContent === '—' ? 'unavailable' : points.textContent));
      const url = !signedOut && imageSource?.querySelector('img:not([hidden])')?.getAttribute('src');
      if (url && photo.getAttribute('src') !== url) { photo.src = url; photo.hidden = false; fallback.hidden = true; }
      else if (!url) { photo.hidden = true; fallback.hidden = false; photo.removeAttribute('src'); }
    }
    photo.addEventListener('error', () => { photo.hidden = true; fallback.hidden = false; });
    if (source) new MutationObserver(sync).observe(source,{childList:true,subtree:true,characterData:true});
    if (imageSource) new MutationObserver(sync).observe(imageSource,{childList:true,subtree:true,attributes:true,attributeFilter:['src','hidden']});
    window.addEventListener('gallaspy:auth-changed', event => { signedOut = event.detail?.signedIn === false; sync(); });
    sync();

    let lastImpact = 0;
    document.addEventListener('click', event => {
      if (!event.isTrusted) return;
      const button = event.target.closest?.('button');
      if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
      const tab = button.matches('.tabbar .tab:not(.active):not([aria-current="page"])');
      const primary = button.matches('.gg301-member-pill,.gg301-next-round button,[data-gg-schedule-action="host"],[data-play-target="playScorecardLaunch"],.gg226-pocket-button,#communityPublishButton');
      if ((!tab && !primary) || performance.now() - lastImpact < 100) return;
      lastImpact = performance.now();
      try { Promise.resolve(window.Capacitor?.Plugins?.Haptics?.impact({style:'LIGHT'})).catch(()=>{}); } catch {}
    },true);

    const list = document.querySelector('#ggScheduleHub .gg-schedule-list');
    if (list) for (const key of ['host','find','calendar','invites','partners','club']) {
      const button = list.querySelector(`[data-gg-schedule-action="${key}"]`);
      if (button) list.append(button);
    }
    const upcoming = document.querySelector('#ggScheduleHub .gg-schedule-upcoming');
    function labelPlans() {
      upcoming?.querySelectorAll('.gg226-pocket-button').forEach(button => {
        if (button.textContent !== 'Game Plan →') button.textContent = 'Game Plan →';
      });
    }
    if (upcoming) new MutationObserver(labelPlans).observe(upcoming,{childList:true,subtree:true});
    labelPlans();

    const discovery = document.querySelector('.gg229-inline-search');
    const feedTitle = document.querySelector('.community-title');
    if (discovery && feedTitle) {
      const titleRow = make('div','gg301-feed-title');
      const toggle = make('button','gg301-search-toggle'); toggle.type = 'button';
      toggle.setAttribute('aria-label','Find golfers'); toggle.setAttribute('aria-expanded','false');
      const icon = discovery.querySelector('button[type="submit"] svg');
      if (icon) toggle.append(icon.cloneNode(true));
      toggle.append(document.createTextNode('Find golfers'));
      feedTitle.before(titleRow); titleRow.append(feedTitle,toggle);
      // The selected FEED segment already names this destination.
      feedTitle.classList.add('gg-redundant-feed-title');
      discovery.hidden = true;
      toggle.addEventListener('click', () => {
        discovery.hidden = !discovery.hidden;
        toggle.setAttribute('aria-expanded',String(!discovery.hidden));
        if (!discovery.hidden) $('communityGolferQuery')?.focus();
      });
    }

    const quick = document.querySelector('#ggHomePlay .gg-social-rounds');
    const calendar = $('golfCalendarList');
    if (quick && calendar) {
      const card = make('section','gg301-next-round'); card.hidden = true;
      const course = make('strong'); const date = make('small');
      const action = make('button','','Open Game Plan →'); action.type = 'button';
      card.append(make('small','','YOUR NEXT TEE TIME'),course,date,action); quick.before(card);
      action.addEventListener('click',()=>window.gallaspyPocket?.open(course.textContent));
      const label=card.firstElementChild;
      let signedOut=false;
      function update() {
        let draft=null;
        if(!signedOut)try{draft=JSON.parse(window.gallaspyGolfStorage.getItem('gallaspy-golf-draft-v1')||'null');}catch{}
        const next = signedOut?null:[...calendar.querySelectorAll('.golf-calendar-card')].find(row => ['HOSTING','CONFIRMED'].includes(row.querySelector('.golf-calendar-state')?.textContent.trim()));
        const name=next?.querySelector('h5')?.textContent.trim();
        const active=Boolean(draft?.id&&[9,18].includes(draft.holeCount));
        card.dataset.roundState=active?'active':name?'scheduled':'empty';
        card.hidden=!active&&!name;quick.hidden=active||Boolean(name);
        const put=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
        put(label,active?'ROUND IN PROGRESS':'YOUR NEXT TEE TIME');
        put(course,active?(draft.course||'Your scorecard'):(name||''));
        put(date,active?'Hole '+Math.max(1,Math.min(draft.holeCount,Number(draft.selectedHole||0)+1))+' · Personal scorecard':[next?.querySelector('.golf-calendar-date')?.textContent,next?.querySelector('.gg301-tee-time')?.textContent].filter(Boolean).join(' · '));
        put(action,active?'Resume round →':'Open Game Plan →');
      }
      action.addEventListener('click',event=>{
        if(card.dataset.roundState!=='active')return;
        event.stopImmediatePropagation();
        window.gallaspyJourney?.start(null);
      },true);
      new MutationObserver(update).observe(calendar,{childList:true,subtree:true});
      for(const type of ['gallaspy:draft-changed','gallaspy:personal-storage-changed','gallaspy:rounds-changed'])window.addEventListener(type,update);
      window.addEventListener('gallaspy:auth-changed',event=>{signedOut=event.detail?.signedIn===false;update();if(event.detail?.signedIn)window.loadGallaspyGolfCalendar?.();});
      update();
      if (!document.querySelector('.app')?.hidden) window.loadGallaspyGolfCalendar?.();
    }
    console.info('Gallaspy V3.01 loaded');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
