import { SiteFooter } from "../SiteHeader";
import { SignOut, StudioTabs } from "./ui";

export const metadata = { title: "Studio · MESH", robots: { index: false } };

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="page9 flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><StudioTabs /><SignOut /></div>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
