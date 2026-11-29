(() => {
  'use strict';

  // Capacitor App Links / Universal Links: handle only Gallaspy round invitations.
  // OS-level associated-domain files and native entitlements are required separately.
  function handle(urlValue) {
    try {
      const url = new URL(urlValue);
      if (url.protocol !== 'https:' || url.hostname !== 'thegallaspy.com' ||
          url.pathname !== '/host-a-round') return false;
      const round = url.searchParams.get('round');
      if (!round || !/^[0-9a-f]{8}-[0-9a-f-]{27,40}$/i.test(round)) return false;
      return window.gallaspyOpenRoundInvite?.(round) === true;
    } catch {
      return false;
    }
  }

  const app = window.Capacitor?.Plugins?.App;
  if (!app || !window.Capacitor?.isNativePlatform?.()) return;

  try {
    app.addListener('appUrlOpen', event => {
      if (event?.url) handle(event.url);
    });
    app.getLaunchUrl?.().then(result => {
      if (result?.url) handle(result.url);
    }).catch(() => {});
  } catch {
    // Preserve normal navigation if App plugin initialization is unavailable.
  }
})();
