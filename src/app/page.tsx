import { creatorsForPages, homeForPages } from "@/lib/home";
import { HomeView } from "./home/HomeView";
import { SiteFooter } from "./SiteHeader";

export const revalidate = 60;

export default async function Home() {
  const [s, creators] = await Promise.all([
    homeForPages().catch(() => ({ lineup: [], popular: [], fresh: [] })),
    creatorsForPages().catch(() => []),
  ]);
  return (
    <>
      <HomeView s={s} creators={creators} />
      <SiteFooter />
    </>
  );
}
