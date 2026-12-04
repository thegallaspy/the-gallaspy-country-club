(() => {
  "use strict";

  const screen = document.getElementById("nativeMyGallaspyScreen");
  const navigation = document.getElementById("myDashboardNavigation");
  const dashboard = screen?.querySelector(".my-dashboard-content");

  if (!screen || !navigation || !dashboard) return;

  const selectors = {
    points: "#myClubPoints",
    passport: "#myGolfPassport",
    membership: "#myMembershipSection",
    golf: "#myRecentRounds"
  };

  const buttons = [...navigation.querySelectorAll("[data-my-view]")];

  const sections = {
    points: screen.querySelector(selectors.points),
    passport: screen.querySelector(selectors.passport),
    membership: screen.querySelector(selectors.membership),
    golf: screen.querySelector(selectors.golf)?.closest(".my-panel")
  };

  const performance = document.getElementById("myGolfPerformance");
  const scheduleShortcuts = document.getElementById("myRoundShortcuts");
  if (performance && sections.golf) sections.golf.append(performance);
  if (scheduleShortcuts && sections.golf) sections.golf.append(scheduleShortcuts);
  const contentSections = [...dashboard.children];

  const overviewElements = [
    document.getElementById("myPlayerGreeting")
  ].filter(Boolean);

  const membershipElements = [
    sections.membership,
    document.getElementById("myFalconSociety")?.closest(".my-panel")
  ].filter(Boolean);

  const membershipPanel = sections.membership;
  const falconPanel =
    document.getElementById("myFalconSociety")?.closest(".my-panel");

  if (membershipPanel && falconPanel) {
    falconPanel.before(membershipPanel);
  }

  const adminPanel = document.getElementById("myRoundAdmin");

  const titles = {
    overview: "Player HQ",
    golf: "My Golf",
    points: "Club Points",
    passport: "Golf Passport",
    membership: "Membership",
    bag: "My Bag",
    practice: "Practice"
  };
  const detailHeading = screen.querySelector("#myClubhouseIntro h3");

  function showView(view, detail = view) {
    if (!["overview", "golf", "points", "passport", "membership"].includes(view)) {
      return;
    }

    const selected = sections[view];

    if (view !== "overview" && !selected) return;

    contentSections.forEach(element => {
      if (element === adminPanel) {
        element.hidden = true;
        return;
      }

      if (view === "overview") {
        element.hidden = !overviewElements.includes(element);
      } else if (view === "membership") {
        element.hidden = !membershipElements.includes(element);
      } else {
        element.hidden = element !== selected;
      }
    });

    buttons.forEach(button => {
      const active = button.dataset.myView === view;

      button.classList.toggle("my-v2-nav-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    navigation.classList.toggle("my-v3-detail-open", view !== "overview");
    if (detailHeading) detailHeading.textContent = titles[detail] || titles[view];

    if (view === "membership") {
      window.gallaspyMembership?.refresh();
      window.gallaspyMembershipCancellation?.refresh();
    }

    const identity = document.getElementById("myPlayerIdentity");
    if (identity) {
      identity.hidden = view !== "overview";
    }

    const heading = screen.querySelector(".my-heading");
    if (heading) {
      heading.classList.toggle("my-v3-detail-heading", view !== "overview");
    }

    const content = document.getElementById("nativeContent");
    if (content) content.scrollTop = 0;
  }

  buttons.forEach(button => {
    button.addEventListener("click", () => {
      window.gallaspyMyDashboard.showView(button.dataset.myView);
    });
  });

  screen.querySelectorAll("[data-my-round-mode]").forEach(button => {
    button.addEventListener("click", () => {
      if (!window.openGallaspyPlayFeature?.("playFoursomes")) return;
      const tab = button.dataset.myRoundMode === "mine" ? "foursomeMine" : "foursomeFind";
      document.getElementById(tab)?.click();
    });
  });

  window.gallaspyMyDashboard = { showView };

  showView("overview");
})();
