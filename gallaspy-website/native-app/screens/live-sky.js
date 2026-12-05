(() => {
  "use strict";

  const courses = {
    yates: { label: "Charlie Yates", latitude: 33.743005, longitude: -84.315685 },
    holmes: { label: 'Alfred "Tup" Holmes', latitude: 33.70969, longitude: -84.46259 },
    jones: { label: "Bobby Jones", latitude: 33.81731, longitude: -84.40119 }
  };
  const previews = {
    sun: ["clear-day", "Sun preview", "☀", 8],
    cloud: ["cloudy", "Cloud preview", "☁", 13],
    rain: ["rain", "Rain preview", "☂", 22],
    night: ["clear-night", "Night preview", "☾", 5]
  };
  const REFRESH_MS = 15 * 60_000;
  let snapshot = null;
  let localSnapshot = null;
  let lastAttempt = 0;
  let loading = false;
  let pendingLocation;
  let devicePoint;
  let devicePointTime = 0;
  let activeRequest;
  let source = "current";
  let simulation = "live";
  let initialized = false;
  let locationStatus = "Not requested";
  window.gallaspyLiveWeather = Object.freeze({
    snapshot: () => snapshot,
    diagnostics: () => {
      const fresh = snapshot && snapshot.expiresAt > Date.now();
      return {
        initialized,
        location: locationStatus,
        condition: simulation !== "live" ? "Developer preview" : fresh ? snapshot.label : "Unavailable",
        source: loading ? "Fetching" : fresh ? snapshot.local ? "Open-Meteo · device location" : "Open-Meteo · selected course" : snapshot ? "Stale" : "Unavailable"
      };
    }
  });

  function make(tag, className, copy) {
    const node = document.createElement(tag);
    node.className = className;
    if (copy) node.textContent = copy;
    return node;
  }

  function sky(code, isDay) {
    if ([95, 96, 99].includes(code)) return ["rain", "Thunderstorms", "ϟ"];
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ["rain", "Rain", "☂"];
    if ([71, 73, 75, 77, 85, 86].includes(code)) return ["cloudy", "Snow", "❄"];
    if (code === 45 || code === 48) return ["cloudy", "Fog", "☁"];
    if (code === 2 || code === 3) return ["cloudy", code === 2 ? "Partly cloudy" : "Overcast", "☁"];
    if (code === 0 || code === 1) return [isDay ? "clear-day" : "clear-night",
      code === 1 ? "Mostly clear" : isDay ? "Clear sky" : "Clear night", isDay ? "☀" : "☾"];
    return ["cloudy", "Conditions unavailable", "☁"];
  }

  function environmentFor(weather, seconds) {
    const { code, condition, isDay, solarTransitions } = weather;
    const daylight = solarTransitions.find(event => event.time <= seconds)?.daylight ?? isDay;
    const solar = daylight && solarTransitions.find(event => event.daylight
      ? seconds >= event.time && seconds - event.time <= 45 * 60
      : seconds <= event.time && event.time - seconds <= 45 * 60);

    let environment;
    if ([95, 96, 99].includes(code)) environment = "thunderstorm";
    else if (condition === "rain") environment = daylight ? "rain" : "night-rain";
    else if (code === 45 || code === 48) environment = "fog";
    else if ([71, 73, 75, 77, 85, 86].includes(code)) environment = "snow";
    else if (code === 2 || code === 3) environment = daylight
      ? code === 2 ? "partly-cloudy" : "overcast"
      : "cloudy-night";
    else if (code === 0 || code === 1) environment = !daylight ? "clear-night"
      : solar ? solar.daylight ? "sunrise" : "sunset" : "sunny";
    return { environment, daylight };
  }

  // Only fresh, authorized local weather controls the shared shell.
  function ensurePhotoSky() {
    const app = document.querySelector(".app");
    if (!app || app.querySelector("#ggPhotoSky")) return;
    const layer = document.createElement("div");
    layer.id = "ggPhotoSky";
    layer.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 5; i++) {
      const cloud = document.createElement("img");
      cloud.className = "gg-photo-cloud";
      cloud.alt = "";
      cloud.decoding = "async";
      cloud.src = "./assets/3d/weather/cloud-day-0" + (i+1) + ".png";
      cloud.addEventListener("error", () => cloud.hidden = true);
      layer.append(cloud);
    }
    const sun = document.createElement("img");
    sun.className = "gg-photo-sun";
    sun.alt = "";
    sun.src = "./assets/3d/weather/sun.png";
    sun.addEventListener("error", () => sun.hidden = true);
    layer.append(sun);
    const moon = document.createElement("img");
    moon.className = "gg-photo-moon"; moon.alt = "";
    moon.src = "./assets/3d/weather/moon.png";
    moon.addEventListener("error", () => moon.hidden = true);
    layer.append(moon);
    const stars = document.createElement("div"); stars.className = "gg-photo-stars";
    const rain = document.createElement("div"); rain.className = "gg-photo-rain";
    for (let i=0;i<48;i++) {
      const drop = document.createElement("i");
      drop.style.setProperty("--x", ((i*37)%101)+"%");
      drop.style.setProperty("--delay", -(i%17)/10+"s");
      drop.style.setProperty("--duration", (.55+(i%7)*.08)+"s");
      rain.append(drop);
      const star = document.createElement("i");
      star.style.left = ((i*37)%97)+"%";
      star.style.top = ((i*23)%91)+"%";
      star.style.opacity = String(.25+(i%5)*.14);
      stars.append(star);
    }
    layer.append(stars,rain);
    app.prepend(layer);
  }

  function paintEnvironment(now = Date.now()) {
    ensurePhotoSky();
    const root = document.documentElement;
    const state = localSnapshot?.expiresAt > now ? environmentFor(localSnapshot, now / 1000) : null;
    if (!state?.environment) {
      delete root.dataset.environment;
      delete root.dataset.environmentLight;
      root.style.removeProperty("--gg-cloud-cover");
      root.style.removeProperty("--gg-wind-direction");
      root.style.removeProperty("--gg-wind-factor");
      return;
    }

    const { environment, daylight } = state;
    root.dataset.environment = environment;
    root.dataset.environmentLight = daylight ? "day" : "night";
    const eastward = -Math.sin(localSnapshot.windDeg * Math.PI / 180);
    root.style.setProperty("--gg-wind-direction", eastward < -.1 ? "reverse" : "normal");
    root.style.setProperty("--gg-wind-factor", String(Math.max(.45,Math.min(2,1.4-localSnapshot.windMph/30))));
    if (Number.isFinite(localSnapshot.cloudCover)) {
      root.style.setProperty("--gg-cloud-cover", String(Math.max(0, Math.min(100, localSnapshot.cloudCover)) / 100));
    } else {
      root.style.removeProperty("--gg-cloud-cover");
    }
  }

  function direction(degrees) {
    return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(degrees / 45) % 8];
  }

  function selectField(id, text, options) {
    const label = make("label", "live-sky-field", text);
    label.htmlFor = id;
    const select = make("select", "");
    select.id = id;
    for (const [value, caption] of options) select.add(new Option(caption, value));
    label.append(select);
    return { label, select };
  }

  function locate(fresh = false) {
    if (document.hidden) return Promise.resolve(null);
    if (!navigator.geolocation) {
      locationStatus = "Unavailable";
      return Promise.resolve(null);
    }
    if (pendingLocation) return pendingLocation;
    if (!fresh && Date.now() - devicePointTime < 10 * 60_000) {
      return Promise.resolve(devicePoint);
    }
    const complete = (resolve, point, status) => {
      locationStatus = status;
      devicePoint = point;
      devicePointTime = Date.now();
      resolve(point);
      window.dispatchEvent(new Event("gallaspy:device-location-changed"));
    };
    pendingLocation = new Promise(resolve => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => complete(resolve, { latitude: coords.latitude, longitude: coords.longitude }, "Granted"),
        error => complete(resolve, null, error.code === 1 ? "Denied" : "Permission unknown · location fix unavailable"),
        { enableHighAccuracy: false, timeout: 7_000, maximumAge: fresh ? 0 : 10 * 60_000 }
      );
    }).finally(() => { pendingLocation = null; });
    return pendingLocation;
  }

  window.gallaspyDeviceLocation = Object.freeze({
    refresh: locate,
    snapshot: () => devicePoint
  });

  function start() {
    const play = document.getElementById("nativePlayScreen");
    const heading = play?.querySelector(".play-heading");
    if (!heading) return;

    const scene = make("div", "live-sky-scene");
    scene.setAttribute("aria-hidden", "true");
    scene.append(make("span", "live-sky-orb"), make("span", "live-sky-cloud live-sky-cloud-front"),
      make("span", "live-sky-cloud live-sky-cloud-back"), make("span", "live-sky-stars"));
    const rain = make("span", "live-sky-rain");
    for (let index = 0; index < 20; index++) {
      const drop = make("i", "live-sky-drop");
      drop.style.setProperty("--drop-left", `${(index * 37) % 100}%`);
      drop.style.setProperty("--drop-delay", `-${index * 0.13}s`);
      drop.style.setProperty("--drop-speed", `${0.8 + (index % 5) * 0.16}s`);
      rain.append(drop);
    }
    scene.append(rain);

    const disclosure = make("details", "live-sky-disclosure");
    const trigger = make("summary", "live-sky-hero");
    const titles = make("div", "live-sky-copy");
    const title = heading.querySelector("h2");
    if (title) titles.append(title);
    const subtitle = [...heading.querySelectorAll("p")].find(node => !node.classList.contains("intro-label"));
    if (subtitle) {
      subtitle.hidden = false;
      subtitle.textContent = "Weather and tools for your next round.";
      titles.append(subtitle);
    }
    const pill = make("div", "live-sky-pill");
    const icon = make("span", "live-sky-icon", "☁");
    icon.setAttribute("aria-hidden", "true");
    const telemetry = make("span", "live-sky-telemetry", "Loading weather…");
    const windArrow = make("span", "live-sky-wind-arrow", "↑");
    windArrow.hidden = true;
    windArrow.setAttribute("aria-hidden", "true");
    const insight = make("span", "live-sky-insight");
    pill.append(icon, telemetry, windArrow, insight);
    trigger.append(scene, titles, pill, make("span", "live-sky-expand", "Hourly & wind impact"));

    const drawer = make("div", "live-sky-drawer");
    const location = make("p", "live-sky-location");
    const course = selectField("liveSkyCourse", "Forecast location", [
      ["current", "Current Location"], ...Object.entries(courses).map(([key, value]) => [key, value.label])
    ]);
    course.select.addEventListener("change", () => {
      source = course.select.value;
      snapshot = null;
      window.dispatchEvent(new Event("gallaspy:live-weather-changed"));
      void refresh();
    });
    const nearbyCourses = new Map();
    const nearbyButton = make("button", "live-sky-retry", "Find nearby courses");
    nearbyButton.type = "button";
    const nearbyStatus = make("p", "live-sky-location live-sky-nearby-status");
    nearbyStatus.setAttribute("role", "status");
    const attribution = make("a", "live-sky-map-credit", "© OpenStreetMap contributors");
    attribution.href = "https://www.openstreetmap.org/copyright";
    attribution.target = "_blank";
    attribution.rel = "noopener noreferrer";
    attribution.hidden = true;
    nearbyButton.addEventListener("click", async () => {
      nearbyButton.disabled = true;
      nearbyStatus.textContent = "Finding nearby courses…";
      try {
        const point = await locate(true);
        if (!point) {
          nearbyStatus.textContent = "Allow location access to find nearby courses, or choose an Atlanta preset.";
          return;
        }
        const found = await window.gallaspyNearbyCourses.fetchNearby(point);
        if (!found.length) {
          nearbyStatus.textContent = "No mapped courses found within about 25 miles.";
          return;
        }
        course.select.querySelector("optgroup")?.remove();
        const group = document.createElement("optgroup");
        group.label = "Nearby courses";
        nearbyCourses.clear();
        for (const result of found) {
          nearbyCourses.set(result.id, { ...result, label: result.name });
          const access = result.publicAccess ? "" : " · access unverified";
          group.append(new Option(`${result.name} · ${result.distanceMiles.toFixed(1)} mi${access}`, result.id));
        }
        course.select.append(group);
        if (nearbyCourses.has(source)) course.select.value = source;
        else if (source.startsWith("osm-")) {
          course.select.value = "current";
          course.select.dispatchEvent(new Event("change"));
        }
        nearbyStatus.textContent = "Choose a nearby course above. Distances are straight-line estimates.";
        attribution.hidden = false;
      } catch {
        nearbyStatus.textContent = "Couldn’t load nearby courses. Try again or choose a preset.";
      } finally {
        nearbyButton.disabled = false;
      }
    });
    const hourly = make("ul", "live-sky-hourly");
    hourly.setAttribute("aria-label", "Next six hours");
    const advice = make("p", "live-sky-advice");
    const retry = make("button", "live-sky-retry", "Retry weather");
    retry.type = "button";
    retry.addEventListener("click", refresh);
    const motion = make("button", "live-sky-retry", "Enable tilt");
    motion.type = "button";
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => { motion.hidden = reduced.matches || !window.DeviceOrientationEvent; };
    syncMotion();
    reduced.addEventListener("change", syncMotion);
    let tiltEnabled = false;
    let baseline;
    window.addEventListener("deviceorientation", ({ beta, gamma }) => {
      if (!tiltEnabled || reduced.matches || play.hidden || heading.hidden ||
          !Number.isFinite(beta) || !Number.isFinite(gamma)) return;
      baseline ??= { beta, gamma };
      const shift = delta => Math.max(-8, Math.min(8, delta / 3));
      scene.style.setProperty("--sky-tilt-x", `${shift(gamma - baseline.gamma)}px`);
      scene.style.setProperty("--sky-tilt-y", `${shift(beta - baseline.beta)}px`);
    });
    motion.addEventListener("click", async () => {
      if (!tiltEnabled && typeof window.DeviceOrientationEvent.requestPermission === "function") {
        try {
          if (await window.DeviceOrientationEvent.requestPermission() !== "granted") {
            motion.textContent = "Tilt unavailable";
            return;
          }
        } catch {
          motion.textContent = "Tilt unavailable";
          return;
        }
      }
      tiltEnabled = !tiltEnabled;
      baseline = undefined;
      scene.style.removeProperty("--sky-tilt-x");
      scene.style.removeProperty("--sky-tilt-y");
      motion.textContent = tiltEnabled ? "Disable tilt" : "Enable tilt";
      motion.setAttribute("aria-pressed", String(tiltEnabled));
    });
    motion.setAttribute("aria-pressed", "false");
    drawer.append(course.label, nearbyButton, nearbyStatus, attribution, location, hourly, advice, retry, motion);
    disclosure.append(trigger, drawer);
    heading.replaceChildren(disclosure);
    heading.classList.add("live-sky-heading");
    initialized = true;

    const settings = document.getElementById("mySettingsPanel");
    if (settings) {
      const field = selectField("liveSkySimulation", "Developer weather preview", [
        ["live", "Live"], ["sun", "Sun"], ["cloud", "Cloud"], ["rain", "Rain"], ["night", "Night"]
      ]);
      settings.append(field.label);
      field.select.addEventListener("change", () => {
        simulation = field.select.value;
        render();
      });
    }

    function render() {
      paintEnvironment();
      const preview = previews[simulation];
      const now = Date.now() / 1000;
      const live = snapshot && snapshot.expiresAt > Date.now() && (source !== "current" || snapshot.local) ? snapshot : null;
      const state = live && environmentFor(live, now);
      const daylight = state?.daylight;
      const scenes = {
        sunny: "clear-day", sunrise: "golden-hour", sunset: "golden-hour",
        "clear-night": "clear-night", "cloudy-night": "cloudy-night",
        rain: "rain", "night-rain": "rain", thunderstorm: "rain"
      };
      trigger.toggleAttribute("data-local-scene", !preview && source === "current");
      trigger.dataset.sky = preview?.[0] || scenes[state?.environment] || "cloudy";
      icon.textContent = preview?.[2] || (live?.condition === "rain" || live?.condition === "cloudy" ? live.icon : daylight ? live?.icon === "☾" ? "☀" : live?.icon || "☁" : live ? "☾" : "☁");
      const wind = Math.max(0, Math.min(45, preview?.[3] ?? snapshot?.windMph ?? 0));
      scene.style.setProperty("--cloud-speed", `${36 - wind * 0.62}s`);
      const lateralWind = preview ? -wind : -wind * Math.sin((snapshot?.windDeg ?? 0) * Math.PI / 180);
      scene.style.setProperty("--rain-angle", `${-lateralWind * .8}deg`);
      scene.style.setProperty("--rain-drift", `${lateralWind * 1.2}px`);
      scene.style.setProperty("--cloud-travel", `${lateralWind / 2}%`);
      const cloudCover = snapshot?.cloudCover;
      scene.style.setProperty("--sky-cloud-opacity", Number.isFinite(cloudCover) ? Math.max(.2, Math.min(1, cloudCover / 100)) : 1);
      const precipitation = snapshot?.precipitation;
      scene.style.setProperty("--sky-rain-opacity", Number.isFinite(precipitation) ? Math.max(.25, Math.min(.85, precipitation / 4)) : .65);
      const stale = snapshot && snapshot.expiresAt <= Date.now();
      const thunderstorm = !preview && !stale && [95, 96, 99].includes(snapshot?.code);
      insight.textContent = thunderstorm
        ? "Thunderstorm reported. Leave the course and seek shelter indoors."
        : !preview && snapshot && !stale
        ? snapshot.condition === "rain" ? "Softer greens likely"
          : snapshot.windMph >= 12 ? "Headwind? Club up" : "Light wind"
        : "";
      insight.hidden = !insight.textContent;
      telemetry.textContent = preview?.[1] || (snapshot
        ? `${snapshot.tempF}°F · ${snapshot.windMph} mph ${direction(snapshot.windDeg)} · ${snapshot.label}${stale ? " · Last update" : ""}`
        : loading ? "Loading weather…" : "Weather unavailable");
      windArrow.hidden = Boolean(preview) || !snapshot;
      retry.hidden = loading || Boolean(snapshot && !stale);
      if (snapshot) windArrow.style.transform = `rotate(${snapshot.windDeg + 180}deg)`;
      location.textContent = snapshot?.location || (source === "current" && !loading && !devicePoint
        ? "Allow location access or choose a course for its forecast." : "Hourly forecast unavailable");
      hourly.replaceChildren();
      if (!snapshot) {
        advice.textContent = "";
        return;
      }
      const clock = new Intl.DateTimeFormat("en-US", {
        hour: "numeric", minute: "2-digit", timeZone: snapshot.timeZone
      });
      const calendar = new Intl.DateTimeFormat("en-CA", {
        year: "numeric", month: "2-digit", day: "2-digit", timeZone: snapshot.timeZone
      });
      const today = calendar.format(now * 1000);
      const solar = snapshot.solarTransitions.filter(event => calendar.format(event.time * 1000) === today);
      const sunrise = solar.find(event => event.daylight);
      const sunset = solar.find(event => !event.daylight);
      if (sunrise && sunset) {
        location.textContent += ` · Sunrise ${clock.format(sunrise.time * 1000)} · Sunset ${clock.format(sunset.time * 1000)}`;
      }
      for (const hour of snapshot.hourly) {
        const item = make("li", "live-sky-hour");
        const [, condition, symbol] = sky(hour.code, hour.isDay);
        const chance = Number.isFinite(hour.rain) ? `${Math.round(hour.rain)}% rain` : "Rain chance —";
        item.setAttribute("aria-label", `${clock.format(hour.time * 1000)}, ${condition}, ${Math.round(hour.temp)} degrees, ${chance}`);
        item.append(make("span", "", clock.format(hour.time * 1000)),
          make("span", "", symbol), make("strong", "", `${Math.round(hour.temp)}°`),
          make("span", "", chance));
        hourly.append(item);
      }
      advice.textContent = thunderstorm ? "If you hear thunder, get inside a substantial building or a hard-topped vehicle. Wait 30 minutes after the last thunder before returning." : "Into the wind, consider clubbing up. With the wind, consider clubbing down. Check your target line and gusts before choosing.";
    }

    async function refresh() {
      activeRequest?.abort();
      const controller = new AbortController();
      activeRequest = controller;
      const selected = source;
      loading = true;
      lastAttempt = Date.now();
      render();
      try {
        const preset = courses[selected] || nearbyCourses.get(selected);
        const coordinates = preset || await locate();
        if (controller.signal.aborted) return;
        if (!coordinates) {
          if (selected === "current") localSnapshot = null;
          snapshot = null;
          return;
        }
        const url = new URL("https://api.open-meteo.com/v1/forecast");
        for (const [key, value] of Object.entries({
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          current: "temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,is_day",
          hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
          daily: "sunrise,sunset",
          temperature_unit: "fahrenheit",
          wind_speed_unit: "mph",
          timezone: "auto",
          timeformat: "unixtime",
          forecast_days: 2
        })) url.searchParams.set(key, String(value));

        const timer = setTimeout(() => controller.abort(), 9_000);
        let data;
        try {
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) throw new Error("Weather unavailable");
          data = await response.json();
        } finally {
          clearTimeout(timer);
        }
        const current = data.current;
        if (![current?.temperature_2m, current?.wind_speed_10m, current?.wind_direction_10m,
          current?.weather_code, current?.time].every(Number.isFinite) ||
          (current.is_day !== 0 && current.is_day !== 1)) throw new Error("Incomplete weather");

        const isDay = current.is_day === 1;
        const [condition, label, symbol] = sky(current.weather_code, isDay);
        const hourlyData = data.hourly;
        const hours = Array.isArray(hourlyData?.time) ? hourlyData.time.map((time, index) => ({
          time, temp: hourlyData.temperature_2m?.[index],
          code: hourlyData.weather_code?.[index], rain: hourlyData.precipitation_probability?.[index],
          isDay: hourlyData.is_day?.[index] === 1
        })).filter(hour => Number.isFinite(hour.time) && Number.isFinite(hour.temp) &&
          hour.time > Date.now() / 1000).slice(0, 6) : [];
        const solarTransitions = [
          ...(data.daily?.sunrise || []).filter(Number.isFinite).map(time => ({ time, daylight: true })),
          ...(data.daily?.sunset || []).filter(Number.isFinite).map(time => ({ time, daylight: false }))
        ].sort((a, b) => b.time - a.time);
        if (controller.signal.aborted) return;
        let timeZone;
        try { timeZone = new Intl.DateTimeFormat("en", { timeZone: data.timezone }).resolvedOptions().timeZone; }
        catch { timeZone = undefined; }

        snapshot = Object.freeze({
          tempF: Math.round(current.temperature_2m),
          windMph: Math.round(current.wind_speed_10m),
          windDeg: ((current.wind_direction_10m % 360) + 360) % 360,
          code: current.weather_code, cloudCover: current.cloud_cover, precipitation: current.precipitation,
          condition, label, isDay, icon: symbol, timeZone,
          location: (preset?.label || "Near your location") + " · Open-Meteo",
          hourly: hours, solarTransitions,
          expiresAt: Math.min(Date.now() + 2 * REFRESH_MS, current.time * 1000 + 2 * REFRESH_MS),
          local: selected === "current"
        });
        if (selected === "current") localSnapshot = snapshot.local ? snapshot : null;
      } catch {
        if (activeRequest === controller) snapshot = null;
      } finally {
        if (activeRequest === controller) {
          loading = false;
          render();
          window.dispatchEvent(new Event("gallaspy:live-weather-changed"));
        }
      }
    }

    function refreshIfVisible() {
      document.documentElement.toggleAttribute("data-environment-paused", document.hidden);
      if (document.hidden) return;
      paintEnvironment();
      if (!loading && (devicePoint || (!play.hidden && !heading.hidden) || lastAttempt) &&
          Date.now() - lastAttempt >= REFRESH_MS) refresh();
      else if (!play.hidden && !heading.hidden) render();
    }
    const observer = new MutationObserver(refreshIfVisible);
    for (const node of [play, heading]) observer.observe(node, { attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("visibilitychange", refreshIfVisible);
    window.addEventListener("gallaspy:device-location-changed", refreshIfVisible);
    setInterval(refreshIfVisible, 60_000);
    refreshIfVisible();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
