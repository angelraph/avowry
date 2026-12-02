import { Providers } from "@/components/Providers";
import { AppShell } from "@/components/app/AppShell";
import { MarketProvider } from "@/components/site/LiveMarket";

export const metadata = { title: "Your statements" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <MarketProvider>
        <AppShell>{children}</AppShell>
      </MarketProvider>
    </Providers>
  );
}
