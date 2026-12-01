/* GALLASPY V3.39 — Verified personal storage lifecycle. */
(() => {
  "use strict";

  const foundation = window.GallaspyAccountStorage;

  if (!foundation) {
    throw new Error("Account storage foundation unavailable.");
  }

  let generation = 0;
  let current = null;

  function invalidate() {
    generation++;
    current = null;

    window.dispatchEvent(new CustomEvent(
      "gallaspy:personal-storage-changed",
      { detail: { available: false } }
    ));
  }

  async function refresh() {
    invalidate();

    const version = generation;

    try {
      const next = await foundation.openVerifiedStorage(
        window.gallaspyAuth,
        window.localStorage
      );

      if (version !== generation) return false;

      current = next;

      window.dispatchEvent(new CustomEvent(
        "gallaspy:personal-storage-changed",
        { detail: { available: true } }
      ));

      return true;

    } catch {
      return false;
    }
  }

  function requireCurrent() {
    if (!current) {
      throw new Error(
        "Sign in to access your personal golf records."
      );
    }

    return current;
  }


  // GALLASPY V3.39 GOLF STORAGE

  const golfKeys = Object.freeze({
    "gallaspy-golf-rounds-v1": "scorecards",
    "gallaspy-golf-draft-v1": "scorecard-draft",
    "gallaspy-cloud-import-v1": "cloud-imports",
    "gg-r16-round-stats": "round-statistics",
    "gg-r16-draft-stats": "draft-statistics",
    "gg-r17-sidegame": "side-game",
    "gg-r18-pace": "round-pace",
    "gg-r18-grips": "grip-maintenance",
    "gg-r24-pocket-books": "yardage-books",
    "gg-r19-ghost": "ghost-round",
    "gg-r19-notes": "course-notebook",
    "gg-r20-saved": "apparel-wishlist",
    "gg-r22-watchlist": "event-watchlist"
  });

  function golfKey(name) {
    if (!Object.prototype.hasOwnProperty.call(golfKeys, name)) {
      throw new Error("Unknown personal golf storage key.");
    }

    return golfKeys[name];
  }

  window.gallaspyGolfStorage = Object.freeze({
    available: () => current !== null,

    owner: () => current?.owner ?? null,

    getItem(name) {
      const key = golfKey(name);
      return current ? current.getItem(key) : null;
    },

    setItem(name, value) {
      requireCurrent().setItem(golfKey(name), value);
    },

    removeItem(name) {
      requireCurrent().removeItem(golfKey(name));
    },

    capture() {
      const active = requireCurrent();
      const version = generation;

      function check() {
        if (
          generation !== version ||
          current !== active
        ) {
          throw new Error(
            "Golfer account changed. Reopen this feature."
          );
        }

        return active;
      }

      return Object.freeze({
        owner: active.owner,

        getItem(name) {
          return check().getItem(golfKey(name));
        },

        setItem(name, value) {
          check().setItem(golfKey(name), value);
        },

        removeItem(name) {
          check().removeItem(golfKey(name));
        }
      });
    }
  });

  window.gallaspyPersonalStorage = Object.freeze({
    available: () => current !== null,

    owner: () => current?.owner ?? null,

    readJSON(name, fallback = null) {
      return requireCurrent().readJSON(name, fallback);
    },

    writeJSON(name, value) {
      requireCurrent().writeJSON(name, value);
    },

    removeItem(name) {
      requireCurrent().removeItem(name);
    },

    refresh,
    invalidate
  });

  window.addEventListener(
    "gallaspy:auth-changed",
    event => {
      if (event.detail?.signedIn === true) {
        void refresh();
      } else {
        invalidate();
      }
    }
  );

})();
