(() => {
  "use strict";

  const KEY = "gallaspy-golf-rounds-v1";
  const $ = id => document.getElementById(id);

  const coursesEl = $("passportCourses");
  const roundsEl = $("passportRounds");
  const milestonesEl = $("passportMilestones");
  const courseList = $("passportCourseList");
  const badgeList = $("passportBadgeList");

  if (!coursesEl || !roundsEl || !milestonesEl ||
      !courseList || !badgeList) return;

  const milestones = [
    { count: 1, name: "FIRST FAIRWAY" },
    { count: 5, name: "COURSE EXPLORER" },
    { count: 10, name: "GALLASPY TRAVELER" },
    { count: 25, name: "COURSE COLLECTOR" }
  ];

  function getRounds() {
    try {
      const data = JSON.parse(window.gallaspyGolfStorage.getItem(KEY) || "[]");

      if (!Array.isArray(data)) return [];

      return data.filter(round =>
        round &&
        typeof round.course === "string" &&
        round.course.trim() &&
        Array.isArray(round.scores) &&
        [9, 18].includes(round.holeCount ?? round.scores.length) &&
        round.scores.length === (round.holeCount ?? round.scores.length) &&
        round.scores.every(score =>
          Number.isInteger(score) && score >= 1 && score <= 20
        )
      );
    } catch {
      return [];
    }
  }

  function render() {
    const rounds = getRounds();
    const courses = new Map();

    rounds.forEach(round => {
      const name = round.course.trim();
      const key = name.toLocaleLowerCase().replace(/\s+/g, " ");
      const existing = courses.get(key);

      const holes = round.scores.length;
      const total = round.scores.reduce((a, b) => a + b, 0);
      if (!existing) {
        courses.set(key, {
          name,
          rounds: 1,
          lastDate: round.date || "",
          best9: holes === 9 ? total : null,
          best18: holes === 18 ? total : null
        });
      } else {
        existing.rounds += 1;
        const field = holes === 9 ? "best9" : "best18";
        existing[field] = existing[field] == null
          ? total : Math.min(existing[field], total);
        if (round.date && round.date > existing.lastDate) {
          existing.lastDate = round.date;
        }
      }
    });

    const collection = [...courses.values()].sort(
      (a, b) => b.lastDate.localeCompare(a.lastDate)
    );

    const unlocked = milestones.filter(
      milestone => collection.length >= milestone.count
    ).length;

    coursesEl.textContent = collection.length;
    roundsEl.textContent = rounds.length;
    milestonesEl.textContent = unlocked;
    const next = milestones.find(milestone => collection.length < milestone.count);
    const nextLabel = $("passportNextMilestone");
    if (nextLabel) nextLabel.textContent = next ? `${collection.length} of ${next.count} courses · Next milestone: ${next.name}` : "All current course milestones unlocked.";

    courseList.replaceChildren();
    badgeList.replaceChildren();

    if (!collection.length) {
      const empty = document.createElement("p");
      empty.className = "passport-empty";
      empty.textContent =
        "Your passport is waiting. Complete a 9-hole or 18-hole scorecard to earn a course stamp.";
      const start = document.createElement("button");
      start.type = "button";
      start.className = "my-action passport-start";
      start.textContent = "Play your first round";
      start.addEventListener("click", () => {
        if (typeof window.gallaspyJourney?.start === "function") {
          window.gallaspyJourney.start(null);
        } else {
          $("myGoToPlay")?.click();
        }
      });
      courseList.append(empty, start);
    }

    collection.forEach(course => {
      const item = document.createElement("div");
      item.className = "passport-course";

      const details = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = course.name;

      const meta = document.createElement("span");
      const records = [
        course.best18 != null ? "Best 18: " + course.best18 : null,
        course.best9 != null ? "Best 9: " + course.best9 : null
      ].filter(Boolean);
      meta.textContent =
        course.rounds + (course.rounds === 1 ? " round" : " rounds") +
        (records.length ? " · " + records.join(" · ") : "") +
        (course.lastDate ? " · " + course.lastDate : "");

      details.append(name, meta);

      const stamp = document.createElement("div");
      stamp.className = "passport-stamp";
      stamp.innerHTML = `<svg viewBox="0 0 28 20" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M3 13c3-2 6-2 9-1V1l10 4-8 4v4c7 1 11 4 10 5-1 2-7 2-13 1C5 19 1 17 1 15c0-1 1-2 2-2Z"/>
      </svg><span>Played</span>`;
      stamp.setAttribute("aria-label", "Course played");

      item.append(details, stamp);
      courseList.append(item);
    });

    milestones.forEach(milestone => {
      const achieved = collection.length >= milestone.count;
      const badge = document.createElement("div");

      badge.className =
        "passport-badge" + (achieved ? "" : " locked");

      const name = document.createElement("strong");
      name.textContent = milestone.name;

      const status = document.createElement("span");
      status.textContent = achieved
        ? "UNLOCKED"
        : (milestone.count - collection.length) + " MORE COURSES TO UNLOCK";

      badge.append(name, status);
      badgeList.append(badge);
    });
  }

  document.querySelector('[data-route="/my-gallaspy"]')
    ?.addEventListener("click", render);

  window.addEventListener("gallaspy:rounds-changed", render);
  window.addEventListener(
    "gallaspy:personal-storage-changed",
    render
  );
  window.addEventListener("pageshow", render);

  render();
})();
