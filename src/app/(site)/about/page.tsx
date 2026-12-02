import Link from "next/link";
import { PageHeader, Prose } from "@/components/site/ui";

export const metadata = { title: "About" };

export default function About() {
  return (
    <>
      <PageHeader eyebrow="About" title="Money is money, wherever you keep it" />
      <Prose>
        <p>
          A student with savings in USDC gets turned down for a visa because the embassy wants a bank statement. A freelancer paid
          in crypto sells everything at a bad moment just to build a paper trail for a landlord. A family cashes out and their bank
          freezes the deposit, asking where it came from.
        </p>
        <p>
          The money is real in every one of these stories. What&apos;s missing is a way to show it that a reviewer can trust without
          learning how blockchains work.
        </p>
        <p>
          That&apos;s Avowry. It reads what you hold and where it came from, prices it with CoinGecko data, checks it against the rule
          you&apos;re trying to meet, and seals it on Solana so it can&apos;t be edited. The person checking it gets a plain answer and can
          ask you to confirm it&apos;s you, live, in seconds.
        </p>
        <h2>The name</h2>
        <p>
          To avow is to declare something openly and stand behind it. Every statement ends with you doing exactly that, with your own
          signature.
        </p>
        <h2>Where we are</h2>
        <p>
          Avowry was built for Long Tail, the CoinGecko API and Superteam hackathon on Solana, in December 2026. The code is open on{" "}
          <a href="https://github.com/angelraph/avowry">GitHub</a>.
        </p>
        <p>
          <Link href="/contact">Get in touch</Link> if you review proof of funds for a living. We&apos;d love to hear what you need.
        </p>
      </Prose>
    </>
  );
}
