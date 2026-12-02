import Link from "next/link";
import { PageHeader } from "@/components/site/ui";
import { RULES } from "@/lib/requirements";

export const metadata = { title: "Visa rules we check" };

const EXAMPLE: Record<string, string> = {
  "uk-student-london": "£1,570 a month, up to 9 months. Held 28 days in a row.",
  "uk-student-outside": "£1,203 a month, up to 9 months. Held 28 days in a row.",
  "uk-skilled-worker": "£1,270. Held 28 days in a row.",
  "uk-visitor": "No fixed amount. You show you can support yourself.",
  "schengen-fr": "€65 a day with a hotel, €32.50 hosted, €120 with no proof.",
  "schengen-de": "€45 a day.",
  "schengen-es": "€122.10 a day, at least €1,098.90 in total.",
  "schengen-it": "€269.60 for a stay of 1 to 5 days.",
  "schengen-nl": "€55 a day.",
  "schengen-pt": "€75 per entry plus €40 a day.",
  "schengen-be": "€45 a day hosted, €95 a day at a hotel.",
  "uk-partner-savings": "£88,500 in savings if no income is counted. Held for 6 months.",
  "canada-study": "CAN$23,448 for a year of living costs, from 1 September 2026.",
  "australia-student": "AUD29,710 for 12 months of living costs.",
  "nz-student": "NZD 20,000 a year, or NZD 1,667 a month for shorter study.",
  "us-student": "No fixed amount. You show the figure your school's I-20 asks for.",
};

const REGION: Record<string, string> = { UK: "United Kingdom", Schengen: "Schengen short stay", Study: "Studying abroad" };
const PUBLISHER: Record<string, string> = {
  "www.gov.uk": "GOV.UK",
  "home-affairs.ec.europa.eu": "European Commission",
  "www.canada.ca": "Government of Canada",
  "immi.homeaffairs.gov.au": "Australian Home Affairs",
  "www.immigration.govt.nz": "Immigration New Zealand",
  "studyinthestates.dhs.gov": "US Homeland Security",
};

export default function Rules() {
  const official = RULES.filter((r) => r.group !== "Other");
  return (
    <>
      <PageHeader eyebrow="Visa rules" title="The rules we check, and where they come from" intro="Every figure is taken from an official government source and checked by hand. When a rule has no fixed amount, we say so instead of inventing one." />
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="overflow-x-auto rounded-3xl border border-rule bg-white">
          <table className="w-full min-w-[640px] text-left">
            <thead className="border-b border-rule text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-6 py-4">Rule</th>
                <th className="px-6 py-4">What it asks for</th>
                <th className="px-6 py-4">Source</th>
                <th className="px-6 py-4">Checked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {official.map((r) => (
                <tr key={r.id}>
                  <td className="px-6 py-4">
                    <p className="font-medium text-navy">{r.title}</p>
                    <p className="text-xs text-muted">{REGION[r.group] ?? r.group}</p>
                  </td>
                  <td className="px-6 py-4 text-navy/80">{EXAMPLE[r.id]}</td>
                  <td className="px-6 py-4 text-sm">
                    <a href={r.source} target="_blank" rel="noreferrer" className="text-navy underline">
                      {PUBLISHER[new URL(r.source).host] ?? "Official source"}
                    </a>
                  </td>
                  <td className="num px-6 py-4 text-sm text-muted">{r.checkedOn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl bg-white p-8">
            <h2 className="font-display text-xl font-medium text-navy">Your visa isn&apos;t listed?</h2>
            <p className="mt-2 leading-relaxed text-muted">
              Choose &ldquo;Another amount I was asked for&rdquo; and type the figure from your letter or the embassy website. We&apos;ll
              check it the same way, including the 28 days.
            </p>
          </div>
          <div className="rounded-3xl bg-white p-8">
            <h2 className="font-display text-xl font-medium text-navy">Spotted a rule that changed?</h2>
            <p className="mt-2 leading-relaxed text-muted">
              Governments update these amounts from time to time. <Link className="text-navy underline" href="/contact">Tell us</Link> and we&apos;ll
              check it against the official page.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
