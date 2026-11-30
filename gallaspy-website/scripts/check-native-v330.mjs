#!/usr/bin/env node
// Smoke-test native V3.30 UI wiring without service credentials or live account data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const read = path => readFileSync(join(root, path), 'utf8');
const html = read('native-app/index.html');
for (const path of [
  'screens/gallaspy-v330-refinement.css',
  'screens/gallaspy-v330-refinement.js',
]) assert.ok(html.includes(path), 'Missing V3.30 asset in native shell: ' + path);

assert.ok(
  html.indexOf('screens/gallaspy-v330-refinement.js') > html.indexOf('screens/gallaspy-v319-schedule.js'),
  'V3.30 must run after existing Schedule enhancements'
);
const source = read('native-app/screens/gallaspy-v330-refinement.js');
const makeNode = (text = '') => ({
  textContent: text,
  dataset: {},
  attrs: {},
  classes: new Set(),
  classList: { add(name) { this.values ??= new Set(); this.values.add(name); } },
  setAttribute(key, value) { this.attrs[key] = value; },
  before(node) { this.beforeNodes ??= []; this.beforeNodes.push(node); },
});
const activity = makeNode();
const activityHeading = makeNode('Club Pulse');
activity.querySelector = selector => selector === 'h3' ? activityHeading : null;
const feedNav = makeNode();
feedNav.after = node => { feedNav.inserted = node; };
const feed = {querySelector: selector => selector === '.gg23-tabs' ? feedNav : null};
const home = {querySelector: selector => selector === '#ggHomePlay .gg-club-activity' ? activity : null};
const label = makeNode('YOUR NEXT ROUND');
const next = makeNode();
next.querySelector = selector => selector === '.gg319-kicker' ? label : null;
const sunlight = makeNode('Sunlight Mode · On');
const play = {
  querySelector: selector => selector === '.gg319-next' ? next : null,
  querySelectorAll: () => [sunlight],
};
const standard = makeNode();
const society = makeNode();
const locker = makeNode();
locker.querySelector = selector => selector.includes('falcon-society') ? society : standard;
const shop = {querySelector: selector => selector === '.native-shop-member-entry' ? locker : null};
const known = {
  nativeHomeScreen: home,
  communityTimelineView: feed,
  nativePlayScreen: play,
  nativeShopScreen: shop,
};
let labelObserver;
const document = {
  body: {dataset: {}},
  readyState: 'complete',
  getElementById: id => known[id] || null,
  createElement: () => makeNode(),
};
const context = {document, MutationObserver: class {
  constructor(callback) { labelObserver = callback; }
  observe() {}
}};
vm.runInNewContext(source, context, {filename:'gallaspy-v330-refinement.js'});
assert.equal(feedNav.inserted, activity, 'Club updates must move to Feed without replacing the live node');
assert.equal(activityHeading.textContent, 'Club updates');
assert.equal(next.hidden, true, 'No next round: do not show redundant schedule preview');
label.textContent = 'YOUR NEXT ROUND · CONFIRMED';
labelObserver();
assert.equal(next.hidden, false, 'Show real confirmed next round');
label.textContent = 'YOUR NEXT ROUND · HOSTING';
labelObserver();
assert.equal(next.hidden, false, 'Show real hosted next round');
label.textContent = 'YOUR NEXT ROUND';
labelObserver();
assert.equal(next.hidden, true, 'Hide when no confirmed/hosted round');
assert.ok(sunlight.classList.values?.has('gg330-sunlight'), 'Style live Sunlight control');
assert.equal(standard.beforeNodes?.[0].textContent, 'Active Standard members · membership verified before access.');
assert.match(society.beforeNodes?.[0].textContent, /separate approval and personal passcode/);
assert.equal(locker.dataset.gg330Locker, 'true');
vm.runInNewContext(source, context, {filename:'gallaspy-v330-refinement.js'});
assert.equal(standard.beforeNodes.length, 1, 'Repeated startup must not duplicate locker notices');
console.log('PASS: V3.30 native assets, live Feed updates, next-round state, Sunlight control and distinct shop gates');
