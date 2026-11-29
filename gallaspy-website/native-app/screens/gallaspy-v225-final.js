
(() => {
  "use strict";

  function initialize() {
    const feed = document.getElementById("communityTimelineView");

    if (feed?.querySelector(".gg23-tabs")) {
      feed.classList.add("gg225-feed");
    }

    const search = document.querySelector(
      "#communityGolferSearch button"
    );

    if (search) {
      search.textContent = "Search";
    }

    const profile = document.getElementById(
      "nativeMyGallaspyScreen"
    );

    if (!profile) return;

    const panels = [
      [".gg-bag", "My bag & club intelligence"],
      [".gg18-wear", "Equipment maintenance"],
      [".gg18-passport", "Digital bag tags"]
    ];

    profile.querySelectorAll(".gg19-panel").forEach(panel => {
      const title = panel.querySelector("h3")?.textContent?.trim();

      if (title === "Course notebook") {
        const select = panel.querySelector("select");

        if (select?.disabled && select.options.length === 1) {
          select.options[0].textContent =
            "Complete a round to select a course";
        }

        collapse(panel, "Private course notebook");
      }

      if (title === "Measured practice history") {
        collapse(panel, "Practice session history");
      }
    });

    for (const [selector, title] of panels) {
      profile.querySelectorAll(selector).forEach(panel => {
        collapse(panel, title);
      });
    }
  }

  function collapse(panel, title) {
    if (panel.parentElement?.classList.contains("gg225-details")) {
      return;
    }

    const details = document.createElement("details");
    details.className = "gg225-details";

    const summary = document.createElement("summary");
    summary.textContent = title;

    details.hidden = panel.hidden;

    panel.before(details);
    details.append(summary, panel);

    new MutationObserver(() => {
      details.hidden = panel.hidden;
    }).observe(panel, {
      attributes: true,
      attributeFilter: ["hidden"]
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }

  window.addEventListener("gallaspy:rounds-changed", initialize);

})();
