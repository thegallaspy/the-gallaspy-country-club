(() => {
  "use strict";

  const PROFILE_KEY = "gallaspy-player-profile-v1";
  const ROUNDS_KEY = "gallaspy-golf-rounds-v1";
  const $ = id => document.getElementById(id);

  const nameInput = $("myPlayerName");
  const greeting = $("myPlayerGreeting");
  const recent = $("myRecentRounds");
  const year = $("myGolfYear");
  const seasonStats = $("mySeasonStats");

  if (!nameInput || !greeting || !recent) return;

  function readJSON(key, fallback) {
    try {
      return JSON.parse(window.gallaspyGolfStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  let profileEdited = false;
  nameInput.addEventListener("input", () => { profileEdited = true; });

  function loadProfile() {
    let profile = {};

    try {
      const storage = window.gallaspyPersonalStorage;

      if (storage?.available()) {
        profile = storage.readJSON("player-profile", {});
      }
    } catch {
      profile = {};
    }
    const name = typeof profile.name === "string"
      ? profile.name.trim()
      : "";

    const owner = window.gallaspyPersonalStorage?.owner();
    const verifiedName = owner && owner === window.gallaspyVerifiedPlayerOwner
      ? window.gallaspyVerifiedPlayerName
      : null;
    if (!profileEdited) nameInput.value = name || verifiedName || "";

    greeting.textContent = verifiedName
      ? `WELCOME, ${verifiedName.toUpperCase()}.`
      : name
        ? `WELCOME, ${name.toUpperCase()}.`
        : "WELCOME, GOLFER.";
  }

  function getRounds() {
    const data = readJSON(ROUNDS_KEY, []);

    if (!Array.isArray(data)) return [];

    return data.filter(round =>
      round &&
      typeof round.course === "string" &&
      round.course.trim() &&
      Array.isArray(round.scores) &&
      [9, 18].includes(round.holeCount ?? round.scores.length) &&
      round.scores.length === (round.holeCount ?? round.scores.length) &&
      round.scores.every(n =>
        Number.isInteger(n) && n >= 1 && n <= 20
      )
    ).map(round => ({
      ...round,
      total: round.scores.reduce((a, b) => a + b, 0)
    }));
  }

  function refresh() {
    const rounds = getRounds();
    const totals = rounds
      .filter(round => round.scores.length === 18)
      .map(round => round.total);

    $("myRoundsPlayed").textContent = rounds.length;

    $("myBestScore").textContent = totals.length
      ? Math.min(...totals)
      : "—";

    $("myAverageScore").textContent = totals.length
      ? (totals.reduce((a, b) => a + b, 0) / totals.length).toFixed(1)
      : "—";

    const validYear = round => /^\d{4}-\d{2}-\d{2}$/.test(round.date || "") ? round.date.slice(0,4) : "";
    if (year) {
      const selected = year.value;
      const years = [...new Set(rounds.map(validYear).filter(Boolean))].sort().reverse();
      year.replaceChildren(new Option("All time", "all"), ...years.map(value => new Option(value, value)));
      year.value = years.includes(selected) ? selected : "all";
    }
    const filtered = rounds.filter(round => !year || year.value === "all" || validYear(round) === year.value);
    if (seasonStats) {
      seasonStats.replaceChildren();
      const nine = filtered.filter(round => round.scores.length === 9).map(round => round.total);
      const eighteen = filtered.filter(round => round.scores.length === 18).map(round => round.total);
      const courses = new Set(filtered.map(round => round.course.trim().toLowerCase().replace(/\s+/g, " ")));
      for (const [label, value] of [["Rounds", filtered.length], ["Courses", courses.size], ["Best 9", nine.length ? Math.min(...nine) : "—"], ["Best 18", eighteen.length ? Math.min(...eighteen) : "—"], ["Avg 9", nine.length ? (nine.reduce((a,b)=>a+b,0)/nine.length).toFixed(1) : "—"], ["Avg 18", eighteen.length ? (eighteen.reduce((a,b)=>a+b,0)/eighteen.length).toFixed(1) : "—"]]) {
        const item = document.createElement("div");
        const title = document.createElement("span"); title.textContent = label;
        const metric = document.createElement("strong"); metric.textContent = value;
        item.append(title, metric); seasonStats.append(item);
      }
    }
    recent.replaceChildren();

    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.className = "my-empty";
      empty.textContent =
        "No saved scorecards for this period. Start recording your golf history.";
      recent.append(empty);
      return;
    }

    filtered.slice().sort((a,b) => String(b.date || "").localeCompare(String(a.date || ""))).forEach(round => {
      const item = document.createElement("div");
      item.className = "my-round";

      const details = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = round.course;

      const date = document.createElement("span");
      date.textContent = round.date || "Date not recorded";

      details.append(title, date);

      const score = document.createElement("strong");
      score.className = "my-round-score";
      score.textContent = `${round.total} (${round.scores.length} holes)`;


      // GALLASPY V2.31 PERSONAL ROUND DELETE
      item.append(details, score);

      if (typeof round.id === "string" && round.id) {
        const actions = document.createElement("div");
        actions.className = "gg231-round-actions";

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "gg231-delete-round";
        remove.textContent = "Delete local round";

        remove.setAttribute(
          "aria-label",
          `Delete personal scorecard at ${round.course}`
        );

        remove.addEventListener("click", () => {

          if (!window.confirm(
            `Delete your personal scorecard at ${round.course}? ` +
            `This removes the saved copy from this device. ` +
            `It does not delete official club or cloud records.`
          )) return;

          try {
            const raw = JSON.parse(
              window.gallaspyGolfStorage.getItem(ROUNDS_KEY) || "[]"
            );

            if (!Array.isArray(raw)) {
              throw new Error("Invalid round storage.");
            }

            const matches = raw
              .map((record, index) => ({record, index}))
              .filter(entry => entry.record?.id === round.id);

            if (matches.length !== 1) {
              throw new Error(
                "Unable to uniquely identify this round."
              );
            }

            const target = matches[0].record;

            if (
              target.course !== round.course ||
              target.date !== round.date ||
              JSON.stringify(target.scores) !==
              JSON.stringify(round.scores)
            ) {
              throw new Error(
                "This round changed. Refresh and try again."
              );
            }

            const updated = raw.filter(
              (_, index) => index !== matches[0].index
            );

            window.gallaspyGolfStorage.setItem(
              ROUNDS_KEY,
              JSON.stringify(updated)
            );

            window.dispatchEvent(
              new Event("gallaspy:rounds-changed")
            );

          } catch (error) {
            window.alert(
              error?.message || "Unable to delete scorecard."
            );
          }
        });

        actions.append(remove);
        item.append(actions);
      }

      recent.append(item);
    });
  }


  // GALLASPY V3.39 ACCOUNT RESOURCES
  const accountSettings = $("mySettingsPanel");

  if (accountSettings) {
    const resources = document.createElement("section");
    resources.className = "my-panel gg339-account-resources";
    resources.setAttribute("aria-label", "Account and privacy resources");

    const heading = document.createElement("h3");
    heading.textContent = "Account & privacy";

    const feedback = document.createElement("p");
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");

    resources.append(heading);

    async function openResource(path) {
      feedback.textContent = "";

      const url = new URL(path, "https://thegallaspy.com");

      if (url.origin !== "https://thegallaspy.com") return;

      try {
        if (window.Capacitor?.isNativePlatform?.()) {
          const browser = window.Capacitor?.Plugins?.Browser;

          if (!browser?.open) {
            throw new Error("Unable to open this resource.");
          }

          await browser.open({ url: url.href });
        } else {
          window.location.assign(url.href);
        }
      } catch {
        feedback.textContent =
          "Unable to open this resource. Please try again.";
      }
    }

    for (const [label, route] of [
      ["Privacy policy", "/privacy"],
      ["Terms and conditions", "/terms"],
      ["Contact club support", "/contact"]
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      const arrow = document.createElement("span");
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "›";
      button.append(label, arrow);
      button.addEventListener("click", () => openResource(route));
      resources.append(button);
    }

    resources.append(feedback);
    accountSettings.append(resources);
  }

  const settingsPanel = $("mySettingsPanel");
  const dashboardContent = document.querySelector(".my-dashboard-content");
  const cloudProfile = $("myCloudProfile");
  const myScreen = $("nativeMyGallaspyScreen");
  const settingsTrigger = $("myOpenSettings");
  const settingsBack = $("myCloseSettings");
  let cloudProfileWasVisible = false;

  function setSettingsOpen(open) {
    if (!settingsPanel || !dashboardContent || settingsPanel.hidden === !open) return;

    if (open && cloudProfile) {
      cloudProfileWasVisible = !cloudProfile.hidden;
    }

    settingsPanel.hidden = !open;
    myScreen.classList.toggle("my-settings-open", open);
    settingsTrigger?.setAttribute("aria-expanded", String(open));
    dashboardContent.hidden = open;

    if (cloudProfile) {
      cloudProfile.hidden = open ? true : !cloudProfileWasVisible;
    }

    $("nativeContent").scrollTop = 0;
    if (open) {
      profileEdited = false;
      loadProfile();
      settingsBack?.focus({ preventScroll: true });
    } else {
      settingsTrigger?.focus({ preventScroll: true });
    }
  }

  settingsTrigger?.setAttribute("aria-controls", "mySettingsPanel");
  settingsTrigger?.setAttribute("aria-expanded", "false");
  settingsTrigger?.addEventListener("click", () => setSettingsOpen(true));
  settingsBack?.addEventListener("click", () => setSettingsOpen(false));

  $("myProfileForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const name = nameInput.value.trim();

    if (!name) {
      $("myProfileMessage").textContent = "Enter your display name.";
      return;
    }

    try {
      const storage = window.gallaspyPersonalStorage;

      if (!storage?.available()) {
        $("myProfileMessage").textContent =
          "Sign in to save your personal golfer profile.";
        return;
      }

      storage.writeJSON("player-profile", { name });
      profileEdited = false;
      loadProfile();

      window.dispatchEvent(
        new CustomEvent("gallaspy:profile-updated", {
          detail: { name }
        })
      );
      $("myProfileMessage").textContent = "Profile saved for your account on this device.";
    } catch {
      $("myProfileMessage").textContent = "Unable to save profile.";
    }
  });

  $("myGoToPlay")?.addEventListener("click", () => {
    if (!window.openGallaspyPlayFeature?.("playScorecardLaunch")) window.showNativeScreen?.("play");
  });

  function openNativeMembership() {
    window.showNativeScreen?.("my-gallaspy");
    window.gallaspyMyDashboard?.showView("membership");
  }

  $("myFalconSociety")?.addEventListener("click", () => {
    openNativeMembership();
  });

  document.querySelector('[data-route="/my-gallaspy"]')
    ?.addEventListener("click", () => {
      loadProfile();
      refresh();
    });

  window.addEventListener(
    "gallaspy:personal-storage-changed",
    () => {
      profileEdited = false;
      nameInput.value = "";
      const message = $("myProfileMessage");
      if (message) message.textContent = "";
      loadProfile();
    }
  );

  window.addEventListener(
    "gallaspy:verified-player-updated",
    loadProfile
  );

  window.addEventListener("gallaspy:rounds-changed", refresh);
  window.addEventListener(
    "gallaspy:personal-storage-changed",
    refresh
  );
  year?.addEventListener("change", refresh);
  loadProfile();
  refresh();
})();
