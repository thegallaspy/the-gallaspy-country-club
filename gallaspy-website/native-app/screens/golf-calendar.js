(() => {
  "use strict";

  const list = document.getElementById("golfCalendarList");
  const status = document.getElementById("golfCalendarStatus");
  const refresh = document.getElementById("golfCalendarRefresh");

  if (!list || !refresh) return;

  let loading = false;

  function make(tag, value, className) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  function dateLabel(value) {
    const parts = String(value || "").split("-");
    if (parts.length !== 3) return value || "Date TBA";

    const date = new Date(
      Number(parts[0]),
      Number(parts[1]) - 1,
      Number(parts[2])
    );

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function timeLabel(value) {
    const parts = String(value || "").split(":");
    const hour = Number(parts[0]);
    const minute = Number(parts[1]);

    if (!Number.isInteger(hour) || hour < 0 || hour > 23 ||
        !Number.isInteger(minute) || minute < 0 || minute > 59) {
      return value || "Time TBA";
    }

    return new Date(2026, 0, 1, hour, minute)
      .toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit"
      });
  }

  function renderRound(item) {
    const card = make("article", undefined, "golf-calendar-card");
    card.dataset.roundDate = item.round.round_date || "";
    card.dataset.roundTime = item.round.tee_time || "";
    const date = make("p", dateLabel(item.round.round_date), "golf-calendar-date");
    const course = make("h5", item.round.course_name || "Golf Round");
    const time = make("p", "TEE TIME · " + timeLabel(item.round.tee_time), "gg301-tee-time");
    const state = make("span", item.label, "golf-calendar-state");

    const openLabel = make(
      "span",
      "VIEW IN GOLF PARTNERS →",
      "golf-calendar-open-label"
    );

    card.dataset.roundId = String(item.round.id || "");
    card.append(date, course, time, state, openLabel);

    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute(
      "aria-label",
      "View " + (item.round.course_name || "golf round") +
      " in Golf Partners"
    );

    function openRound() {
      const opened = window.openGallaspyPlayFeature?.("playFoursomes");
      if (!opened) return;

      document.getElementById("foursomeMine")?.click();
    }

    card.addEventListener("click", openRound);
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openRound();
      }
    });

    return card;
  }

  let calendarGeneration = 0;
  async function loadCalendar() {
    if (loading) return;
    const generation = ++calendarGeneration;

    loading = true;
    refresh.disabled = true;
    list.replaceChildren(make("p", "Loading your golf schedule…", "gg-schedule-loading"));
    if (status) status.textContent = "";

    try {
      if (!window.gallaspyAuth?.foursomeRequest) {
        throw new Error("Sign-in service is not ready.");
      }

      const result = await window.gallaspyAuth.foursomeRequest("/mine");
      if (generation !== calendarGeneration) return;

      const items = [];

      for (const round of (Array.isArray(result.hosting) ? result.hosting : [])) {
        if (round.status === "open" || round.status === "full") {
          items.push({ round, label: "HOSTING" });
        }
      }

      for (const request of (Array.isArray(result.joined) ? result.joined : [])) {
        if (!request.round) continue;
        if (!["open", "full"].includes(request.round.status)) continue;

        if (request.status === "approved") {
          items.push({
            round: request.round,
            label: "CONFIRMED"
          });
        } else if (request.status === "pending") {
          items.push({
            round: request.round,
            label: "REQUEST PENDING"
          });
        }
      }

      const now = new Date();
      const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,"0"), String(now.getDate()).padStart(2,"0")].join("-");
      for (let i=items.length-1;i>=0;i--) if (/^\d{4}-\d{2}-\d{2}$/.test(items[i].round.round_date) && items[i].round.round_date < today) items.splice(i,1);
      items.sort((a, b) => {
        const first = a.round.round_date + "T" + a.round.tee_time;
        const second = b.round.round_date + "T" + b.round.tee_time;
        return first.localeCompare(second);
      });

      list.replaceChildren();

      if (!items.length) {
        const actions = make("div", undefined, "golf-calendar-empty-actions");
        for (const [label, tabId] of [
          ["Find a round", "foursomeFind"],
          ["Host a round", "foursomeHost"]
        ]) {
          const button = make("button", label);
          button.type = "button";
          button.addEventListener("click", () => {
            if (window.openGallaspyPlayFeature?.("playFoursomes")) {
              document.getElementById(tabId)?.click();
            }
          });
          actions.append(button);
        }
        list.append(make("p", "No upcoming rounds on your calendar."), actions);
      } else {
        for (const item of items) {
          list.append(renderRound(item));
        }
      }



    } catch (error) {
      if (generation !== calendarGeneration) return;
      const retry = make("button", "Try again", "golf-calendar-action");
      retry.type = "button";
      retry.addEventListener("click", loadCalendar);
      list.replaceChildren(
        make("p", error.message || "Unable to load your golf schedule."),
        retry
      );
    } finally {
      if (generation === calendarGeneration) {
        loading = false;
        refresh.disabled = false;
      }
    }
  }

  refresh.addEventListener("click", loadCalendar);
  window.addEventListener('gallaspy:auth-changed', () => {
    ++calendarGeneration;
    loading = false;
    refresh.disabled = false;
    list.replaceChildren();
  });

  window.loadGallaspyGolfCalendar = loadCalendar;
})();
