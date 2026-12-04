(() => {
  "use strict";

  const ATLANTA = { latitude: 33.7490, longitude: -84.3880 };
  const REFRESH_MS = 15 * 60_000;
  let snapshot = null;
  let lastAttempt = 0;
  let loading = false;
  let locationRequested = false;
  let coordinates = ATLANTA;
  window.gallaspyLiveWeather = Object.freeze({ snapshot: () => snapshot });

  function make(tag, className, copy) {
    const node = document.createElement(tag);
    node.className = className;
    if (copy) node.textContent = copy;
    return node;
  }

  function sky(code, isDay) {
    if (code >= 95) return ["rain", "Thunderstorms", "ϟ"];
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ["rain", "Rain", "☂"];
    if ([71, 73, 75, 77, 85, 86].includes(code)) return ["cloudy", "Snow", "❄"];
    if (code === 45 || code === 48) return ["cloudy", "Fog", "☁"];
    if (code === 2 || code === 3) return ["cloudy", code === 2 ? "Partly cloudy" : "Overcast", "☁"];
    if (code === 0 || code === 1) return [isDay ? "clear-day" : "clear-night",
      code === 1 ? "Mostly clear" : isDay ? "Clear sky" : "Clear night", isDay ? "☀" : "☾"];
    return ["cloudy", "Conditions unavailable", "☁"];
  }

  function direction(degrees) {
    return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(degrees / 45) % 8];
  }

  function locate() {
    return new Promise(resolve => {
      if (!navigator.geolocation) return resolve(ATLANTA);
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
        () => resolve(ATLANTA),
        { enableHighAccuracy: false, timeout: 7_000, maximumAge: 10 * 60_000 }
      );
    });
  }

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
    pill.append(icon, telemetry, windArrow);
    trigger.append(scene, titles, pill, make("span", "live-sky-expand", "Hourly & wind impact"));

    const drawer = make("div", "live-sky-drawer");
    const location = make("p", "live-sky-location");
    const hourly = make("ul", "live-sky-hourly");
    hourly.setAttribute("aria-label", "Next four hours");
    const advice = make("p", "live-sky-advice");
    const retry = make("button", "live-sky-retry", "Retry weather");
    retry.type = "button";
    retry.addEventListener("click", refresh);
    drawer.append(location, hourly, advice, retry);
    disclosure.append(trigger, drawer);
    heading.replaceChildren(disclosure);
    heading.classList.add("live-sky-heading");

    function render() {
      trigger.dataset.sky = snapshot?.condition || "cloudy";
      icon.textContent = snapshot?.icon || "☁";
      telemetry.textContent = snapshot
        ? `${snapshot.tempF}°F · ${snapshot.windMph} mph ${direction(snapshot.windDeg)} · ${snapshot.label}`
        : loading ? "Loading weather…" : "Weather unavailable";
      windArrow.hidden = !snapshot;
      retry.hidden = loading || Boolean(snapshot);
      if (snapshot) windArrow.style.transform = `rotate(${snapshot.windDeg + 180}deg)`;
      location.textContent = snapshot?.location || "Hourly forecast unavailable";
      hourly.replaceChildren();
      if (!snapshot) {
        advice.textContent = "";
        return;
      }
      const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", timeZone: snapshot.timeZone });
      for (const hour of snapshot.hourly) {
        const item = make("li", "live-sky-hour");
        item.append(make("span", "", clock.format(hour.time * 1000)),
          make("strong", "", `${Math.round(hour.temp)}°`),
          make("span", "", `${Math.round(hour.wind)} mph ${direction(hour.deg)}`));
        hourly.append(item);
      }
      advice.textContent = "Into the wind, consider clubbing up. With the wind, consider clubbing down. Check your target line and gusts before choosing.";
    }

    async function refresh() {
      if (loading) return;
      loading = true;
      lastAttempt = Date.now();
      render();
      try {
        if (!locationRequested) {
          locationRequested = true;
          coordinates = await locate();
        }
        const url = new URL("https://api.open-meteo.com/v1/forecast");
        for (const [key, value] of Object.entries({
          ...coordinates,
          current: "temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day",
          hourly: "temperature_2m,wind_speed_10m,wind_direction_10m",
          temperature_unit: "fahrenheit",
          wind_speed_unit: "mph",
          timezone: "auto",
          timeformat: "unixtime",
          forecast_days: 2
        })) url.searchParams.set(key, String(value));

        const controller = new AbortController();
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
          wind: hourlyData.wind_speed_10m?.[index], deg: hourlyData.wind_direction_10m?.[index]
        })).filter(hour => Object.values(hour).every(Number.isFinite) && hour.time > current.time).slice(0, 4) : [];
        let timeZone;
        try { timeZone = new Intl.DateTimeFormat("en", { timeZone: data.timezone }).resolvedOptions().timeZone; }
        catch { timeZone = undefined; }

        snapshot = Object.freeze({
          tempF: Math.round(current.temperature_2m),
          windMph: Math.round(current.wind_speed_10m),
          windDeg: ((current.wind_direction_10m % 360) + 360) % 360,
          condition, label, isDay, icon: symbol, timeZone,
          location: coordinates === ATLANTA ? "Atlanta, GA · Open-Meteo" : "Near your location · Open-Meteo",
          hourly: hours,
          expiresAt: Math.min(Date.now() + 2 * REFRESH_MS, current.time * 1000 + 2 * REFRESH_MS),
          local: coordinates !== ATLANTA
        });
      } catch {
        snapshot = null;
      } finally {
        loading = false;
        render();
        window.dispatchEvent(new Event("gallaspy:live-weather-changed"));
      }
    }

    function refreshIfVisible() {
      if (!document.hidden && ((!play.hidden && !heading.hidden) || locationRequested) &&
          Date.now() - lastAttempt >= REFRESH_MS) refresh();
    }
    const observer = new MutationObserver(refreshIfVisible);
    for (const node of [play, heading]) observer.observe(node, { attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("visibilitychange", refreshIfVisible);
    setInterval(refreshIfVisible, 60_000);
    refreshIfVisible();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
