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
  const isoDate = date => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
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

  function isDaylight(weather, now, period, localForecast) {
    if (localForecast) {
      const sunrise = timestamp(weather.solar?.sunrise);
      const sunset = timestamp(weather.solar?.sunset);
      if (sunrise < sunset && sunset - sunrise < 24 * 3_600_000 &&
          isoDate(new Date(sunrise)) === isoDate(now)) {
        return now >= sunrise && now < sunset;
      }
      if (typeof period?.isDaytime === "boolean") return period.isDaytime;
    }
    const minutes = now.getHours() * 60 + now.getMinutes();
    return minutes >= 390 && minutes < 1110;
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
      });
      picker.append(button);
      return button;
    });
    heading?.after(appearance);

    let state;
    window.gallaspyTheme = Object.freeze({ get: () => state });

    function render() {
      const now = new Date();
      const weather = window.gallaspyWeather?.snapshot();
      const period = currentPeriod(weather, now);
      const localForecast = sameTimeZone(weather);
      const live = window.gallaspyLiveWeather?.snapshot();
      const daylight = live?.expiresAt > now.getTime() &&
        (live.local || sameTimeZone(live)) && typeof live.isDay === "boolean"
        ? live.isDay : isDaylight(weather, now, period, localForecast);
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

      let next = null;
      if (!daylight) {
        try { next = morningForecast(weather, now, localForecast); } catch {}
      }
      for (const view of badges) {
        view.badge.dataset.solar = daylight ? "sun" : "moon";
        view.icon.textContent = daylight ? "☀" : "☾";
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
        view.badge.setAttribute("aria-label", [daylight ? "Daylight" : "Night", "regional forecast",
          weather?.label, period?.conditions, weatherText || "Weather unavailable"].filter(Boolean).join(", "));
      }
    }

    for (const event of ["gallaspy:weather-changed", "gallaspy:live-weather-changed", "gallaspy:next-round-changed", "pageshow", "focus"]) {
      window.addEventListener(event, render);
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
    setInterval(render, 30_000);
    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
