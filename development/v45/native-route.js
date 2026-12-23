// Copy to app/api/mobile/championship/sandbox/[action]/route.js with installer.
import {createClient} from '@supabase/supabase-js';
import {makeSandboxRoutes} from '../../../../../../lib/championship-v45/sandbox-runtime.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const handle=makeSandboxRoutes({createClient});
async function dispatch(request,context) {
  const {action}=await context.params;
  return handle(request,{channel:'native',action});
}
export {dispatch as GET,dispatch as POST};
