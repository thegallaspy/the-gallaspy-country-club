/**
 * Offline schema review only. Never connects to a database or removes data.
 * A table being classified is not permission to delete it.
 */
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const groups = Object.freeze({
  identity: ['auth.users','public.gallaspy_players','public.gallaspy_golfer_details','public.gallaspy_community_profiles'],
  community: ['public.gallaspy_community_posts','public.gallaspy_community_photos','public.gallaspy_community_videos','public.gallaspy_community_likes','public.gallaspy_community_comments','public.gallaspy_community_reports','public.gallaspy_community_blocks','public.gallaspy_community_follows','public.gallaspy_player_avatars','public.gallaspy_video_upload_reservations'],
  golf: ['public.gallaspy_scorecard_rounds','public.gallaspy_scorecard_players','public.gallaspy_hole_scores','public.gallaspy_foursomes','public.gallaspy_foursome_requests','public.gallaspy_round_registrations','public.gallaspy_participation','public.gallaspy_points_ledger'],
  membership_finance: ['public.gallaspy_memberships','public.gallaspy_standard_subscriptions','public.gallaspy_subscription_payments','public.gallaspy_standard_membership_refunds','public.gallaspy_standard_enrollment_attempts','public.gallaspy_membership_billing_consents','public.gallaspy_membership_initiation_payments','public.gallaspy_membership_initiation_refunds','public.gallaspy_membership_legal_acceptances','public.gallaspy_square_subscription_events','public.gallaspy_membership_notifications'],
  apparel_finance: ['public.native_apparel_checkout_sessions','public.apparel_payment_attempts','public.apparel_orders_v2','public.apparel_order_items'],
  championship: ['public.invitational_registrations','public.championship_registration_operations','public.championship_players'],
  privileged: ['public.gallaspy_admin_users'],
  deletion_requests: ['public.gallaspy_account_deletion_requests','public.gallaspy_account_deletion_challenges'],
  shared_course_data: ['public.gallaspy_courses','public.gallaspy_course_tees','public.gallaspy_course_holes','public.gallaspy_hole_tee_yardages','public.gallaspy_course_map_features','public.championship_events'],
});
const classification = new Map(Object.entries(groups).flatMap(([group, names])=>names.map(name=>[name,group])));
const financeGroups = new Set(['membership_finance','apparel_finance','championship']);
const ownershipPattern = /(^|_)(user|player|golfer|member|customer|owner|actor|author|purchaser|recipient|reporter|blocker|blocked|follower|followed|claimed_user|email|phone)(_|$)/i;
const identifier=/^[^\u0000-\u001f]{1,200}$/;
const actions=new Set(['NO ACTION','RESTRICT','CASCADE','SET NULL','SET DEFAULT','UNKNOWN']);
const isObject = value=>value!==null && typeof value==='object' && !Array.isArray(value);
const validName=name=>typeof name==='string' && identifier.test(name);
const nameList=values=>Array.isArray(values)&&values.length>0&&values.every(validName);

export function reviewCatalog(catalog) {
  if(!isObject(catalog)||catalog.catalogVersion!==1||!Array.isArray(catalog.relations)||!Array.isArray(catalog.foreignKeys)) throw new Error('Invalid catalog version or shape');
  const relations=new Map();
  for(const r of catalog.relations){
    if(!isObject(r)||!validName(r.name)||!validName(r.schema)||!r.name.startsWith(r.schema+'.')||
       typeof r.rls!=='boolean'||typeof r.forceRls!=='boolean'||!Array.isArray(r.columns)||!r.columns.length||
       r.columns.some(c=>!isObject(c)||!validName(c.name)||!validName(c.type)||typeof c.nullable!=='boolean')||
       new Set(r.columns.map(c=>c.name)).size!==r.columns.length||relations.has(r.name)) throw new Error('Malformed or duplicate relation');
    relations.set(r.name,r);
  }
  if(!relations.has('auth.users')||!relations.has('storage.objects')) throw new Error('Incomplete Supabase catalog: auth.users and storage.objects required');
  const edges=[];
  for(const f of catalog.foreignKeys){
    if(!isObject(f)||!relations.has(f.source)||!relations.has(f.target)||!validName(f.name)||!actions.has(f.deleteAction)||
       !nameList(f.sourceColumns)||!nameList(f.targetColumns)||f.sourceColumns.length!==f.targetColumns.length||
       !f.sourceColumns.every(c=>relations.get(f.source).columns.some(x=>x.name===c))||
       !f.targetColumns.every(c=>relations.get(f.target).columns.some(x=>x.name===c))) throw new Error('Malformed foreign key or incomplete catalog');
    edges.push(f);
  }
  const reachable=new Set(['auth.users']);
  // Fixed point of deletion cascades. Includes cycles, with a finite visited set.
  let changed=true;
  while(changed){
    changed=false;
    for(const edge of edges) if(edge.deleteAction==='CASCADE'&&reachable.has(edge.target)&&!reachable.has(edge.source)){
      reachable.add(edge.source);changed=true;
    }
  }
  const accountEdges=edges.filter(f=>reachable.has(f.target));
  const possibleDeleteBlockers=accountEdges.filter(f=>['RESTRICT','NO ACTION','UNKNOWN'].includes(f.deleteAction));
  const retainedReferences=accountEdges.filter(f=>['SET NULL','SET DEFAULT'].includes(f.deleteAction));
  const financeCascadeRisks=[...reachable].filter(name=>financeGroups.has(classification.get(name)));
  const unclassified=[];
  const seen=[];
  const publicWithoutRls=[];
  for(const [name,r] of relations){
    const managed=r.schema==='auth'||r.schema==='storage';
    const group=classification.get(name)||(managed?'provider_managed':null);
    if(group)seen.push({name,group});
    else unclassified.push({
      name,
      ownershipColumns:r.columns.filter(c=>ownershipPattern.test(c.name)).map(c=>c.name),
      connectedToAccountCascade:reachable.has(name)||accountEdges.some(f=>f.source===name),
    });
    if(r.schema==='public'&&!r.rls)publicWithoutRls.push(name);
  }
  return {
    result:'REVIEW_ONLY_NOT_AUTHORIZED_FOR_DELETION',
    relationsReviewed:relations.size,
    knownPresent:seen,
    knownMissing:[...classification.keys()].filter(name=>!relations.has(name)),
    unclassified,
    authCascadeCandidates:[...reachable].filter(n=>n!=='auth.users'),
    possibleDeleteBlockers,
    retainedReferences,
    financeCascadeRisks,
    publicWithoutRls,
    requiredChecks:['Inspect real data ownership in isolated synthetic tests','Verify all payment, cancellation and refund obligations','Inventory storage objects through Storage API, including abandoned uploads','Verify identity/role revocation, token expiry and native caches','Approve retention and fulfillment policy; never use this report as a delete plan'],
  };
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    if(process.argv.length!==3)throw new Error('Usage: node catalog-review.mjs <catalog.json>');
    const report=reviewCatalog(JSON.parse(readFileSync(process.argv[2],'utf8')));
    process.stdout.write(JSON.stringify(report,null,2)+'\n');
  }catch{
    process.stderr.write('Catalog review failed. Supply a complete local metadata-only export. No database operation performed.\n');
    process.exitCode=1;
  }
}
