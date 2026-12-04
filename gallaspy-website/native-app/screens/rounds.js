(() => {
  "use strict";
  const home = document.getElementById("nativeHomeScreen");
  const caddie = document.getElementById("nativeAiCaddieScreen");
  const community = document.getElementById("nativeCommunityScreen");

  const play = document.getElementById("nativePlayScreen");
  const shop = document.getElementById("nativeShopScreen");
  const checkout = document.getElementById("nativeCheckoutScreen");
  const my = document.getElementById("nativeMyGallaspyScreen");
  const list = document.getElementById("nativeRoundsList");
  const content = document.getElementById("nativeContent");
  const labels = {
    DETAILS_COMING_SOON: "Details unconfirmed",
    REGISTRATION_OPENING_SOON: "Registration closed",
    REGISTRATION_OPEN: "Registration Open",
    WAITLIST: "Waitlist",
    INVITATION_ONLY: "Invitation Only",
    SOLD_OUT: "Sold Out",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
    REGISTRATION_CLOSED: "Registration Closed"
  };
  let loading = false;

  function show(screen) {
    home.hidden = screen !== "home";
    const eventScreen = document.getElementById("nativeEventScreen");
    if (eventScreen) eventScreen.hidden = screen !== "events";
    if (caddie) caddie.hidden = screen !== "ai-caddie";
    if (community) community.hidden = screen !== "community";
    if (screen === "community") {
      window.loadGallaspyCommunity?.();
    }
    if (play) play.hidden = screen !== "play";
    if (shop) shop.hidden = screen !== "shop";
    if (screen === "shop") window.gallaspyShopCatalog?.load();
    else window.cancelGallaspyShopEntrance?.();
    if (checkout) checkout.hidden = screen !== "checkout";
    if (my) my.hidden = screen !== "my-gallaspy";
    document.querySelectorAll(".tab").forEach((tab) => {
      const active = (screen === "home" || screen === "ai-caddie" || screen === "community" || screen === "events")
        ? tab.hasAttribute("data-home")
        : screen === "checkout"
          ? tab.dataset.route === "/shop"
          : tab.dataset.route === "/" + screen;
      tab.classList.toggle("active", active);
      if (active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    content.scrollTop = 0;
    if (screen === "play") {
      loadRounds();
      if (typeof window.loadGallaspyGolfCalendar === "function") {
        window.loadGallaspyGolfCalendar();
      }
    }
  }

  function message(text) {
    const p = document.createElement("p");
    p.className = "rounds-message";
    p.textContent = text;
    return p;
  }

  const roundDateFormat = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit"
  });

  function isPastRound(round, now) {
    const parts = Object.fromEntries(roundDateFormat.formatToParts(now)
      .map(({ type, value }) => [type, value]));
    const today = parts.year + "-" + parts.month + "-" + parts.day;
    return /^\d{4}-\d{2}-\d{2}$/.test(round.date || "") && round.date < today;
  }

  const isArchived = (round, now = new Date()) =>
    ["COMPLETED", "CANCELLED"].includes(round.status) || isPastRound(round, now);
  window.gallaspyIsArchivedRound = isArchived;

  function cardFor(round, now) {
    const roundStatus = ["COMPLETED", "CANCELLED"].includes(round.status)
      ? round.status
      : isPastRound(round, now) ? "REGISTRATION_CLOSED" : round.status;
    const card = document.createElement("article");
    card.className = "round-card";
    const date = document.createElement("p");
    date.className = "round-card-date";
    date.textContent = round.dateLabel || round.date || "Date to be announced";
    const title = document.createElement("h3");
    title.textContent = round.name || "Gallaspy Round";
    const venue = document.createElement("p");
    venue.className = "round-card-venue";
    const place = round.venue || {};
    const location = [place.city, place.state].filter(Boolean).join(", ");
    venue.textContent = (place.name || "Course to be announced") + (location ? " · " + location : "");
    const status = document.createElement("span");
    status.className = "round-card-status";
    status.textContent = labels[roundStatus] || roundStatus || "";
    card.append(date, title, venue, status);
    if (["REGISTRATION_OPEN", "WAITLIST"].includes(roundStatus) &&
        typeof round.registrationHref === "string" &&
        round.registrationHref.startsWith("/") &&
        !round.registrationHref.startsWith("//")) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "round-register";
      button.textContent = roundStatus === "WAITLIST" ? "Join Waitlist" : "Register for Round";
      button.addEventListener("click", () => window.openClubRoute(round.registrationHref));
      card.append(button);
    }
    return card;
  }

  async function loadRounds() {
    if (loading) return;
    loading = true;
    list.replaceChildren(message("Loading club rounds..."));
    try {
      const response = await fetch("https://thegallaspy.com/api/mobile/rounds", { cache: "no-store" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const payload = await response.json();
      if (payload.success !== true || !Array.isArray(payload.rounds)) throw new Error("Invalid API response");
      list.replaceChildren();
      const now = new Date();
      const rounds = payload.rounds.filter(Boolean);
      const byDate = (a, b) => (a.date || "9999-12-31").localeCompare(b.date || "9999-12-31");
      for (const [heading, items] of [
        ["Upcoming Rounds", rounds.filter(round => !isArchived(round, now)).sort(byDate)],
        ["Round History", rounds.filter(round => isArchived(round, now)).sort((a, b) => byDate(b, a))]
      ]) {
        if (!items.length) continue;
        const h = document.createElement("h3");
        h.className = "rounds-section-title";
        h.textContent = heading;
        list.append(h);
        items.forEach((round) => list.append(cardFor(round, now)));
      }
      if (!rounds.length) list.append(message("No club rounds are listed yet."));
    } catch (error) {
      console.error("Unable to load Gallaspy rounds:", error);
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "round-register";
      retry.textContent = "Try Again";
      retry.addEventListener("click", loadRounds);
      list.replaceChildren(message("Unable to load the schedule. Check your connection and try again."), retry);
    } finally {
      loading = false;
    }
  }

  const toggleRounds = document.getElementById("playToggleRounds");

  // Club rounds are a dedicated destination, not a collapsible widget.
  if (toggleRounds) toggleRounds.hidden = true;
  list.hidden = false;

  window.showNativeScreen = show;

  document.querySelectorAll("[data-route]").forEach((element) => {
    element.addEventListener("click", event => {
      const route = element.dataset.route;
      if (route === "/rounds" || route === "/play") show("play");
      else if (route === "/shop") {
        const enteringFromTab = event.isTrusted && shop?.hidden && checkout?.hidden &&
          element.matches(".tabbar .tab");
        show("shop");
        if (enteringFromTab) window.playGallaspyShopEntrance?.();
      }
      else if (route === "/my-gallaspy") show("my-gallaspy");
      else window.openClubRoute(route);
    });
  });
  document.querySelector("[data-home]")?.addEventListener("click", () => show("home"));
})();
