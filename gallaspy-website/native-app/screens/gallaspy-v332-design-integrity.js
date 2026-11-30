(() => {
  'use strict';
  // Native preview integrity check. Never replace user data or navigate to the website.
  const expected = 'V3.32';
  const app = document.querySelector('.app');
  const banner = document.getElementById('gallaspyNativeDesignAlert');
  if (!app || !banner) return;

  const valid = () => {
    const tabs = document.querySelectorAll('.tabbar .tabs > .tab');
    const names = [...tabs].map(tab => (tab.getAttribute('aria-label') || tab.textContent || '').trim().toLowerCase());
    return tabs.length >= 5 &&
      ['clubhouse', 'schedule', 'play', 'pro shop', 'my gallaspy'].every(n => names.some(x => x.includes(n))) &&
      !!document.getElementById('ggHomePlay') &&
      !!document.getElementById('ggHomeCompete') &&
      !!document.getElementById('ggHomeGather');
  };

  const verify = () => {
    if (app.hidden) return;
    if (valid()) {
      banner.hidden = true;
      app.removeAttribute('data-native-integrity-failed');
      document.documentElement.dataset.gallaspyNativeVersion = expected;
      return;
    }
    app.setAttribute('data-native-integrity-failed', 'true');
    banner.hidden = false;
    banner.setAttribute('role', 'alert');
    banner.querySelector('[data-native-version]').textContent = expected;
  };

  // Let all screen scripts finish; recheck the moment the authenticated app becomes visible.
  window.setTimeout(verify, 1600);
  new MutationObserver(() => window.setTimeout(verify, 250))
    .observe(app, {attributes:true, attributeFilter:['hidden']});
  banner.querySelector('[data-native-retry]')?.addEventListener('click', () => window.location.reload());
})();
