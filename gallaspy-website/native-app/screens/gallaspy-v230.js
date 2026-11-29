
(() => {
  'use strict';

  function polish() {

    // Remove the redundant title, not its data or controls.
    const performance = document.getElementById(
      'myGolfPerformance'
    );

    if (
      performance &&
      performance.classList.contains('gg229-unified')
    ) {
      for (const child of performance.children) {
        if (
          child.tagName === 'H3' &&
          child.textContent.trim().toLowerCase() === 'your game'
        ) {
          child.classList.add('gg230-redundant');
        }
      }
    }

    // Correct championship brand spacing.
    const compete = document.getElementById('ggHomeCompete');

    if (compete) {
      for (const title of compete.querySelectorAll('h2,h3')) {
        if (title.textContent.trim() === 'TheGallaspy™') {
          title.textContent = 'The Gallaspy™';
        }
      }
    }

    // Accessible names for compact controls.
    document.querySelectorAll('.gg226-pocket-button')
      .forEach(button => {
        if (!button.hasAttribute('aria-label')) {
          button.setAttribute(
            'aria-label',
            'Open Caddie’s Pocket'
          );
        }
      });

    const search = document.getElementById(
      'communityGolferQuery'
    );

    if (search && !search.hasAttribute('aria-label')) {
      search.setAttribute(
        'aria-label',
        'Find golfers by username'
      );
    }
  }

  function initialize() {
    polish();

    const root = document.getElementById('nativeContent');
    if (!root) return;

    let scheduled = false;

    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;

      requestAnimationFrame(() => {
        scheduled = false;
        polish();
      });
    });

    observer.observe(root, {
      childList: true,
      subtree: true
    });

    console.info('Gallaspy V2.30 final polish loaded');
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      initialize,
      { once: true }
    );
  } else {
    initialize();
  }
})();

