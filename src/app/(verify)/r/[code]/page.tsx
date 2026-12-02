import type { Metadata } from "next";
import { RequestTracker } from "@/components/reviewer/RequestTracker";

export const metadata: Metadata = {
  title: "Proof of funds request",
  description: "A request for an Avowry proof-of-funds statement.",
  robots: { index: false },
};

export default async function RequestStatusPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <RequestTracker code={code.toUpperCase()} />
    </div>
  );
}
