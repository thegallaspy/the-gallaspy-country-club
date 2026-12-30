import type { Metadata } from "next";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GET as queue } from "@/app/api/mobile/admin/account-deletion/route";
import { readQueueView, type QueueView } from "@/lib/account-deletion/queue-view.mjs";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = {title:"Account closure operations", robots:{index:false,follow:false}};

const date = new Intl.DateTimeFormat("en-US", {timeZone:"America/New_York",dateStyle:"medium",timeStyle:"short"});
const route="/operations/account-deletion";

async function load():Promise<QueueView>{
  try {
    const supabase=await createClient();
    const {data:{session},error}=await supabase.auth.getSession();
    if(error)return {state:"unavailable"};
    if(!session?.access_token)return {state:"signed-out"};
    // Existing GET checks getUser, explicit server allowlist, and scoped DB grant.
    // Cookie session alone does not grant access; token never reaches rendered HTML.
    return await readQueueView(await queue(new NextRequest("https://thegallaspy.com/api/mobile/admin/account-deletion",{
      headers:{Authorization:`Bearer ${session.access_token}`}})));
  } catch {return {state:"unavailable"};}
}

export default async function AccountClosureOperations(){
  const v=await load();
  return <main className="min-h-screen bg-[#0d2118] px-6 pb-24 pt-28 text-white">
    <div className="mx-auto max-w-5xl">
      <p className="text-xs font-semibold uppercase tracking-widest text-[#d9b547]">The Gallaspy Development Group</p>
      <h1 className="my-4 text-3xl font-bold sm:text-5xl">Account closure operations</h1>
      {v.state!=="ready"? <section className="mt-8 border-t border-white/20 py-6" role="status">
        <h2 className="text-xl font-semibold">{v.state==="signed-out"?"Sign in required":v.state==="denied"?"Access restricted":"Queue unavailable"}</h2>
        <p className="my-3 text-white/75">Authorized account closure staff only. No case data is available.</p>
        {v.state==="signed-out"?<a className="underline" href="/my-gallaspy?next=%2Foperations%2Faccount-deletion">Sign in</a>:null}
      </section>:<>
        <p className="text-white/75">Read-only queue. Deadlines are Eastern time. Application access cutoff and verified permanent data removal are separate.</p>
        <a className="mt-4 inline-flex min-h-11 items-center underline text-[#d9b547]" href={route}>Refresh queue</a>
        <dl className="my-6 grid grid-cols-2 gap-4 border-y border-white/20 py-6 sm:grid-cols-4">
          {([["Pending",v.summary.pending],["Unclaimed",v.summary.unclaimed],["Due within 24 hours",v.summary.dueWithin24h],["Overdue",v.summary.overdue]] as const).map(([label,n])=>
            <div key={label}><dt className="text-sm text-white/75">{label}</dt><dd className="mt-2 text-4xl font-bold tabular-nums">{n}</dd></div>)}
        </dl>
        {v.summary.overdue>0||v.summary.unclaimed>0?<p className="my-4 rounded-lg border border-[#d9b547]/60 p-4 text-[#f5e3aa]" role="status">Escalate overdue or unclaimed cases to authorized coverage immediately.</p>:null}
        {v.truncated?<p role="status" className="my-3 text-[#f5e3aa]">Showing the first 100 cases. More cases require staff review.</p>:null}
        {v.inconsistent?<p role="status" className="my-3 text-[#f5e3aa]">The queue changed while loading. Refresh before relying on these counts.</p>:null}
        {v.summary.nextDue?<p className="text-sm text-white/75">Next deadline: {date.format(new Date(v.summary.nextDue))} ET</p>:null}
        <h2 className="mb-4 mt-8 text-2xl font-semibold">Pending cases</h2>
        {v.requests.length===0&&!v.inconsistent?<p className="text-white/75">No pending requests returned.</p>:null}
        <ul className="divide-y divide-white/15 border-y border-white/15">
          {v.requests.map(r=><li key={r.id} className="py-5">
            <p className="break-all font-mono text-sm text-white/75">{r.id}</p>
            <p className="mt-2 font-semibold">{r.status==="processing"?"Processing":"Requested"} · {r.ownRequest?"Independent review required":r.assignment==="mine"?"Assigned to you":r.assignment==="assigned"?"Assigned":"Unclaimed"}</p>
            <p className="mt-2 text-sm text-white/75">Received {date.format(new Date(r.requestedAt))} ET</p>
            <p className="mt-1 text-sm text-[#f5e3aa]">Due {date.format(new Date(r.dueAt))} ET</p>
          </li>)}
        </ul>
        <p className="mt-6 text-sm text-white/65">This page cannot claim, cancel billing, delete, or complete an account. Use the approved independent fulfillment process.</p>
      </>}
    </div>
  </main>;
}
