import type { Metadata } from "next";
import Link from "next/link";
import SignOut from "../home/SignOut";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Account access | The Gallaspy", robots: {index:false,follow:false} };

export default function AccountAccessPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 text-[#10263F]">
      <h1 className="text-3xl font-bold">Account access unavailable</h1>
      <p className="mt-5 leading-relaxed">We could not verify access to your Gallaspy account. If you requested account closure and the seven-day access period has ended, your app privileges are no longer available.</p>
      <p className="mt-4 leading-relaxed">Any remaining paid membership obligations are handled separately. Contact the club for assistance with your membership, account records or closure request.</p>
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link href="/contact" className="inline-flex min-h-11 items-center rounded-md bg-[#10263F] px-5 py-2 text-sm font-bold text-white">Contact club support</Link>
        <SignOut />
      </div>
    </main>
  );
}
