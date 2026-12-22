import { SiteFooter } from "../SiteHeader";

export const metadata = { title: "Admin · MESH", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="page9 flex flex-col gap-6"><span className="pill self-start !bg-ink text-onink">MESH admin</span>{children}</main>
      <SiteFooter />
    </>
  );
}
