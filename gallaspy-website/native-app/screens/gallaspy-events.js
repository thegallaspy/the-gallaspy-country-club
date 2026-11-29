(() => {
  "use strict";

  // Extend the existing native navigation.
  // No new registration or payment backend is created.
  const home = document.getElementById("nativeHomeScreen");
  const grid = home?.querySelector(".course-home-grid");

  if (!home || !grid ||
      typeof window.showNativeScreen !== "function") return;

  const entry = document.createElement("section");
  entry.className = "gallaspy-event-entry";
  entry.setAttribute("aria-label", "The Gallaspy signature events");

  entry.innerHTML = `
    <p class="gallaspy-event-kicker">SIGNATURE EVENTS</p>

    <article class="gallaspy-event-feature" aria-label="The Gallaspy Championship and Summer Festival">
      <img class="gallaspy-signature-event-logo"
        src="./assets/gallaspy-events/the-gallaspy-championship.png"
        alt="Official The Gallaspy Championship logo"
        loading="lazy" />
      <span class="gallaspy-signature-event-title">THE GALLASPY™</span>
      <span class="gallaspy-signature-event-subtitle">
        CHAMPIONSHIP I &amp; SUMMER FESTIVAL
      </span>
      <span class="gallaspy-signature-event-detail">
        JUNE 21, 2027 · METRO ATLANTA
      </span>
      <div class="gallaspy-event-direct-actions">
        <button type="button" data-gallaspy-web-route="/invitational/register">REGISTER ↗</button>
        <button type="button" data-gallaspy-web-route="/invitational/sponsors#sponsor-application">BECOME A SPONSOR ↗</button>
        <button type="button" data-gallaspy-web-route="/invitational/sponsors#vendor-application">BECOME A VENDOR ↗</button>
        <button type="button" data-gallaspy-hub-view="visitors">VISITOR INFO ↗</button>
        <button type="button" data-gallaspy-hub-view="overview">EVENT DETAILS ↗</button>
      </div>
    </article>

    <article class="gallaspy-cup-feature" aria-label="The Gallaspy Cup team match play competition">
      <img class="gallaspy-signature-cup-logo"
        src="./assets/gallaspy-events/the-gallaspy-cup.png"
        alt="Official The Gallaspy Cup logo"
        loading="lazy" />
      <span class="gallaspy-signature-cup-heading">THE GALLASPY CUP™</span>
      <span class="gallaspy-signature-cup-tagline">
        TWO TEAMS. ONE CUP.
      </span>
      <span class="gallaspy-signature-teams">
        <span class="gallaspy-signature-team">
          <img src="./assets/gallaspy-events/falcon-G.png"
            alt="" loading="lazy" />
          <strong>TEAM FALCON</strong>
        </span>
        <span class="gallaspy-signature-versus">VS</span>
        <span class="gallaspy-signature-team">
          <img src="./assets/gallaspy-events/crest.png"
            alt="" loading="lazy" />
          <strong>TEAM CREST</strong>
        </span>
      </span>
      <span class="gallaspy-signature-event-detail">
        OCTOBER 23, 2027 · TEAM MATCH PLAY
      </span>
      <div class="gallaspy-event-direct-actions">
        <button type="button" data-gallaspy-web-route="/gallaspy-cup">MATCH FORMAT &amp; DETAILS ↗</button>
        <button type="button" data-gallaspy-hub-view="cup">TEAM INFORMATION ↗</button>
      </div>
    </article>
    <article class="gallaspy-gala-feature">
      <img class="gallaspy-signature-event-logo" src="./assets/gallaspy-events/night-at-the-nest.png" alt="Official Night at the Nest logo" loading="lazy" />
      <span class="gallaspy-signature-cup-heading">NIGHT AT THE NEST</span>
      <span class="gallaspy-signature-event-detail">DECEMBER 11, 2027 · END-OF-YEAR GALA</span>
      <div class="gallaspy-event-direct-actions">
        <button type="button" data-gallaspy-web-route="/night-at-the-nest#gala-inquiry">RSVP INQUIRY ↗</button>
        <button type="button" data-gallaspy-web-route="/night-at-the-nest#gala-inquiry">TABLE SPONSORSHIP ↗</button>
        <button type="button" data-gallaspy-hub-view="gala">GALA DETAILS ↗</button>
      </div>
    </article>
  `;

  grid.insertAdjacentElement("afterend", entry);

  const screen = document.createElement("div");
  screen.className = "native-screen gallaspy-event-screen";
  screen.id = "nativeEventScreen";
  screen.hidden = true;

  screen.innerHTML = `
    <div class="gallaspy-hub-inner">
      <button type="button"
        class="gallaspy-hub-back"
        id="gallaspyHubBack">
        ← BACK TO CLUBHOUSE
      </button>

      <header class="gallaspy-hub-hero">
        <div class="gallaspy-hub-hero-top">
          <span class="gallaspy-hub-overline">
            OFFICIAL GALLASPY EVENTS
          </span>
          <img
            id="gallaspyHubMark"
            src="./assets/gallaspy-events/the-gallaspy-championship.png"
            alt="Official The Gallaspy Championship logo"
            width="150"
            height="74"
          />
        </div>

        <h1 id="gallaspyHubTitle" tabindex="-1">
          THE GALLASPY™
        </h1>

        <p id="gallaspyHubSubtitle">
          CHAMPIONSHIP & SUMMER FESTIVAL
        </p>

        <p id="gallaspyHubDate">
          JUNE 21, 2027 · METRO ATLANTA
        </p>
      </header>

      <nav class="gallaspy-hub-tabs"
        aria-label="Event Hub sections">
        <button type="button"
          data-gallaspy-hub-view="overview">EVENT</button>
        <button type="button"
          data-gallaspy-hub-view="championship">CHAMPIONSHIP</button>
        <button type="button"
          data-gallaspy-hub-view="festival">FESTIVAL</button>
        <button type="button"
          data-gallaspy-hub-view="sponsors">SPONSORS</button>
        <button type="button"
          data-gallaspy-hub-view="vendors">VENDORS</button>
        <button type="button"
          data-gallaspy-hub-view="visitors">VISITORS</button>
        <button type="button"
          data-gallaspy-hub-view="cup">THE CUP</button>
        <button type="button"
          data-gallaspy-hub-view="gala">THE GALA</button>
      </nav>

      <section class="gallaspy-hub-panel"
        data-gallaspy-hub-panel="overview">
        <p class="gallaspy-hub-eyebrow">MORE THAN A ROUND</p>
        <h2>THE GOLF EVENT FOR EVERYONE.</h2>
        <p>
          The Gallaspy brings championship competition,
          golf culture, businesses, and the community
          together in one summer event.
          Follow confirmed announcements as the
          inaugural event takes shape.
        </p>

        <div class="gallaspy-hub-card-grid">
          <button type="button" class="gallaspy-hub-card"
            data-gallaspy-hub-view="championship">
            <strong>THE CHAMPIONSHIP</strong>
            <img
              class="gallaspy-hub-card-logo"
              src="./assets/gallaspy-events/the-gallaspy-championship.png"
              alt=""
              loading="lazy"
            />
            <span>Players, entry, rules & The Golden Falcon</span>
            <b aria-hidden="true">→</b>
          </button>

          <button type="button" class="gallaspy-hub-card"
            data-gallaspy-hub-view="festival">
            <strong>FESTIVAL EXPERIENCE</strong>
            <span>Golf, culture & community</span>
            <b aria-hidden="true">→</b>
          </button>

          <button type="button" class="gallaspy-hub-card"
            data-gallaspy-hub-view="sponsors">
            <strong>PARTNER WITH US</strong>
            <span>Sponsorship inquiries</span>
            <b aria-hidden="true">→</b>
          </button>

          <button type="button" class="gallaspy-hub-card"
            data-gallaspy-hub-view="vendors">
            <strong>BECOME A VENDOR</strong>
            <span>Business participation updates</span>
            <b aria-hidden="true">→</b>
          </button>

          <button type="button" class="gallaspy-hub-card"
            data-gallaspy-hub-view="visitors">
            <strong>PLAN YOUR VISIT</strong>
            <span>Spectator information and announcements</span>
            <b aria-hidden="true">→</b>
          </button>

          <button type="button" class="gallaspy-hub-card"
            data-gallaspy-hub-view="cup">
            <strong>THE GALLASPY CUP™</strong>
            <span>Team Crest vs. Team Falcon</span>
            <b aria-hidden="true">→</b>
          </button>
        </div>
        <div class="gallaspy-hub-actions">
          <button type="button" data-gallaspy-web-route="/calendar">2027 CLUB CALENDAR →</button>
        </div>
      </section>

      <section class="gallaspy-hub-panel"
        data-gallaspy-hub-panel="championship" hidden>
        <p class="gallaspy-hub-eyebrow">OFFICIAL COMPETITION</p>
        <h2>THE GALLASPY CHAMPIONSHIP I.</h2>

        <img
          class="gallaspy-hub-championship-mark"
          src="./assets/gallaspy-events/the-gallaspy-championship.png"
          alt="Official The Gallaspy Championship logo"
          loading="lazy"
        />

        <p>
          Compete for championship honors and
          the Golden Falcon. Explore the established
          competition rules and registration process
          before entering.
        </p>

        <div class="gallaspy-hub-actions">
          <button type="button"
            data-gallaspy-web-route="/invitational/register">
            PLAYER REGISTRATION →
          </button>

          <button type="button"
            data-gallaspy-web-route="/invitational/rules">
            COMPETITION RULES →
          </button>

          <button type="button"
            data-gallaspy-web-route="/invitational/schedule">
            CHAMPIONSHIP SCHEDULE →
          </button>

          <button type="button"
            data-gallaspy-web-route="/invitational/faq">
            CHAMPIONSHIP FAQ →
          </button>
        </div>

        <p class="gallaspy-hub-note">
          Individual player dashboards, official pairings,
          and live scoring will appear here once the
          connected championship systems are verified.
        </p>
      </section>

      <section class="gallaspy-hub-panel"
        data-gallaspy-hub-panel="festival" hidden>
        <p class="gallaspy-hub-eyebrow">BEYOND THE FAIRWAYS</p>
        <h2>SUMMER AT THE GALLASPY.</h2>

        <p>
          The event is being developed for golfers
          and non-golfers, with space for community
          connection, businesses, and festival experiences.
        </p>

        <p class="gallaspy-hub-note">
          Activities, entertainment, vendors, and
          amenities will be published when confirmed.
        </p>
      </section>

      <section class="gallaspy-hub-panel"
        data-gallaspy-hub-panel="sponsors" hidden>
        <p class="gallaspy-hub-eyebrow">BUSINESS PARTNERSHIPS</p>
        <h2>PARTNER WITH THE GALLASPY.</h2>

        <p>
          Explore sponsorship opportunities for the
          inaugural Championship and Summer Festival.
          All placements and benefits depend on
          an approved agreement.
        </p>

        <div class="gallaspy-hub-actions">
          <button type="button"
            data-gallaspy-web-route="/invitational/sponsors">
            SPONSOR INQUIRY →
          </button>
        </div>

        <p class="gallaspy-hub-note">
          Only confirmed sponsors will appear
          in an official sponsor directory.
        </p>
      </section>

      <section class="gallaspy-hub-panel"
        data-gallaspy-hub-panel="vendors" hidden>
        <p class="gallaspy-hub-eyebrow">FESTIVAL MARKETPLACE</p>
        <h2>BE PART OF THE EXPERIENCE.</h2>

        <p>
          Food and beverage, golf, apparel,
          wellness, lifestyle, and community businesses
          may be considered for the festival marketplace.
        </p>

        <p class="gallaspy-hub-note">
          Submit an inquiry through the sponsorship and vendor page.
          Availability and assigned spaces remain subject to confirmation.
        </p>

        <div class="gallaspy-hub-actions">
          <button type="button"
            data-gallaspy-web-route="/invitational/sponsors#vendor-application">
            ASK ABOUT VENDOR OPPORTUNITIES →
          </button>
        </div>
      </section>

      <section class="gallaspy-hub-panel"
        data-gallaspy-hub-panel="visitors" hidden>
        <p class="gallaspy-hub-eyebrow">EVERYONE IS WELCOME</p>
        <h2>EXPERIENCE THE GALLASPY.</h2>

        <p>
          Join the community around golf, competition,
          and summer celebration.
          The inaugural event is planned for
          June 21, 2027 in metro Atlanta.
        </p>

        <p class="gallaspy-hub-note">
          Spectator admission, parking, exact location,
          activities, and championship viewing information
          will be shared when confirmed.
          Spectator ticketing is not active here.
        </p>
      </section>

      <section class="gallaspy-hub-panel"
        data-gallaspy-hub-panel="cup" hidden>
        <p class="gallaspy-hub-eyebrow">SIGNATURE TEAM MATCH</p>
        <h2>THE GALLASPY CUP.</h2>
        <img
          class="gallaspy-hub-championship-mark"
          src="./assets/gallaspy-events/the-gallaspy-cup.png"
          alt="Official The Gallaspy Cup logo"
          loading="lazy"
        />

        <p>
          A rivalry within the club: Team Crest versus
          Team Falcon. Sixteen players compete in eight
          head-to-head singles matches over eighteen holes
          of match play. The established format is unchanged.
        </p>

        <div class="gallaspy-cup-metrics">
          <span><strong>16</strong>PLAYERS</span>
          <span><strong>8</strong>MATCHES</span>
          <span><strong>18</strong>HOLES</span>
          <span><strong>4½</strong>POINTS TO WIN</span>
        </div>

        <p class="gallaspy-hub-note">
          Team rosters, pairings, standings, and results
          will be connected to the existing competition
          system after verification.
        </p>
        <div class="gallaspy-hub-actions">
          <button type="button" data-gallaspy-web-route="/gallaspy-cup">CUP FORMAT &amp; DETAILS →</button>
        </div>
      </section>

      <section class="gallaspy-hub-panel" data-gallaspy-hub-panel="gala" hidden>
        <p class="gallaspy-hub-eyebrow">END-OF-YEAR GALA</p>
        <h2>NIGHT AT THE NEST.</h2>
        <p>Celebrate the golf season, recognize the people behind it, and connect with The Gallaspy community.</p>
        <p class="gallaspy-hub-note">December 11, 2027. Venue, admission and programming details will be published as confirmed.</p>
        <div class="gallaspy-hub-actions">
          <button type="button" data-gallaspy-web-route="/night-at-the-nest">GALA INFORMATION &amp; INQUIRIES →</button>
          <button type="button" data-gallaspy-web-route="/calendar">CLUB CALENDAR →</button>
        </div>
      </section>

      <p class="gallaspy-hub-feedback"
        id="gallaspyHubFeedback"
        role="status"
        aria-live="polite"></p>
    </div>
  `;

  home.insertAdjacentElement("afterend", screen);

  const views = new Set([
    "overview", "championship", "festival",
    "sponsors", "vendors", "visitors", "cup", "gala"
  ]);

  const allowedRoutes = new Set([
    "/invitational/register",
    "/invitational/rules",
    "/invitational/schedule",
    "/invitational/faq",
    "/invitational/sponsors",
    "/invitational/sponsors#sponsor-application",
    "/invitational/sponsors#vendor-application",
    "/night-at-the-nest#gala-inquiry",
    "/contact", "/calendar", "/gallaspy-cup", "/night-at-the-nest"
  ]);

  const heading = screen.querySelector("#gallaspyHubTitle");
  const mark = screen.querySelector("#gallaspyHubMark");
  const subtitle = screen.querySelector("#gallaspyHubSubtitle");
  const date = screen.querySelector("#gallaspyHubDate");
  const feedback = screen.querySelector("#gallaspyHubFeedback");

  function showView(target) {
    const view = views.has(target) ? target : "overview";
    const cup = view === "cup";
    const gala = view === "gala";
    mark.src = "./assets/gallaspy-events/" + (cup ? "the-gallaspy-cup.png" : gala ? "night-at-the-nest.png" : "the-gallaspy-championship.png");
    mark.alt = cup ? "Official The Gallaspy Cup logo" : gala ? "Official Night at the Nest logo" : "Official The Gallaspy Championship logo";
    mark.dataset.mark = cup ? "cup" : gala ? "gala" : "championship";

    heading.textContent = cup
      ? "THE GALLASPY CUP™"
      : gala ? "NIGHT AT THE NEST" : "THE GALLASPY™";

    subtitle.textContent = cup
      ? "TEAM MATCH COMPETITION"
      : gala ? "END-OF-YEAR GALA" : "CHAMPIONSHIP I & SUMMER FESTIVAL";

    date.hidden = false;
    date.textContent = cup ? "OCTOBER 23, 2027" : gala ? "DECEMBER 11, 2027" : "JUNE 21, 2027 · METRO ATLANTA";

    screen.querySelectorAll(
      "[data-gallaspy-hub-panel]"
    ).forEach(panel => {
      panel.hidden =
        panel.dataset.gallaspyHubPanel !== view;
    });

    screen.querySelectorAll(
      ".gallaspy-hub-tabs [data-gallaspy-hub-view]"
    ).forEach(button => {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.gallaspyHubView === view)
      );
    });

    feedback.textContent = "";
  }

  function openHub(target) {
    showView(target);
    window.showNativeScreen("events");
    heading.focus({ preventScroll: true });
  }

  [entry, screen].forEach(container => {
    container.querySelectorAll(
      "[data-gallaspy-hub-view]"
    ).forEach(button => {
      button.addEventListener("click", () => {
        openHub(button.dataset.gallaspyHubView);
      });
    });
  });

  screen.querySelector("#gallaspyHubBack")
    .addEventListener("click", () => {
      window.showNativeScreen("home");
    });

  [entry, screen].flatMap(container => Array.from(container.querySelectorAll(
    "[data-gallaspy-web-route]"
  ))).forEach(button => {
    button.addEventListener("click", () => {
      const route = button.dataset.gallaspyWebRoute;

      if (!allowedRoutes.has(route)) return;

      if (!navigator.onLine) {
        feedback.textContent =
          "Connect to the internet to open this page.";
        return;
      }

      feedback.textContent = "";
      window.openClubRoute?.(route);
    });
  });

  showView("overview");
  window.openGallaspyEventHub = openHub;
})();
