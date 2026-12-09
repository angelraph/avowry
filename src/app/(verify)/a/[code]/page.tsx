import { redirect } from "next/navigation";

/** Short applicant link for a reviewer request. Unfurls as a Blink; in a browser it opens the builder, filled in. */
export default async function AskLink({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  redirect(`/app/new?request=${encodeURIComponent(code.toUpperCase())}`);
}
