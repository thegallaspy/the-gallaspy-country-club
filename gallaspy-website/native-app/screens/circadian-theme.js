(() => {
  "use strict";

  const KEY = "gallaspy-appearance";
  const modes = ["auto", "sun", "moon"];
  let preference = "auto";
  try {
    const saved = localStorage.getItem(KEY);
    if (modes.includes(saved)) preference = saved;
  } catch {}

  const timestamp = value => typeof value === "string" ? Date.parse(value) : NaN;
  const localTimeZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone;

  function sameTimeZone(weather) {
    if (typeof weather?.timeZone !== "string" || !weather.timeZone) return false;
    try {
      return new Intl.DateTimeFormat(undefined, { timeZone: weather.timeZone })
        .resolvedOptions().timeZone === localTimeZone();
    } catch {
      return false;
    }
  }

  function currentPeriod(weather, now) {
    return weather?.hourly?.find(period => {
      const start = timestamp(period.time);
      const end = timestamp(period.endTime);
      return start <= now && now < (Number.isFinite(end) ? end : start + 3_600_000);
    });
  }

  const DAY = 86_400_000;

  function solarDay(point, now) {
    if (!Number.isFinite(point?.latitude) || Math.abs(point.latitude) > 90 ||
        !Number.isFinite(point.longitude) || Math.abs(point.longitude) > 180) return null;

    // NOAA fractional-year calculation. UTC day anchors avoid device timezone and DST offsets.
    const radians = Math.PI / 180;
    const latitude = point.latitude * radians;
    const midnight = Math.floor(now / DAY) * DAY;
    const events = [-2, -1, 0, 1, 2].flatMap(offset => {
      const date = new Date(midnight + offset * DAY);
      const year = date.getUTCFullYear();
      const jan1 = Date.UTC(year, 0, 1);
      const daysInYear = (Date.UTC(year + 1, 0, 1) - jan1) / DAY;
      const gamma = 2 * Math.PI * ((date.getTime() - jan1) / DAY) / daysInYear;
      const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) -
        0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
      const declination = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) -
        0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) -
        0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
      const angle = Math.acos((Math.cos(90.833 * radians) - Math.sin(latitude) * Math.sin(declination)) /
        (Math.cos(latitude) * Math.cos(declination))) / radians;
      if (!Number.isFinite(angle)) return [];
      const noon = 720 - 4 * point.longitude - equation;
      return [
        { time: date.getTime() + Math.round((noon - 4 * angle) * 60_000), daylight: true },
        { time: date.getTime() + Math.round((noon + 4 * angle) * 60_000), daylight: false }
      ];
    }).sort((a, b) => a.time - b.time);
    const previous = events.filter(event => event.time <= now).at(-1);
    const next = events.find(event => event.time > now);
    return previous && next && next.time - previous.time < DAY
      ? { daylight: previous.daylight, transition: next.time } : null;
  }

  function morningForecast(weather, now, localForecast) {
    if (!weather?.hourly?.length) return null;
    // Date keys and hours come from the selected forecast location.
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: weather.timeZone || localTimeZone(),
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
    });
    const { year, month, day, hour } = Object.fromEntries(
      formatter.formatToParts(now).map(part => [part.type, part.value])
    );
    const tomorrow = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day) + 1))
      .toISOString().slice(0, 10);
    const today = [year, month, day].join("-");
    const forecastDate = Number(hour) < 5 ? today : tomorrow;
    const round = localForecast ? window.gallaspyNextRound?.() : null;
    const teeTime = round?.roundDate === forecastDate && /^\d{2}:\d{2}/.test(round.roundTime)
      ? round.roundTime.slice(0, 5) : "";
    const teeHour = teeTime ? Number(teeTime.slice(0, 2)) : NaN;
    const wantedHour = teeHour >= 5 && teeHour <= 11 ? teeHour : 8;
    const period = weather.hourly.find(hour => typeof hour.time === "string" &&
      hour.time.slice(0, 10) === forecastDate && Number(hour.time.slice(11, 13)) === wantedHour &&
      timestamp(hour.time) > now);
    return period ? { period, clock: wantedHour === teeHour ? teeTime : period.time.slice(11, 16),
      label: wantedHour === teeHour ? "Tee-time outlook" : forecastDate === today ? "This morning" : "Tomorrow" } : null;
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function makeBadge(target, before) {
    if (!target) return null;
    const badge = make("div", "solar-weather");
    badge.setAttribute("role", "group");
    badge.setAttribute("aria-label", "Regional weather");
    const icon = make("span", "solar-weather-icon");
    icon.setAttribute("aria-hidden", "true");
    const detail = make("span", "solar-weather-detail");
    const current = make("span", "solar-weather-current");
    const morning = make("span", "solar-weather-morning");
    detail.append(current, morning);
    badge.append(icon, detail);
    target.insertBefore(badge, before || null);
    return { badge, icon, current, morning };
  }

  function conditions(period) {
    if (!period || !Number.isFinite(period.temperature)) return "";
    return [`${period.temperature}°${period.temperatureUnit || "F"}`, period.windSpeed]
      .filter(Boolean).join(" · ");
  }

  function start() {
    const toolbar = document.querySelector("#playScorecard .gg-round-toolbar");
    const badges = [
      makeBadge(toolbar, toolbar?.lastElementChild),
    ].filter(Boolean);
    const heading = document.querySelector("#nativeMyGallaspyScreen .my-heading");
    const picker = make("div", "appearance-picker");
    picker.setAttribute("role", "group");
    const appearance = make("div", "appearance-control");
    const appearanceLabel = make("span", "appearance-label", "Appearance");
    appearanceLabel.id = "gallaspyAppearanceLabel";
    picker.setAttribute("aria-labelledby", appearanceLabel.id);
    appearance.append(appearanceLabel, picker);
    const buttons = modes.map(mode => {
      const button = make("button", "", { auto: "Auto", sun: "Sun", moon: "Moon" }[mode]);
      button.type = "button";
      button.addEventListener("click", () => {
        preference = mode;
        try { localStorage.setItem(KEY, mode); } catch {}
        render();
        if (mode === "auto") void window.gallaspyDeviceLocation?.refresh();
      });
      picker.append(button);
      return button;
    });
    heading?.after(appearance);

    let state;
    let transitionTimer;
    const systemDark = matchMedia("(prefers-color-scheme: dark)");
    window.gallaspyTheme = Object.freeze({ get: () => state });

    function render() {
      const now = new Date();
      const weather = window.gallaspyWeather?.snapshot();
      const period = currentPeriod(weather, now);
      const localForecast = sameTimeZone(weather);
      const solar = preference === "auto" ? solarDay(window.gallaspyDeviceLocation?.snapshot(), now.getTime()) : null;
      const daylight = solar?.daylight ?? !systemDark.matches;
      clearTimeout(transitionTimer);
      if (solar && !document.hidden) {
        transitionTimer = setTimeout(render, Math.max(1, solar.transition - now.getTime()));
      }
      const theme = preference === "auto" ? (daylight ? "day" : "night")
        : preference === "sun" ? "day" : "night";
      if (!state || state.theme !== theme || state.preference !== preference || state.daylight !== daylight) {
        state = Object.freeze({ theme, preference, daylight });
        document.documentElement.dataset.circadian = theme;
        window.Capacitor?.Plugins?.GallaspyAppearance?.setTheme?.({ theme })
          ?.catch(error => console.warn("Unable to apply native appearance", error));
        window.dispatchEvent(new CustomEvent("gallaspy:theme-changed", { detail: state }));
      }
      buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(modes[index] === preference)));

      const forecastDaylight = period?.isDaytime ?? daylight;
      let next = null;
      if (!forecastDaylight) {
        try { next = morningForecast(weather, now, localForecast); } catch {}
      }
      for (const view of badges) {
        view.badge.dataset.solar = forecastDaylight ? "sun" : "moon";
        view.icon.textContent = forecastDaylight ? "☀" : "☾";
        view.badge.title = [weather?.label, period?.conditions].filter(Boolean).join(" · ");
        const weatherText = conditions(period);
        view.current.textContent = weatherText
          ? [weather?.label, weatherText].filter(Boolean).join(" · ")
          : "Weather unavailable";
        view.morning.hidden = !next;
        if (next) {
          const [hour, minute] = next.clock.split(":").map(Number);
          const timeLabel = `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
          view.morning.textContent = `${next.label} ${timeLabel} · ${conditions(next.period)}`;
        }
        view.badge.setAttribute("aria-label", [forecastDaylight ? "Daylight" : "Night", "regional forecast",
          weather?.label, period?.conditions, weatherText || "Weather unavailable"].filter(Boolean).join(", "));
      }
    }

    function foreground() {
      render();
      if (!document.hidden && preference === "auto") void window.gallaspyDeviceLocation?.refresh(true);
    }

    for (const event of ["gallaspy:weather-changed", "gallaspy:device-location-changed", "gallaspy:next-round-changed"]) {
      window.addEventListener(event, render);
    }
    systemDark.addEventListener("change", render);
    window.addEventListener("pageshow", foreground);
    window.addEventListener("focus", foreground);
    window.Capacitor?.Plugins?.App?.addListener?.("resume", foreground)?.catch(() => {});
    document.addEventListener("visibilitychange", foreground);
    render();
    if (preference === "auto") void window.gallaspyDeviceLocation?.refresh();

  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
