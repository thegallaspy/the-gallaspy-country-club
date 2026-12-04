(() => {
  "use strict";

  async function initialize() {
    const settings = document.getElementById("mySettingsPanel");
    if (!settings || !window.Capacitor?.isNativePlatform?.()) return;

    let build;
    try {
      const response = await fetch("./review-build.json", { cache: "no-store" });
      if (!response.ok) return;
      build = await response.json();
      if (!/^[a-f\d]{40}$|^unknown$/.test(build?.commit)) return;
    } catch {
      return;
    }

    const debug = document.createElement("details");
    const title = document.createElement("summary");
    title.textContent = "Development build diagnostics";
    const info = document.createElement("pre");
    info.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;font-size:.85rem";
    info.setAttribute("aria-live", "polite");
    debug.append(title, info);
    settings.append(debug);

    let generation = 0;
    async function refresh() {
      const version = ++generation;
      if (!debug.open) return;
      const root = document.documentElement;
      const shell = document.querySelector(".app");
      const weather = window.gallaspyLiveWeather?.diagnostics();
      const theme = window.gallaspyTheme?.get();
      const background = shell ? getComputedStyle(shell).backgroundImage : "";
      const asset = background.match(/url\(["']?[^)"']*?(assets\/backgrounds\/[\w./-]+)["']?\)/)?.[1];
      let assetStatus = "No scene asset selected";
      if (asset) {
        const image = new Image();
        image.src = new URL(asset, document.baseURI).href;
        try {
          await image.decode();
          assetStatus = `Loaded (${image.naturalWidth} × ${image.naturalHeight})`;
        } catch {
          assetStatus = "Missing or unreadable";
        }
      }
      if (generation !== version || !debug.open) return;
      info.textContent = [
        `Commit: ${build.commit}`,
        `Web source: ${build.sourceState}`,
        `Built: ${build.builtAt}`,
        `Version: ${build.version} (${build.build})`,
        `Appearance: ${({ sun: "Light", moon: "Dark", auto: "Auto" })[theme?.preference] || "Unknown"}`,
        `Interface theme: ${root.dataset.circadian || "Unavailable"}`,
        `Weather: ${weather?.condition || "Unavailable"}`,
        `Weather source: ${weather?.source || "Unavailable"}`,
        `Location permission: ${weather?.location || "Unknown"}`,
        `Live Sky: ${weather?.initialized ? "Initialized" : "Not initialized"}`,
        `Environment: ${root.dataset.environment || "No live scene"}`,
        `Scene daylight: ${root.dataset.environmentLight || "Unknown"}`,
        `Scene asset: ${asset || "None"}`,
        `Asset status: ${assetStatus}`
      ].join("\n");
    }

    debug.addEventListener("toggle", refresh);
    for (const event of ["gallaspy:live-weather-changed", "gallaspy:device-location-changed", "gallaspy:theme-changed"]) {
      window.addEventListener(event, refresh);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    void initialize();
  }
})();
