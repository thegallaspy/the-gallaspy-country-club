
(() => {
  'use strict';

  function important(node, property, value) {
    if (node && (
      node.style.getPropertyValue(property) !== value ||
      node.style.getPropertyPriority(property) !== 'important'
    )) {
      node.style.setProperty(
        property,
        value,
        'important'
      );
    }
  }

  function polish() {

    // One back arrow. Existing navigation event stays intact.
    const back = document.querySelector(
      '#myDashboardNavigation.my-v3-detail-open ' +
      'button[data-my-view="overview"]'
    );

    if (back && back.textContent.trim() !== '← Back to profile') {
      back.textContent = '← Back to profile';
    }

    // Correct the contrast at the actual rendered elements.
    const performance = document.getElementById(
      'myGolfPerformance'
    );

    if (performance) {

      const hero = performance.querySelector('.gg21-hero');

      if (hero && hero.querySelector('.gg21-grid')) {
        important(hero, 'background', 'transparent');
        important(hero, 'border', '0px');
        important(hero, 'padding', '0px');
      }

      performance.querySelectorAll('h2,h3,h4').forEach(title => {

        const name = title.textContent.trim().toLowerCase();

        if (name === 'your game' && hero) {
          title.classList.add('gg230-duplicate-title');
          important(title, 'display', 'none');
        }

        if (
          name === 'shot performance' ||
          name === 'performance telemetry'
        ) {
          title.classList.add('gg230-readable-title');
          important(title, 'color', '#FFFFFF');
          important(title, '-webkit-text-fill-color', '#FFFFFF');
          important(title, 'opacity', '1');
        }

      });

      performance.querySelectorAll('.my-empty').forEach(copy => {
        copy.classList.add('gg230-readable-copy');
        important(copy, 'color', '#C1CDDC');
        important(copy, '-webkit-text-fill-color', '#C1CDDC');
      });

    }

    const points = document.getElementById('myClubPoints');

    points?.querySelectorAll('button').forEach(button => {
      if (button.textContent.trim().toLowerCase() === 'refresh points') {
        button.classList.add('gg231-refresh');
      }
    });

    document.querySelectorAll('.play-delete').forEach(button => {
      if (button.textContent.trim() === 'DELETE') {
        button.textContent = 'Delete local round';
      }
    });

  }

  function initialize() {

    polish();

    const root = document.getElementById('nativeContent');

    if (!root) return;

    let pending = false;

    const observer = new MutationObserver(() => {

      if (pending) return;

      pending = true;

      requestAnimationFrame(() => {
        pending = false;
        polish();
      });

    });

    observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'hidden']
    });

    console.info('Gallaspy V2.31 loaded');

  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      initialize,
      {once: true}
    );
  } else {
    initialize();
  }

})();

