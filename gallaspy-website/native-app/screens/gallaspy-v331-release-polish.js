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
