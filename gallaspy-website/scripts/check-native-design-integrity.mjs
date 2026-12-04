#!/usr/bin/env node
/** Fail CI if the native source or Capacitor's iOS bundle is not the approved five-tab preview. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const root=process.cwd();
const source=join(root,'native-app');
const target=join(root,'ios/App/App/public');
const critical=[
  'screens/gallaspy-events.js',
  'screens/gallaspy-v2-tournament.js',
  'screens/gallaspy-v2-flagship.js',
  'screens/gallaspy-v316-season.js',
  'screens/gallaspy-v323-tournament.js',
  'screens/my-membership.js',
  'screens/native-club-routes.js',
  'screens/shop-bag-view.js',
  'screens/checkout.js',
  'screens/foursomes.js',
  'screens/shop.js',
  'screens/shop-catalog.js',
  'screens/community.js',
  'screens/my-player.js',
  'screens/gallaspy-nextgen.js',
  'screens/gallaspy-v2-home.js',
  'screens/gallaspy-v2-schedule.js',
  'screens/gallaspy-v2-signature.js',
  'screens/gallaspy-v2-player-hq.js',
  'screens/gallaspy-v2-polish.js',
  'screens/gallaspy-v229.js',
  'screens/gallaspy-v301.js',
  'screens/gallaspy-v315-annuals.js',
  'index.html',
  'screens/gallaspy-v2-foundation.js',
  'screens/gallaspy-v2-foundation.css',
  'screens/gallaspy-v2-home.css',
  'screens/gallaspy-v319-schedule.js',
  'screens/gallaspy-v325-journey.js',
  'screens/gallaspy-v330-refinement.js',
  'screens/gallaspy-v330-refinement.css',
  'screens/gallaspy-v331-release-polish.js',
  'screens/gallaspy-v331-release-polish.css',
  'screens/gallaspy-v332-design-integrity.js',
  'screens/gallaspy-v332-design-integrity.css',
  'screens/gallaspy-v4-layout.js',
  'screens/gallaspy-v4-layout.css',
  'screens/gallaspy-v41-daylight.js',
  'screens/gallaspy-v41-daylight.css',
  'screens/circadian-theme.css',
  'screens/live-sky.css',
  'screens/live-sky.js',
  'screens/build-diagnostics.js',
  'screens/profile-avatar.css',
  'screens/profile-avatar.js',
  'screens/my-gallaspy.js',
];
const illustrations=['assets/gallaspy-tee-platform.svg','assets/gallaspy-green-preview.svg','assets/gallaspy-flight-preview.svg'];
const daylight=readFileSync(join(source,'screens/gallaspy-v41-daylight.js'),'utf8');
for(const asset of illustrations){
 assert.ok(existsSync(join(source,asset)),'Missing V4.3 illustration '+asset);
 assert.ok(daylight.includes('./'+asset),'Unconnected V4.3 illustration '+asset);
 assert.match(readFileSync(join(source,asset),'utf8'),/^<svg\b/,'Invalid SVG '+asset);
}
const bundledFairway='assets/daylight-fairway.webp';
const shopPortrait='assets/gallaspy-events/navy-falcon-womens-quarter-zip.webp';
const lookbookColors=['forest-green','white'].map(color=>'assets/gallaspy-events/'+color+'-falcon-mens-polo.webp');
for(const artwork of [bundledFairway,shopPortrait,...lookbookColors]){
 const bytes=readFileSync(join(source,artwork));
 assert.equal(bytes.toString('ascii',8,12),'WEBP','Invalid bundled artwork '+artwork);
}
assert.ok(readFileSync(join(source,'screens/gallaspy-v2-polish.js'),'utf8').includes('navy-falcon-womens-quarter-zip.webp'),'Bundled shop portrait is not loaded');

const weatherScenes=['clear-day','partly-cloudy-day','overcast-day','rain-day','thunderstorm-day','clear-night','cloudy-night']
  .map(name=>'assets/backgrounds/weather/'+name+'.webp');
const restoredArtwork=['flight-log-trophy','golf-passport-crest','my-bag-clubs','practice-launch-monitor']
  .map(name=>'assets/3d/'+name+'.webp');
const environmentCSS=readFileSync(join(source,'screens/circadian-theme.css'),'utf8');
for(const asset of weatherScenes)assert.ok(environmentCSS.includes('../'+asset),'Unconnected weather scene '+asset);
for(const asset of [...weatherScenes,...restoredArtwork]){
  assert.equal(readFileSync(join(source,asset)).toString('ascii',8,12),'WEBP','Invalid scene or feature artwork '+asset);
}
const fonts=['PlusJakartaSans-Variable.ttf','JetBrainsMono-Variable.ttf'].map(n=>'assets/fonts/'+n);
const licenses=['PlusJakartaSans-OFL.txt','JetBrainsMono-OFL.txt'].map(n=>'assets/fonts/'+n);
const daylightCSS=readFileSync(join(source,'screens/gallaspy-v41-daylight.css'),'utf8');
assert.ok(daylightCSS.includes('../'+bundledFairway),'Bundled daylight fairway is not loaded');
assert.doesNotMatch(daylightCSS,/fonts\.googleapis\.com/,'Remote fonts are not allowed');
for(const font of fonts){
 const bytes=readFileSync(join(source,font));
 assert.ok(bytes.length>10000&&bytes.readUInt32BE(0)===0x00010000,'Invalid bundled font '+font);
 assert.ok(daylightCSS.includes('../'+font),'Font is not loaded '+font);
}
for(const license of licenses)assert.match(readFileSync(join(source,license),'utf8'),/SIL OPEN FONT LICENSE/);
const html=readFileSync(join(source,'index.html'),'utf8');
for(const [,asset] of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="\.\/([^"?]+\.(?:js|css))(?:\?[^"]*)?"/g)){
  assert.ok(existsSync(join(source,asset)),'Missing script or stylesheet '+asset);
}
assert.doesNotMatch(html,/PREVIEW · V3\.\d+/,'Customer-facing build stamp must not be visible');
assert.doesNotMatch(html,/PAYMENT COMING SOON|PLANNED STATUS PROGRAM|GHIN HANDICAP · PLANNED|Phone verification is coming soon/i,'Development copy remains in native shell');
assert.match(html,/gallaspyNativeDesignAlert/,'Missing legacy layout recovery');
for(const asset of critical.filter(asset=>asset!=='index.html'))assert.ok(html.includes('./'+asset),'HTML missing '+asset);
const foundation=readFileSync(join(source,'screens/gallaspy-v2-foundation.js'),'utf8');
assert.ok(foundation.includes("gg-schedule-tab"),'Five-tab native navigation initializer missing');
const guard=readFileSync(join(source,'screens/gallaspy-v332-design-integrity.js'),'utf8');
for(const value of ['clubhouse','schedule','play','pro shop','my gallaspy'])assert.ok(guard.includes(value),'Guard missing '+value);
const shop=readFileSync(join(source,'screens/shop-bag-view.js'),'utf8');
assert.ok(shop.includes('await createCheckoutSession()'),'Pro Shop checkout session not connected');
assert.ok(shop.includes('https://thegallaspy.com/apparel/checkout'),'Pro Shop secure destination missing');
const routes=readFileSync(join(source,'screens/native-club-routes.js'),'utf8');
assert.ok(routes.includes('https://thegallaspy.com/membership/checkout?plan='),'Membership checkout destination missing');
assert.ok(shop.includes('gg335-quantity'),'Bag quantity controls missing');
const polish=readFileSync(join(source,'screens/gallaspy-v331-release-polish.css'),'utf8');
for(const selector of ['.community-composer','#caddieStatus','.gg18-range','.gg335-quantity','#membersLockerDialog'])assert.ok(polish.includes(selector),'Missing final polish '+selector);
// Public release must not expose unfinished payment forms or test checkout controls.
const checkout=readFileSync(join(source,'screens/checkout.js'),'utf8');
assert.doesNotMatch(html,/PAYMENT UNAVAILABLE|Payment is currently unavailable|PAYMENT NOT YET AVAILABLE|COMING SOON|PLANNED STATUS PROGRAM/i,'Public release placeholder');
assert.doesNotMatch(routes,/NATIVE PAYMENT NOT YET AVAILABLE|FOUNDER · SANDBOX CHECKOUT|interface testing only|Not yet available in the app/i,'Experimental registration UI exposed');
assert.ok(html.includes('type="submit" id="nativeCheckoutPay"'),'Secure checkout submit missing');
assert.ok(checkout.includes('await window.gallaspyStartSecureShopCheckout()'),'Alternate checkout must use shared secure purchase flow');
assert.ok(shop.includes('window.gallaspyStartSecureShopCheckout = startSecureCheckout'),'Shared checkout action missing');
assert.ok(routes.includes('https://thegallaspy.com/invitational/checkout'),'Championship checkout destination missing');
console.log('PASS: targeted public checkout placeholder and routing guards');
const verifyCopied=process.argv.includes('--ios');
if(verifyCopied) {
  assert.ok(existsSync(target),'Capacitor iOS assets not synced: run npx cap copy ios');
  const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
  for(const asset of [...critical,...illustrations,...weatherScenes,...restoredArtwork,...fonts,...licenses,bundledFairway,shopPortrait,...lookbookColors]){
    const src=join(source,asset),dst=join(target,asset);
    assert.ok(existsSync(dst),'iOS bundle missing '+asset);
    assert.equal(hash(src),hash(dst),'STALE IOS BUNDLE: '+asset+' differs from native-app; run npx cap copy ios and rebuild');
  }
}
console.log('PASS: V4.5 Alabaster five-tab native design'+(verifyCopied?' matches the Capacitor iOS bundle':' source is protected'));
