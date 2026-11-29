#!/usr/bin/env node
// Gallaspy native iOS link release gate. Run: node scripts/check-native-links.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const root = process.cwd();
const read = path => readFileSync(join(root, path), "utf8");
const aasa = JSON.parse(read("public/.well-known/apple-app-site-association"));
const appId = "8MF3YN222X.com.thegallaspy.app";
const entry = aasa.applinks?.details?.find(x => x.appIDs?.includes(appId));
assert.ok(entry, "AASA must include the signed app ID (verify the App ID Prefix with Apple)");
assert.ok(entry.components?.some(c => c["/"] === "/host-a-round"), "AASA must match the round invitation path");
assert.ok(entry.components?.some(c => c["/"] === "/host-a-round" && c["?"]?.round === "*"), "AASA must include round query parameter");

const entitlement = read("ios/App/App/App.entitlements");
assert.match(entitlement, /com\.apple\.developer\.associated-domains/);
assert.match(entitlement, /applinks:thegallaspy\.com/);

const xcode = read("ios/App/App.xcodeproj/project.pbxproj");
assert.equal((xcode.match(/CODE_SIGN_ENTITLEMENTS = App\/App\.entitlements;/g) || []).length, 2,
  "Both Debug and Release need the entitlement");
assert.match(xcode, /PRODUCT_BUNDLE_IDENTIFIER = com\.thegallaspy\.app/);

const html = read("native-app/index.html");
assert.match(html, /screens\/gallaspy-v328-deeplinks\.js/);
const auth = read("native-app/screens/my-auth.js");
assert.match(auth, /"appUrlOpen"/, "Keep the existing sign-in callback listener");

const source = read("native-app/screens/gallaspy-v328-deeplinks.js");
const events = new Map();
const opened = [];
const app = {
  addListener(name, callback) { events.set(name, callback); return Promise.resolve({remove(){}}); },
  getLaunchUrl() { return Promise.resolve({}); },
};
const sandbox = {
  URL,
  window: {
    Capacitor: { Plugins: { App: app }, isNativePlatform: () => true },
    gallaspyOpenRoundInvite(id) { opened.push(id); return true; },
  },
};
vm.runInNewContext(source, sandbox, { filename: "gallaspy-v328-deeplinks.js" });
const listener = events.get("appUrlOpen");
assert.equal(typeof listener, "function", "Expected Capacitor URL listener");
const roundId = "123e4567-e89b-12d3-a456-426614174000";
listener({url: `https://thegallaspy.com/host-a-round?round=${roundId}#open-rounds`});
assert.deepEqual(opened, [roundId], "Valid round link must open native round");
for (const url of [
  `https://evil.example/host-a-round?round=${roundId}`,
  `http://thegallaspy.com/host-a-round?round=${roundId}`,
  `https://thegallaspy.com/membership?round=${roundId}`,
  "https://thegallaspy.com/host-a-round?round=invalid",
]) listener({url});
assert.deepEqual(opened, [roundId], "Unknown or malformed links must not open native screens");

console.log("PASS: AASA JSON, entitlement, Xcode signing, native script, and round-link dispatch");
console.log("NOTE: Production AASA hosting, Apple signing prefix, and physical-device behavior still require verification.");
