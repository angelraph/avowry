import { Providers } from "@/components/Providers";
import { VerifyHeader } from "@/components/app/AppShell";

export default function VerifyLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <div className="min-h-screen bg-paper">
        <VerifyHeader />
        {children}
      </div>
    </Providers>
  );
}
