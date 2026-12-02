import type { Metadata } from "next";
import { Verifier } from "@/components/Verifier";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Check an Avowry statement",
    description: "See whether this proof-of-funds statement is genuine, what it shows, and ask the holder to confirm it live.",
    openGraph: { title: "Avowry statement check", url: `/v/${id}` },
  };
}

export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <p className="text-sm font-medium uppercase tracking-[0.18em] text-seal">Statement check</p>
      <h1 className="mb-8 mt-2 font-display text-3xl font-medium text-navy sm:text-4xl">Is this statement genuine?</h1>
      <Verifier id={id} />
    </div>
  );
}
