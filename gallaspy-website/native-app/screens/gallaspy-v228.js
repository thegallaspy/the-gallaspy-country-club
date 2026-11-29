
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const q = (s,r=document) => r?.querySelector(s);

  const paths = {
    bag: "M7 6h10l2 14H5L7 6 M9 6V3h6v3 M8 11h8",
    practice: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10 M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2",
    flight: "M3 18L9 12L13 15L21 5 M15 5h6v6"
  };

  function icon(name) {
    const ns = "http://www.w3.org/2000/svg";

    const svg = document.createElementNS(ns,"svg");

    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("fill","none");
    svg.setAttribute("stroke","currentColor");
    svg.setAttribute("stroke-width","1.8");
    svg.setAttribute("stroke-linecap","round");
    svg.setAttribute("stroke-linejoin","round");
    svg.setAttribute("aria-hidden","true");
    svg.classList.add("gg228-icon");

    const path = document.createElementNS(ns,"path");
    path.setAttribute("d",paths[name]);

    svg.append(path);

    return svg;
  }

  function initialize() {

    /* Official event title. */

    const title = $("ggHomeCompete-title");

    if (title) {
      title.textContent = "The Gallaspy™";
    }

    /* Complete the Player HQ icon system. */

    const nav = $("myDashboardNavigation");

    if (nav) {
      const tiles = nav.querySelectorAll(".gg226-destination");

      for (const tile of tiles) {

        const label = (tile.firstChild?.textContent || "")
          .trim()
          .toLowerCase();

        let type = null;

        if (label === "my bag") type = "bag";
        if (label === "practice") type = "practice";
        if (label === "flight log") type = "flight";

        if (type && !tile.querySelector("svg")) {
          tile.prepend(icon(type));
        }

        if (type === "flight") {
          tile.classList.add("gg228-flight");
        }
      }
    }

    /* Keep the real course selector and remove
       repeated Caddie's Pocket actions visually. */

    const hub = $("ggScheduleHub");

    const picker = q(".gg24-schedule-picker",hub);

    if (hub && picker && window.gallaspyPocket?.open) {

      hub.classList.add("gg228-single-pocket");

      if (!picker.querySelector(".gg228-planning-label")) {

        const label = document.createElement("p");

        label.className = "gg228-planning-label";
        label.textContent = "COURSE PLANNING";

        picker.prepend(label);
      }

      const heading = q(".gg-schedule-upcoming h3",hub);

      if (heading) heading.textContent = "Your rounds";

      const openHeading = q(".gg-schedule-upcoming h4",hub);

      if (openHeading) openHeading.textContent = "Open invitations";
    }

    const note = q(".gg-schedule-note",hub);

    if (note) {
      note.textContent =
        "Coordinate rounds here. Tee times and green fees are arranged directly with the course.";
    }

    console.info("Gallaspy V2.28 signature finish initialized");
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",initialize,{once:true}
    );
  } else {
    initialize();
  }

})();
