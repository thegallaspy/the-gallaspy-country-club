(() => {
  "use strict";

  function mountPillars() {
    const lockup = document.querySelector(".gallaspy-welcome-tagline.gg-pillar-lockup");
    if (!lockup) return;

    const anchors = [
      "#nativeHomeScreen .gg42-welcome",
      "#nativeEventScreen .gallaspy-hub-hero h1",
      "#nativeShopLanding > h3",
      "#myMembershipSection > h3",
      ".gg322-dialog > h2"
    ];

    for (const selector of anchors) {
      const anchor = document.querySelector(selector);
      if (!anchor) continue;
      const edition = lockup.cloneNode(true);
      edition.classList.remove("gallaspy-welcome-tagline");
      anchor.after(edition);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountPillars, { once: true });
  } else {
    mountPillars();
  }
})();
