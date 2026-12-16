import { SiteFooter, SiteHeader } from "../SiteHeader";
import { SignOut, StudioTabs } from "./ui";

export const metadata = { title: "Studio · MESH", robots: { index: false } };

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader>
        <SignOut />
      </SiteHeader>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-2">
        <StudioTabs />
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
