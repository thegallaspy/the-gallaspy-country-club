
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const q = (s,r=document) => r?.querySelector(s);

  function icon(path) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns,"svg");
    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("fill","none");
    svg.setAttribute("stroke","currentColor");
    svg.setAttribute("stroke-width","1.8");
    svg.setAttribute("stroke-linecap","round");
    svg.setAttribute("stroke-linejoin","round");
    svg.setAttribute("aria-hidden","true");

    const p = document.createElementNS(ns,"path");
    p.setAttribute("d",path);
    svg.append(p);
    return svg;
  }

  function button(label,handler) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click",handler);
    return b;
  }

  function initialize() {
    const feed = $("communityTimelineView");

    if (feed?.querySelector(".gg23-tabs")) {
      feed.classList.add("gg226-feed");
    }

    const shortcut = q(".topbar .ng4-profile-shortcut");

    if (shortcut) {
      shortcut.hidden = true;
    }

    const search = q("#communityGolferSearch button");

    if (search) search.textContent = "Search";

    const query = $("communityGolferQuery");

    if (query) {
      query.placeholder = "Find by @username";
    }

    const refresh = $("communityRefreshPosts");

    if (refresh) {
      refresh.setAttribute("aria-label","Refresh posts");
      refresh.title = "Refresh posts";
      refresh.replaceChildren(icon(
        "M20 7v5h-5 M4 17v-5h5 M5 9a7 7 0 0 1 12-3l3 6 M19 15a7 7 0 0 1-12 3l-3-6"
      ));
    }

    const postFeed = $("communityFeed");

    const decorateComments = () => {
      postFeed?.querySelectorAll(
        ".gallaspy-social-comments"
      ).forEach(b => {
        if (b.querySelector("svg")) return;

        const label = b.textContent
          .replace("💬","").trim();

        b.replaceChildren(icon(
          "M21 11a8 8 0 0 1-8 8H9l-5 3 1-5a8 8 0 1 1 16-6Z"
        ),document.createTextNode(label));
      });
    };

    if (postFeed) {
      new MutationObserver(decorateComments).observe(
        postFeed,{
          childList:true,
          subtree:true,
          characterData:true
        }
      );

      decorateComments();
    }

    /* Preserve existing controls and their handlers. */

    const profile = $("nativeMyGallaspyScreen");
    const navigation = $("myDashboardNavigation");
    const golf = $("myRecentRounds")?.closest(".my-panel");
    const passport = $("myGolfPassport");
    const settings = $("mySettingsPanel");

    if (!profile || !navigation || !golf || !passport) return;

    const extras = [...profile.querySelectorAll(".gg19-panel")];

    const practice = extras.find(p =>
      q("h3",p)?.textContent === "Measured practice history"
    );

    const notebook = extras.find(p =>
      q("h3",p)?.textContent === "Course notebook"
    );

    const bag = q(".gg-bag",profile);
    const wear = q(".gg18-wear",profile);
    const tags = q(".gg18-passport",profile);
    const telemetry = q(".gg-personal-telemetry",profile);
    const motion = q(".gg-holo-motion",profile);
    const flight = q(".gg24-banner",profile);

    function move(node,parent) {
      if (!node || !parent) return;

      const old = node.parentElement;

      parent.append(node);
      node.hidden = false;

      if (old?.classList.contains("gg225-details")) {
        old.remove();
      }
    }

    const equipment = document.createElement("section");
    equipment.className = "gg226-panel";

    const practiceSection = document.createElement("section");
    practiceSection.className = "gg226-panel";

    move(bag,equipment);
    move(wear,equipment);
    move(practice,practiceSection);

    golf.append(equipment,practiceSection);

    move(telemetry,golf);
    move(tags,passport);
    move(notebook,passport);

    if (settings) move(motion,settings);

    const notebookSelect = notebook?.querySelector("select");

    function fixNotebook() {
      if (!notebookSelect) return;

      if (
        notebookSelect.disabled &&
        notebookSelect.options.length === 1
      ) {
        const option = notebookSelect.options[0];
        const label = "Complete a round to select a course";

        if (option.textContent !== label) {
          option.textContent = label;
        }
      }
    }

    fixNotebook();

    window.addEventListener(
      "gallaspy:rounds-changed",fixNotebook
    );

    const performanceContent = [...golf.children]
      .filter(n => n !== equipment && n !== practiceSection);

    let activeDetail = "golf";

    function displayDetail(detail) {
      activeDetail = detail;

      window.gallaspyMyDashboard?.showView("golf");

      for (const n of performanceContent) {
        n.hidden = detail !== "golf";
      }

      equipment.hidden = detail !== "bag";
      practiceSection.hidden = detail !== "practice";

      golf.scrollIntoView({
        block:"start",
        behavior:"smooth"
      });
    }

    const addDestination = (title,description,handler) => {
      const b = button(title,handler);
      b.className = "gg226-destination";

      const sub = document.createElement("small");
      sub.textContent = description;

      b.append(sub);
      navigation.append(b);
      return b;
    };

    if (bag) {
      addDestination(
        "My Bag",
        "Equipment & club intelligence",
        () => displayDetail("bag")
      );
    }

    if (practice) {
      addDestination(
        "Practice",
        "Range session history",
        () => displayDetail("practice")
      );
    }

    if (flight) {
      addDestination(
        "Flight Log",
        "Your year in golf",
        () => flight.click()
      );

      flight.hidden = true;
    }

    const golfButton = q('[data-my-view="golf"]',navigation);

    golfButton?.addEventListener("click",() => {
      displayDetail("golf");
    });

    const oldDashboard = window.gallaspyMyDashboard;

    if (oldDashboard?.showView) {
      const original = oldDashboard.showView.bind(oldDashboard);

      oldDashboard.showView = function(view) {
        original(view);

        if (view === "golf" && activeDetail === "golf") {
          performanceContent.forEach(n => n.hidden = false);
          equipment.hidden = true;
          practiceSection.hidden = true;
        }
      };
    }

    equipment.hidden = true;
    practiceSection.hidden = true;

    /* Schedule: access the existing course book. */

    const upcoming = q("#ggScheduleHub .gg-schedule-upcoming");

    if (upcoming) {
      const updatePocket = () => {
        upcoming.querySelectorAll(".gg-content-row")
          .forEach(row => {
            if (row.dataset.gg226Pocket) return;

            const name = row.querySelector("strong")
              ?.textContent?.trim();

            if (!name) return;

            row.dataset.gg226Pocket = "true";

            const action = button(
              "Caddie’s Pocket →",
              () => window.gallaspyPocket?.open(name)
            );

            action.className = "gg226-pocket-button";
            row.after(action);
          });
      };

      new MutationObserver(updatePocket).observe(
        upcoming,{childList:true,subtree:true}
      );

      updatePocket();
    }

    console.info("Gallaspy V2.26 interface initialized");
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",initialize,{once:true}
    );
  } else {
    initialize();
  }

})();
