#!/usr/bin/env node
// V3.31 UI safety gate: verifies actual native shell and preserves original shop button nodes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const read = path => readFileSync(join(process.cwd(), path), 'utf8');
const html = read('native-app/index.html');
for (const asset of ['gallaspy-v331-release-polish.css','gallaspy-v331-release-polish.js']) {
  assert.ok(html.includes('screens/' + asset), 'Missing native asset: ' + asset);
}
assert.ok(html.indexOf('gallaspy-v331-release-polish.js') > html.indexOf('gallaspy-v330-refinement.js'),
  'Refinement must run after V3.30');
for (const gate of ['data-shop-exclusive="members"', 'data-shop-exclusive="falcon-society"']) {
  assert.ok(html.includes(gate), 'Keep original shop gate: ' + gate);
}
const node = () => ({
  attrs: {}, elements: [], dataset: {},
  classList: {values:new Set(),add(name){this.values.add(name);}},
  setAttribute(name,value){this.attrs[name]=value;},
  append(...items){this.elements.push(...items);},
  after(item){this.inserted=item;},
});
const locker=node(), standard=node(), society=node(), note=node(), eyebrow=node(), sunlight=node(), shop=node();
locker.querySelector=sel=>{
  if(sel==='[data-shop-exclusive="falcon-society"]')return society;
  if(sel==='.gg330-society-note')return note;
  if(sel==='.intro-label')return eyebrow;
  return null;
};
shop.querySelector=sel=>sel==='.native-shop-member-entry'?locker:null;
const document={
  readyState:'complete',
  getElementById:id=>id==='nativeShopScreen'?shop:null,
  querySelector:sel=>sel==='#nativePlayScreen .gg325-sunlight'?sunlight:null,
  querySelectorAll:()=>[],
  createElement:()=>node(),
};
const source=read('native-app/screens/gallaspy-v331-release-polish.js');
const context={document};
vm.runInNewContext(source,context,{filename:'gallaspy-v331-release-polish.js'});
const separate=locker.inserted;
assert.ok(separate,'Falcon Society separate card should be inserted');
assert.equal(separate.elements[3],society,'Must move original Falcon Society button, not clone it');
assert.equal(separate.elements[2],note,'Move existing eligibility note');
assert.equal(eyebrow.textContent,'STANDARD MEMBERS');
assert.equal(sunlight.attrs['aria-label'],'Toggle sunlight display mode');
assert.ok(sunlight.classList.values.has('gg330-sunlight'));
vm.runInNewContext(source,context,{filename:'gallaspy-v331-release-polish.js'});
assert.equal(locker.inserted,separate,'Initialization must be idempotent');
console.log('PASS: V3.31 native shop gates and Sunlight Mode preserve existing controls');

const styles=read('native-app/screens/gallaspy-v331-release-polish.css');
for(const selector of ['#nativeCheckoutForm input','#nativeCheckoutPay:disabled','#gallaspyRulesSearch','.gallaspy-rule-card summary strong','.gg335-feed-heading','.gg18-samples:empty','.app>.topbar']){
  assert.ok(styles.includes(selector),'Missing final screenshot refinement: '+selector);
}
for(const id of ['nativeCheckoutForm','nativeCheckoutPay','gallaspyRulesSearch','communityRefreshPosts','communityTimelineView']){
  assert.ok(html.includes('id="'+id+'"') || (id==='gallaspyRulesSearch' && read('native-app/screens/golf-rules.js').includes(id)), 'Missing existing UI control: '+id);
}
console.log('PASS: final interface selectors and original checkout/feed/rules controls retained');

for(const selector of ['.caddie-panel .gg-strategy h3','.gg-strategy-compare strong','#nativeShopDetail .gg20-button[aria-pressed=true]','#membersLockerDialog .gg324-locker-detail']){
  assert.ok(styles.includes(selector),'Missing final contrast refinement: '+selector);
}
const strategy=read('native-app/screens/gallaspy-v2-signature.js');
assert.ok(strategy.includes('Choose your line') && strategy.includes('Smart play') && strategy.includes('Aggressive line'),'Preserve both original strategy options');
console.log('PASS: Caddie decision module and product selection presentation retained');
