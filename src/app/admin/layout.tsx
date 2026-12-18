import { SiteFooter, SiteHeader } from "../SiteHeader";

export const metadata = { title: "Admin · MESH", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader>
        <span className="pill bg-ink text-onink">MESH admin</span>
      </SiteHeader>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-4">{children}</main>
      <SiteFooter />
    </>
  );
}
