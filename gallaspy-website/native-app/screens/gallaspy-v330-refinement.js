(() => {
  'use strict';
  // V3.30: presentation-only changes. Reuse existing route handlers and live data.
  function init() {
    if (document.body.dataset.gg330Refined) return;
    document.body.dataset.gg330Refined = 'true';
    const home = document.getElementById('nativeHomeScreen');
    const feed = document.getElementById('communityTimelineView');
    const play = document.getElementById('nativePlayScreen');
    const shop = document.getElementById('nativeShopScreen');

    // Community updates belong in the FEED rather than the Clubhouse's PLAY section.
    // Moving the same node retains its live observers and the official rounds action.
    const activity = home?.querySelector('#ggHomePlay .gg-club-activity');
    if (activity && feed) {
      activity.classList.add('gg330-club-updates');
      activity.setAttribute('aria-label', 'Official club updates');
      const heading = activity.querySelector('h3');
      if (heading) heading.textContent = 'Club updates';
      const tabs = feed.querySelector('.gg23-tabs');
      if (tabs) tabs.after(activity);
      else feed.prepend(activity);
    }

    // Show the extra Game Plan preview only when a real confirmed/hosted round exists.
    // The schedule actions remain available when there is no upcoming round.
    const next = play?.querySelector('.gg319-next');
    if (next) {
      const refresh = () => {
        const state = next.querySelector('.gg319-kicker')?.textContent || '';
        next.hidden = !/YOUR NEXT ROUND\s*·\s*(HOSTING|CONFIRMED)/i.test(state);
      };
      const label = next.querySelector('.gg319-kicker');
      if (label) new MutationObserver(refresh).observe(label, {childList: true, subtree: true, characterData: true});
      refresh();
    }

    // Style the existing Sunlight control as a compact, accessible display setting.
    const markSunlight = () => {
      for (const button of play?.querySelectorAll('.play-dashboard-nav button') || []) {
        if (/sunlight mode/i.test(button.textContent || '')) button.classList.add('gg330-sunlight');
      }
    };
    markSunlight();

    // Keep Standard and Falcon Society access independent and visibly understandable.
    const locker = shop?.querySelector('.native-shop-member-entry');
    if (locker && !locker.dataset.gg330Locker) {
      locker.dataset.gg330Locker = 'true';
      const standard = locker.querySelector('[data-shop-exclusive="members"]');
      const society = locker.querySelector('[data-shop-exclusive="falcon-society"]');
      const note = (text, cls) => {
        const p = document.createElement('p'); p.className = 'gg330-shop-note ' + (cls || ''); p.textContent = text; return p;
      };
      if (standard) standard.before(note('Active Standard members · membership verified before access.'));
      if (society) society.before(note('Falcon Society · separate approval and personal passcode required.', 'gg330-society-note'));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
