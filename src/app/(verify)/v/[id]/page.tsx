import { Verifier } from "@/components/Verifier";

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
