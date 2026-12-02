import { PageHeader } from "@/components/site/ui";

export const metadata = { title: "Contact" };

const WAYS = [
  ["Something not working?", "Open an issue on GitHub with what you tried and what you saw. Screenshots help.", "Open an issue", "https://github.com/angelraph/avowry/issues/new"],
  ["Found a security problem?", "Please report it privately first so we can fix it before anyone else finds it.", "Report privately", "https://github.com/angelraph/avowry/security"],
  ["Review proof of funds for work?", "Embassies, banks and agents: tell us how you check documents today and what would help.", "Start a conversation", "https://github.com/angelraph/avowry/discussions"],
];

export default function Contact() {
  return (
    <>
      <PageHeader eyebrow="Contact" title="Talk to us" intro="We build in public. The quickest way to reach us is on GitHub." />
      <section className="mx-auto grid max-w-6xl gap-5 px-5 py-20 md:grid-cols-3">
        {WAYS.map(([t, d, cta, href]) => (
          <div key={t} className="flex flex-col rounded-3xl border border-rule bg-white p-8">
            <h2 className="font-display text-xl font-medium text-navy">{t}</h2>
            <p className="mt-3 flex-1 leading-relaxed text-muted">{d}</p>
            <a href={href} target="_blank" rel="noreferrer" className="mt-6 rounded-full border border-navy/70 px-5 py-3 text-center font-medium text-navy hover:bg-cream">
              {cta}
            </a>
          </div>
        ))}
      </section>
    </>
  );
}
