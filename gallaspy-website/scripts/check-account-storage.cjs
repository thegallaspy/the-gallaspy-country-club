const assert = require("node:assert/strict");
const {
  createAccountStorage,
  openVerifiedStorage
} = require("../native-app/screens/gallaspy-account-storage.js");

const values = new Map();

const storage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: key => values.delete(key)
};

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";

async function test() {
  const first = createAccountStorage(storage, a);
  const second = createAccountStorage(storage, b);

  storage.setItem(
    "gallaspy-golf-rounds-v1",
    JSON.stringify([{ course: "Legacy round" }])
  );

  first.writeJSON("scorecards", [
    { course: "Course A", total: 82 }
  ]);

  assert.deepEqual(second.readJSON("scorecards", []), []);

  second.writeJSON("scorecards", [
    { course: "Course B", total: 91 }
  ]);

  assert.equal(first.readJSON("scorecards")[0].total, 82);
  assert.equal(second.readJSON("scorecards")[0].total, 91);

  console.log("PASS: Golfers have separate scorecard storage.");

  first.writeJSON("draft", { hole: 12 });
  assert.equal(second.readJSON("draft"), null);

  console.log("PASS: Unfinished rounds are isolated.");

  first.removeItem("scorecards");
  assert.equal(first.readJSON("scorecards"), null);
  assert.equal(second.readJSON("scorecards")[0].total, 91);

  console.log("PASS: Removing one golfer's data preserves the other.");

  assert.ok(storage.getItem("gallaspy-golf-rounds-v1"));

  console.log("PASS: Existing legacy scorecards are preserved.");

  assert.throws(() => createAccountStorage(storage, null));
  assert.throws(() => first.getItem("../invalid"));

  await assert.rejects(() => openVerifiedStorage({
    getUser: async () => ({ data: { user: null } })
  }, storage));

  await assert.rejects(() => openVerifiedStorage({
    getUser: async () => ({
      data: { user: { id: a, is_anonymous: true } }
    })
  }, storage));

  const verified = await openVerifiedStorage({
    getUser: async () => ({
      data: { user: { id: a } },
      error: null
    })
  }, storage);

  assert.equal(verified.owner, a);

  console.log("PASS: Missing and anonymous account identities rejected.");
  console.log("PASS: Verified identity selects the correct storage.");

  first.setItem("invalid-json", "{broken");

  assert.throws(() => first.readJSON("invalid-json"));

  console.log("PASS: Corrupt records are not silently overwritten.");
}

test().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
