import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewCatalog} from './catalog-review.mjs';
const rel=(name,columns=['id'],rls=true)=>({name,schema:name.split('.')[0],rls,forceRls:false,columns:columns.map(c=>({name:c,type:'uuid',nullable:false}))});
const edge=(source,target,deleteAction,sourceColumns=['user_id'],targetColumns=['id'])=>({source,target,deleteAction,name:'fk_'+source.split('.')[1],sourceColumns,targetColumns});
const fixture=()=>({catalogVersion:1,relations:[
  rel('auth.users'),rel('storage.objects',['id','owner_id']),
  rel('public.gallaspy_standard_subscriptions',['id','user_id']),
  rel('public.gallaspy_subscription_payments',['id','subscription_id']),
  rel('public.gallaspy_membership_billing_consents',['id','user_id']),
  rel('public.gallaspy_community_posts',['id','user_id']),
  rel('public.gallaspy_community_photos',['id','post_id']),
  rel('public.native_apparel_checkout_sessions',['id','user_id']),
  rel('public.new_unreviewed_feature',['id','owner_id'],false),
  rel('public.gallaspy_admin_users',['id','user_id']),
],foreignKeys:[
  edge('public.gallaspy_standard_subscriptions','auth.users','CASCADE'),
  edge('public.gallaspy_subscription_payments','public.gallaspy_standard_subscriptions','NO ACTION',['subscription_id']),
  edge('public.gallaspy_membership_billing_consents','auth.users','RESTRICT'),
  edge('public.gallaspy_community_posts','auth.users','CASCADE'),
  edge('public.gallaspy_community_photos','public.gallaspy_community_posts','CASCADE',['post_id']),
  edge('public.native_apparel_checkout_sessions','auth.users','SET NULL'),
  edge('public.new_unreviewed_feature','auth.users','CASCADE',['owner_id']),
]});
test('never emits a release or destruction authorization',()=>{
 const r=reviewCatalog(fixture());assert.equal(r.result,'REVIEW_ONLY_NOT_AUTHORIZED_FOR_DELETION');
});
test('finds direct and transitive restrictions in payment and consent chains',()=>{
 const r=reviewCatalog(fixture());assert.deepEqual(r.possibleDeleteBlockers.map(x=>x.source),['public.gallaspy_subscription_payments','public.gallaspy_membership_billing_consents']);
 assert.deepEqual(r.financeCascadeRisks,['public.gallaspy_standard_subscriptions']);
});
test('finds transitive media cascade and retains references for explicit review',()=>{
 const r=reviewCatalog(fixture());assert.ok(r.authCascadeCandidates.includes('public.gallaspy_community_photos'));assert.equal(r.retainedReferences[0].source,'public.native_apparel_checkout_sessions');
});
test('unknown table and missing known table are surfaced, not treated as safe',()=>{
 const r=reviewCatalog(fixture());assert.deepEqual(r.unclassified,[{name:'public.new_unreviewed_feature',ownershipColumns:['owner_id'],connectedToAccountCascade:true}]);
 assert.ok(r.knownMissing.includes('public.championship_players'));assert.ok(r.publicWithoutRls.includes('public.new_unreviewed_feature'));
});
test('auth and storage metadata mandatory',()=>{const f=fixture();f.relations=f.relations.filter(x=>x.name!=='storage.objects');assert.throws(()=>reviewCatalog(f));});
test('malformed or duplicate table fails closed',()=>{
 const f=fixture();f.relations.push(f.relations[0]);assert.throws(()=>reviewCatalog(f));
 const bad=fixture();bad.relations[0].columns[0].nullable='false';assert.throws(()=>reviewCatalog(bad));
});
test('foreign key to missing column or unknown table rejected',()=>{
 const a=fixture();a.foreignKeys[0].sourceColumns=['invented'];assert.throws(()=>reviewCatalog(a));
 const b=fixture();b.foreignKeys[0].target='unknown.table';assert.throws(()=>reviewCatalog(b));
});
test('cycles terminate and do not falsely add unrelated sources',()=>{
 const f=fixture();f.foreignKeys.push(edge('public.gallaspy_community_posts','public.gallaspy_community_photos','CASCADE',['id']));
 const r=reviewCatalog(f);assert.equal(r.authCascadeCandidates.filter(n=>n==='public.gallaspy_community_posts').length,1);
});
test('unknown empty custom table is not silently approved',()=>{
 const f=fixture();f.relations.push(rel('custom.unclassified',['id']));const r=reviewCatalog(f);
 assert.ok(r.unclassified.some(x=>x.name==='custom.unclassified'));
});
