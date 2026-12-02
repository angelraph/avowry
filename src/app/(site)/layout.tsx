import { SiteNav } from "@/components/site/SiteNav";
import { SiteFooter } from "@/components/site/SiteFooter";
import { MarketProvider } from "@/components/site/LiveMarket";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <MarketProvider>
      <div className="flex min-h-screen flex-col bg-cream">
        <SiteNav />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </div>
    </MarketProvider>
  );
}
