
(() => {
  "use strict";

  const BASE =
    "https://thegallaspy.com/api/v1/scorecards";

  const LOCAL_KEY = "gallaspy-golf-rounds-v1";
  const IMPORT_KEY = "gallaspy-cloud-import-v1";

  const $ = id => document.getElementById(id);

  function read(key, fallback) {
    try {
      return JSON.parse(window.gallaspyGolfStorage.getItem(key))
        ?? fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    window.gallaspyGolfStorage.setItem(key, JSON.stringify(value));
  }

  function uuid() {
    return crypto.randomUUID();
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);

    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;

    return node;
  }

  function button(text, handler) {
    const node = element("button", text);
    node.type = "button";
    node.addEventListener("click", handler);
    return node;
  }

  function valid(round) {
    if (!round || typeof round.id !== "string") {
      return false;
    }

    const count = round.holeCount ?? 18;

    return (
      [9, 18].includes(count) &&
      typeof round.course === "string" &&
      round.course.trim().length > 0 &&
      /^\d{4}-\d{2}-\d{2}$/.test(round.date) &&
      Array.isArray(round.pars) &&
      Array.isArray(round.scores) &&
      round.pars.length === count &&
      round.scores.length === count &&
      round.pars.every(p =>
        Number.isInteger(p) && p >= 3 && p <= 6
      ) &&
      round.scores.every(s =>
        Number.isInteger(s) && s >= 1 && s <= 20
      )
    );
  }

  async function token() {
    const value = await window.gallaspyAuth
      ?.getCheckoutAccessToken();

    if (!value) throw new Error("Sign in to My Gallaspy.");

    return value;
  }

  async function request(path, accessToken, body) {
    const response = await fetch(BASE + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + accessToken,
        "Content-Type": "application/json"
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store"
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.error?.message ||
        "Cloud scorecards are currently unavailable."
      );
    }

    return result;
  }

  // A signed scorecard is explicitly owned by the golfer completing the gesture.
  // Use the existing verified legacy import contract and the same persisted IDs as manual imports.
  // The caller must capture the storage session before completing the local round.
  const pendingSigned = new Map();
  async function syncSignedRound(roundId, access) {
    if (!access?.owner || typeof roundId !== "string" || !roundId) throw new Error("Sign in to synchronize your scorecard.");
    const key = access.owner + ":" + roundId;
    if (pendingSigned.has(key)) return pendingSigned.get(key);
    const operation = (async () => {
      const local = JSON.parse(access.getItem(LOCAL_KEY) || "[]");
      const round = Array.isArray(local) ? local.find(r => r?.id === roundId) : null;
      if (!valid(round)) throw new Error("Completed personal scorecard unavailable.");
      const accessToken = await token();
      access.getItem(LOCAL_KEY);
      const verified = await request("/history?offset=0", accessToken);
      if (typeof verified.account_id !== "string" || verified.account_id.toLowerCase() !== access.owner) throw new Error("Account changed. Synchronization cancelled.");
      const raw = JSON.parse(access.getItem(IMPORT_KEY) || "{}");
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Cloud import identity unavailable.");
      if (!raw[key]) {
        raw[key] = { operation_id: uuid(), round_id: uuid(), device_id: uuid() };
        access.setItem(IMPORT_KEY, JSON.stringify(raw));
      }
      access.getItem(LOCAL_KEY);
      const result = await request("/import", accessToken, {
        contract_version: 1,
        ...raw[key],
        ownership_confirmed: true,
        payload: {id:round.id,course:round.course.trim(),date:round.date,holeCount:round.holeCount??18,pars:round.pars,scores:round.scores}
      });
      access.getItem(LOCAL_KEY);
      return result;
    })();
    pendingSigned.set(key, operation);
    try { return await operation; } finally { pendingSigned.delete(key); }
  }
  window.gallaspyScorecardCloud = Object.freeze({ syncSignedRound });

  function initialize() {
    const golf = $("myRecentRounds")?.closest(".my-panel");

    if (!golf || $("gg227Cloud")) return;

    const panel = element(
      "details", undefined, "gg227-cloud"
    );

    panel.id = "gg227Cloud";

    const title = element("summary", "Synced scorecards");

    const description = element(
      "p",
      "View synchronized personal rounds and explicitly import eligible device scorecards. Personal scores do not award verified Club Points."
    );

    const status = element("p", "", "gg227-status");
    status.setAttribute("role", "status");

    const list = element("div", undefined, "gg227-history");

    const localList = element(
      "div", undefined, "gg227-local"
    );

    let generation = 0;
    let ready = false;
    let importing = false;
    let nextOffset = null;
    let account = null;
    let history = [];

    function renderHistory() {
      list.replaceChildren();

      if (!history.length) {
        list.append(element(
          "p", "No synchronized scorecards yet."
        ));
      }

      for (const round of history) {
        const card = element(
          "article", undefined, "gg227-round"
        );

        card.append(
          element("strong", round.course),
          element(
            "small",
            round.date + " · " + round.holeCount + " holes"
          ),
          element("b", round.total + " strokes")
        );

        list.append(card);
      }

      if (nextOffset !== null) {
        list.append(button("Load more rounds", () =>
          refresh(nextOffset)
        ));
      }
    }

    function renderLocal() {
      localList.replaceChildren();

      if (!ready || !account) return;

      const records = read(LOCAL_KEY, []);

      const rounds = Array.isArray(records)
        ? records.filter(valid)
        : [];

      const imported = new Set(
        history.map(r => r.legacy_round_id)
      );

      const heading = element(
        "h4", "Import device scorecards"
      );

      localList.append(heading);

      if (!rounds.length) {
        localList.append(element(
          "p", "No eligible device scorecards to import."
        ));
        return;
      }

      for (const round of rounds) {
        if (imported.has(round.id)) continue;

        const row = element(
          "div", undefined, "gg227-round"
        );

        row.append(
          element("strong", round.course),
          element("small", round.date),
          button(
            "Import this round",
            () => importRound(round)
          )
        );

        localList.append(row);
      }
    }

    async function refresh(offset = 0) {
      const current = ++generation;

      if (offset === 0) {
        ready = false;
        account = null;
        history = [];
        list.replaceChildren();
        localList.replaceChildren();
      }

      status.textContent = "Loading cloud scorecards…";

      try {
        const accessToken = await token();

        const result = await request(
          "/history?offset=" + offset,
          accessToken
        );

        if (current !== generation) return;

        if (offset !== 0 && account !== result.account_id) {
          await refresh();
          return;
        }

        if (typeof result.account_id !== "string" || !result.account_id || !Array.isArray(result.rounds)) throw new Error("Invalid cloud history response.");
        account = result.account_id;

        history = offset === 0
          ? result.rounds
          : [...history, ...result.rounds];

        nextOffset = result.next_offset;

        ready = true;

        status.textContent = "Cloud history loaded.";

        renderHistory();
        renderLocal();
        return true;

      } catch (error) {
        if (current !== generation) return;

        ready = false;
        account = null;
        history = [];

        list.replaceChildren();
        localList.replaceChildren();

        status.textContent = error.message;
        return false;
      }
    }

    async function importRound(round) {
      const expectedAccount = account;
      const current = generation;

      if (importing || !ready || !expectedAccount) return;

      if (!confirm(
        "Confirm that this scorecard belongs to you and " +
        "import it into your current Gallaspy account?"
      )) return;

      let access;

      try {
        access = window.gallaspyGolfStorage.capture();
      } catch {
        status.textContent = "Sign in to import scorecards.";
        return;
      }

      importing = true;
      refreshButton.disabled = true;

      try {
        const accessToken = await token();

        const verified = await request(
          "/history?offset=0", accessToken
        );

        if (
          generation !== current ||
          verified.account_id !== expectedAccount
        ) {
          throw new Error(
            "Account changed. Refresh before importing."
          );
        }

        const storage = JSON.parse(
          access.getItem(IMPORT_KEY) || "{}"
        );
        const key = expectedAccount + ":" + round.id;

        if (!storage[key]) {
          storage[key] = {
            operation_id: uuid(),
            round_id: uuid(),
            device_id: uuid()
          };

          access.setItem(
            IMPORT_KEY,
            JSON.stringify(storage)
          );
        }

        const identity = storage[key];

        status.textContent = "Importing scorecard…";

        access.getItem(LOCAL_KEY);

        await request("/import", accessToken, {
          contract_version: 1,
          ...identity,
          ownership_confirmed: true,
          payload: {
            id: round.id,
            course: round.course.trim(),
            date: round.date,
            holeCount: round.holeCount ?? 18,
            pars: round.pars,
            scores: round.scores
          }
        });

        if (current !== generation) return;

        const refreshed = await refresh();
        if (refreshed && account === expectedAccount) status.textContent = "Scorecard synchronized successfully.";

      } catch (error) {
        if (current === generation) {
          status.textContent =
            error.message + " Your local scorecard is safe.";
        }
      } finally {
        importing = false;
        refreshButton.disabled = false;
      }
    }

    const refreshButton = button(
      "Load cloud history", () => refresh()
    );

    panel.append(
      title,
      description,
      refreshButton,
      status,
      list,
      localList
    );

    golf.append(panel);

    window.addEventListener(
      "gallaspy:personal-storage-changed",
      () => {
        generation++;
        account = null;
        ready = false;
        history = [];
        nextOffset = null;
        list.replaceChildren();
        localList.replaceChildren();
        status.textContent = "";
        panel.open = false;
      }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded", initialize, {once:true}
    );
  } else {
    initialize();
  }

})();
