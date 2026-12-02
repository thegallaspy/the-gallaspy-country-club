
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const q = (s,r=document) => r?.querySelector(s);

  function el(tag,text,cls) {
    const node = document.createElement(tag);

    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;

    return node;
  }

  function read(key,fallback) {
    try {
      return JSON.parse(window.gallaspyGolfStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function searchIcon() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns,"svg");

    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("fill","none");
    svg.setAttribute("stroke","currentColor");
    svg.setAttribute("stroke-width","2");
    svg.setAttribute("stroke-linecap","round");
    svg.setAttribute("aria-hidden","true");

    const circle = document.createElementNS(ns,"circle");

    circle.setAttribute("cx","10.5");
    circle.setAttribute("cy","10.5");
    circle.setAttribute("r","6.5");

    const path = document.createElementNS(ns,"path");

    path.setAttribute("d","M16 16l5 5");

    svg.append(circle,path);

    return svg;
  }

  function initialize() {

    /* -------------------------------
       SCHEDULE AND PLAY
       ------------------------------- */

    const hub = $("ggScheduleHub");

    const picker = q(".gg24-schedule-picker",hub);
    const playNav = q(
      "#nativePlayScreen .play-dashboard-nav"
    );

    if (hub && picker && playNav) {

      hub.classList.remove("gg228-single-pocket");

      picker.classList.add("gg229-course-planner");

      picker.querySelector(
        ".gg228-planning-label"
      )?.remove();

      picker.prepend(
        el("h3","Caddie’s Pocket"),
        el("p","Prepare a course guide before your round.")
      );

      playNav.append(picker);

      if (picker.querySelector("select")) {
        picker.querySelector("select").setAttribute(
          "aria-label","Select a course for Caddie’s Pocket"
        );
      }

      function compactPocketButtons() {

        hub.querySelectorAll(
          ".gg226-pocket-button"
        ).forEach(button => {

          if (!button.dataset.gg229Compact) {

            button.dataset.gg229Compact = "true";

            button.textContent = "Pocket →";

            const course = button.previousElementSibling
              ?.querySelector("strong")?.textContent;

            button.setAttribute(
              "aria-label",
              "Open Caddie’s Pocket for " +
              (course || "this course")
            );
          }
        });
      }

      new MutationObserver(compactPocketButtons).observe(
        hub,{childList:true,subtree:true}
      );

      compactPocketButtons();
    }

    /* -------------------------------
       UNIFIED PLAYER TELEMETRY
       ------------------------------- */

    const overview = $("myGolfPerformance");

    const telemetry = q(
      "#nativeMyGallaspyScreen .gg-personal-telemetry"
    );

    if (overview) {

      overview.classList.add("gg229-unified");

      const hero = overview.querySelector(".gg21-hero");

      if (hero) {

        const heading = hero.querySelector("h3");

        if (heading) {
          heading.textContent = "Your golf. Your legacy.";
        }
      }

      if (telemetry) {

        overview.append(telemetry);

        telemetry.hidden = false;

        const heading = telemetry.querySelector("h3");

        if (heading) {
          heading.textContent = "Shot performance";
        }

        function decorateRings() {

          telemetry.querySelectorAll(
            ".gg-telemetry-cell"
          ).forEach(cell => {

            const label = cell.querySelector("small")
              ?.textContent?.trim();

            if (label === "PUTTS / 18") {

              cell.querySelector(".gg-telemetry-ring")
                ?.classList.add("gg229-putts-ring");
            }
          });
        }

        new MutationObserver(decorateRings).observe(
          telemetry,{childList:true,subtree:true}
        );

        decorateRings();

        new MutationObserver(() => {
          if (!overview.hidden) telemetry.hidden = false;
        }).observe(overview,{
          attributes:true,
          attributeFilter:["hidden"]
        });
      }
    }

    /* -------------------------------
       LIVE PLAYER HQ METADATA
       ------------------------------- */

    const nav = $("myDashboardNavigation");

    function tileName(tile) {
      if(tile.dataset.gg414Tile) return ({bag:'my bag',flight:'flight log',practice:'practice'})[tile.dataset.gg414Tile] || tile.dataset.gg414Tile;

      return [...tile.childNodes]
        .filter(node => node.nodeType === Node.TEXT_NODE)
        .map(node => node.textContent)
        .join(" ")
        .trim()
        .toLowerCase();
    }

    function metadata(tile,value) {

      if (!tile) return;

      let pill = tile.querySelector(".gg229-meta");

      if (!pill) {
        pill = el("span",value,"gg229-meta");
        tile.append(pill);
      } else if (pill.textContent !== value) {
        pill.textContent = value;
      }
      pill.hidden = /^0 (ROUNDS|COURSES|SESSIONS)$/.test(value);
    }

    function refreshMetadata() {

      if (!nav) return;

      const tiles = [...nav.querySelectorAll("button")];

      const find = name => tiles.find(
        tile => tileName(tile) === name
      );

      const rawRounds = read(
        "gallaspy-golf-rounds-v1",[]
      );

      const rounds = Array.isArray(rawRounds)
        ? rawRounds.filter(r =>
          r &&
          typeof r.course === "string" &&
          r.course.trim() &&
          Array.isArray(r.scores) &&
          [9,18].includes(r.scores.length) &&
          r.scores.every(s =>
            Number.isInteger(s) && s >= 1 && s <= 20
          )
        )
        : [];

      const bag = window.gallaspyCarry.bag();

      const calibrated = Object.values(bag || {})
        .filter(value =>
          Number.isFinite(value) &&
          value > 0 &&
          value <= 400
        ).length;

      const supportedClubs = document.querySelectorAll(
        ".gg-club-rack .gg-club"
      ).length;

      const practices = window.gallaspyCarry.sessions();

      const sessions = Array.isArray(practices)
        ? practices.length
        : 0;

      const courses = new Set(
        rounds.map(r => r.course.trim().toLowerCase())
      ).size;

      metadata(
        find("my bag"),
        supportedClubs
          ? `${calibrated}/${supportedClubs} CLUBS SET`
          : `${calibrated} CLUBS SET`
      );

      metadata(
        find("practice"),
        `${sessions} SESSIONS`
      );

      metadata(
        find("flight log"),
        `${rounds.length ? new Date().getFullYear() + " RECAP" : "Play your first round"}`
      );

      metadata(
        q('[data-my-view="golf"]',nav),
        `${rounds.length} ROUNDS`
      );

      metadata(
        q('[data-my-view="passport"]',nav),
        `${courses} COURSES`
      );
    }

    refreshMetadata();

    window.addEventListener(
      "gallaspy:rounds-changed",refreshMetadata
    );

    window.addEventListener(
      "gallaspy:personal-storage-changed",refreshMetadata
    );

    window.addEventListener(
      "gallaspy:practice-changed",refreshMetadata
    );

    document.addEventListener(
      "visibilitychange",refreshMetadata
    );

    const rack = q(".gg-club-rack");

    if (rack) {
      new MutationObserver(refreshMetadata).observe(
        rack,{childList:true,subtree:true}
      );
    }

    /* -------------------------------
       COMMUNITY INLINE SEARCH
       ------------------------------- */

    const timeline = $("communityTimelineView");

    const discovery = q(".gg23-discover",timeline);

    const filters = q(
      ".gallaspy-community-media-filters",timeline
    );

    const form = $("communityGolferSearch");
    const query = $("communityGolferQuery");

    if (
      timeline &&
      discovery &&
      filters &&
      form &&
      query &&
      !timeline.querySelector(".gg229-feed-toolbar")
    ) {

      const toolbar = el(
        "div",undefined,"gg229-feed-toolbar"
      );

      filters.before(toolbar);

      discovery.classList.add("gg229-inline-search");

      toolbar.append(discovery,filters);

      query.placeholder = "Find golfers by @username";

      const submit = form.querySelector(
        'button[type="submit"]'
      );

      if (submit) {

        submit.replaceChildren(searchIcon());

        submit.setAttribute(
          "aria-label","Search for golfers"
        );

        submit.title = "Search golfers";
      }

      const heading = q(
        ".community-feed-heading",timeline
      );

      if (heading) {
        heading.textContent = "Around the Club";
      }
    }

    console.info("Gallaspy V2.29 initialized");
  }

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",initialize,{once:true}
    );

  } else {

    initialize();

  }

})();

