(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const q = (selector, root = document) => root.querySelector(selector);
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text) el.textContent = text; return el; };
  function init() {
    const main = $('nativeContent');
    if (!main || main.dataset.heritageReady) return;
    main.dataset.heritageReady = 'true';
    const identity = $('myPlayerIdentity');
    const footer = identity && q('.my-identity-footer', identity);
    const balance = $('myAvailablePoints');
    if (footer && balance) {
      const cell = make('div'); const number = make('strong','gh-id-points','—');
      cell.append(make('span','','CLUB POINTS'),number); footer.append(cell);
      const update = () => { const raw = balance.textContent.trim(); number.textContent = /^\d[\d,]*$/.test(raw) ? raw : '—'; };
      new MutationObserver(update).observe(balance,{childList:true,subtree:true,characterData:true}); update();
    }
    const motion = identity && q('.gg-holo-motion',identity);
    if (motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      motion.hidden = false;
      motion.style.removeProperty('display');
    }
    // Catalog data calls this The Gallaspy Collection, not a limited founding drop.
    // Do not fabricate release status, tier, discount or prices.
    const shop = $('nativeShopScreen');
    const decorate = () => {
      shop?.querySelectorAll('.gg-collection-copy,.native-shop-product-info').forEach(copy => {
        if (!q('.gh-collection-badge',copy)) copy.prepend(make('small','gh-collection-badge','GALLASPY COLLECTION'));
      });
    };
    if (shop) new MutationObserver(decorate).observe(shop,{childList:true,subtree:true}); decorate();

    // Haptic touch feedback for additional controls; V3.01 already handles its primary selectors.
    let last = 0;
    document.addEventListener('click',event => {
      if (!event.isTrusted) return;
      const control = event.target.closest?.('button,[role=button]');
      if (!control || !main.contains(control) || control.matches(':disabled,[aria-disabled=true],.gg301-next-round button,[data-gg-schedule-action="host"],[data-play-target="playScorecardLaunch"],.gg226-pocket-button,#communityPublishButton')) return;
      if (!control.matches('.gg-schedule-entry,.play-dashboard-nav > button,.my-v2-navigation > button,.native-shop-product,.shop-landing-categories button,.ng3-event-actions button,.gg-holo-flip,.gg-holo-motion,.ng-compose-toggle')) return;
      if (performance.now()-last < 100) return; last = performance.now();
      try { Promise.resolve(window.Capacitor?.Plugins?.Haptics?.impact({style:'LIGHT'})).catch(()=>{}); } catch {}
    },true);

    // Pull refresh uses the existing authenticated refresh actions. Scorecard and edit views are excluded.
    const indicator = make('div','gh-refresh'); indicator.hidden = true; indicator.setAttribute('role','status');
    indicator.innerHTML = '<svg viewBox="0 0 44 28" fill="none" aria-hidden="true"><path d="M5 23Q20 -4 38 21" stroke="#D4AF37" stroke-width="1.6" stroke-dasharray="3 3"/><circle class="gh-ball" cx="5" cy="23" r="3" fill="#F3D574"/></svg>';
    const message = make('span','','Pull to refresh'); indicator.append(message); main.prepend(indicator);
    const visible = id => { const el = $(id); return el && !el.hidden && !el.closest('[hidden]'); };
    function target() {
      if (visible('nativeCommunityScreen') && visible('communityTimelineView')) return $('communityRefreshPosts');
      if (visible('ggScheduleHub') && visible('nativePlayScreen')) return $('golfCalendarRefresh');
      if (visible('myClubPoints') && visible('nativeMyGallaspyScreen')) return $('myPointsRefresh');
      return null;
    }
    let start = null, busy = false, distance = 0;
    function reset() { start = null; distance = 0; indicator.hidden = true; indicator.style.height = '0px'; indicator.removeAttribute('data-state'); }
    main.addEventListener('touchstart',event => {
      if (busy || main.scrollTop > 1 || event.touches.length !== 1 || event.target.closest('input,textarea,select,button,[role=button],dialog,video')) return;
      const action = target(); if (!action || action.disabled) return;
      start = { x:event.touches[0].clientX,y:event.touches[0].clientY,action };
    },{passive:true});
    main.addEventListener('touchmove',event => {
      if (!start || busy || event.touches.length !== 1) return;
      const touch = event.touches[0], dy = touch.clientY-start.y;
      if (Math.abs(touch.clientX-start.x)>Math.abs(dy) || dy<0 || main.scrollTop>1) {reset();return;}
      if (dy<12) return;
      distance = dy; if (event.cancelable) event.preventDefault();
      indicator.hidden = false; indicator.style.height = Math.min(48,dy*.5)+'px';
      message.textContent = dy>=84?'Release to refresh':'Pull to refresh';
    },{passive:false});
    main.addEventListener('touchcancel',()=>{if(!busy)reset();},{passive:true});
    main.addEventListener('touchend',()=>{
      if (!start || busy) return;
      const action = start.action;
      if (distance<84 || target()!==action || action.disabled) {reset();return;}
      busy=true; start=null; indicator.dataset.state='loading'; indicator.style.height='48px'; message.textContent='Refreshing…';
      const finish=()=>{busy=false;reset();};
      // Do not promise successful data retrieval; the original action renders its own status/errors.
      if (action.id==='golfCalendarRefresh' && window.loadGallaspyGolfCalendar) {
        Promise.resolve(window.loadGallaspyGolfCalendar()).finally(finish); return;
      }
      action.click();
      const watch = new MutationObserver(()=>{if(!action.disabled){watch.disconnect();clearTimeout(timer);finish();}});
      const timer=setTimeout(()=>{watch.disconnect();finish();}, action.id==='myPointsRefresh'?10000:1200);
      watch.observe(action,{attributes:true,attributeFilter:['disabled']});
    },{passive:true});
    console.info('Gallaspy V3.02 Heritage Luxury loaded');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
