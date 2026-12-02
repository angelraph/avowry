import type { Metadata, Viewport } from "next";
import { Inter, Fraunces, Jost, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Inter({ variable: "--font-sans", subsets: ["latin"] });
const display = Jost({ variable: "--font-display", subsets: ["latin"] });
const serif = Fraunces({ variable: "--font-serif", subsets: ["latin"], axes: ["opsz"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Avowry: proof of funds for crypto holders", template: "%s · Avowry" },
  description:
    "Turn your Solana wallets into a statement an embassy, bank or landlord can verify in seconds: what you hold, how long you've held it, and where it came from.",
  openGraph: {
    title: "Avowry: proof of funds for crypto holders",
    description: "A statement anyone can verify. Checked against the official visa rules, sealed on Solana.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#0b1c45" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${serif.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
      </body>
    </html>
  );
}
