const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const foundation = require(
  "../native-app/screens/gallaspy-account-storage.js"
);

const values = new Map();
const listeners = new Map();

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

const ROUNDS = "gallaspy-golf-rounds-v1";
const DRAFT = "gallaspy-golf-draft-v1";

let user = null;
let pending = null;

const localStorage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: key => values.delete(key)
};

class CustomEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.detail = options.detail;
  }
}

const window = {
  GallaspyAccountStorage: foundation,
  localStorage,

  gallaspyAuth: {
    getUser() {
      if (pending) return pending;

      return Promise.resolve({
        data: { user },
        error: null
      });
    }
  },

  addEventListener(type, handler) {
    if (!listeners.has(type)) listeners.set(type, []);

    listeners.get(type).push(handler);
  },

  dispatchEvent(event) {
    for (const handler of listeners.get(event.type) || []) {
      handler(event);
    }
  }
};

vm.runInNewContext(
  fs.readFileSync(
    "native-app/screens/gallaspy-account-session.js",
    "utf8"
  ),
  { window, CustomEvent }
);

const golf = window.gallaspyGolfStorage;
const session = window.gallaspyPersonalStorage;

async function test() {
  assert.equal(golf.available(), false);
  assert.equal(golf.getItem(ROUNDS), null);

  assert.throws(() => golf.setItem(ROUNDS, "[]"));

  console.log("PASS: Signed-out storage access denied.");

  localStorage.setItem(
    ROUNDS,
    JSON.stringify([{ course: "Legacy record" }])
  );

  user = { id: A };

  assert.equal(await session.refresh(), true);

  golf.setItem(ROUNDS, JSON.stringify([
    { course: "Golfer A", total: 82 }
  ]));

  golf.setItem(DRAFT, JSON.stringify({ hole: 7 }));

  const accessA = golf.capture();

  assert.equal(accessA.owner, A);

  user = { id: B };

  assert.equal(await session.refresh(), true);

  assert.equal(golf.owner(), B);
  assert.equal(golf.getItem(ROUNDS), null);
  assert.equal(golf.getItem(DRAFT), null);

  console.log("PASS: Account B cannot read account A records.");

  assert.throws(() => accessA.getItem(ROUNDS));
  assert.throws(() => accessA.setItem(ROUNDS, "[]"));
  assert.throws(() => accessA.removeItem(DRAFT));

  console.log("PASS: Stale account operations rejected.");

  golf.setItem(ROUNDS, JSON.stringify([
    { course: "Golfer B", total: 91 }
  ]));

  user = { id: A };

  await session.refresh();

  assert.equal(
    JSON.parse(golf.getItem(ROUNDS))[0].total,
    82
  );

  assert.equal(JSON.parse(golf.getItem(DRAFT)).hole, 7);

  assert.throws(() => accessA.getItem(ROUNDS));

  console.log("PASS: Returning golfer recovers own records.");
  console.log("PASS: Old session handles remain invalid.");

  window.dispatchEvent(new CustomEvent(
    "gallaspy:auth-changed",
    { detail: { signedIn: false } }
  ));

  assert.equal(golf.available(), false);
  assert.equal(golf.getItem(ROUNDS), null);

  console.log("PASS: Sign-out event invalidates storage.");

  let resolveOld;

  pending = new Promise(resolve => {
    resolveOld = resolve;
  });

  const delayed = session.refresh();

  session.invalidate();

  pending = null;

  resolveOld({
    data: { user: { id: A } },
    error: null
  });

  assert.equal(await delayed, false);
  assert.equal(golf.available(), false);

  console.log("PASS: Delayed verification cannot restore an expired session.");

  assert.ok(localStorage.getItem(ROUNDS));

  console.log("PASS: Legacy data remains untouched.");

  console.log("ALL ACCOUNT SESSION TESTS PASSED.");
}

test().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
