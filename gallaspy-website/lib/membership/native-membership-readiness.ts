import {
  getStandardMembershipQuote,
  STANDARD_MEMBERSHIP_LIVE_ENROLLMENT_READY,
  type StandardMembershipPlan,
} from './standard-plan-policy';

const headers = {'Cache-Control':'private, no-store, max-age=0', Vary:'Authorization'};
const reply = (body: unknown, status = 200) => Response.json(body,{status,headers});
const closed = {
  enrollmentAvailable:false,
  paymentAuthorized:false,
  membershipActivated:false,
} as const;

function nativePlan(plan: StandardMembershipPlan) {
  const quote = getStandardMembershipQuote(plan);
  return {
    ...quote,
    membershipPaymentCents:quote.renewalAmountCents,
    totalDueCents:quote.initialPaymentCents,
    subsequentPaymentCents:plan==='monthly'?quote.renewalAmountCents:null,
    firstYearCents:quote.initialPaymentCents+(plan==='monthly'?11*quote.renewalAmountCents:0),
    foundingMemberEligiblePlan:plan==='annual',
    foundingMemberLimit:100,
    foundingMemberReserved:false,
    automaticRenewalAuthorized:false,
  };
}

export function membershipQuoteResponse(now = Date.now()) {
  // Contract v1 is intentionally quotation-only; policy changes require a new reviewed contract.
  if (STANDARD_MEMBERSHIP_LIVE_ENROLLMENT_READY !== false) {
    return reply({success:false,error:'Membership quote contract requires review.'},503);
  }
  const monthly=nativePlan('monthly');
  const annual=nativePlan('annual');
  return reply({
    success:true,contractVersion:1,membershipType:'standard',currency:'USD',
    quotedAt:new Date(now).toISOString(),
    annualFirstYearSavingsCents:monthly.firstYearCents-annual.firstYearCents,
    plans:{monthly,annual},
    readiness:{
      policyReady:true,liveEnrollmentPolicyReady:false,legalDocumentsApproved:false,
      nativePaymentReady:false,foundingAllocationAvailable:false,...closed,
    },
  });
}

const historyTables = [
  'gallaspy_standard_enrollment_attempts',
  'gallaspy_standard_subscriptions',
  'gallaspy_membership_initiation_payments',
  'gallaspy_membership_billing_consents',
  'gallaspy_membership_legal_acceptances',
  'gallaspy_membership_signed_records',
  'gallaspy_membership_applications',
] as const;
type Table = 'gallaspy_admin_users'|'gallaspy_memberships'|typeof historyTables[number];
type Identity = {id:string;email?:string;email_confirmed_at?:string;is_anonymous?:boolean};
type Dependencies = {
  authenticate(token:string):Promise<Identity|null>;
  exists(table:Table, userId:string):Promise<boolean>;
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function membershipPreflightResponse(request:Request,deps:Dependencies,now=Date.now) {
  const token=request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token||token.length>16000) return reply({success:false,error:'Authentication required.'},401);
  try {
    const user=await deps.authenticate(token);
    if(!user||!UUID.test(user.id)) return reply({success:false,error:'Invalid session.'},401);
    const result=(status:string)=>reply({success:true,contractVersion:1,userId:user.id,
      checkedAt:new Date(now()).toISOString(),status,...closed});
    if(!user.email||!user.email_confirmed_at||user.is_anonymous===true){
      return result('verified_account_required');
    }
    // Any registry entry (including suspended membership or a non-owner admin)
    // is protected from a new enrollment. Never infer absence from a failed lookup.
    const protectedRecords=await Promise.all([
      deps.exists('gallaspy_admin_users',user.id),
      deps.exists('gallaspy_memberships',user.id),
    ]);
    if(protectedRecords.some(Boolean))return result('protected_account');
    const history=await Promise.all(historyTables.map(table=>deps.exists(table,user.id)));
    if(history.some(Boolean))return result('reconciliation_required');
    return result('account_preflight_passed');
  } catch {
    return reply({success:false,error:'Membership account verification unavailable.'},503);
  }
}
