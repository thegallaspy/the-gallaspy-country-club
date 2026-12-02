(() => {
  'use strict';
  // V3.31 mobile-only presentation. Keep original click handlers and access verification.
  function init() {
    const shop = document.getElementById('nativeShopScreen');
    if (!shop || shop.dataset.gg331Polish) return;
    shop.dataset.gg331Polish = 'true';

    // Separate the two distinct membership pathways without cloning or replacing buttons.
    // The existing shop.js listener remains attached when the button moves in the DOM.
    const locker = shop.querySelector('.native-shop-member-entry');
    const societyButton = locker?.querySelector('[data-shop-exclusive="falcon-society"]');
    if (locker && societyButton && !shop.querySelector('.gg331-society-access')) {
      const section = document.createElement('section');
      section.className = 'gg331-society-access';
      section.setAttribute('aria-label', 'Falcon Society private collection');
      const eyebrow = document.createElement('p');
      eyebrow.className = 'intro-label';
      eyebrow.textContent = 'BY APPROVAL ONLY';
      const title = document.createElement('h3');
      title.textContent = 'FALCON SOCIETY.';
      const oldNote = locker.querySelector('.gg330-society-note');
      const description = oldNote || document.createElement('p');
      if (!oldNote) description.textContent = 'Separate approval and personal passcode required.';
      description.classList.add('gg331-society-description');
      section.append(eyebrow, title, description, societyButton);
      locker.after(section);
      const lockerLabel = locker.querySelector('.intro-label');
      if (lockerLabel) lockerLabel.textContent = 'STANDARD MEMBERS';
    }


    // Keep the existing search and refresh controls, but place them in a single feed toolbar.
    const feed = document.getElementById('communityTimelineView');
    const refresh = document.getElementById('communityRefreshPosts');
    const heading = feed?.querySelector('.community-feed-heading');
    if (heading && refresh && !feed.querySelector('.gg335-feed-heading')) {
      const row = document.createElement('div');
      row.className = 'gg335-feed-heading';
      heading.before(row);
      row.append(heading, refresh);
      refresh.setAttribute('aria-label','Refresh club feed');
    }
    // Compact toolbar preserves the live composer, search, refresh and filter handlers.
    const searchRow = feed?.querySelector('.gg301-feed-title');
    const search = searchRow?.querySelector('.gg301-search-toggle');
    const compose = feed?.querySelector('.ng-compose-toggle');
    const composer = feed?.querySelector('.community-composer');
    if (search && compose && composer && !feed.querySelector('.gg-final-feed-tools')) {
      const tools = document.createElement('div');
      tools.className = 'gg-final-feed-tools';
      composer.before(tools);
      tools.append(search, compose);
      searchRow.hidden = true;
    }
        // Move the original Falcon-only copy with its original access button.
    const falconCopy = locker?.querySelector('.gg325-falcon-copy');
    if (falconCopy) {
      const target = shop.querySelector('.gg331-society-description');
      if (target) falconCopy.remove();
      else shop.querySelector('.gg331-society-access')?.prepend(falconCopy);
    }
    // Mark the shared dialog for presentation only, never for access authorization.
    const dialog = document.getElementById('membersLockerDialog');
    if (dialog) {
      const update = () => { dialog.dataset.ggCollection = /FALCON SOCIETY/i.test(dialog.querySelector('h2')?.textContent || '') ? 'falcon' : 'members'; };
      const title = dialog.querySelector('h2');
      if (title) new MutationObserver(update).observe(title,{childList:true,subtree:true,characterData:true});
      update();
    }
    // Preserve dynamic progress data; collapse only genuinely empty progress panels.
    const panels = document.querySelectorAll('#nativePlayScreen [data-play-panel="progress"]');
    for (const panel of panels) {
      const update = () => { panel.classList.toggle('gg335-empty-progress', !panel.textContent.trim() && !panel.querySelector('button,input,select,canvas,svg,img')); };
      new MutationObserver(update).observe(panel,{childList:true,subtree:true,characterData:true});
      update();
    }

    // Clarify the active playing display toggle without altering its existing behavior.
    const sunlight = document.querySelector('#nativePlayScreen .gg325-sunlight');
    if (sunlight) {
      sunlight.classList.add('gg330-sunlight');
      sunlight.setAttribute('aria-label', 'Toggle sunlight display mode');
      sunlight.setAttribute('title', 'Improve scorecard visibility in bright conditions');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
