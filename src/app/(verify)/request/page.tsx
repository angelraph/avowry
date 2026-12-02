import type { Metadata } from "next";
import { RequestDesk } from "@/components/reviewer/RequestDesk";

export const metadata: Metadata = {
  title: "Ask for proof of funds",
  description: "Landlords, schools and visa agents: say what you need to see, send one link, and get a sealed statement back.",
};

export default function RequestPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <p className="text-sm font-medium uppercase tracking-[0.18em] text-seal">For reviewers</p>
      <h1 className="mt-2 font-display text-3xl font-medium text-navy sm:text-4xl">Ask for proof of funds</h1>
      <p className="mb-8 mt-3 max-w-2xl text-muted">
        Say what you need to see and send the applicant one link. They prove their wallets, Avowry checks the figures
        against your rule, and the sealed statement comes back to you. No account, and nobody is ever asked to send money.
      </p>
      <RequestDesk />
    </div>
  );
}
