import {membershipQuoteResponse} from '@/lib/membership/native-membership-readiness';

export const dynamic='force-dynamic';
export const runtime='nodejs';

export async function GET(){
  return membershipQuoteResponse();
}
