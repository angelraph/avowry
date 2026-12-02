import Link from "next/link";
import { PageHeader } from "@/components/site/ui";
import { Faq } from "@/components/site/Faq";
import { FAQ_GROUPS } from "@/lib/faq";

export const metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <>
      <PageHeader eyebrow="FAQ" title="Answers, in plain English" intro="Everything people ask us about safety, the numbers and how reviewers check a statement." />
      <section className="mx-auto max-w-4xl px-5 py-20">
        <nav className="mb-12 flex flex-wrap gap-2" aria-label="FAQ sections">
          {FAQ_GROUPS.map((g) => (
            <a key={g.title} href={`#${g.title.toLowerCase().replace(/\s+/g, "-")}`} className="rounded-full border border-rule bg-white px-4 py-1.5 text-sm text-navy hover:border-navy/40">
              {g.title}
            </a>
          ))}
        </nav>
        <div className="space-y-16">
          {FAQ_GROUPS.map((g) => (
            <div key={g.title} id={g.title.toLowerCase().replace(/\s+/g, "-")} className="scroll-mt-28">
              <h2 className="mb-4 font-display text-3xl font-medium text-navy">{g.title}</h2>
              <Faq items={g.items} />
            </div>
          ))}
        </div>
        <div className="mt-16 rounded-3xl bg-white p-8 text-center">
          <p className="font-display text-2xl font-medium text-navy">Didn&apos;t find your answer?</p>
          <Link href="/contact" className="mt-4 inline-flex rounded-full bg-navy px-5 py-3 font-medium text-white">
            Ask us
          </Link>
        </div>
      </section>
    </>
  );
}
