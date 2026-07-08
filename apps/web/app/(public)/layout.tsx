import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { RegisterGate } from "@/components/RegisterGate";
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RegisterGate />
      <SiteHeader />
      <main className="min-h-[calc(100vh-64px)]">{children}</main>
      <SiteFooter />
    </>
  );
}
