import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="min-h-[calc(100vh-64px)]">{children}</main>
      <SiteFooter />
    </>
  );
}
