import type { Metadata, Viewport } from "next";
import { Shell } from "./Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "MESH Games",
  description: "Daily sports games anyone can build. Play in seconds, share with your group chat.",
};

export const viewport: Viewport = {
  themeColor: "#f5f5f7",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Applies the light/dark and sidebar picks before the page paints, so it never flashes the other one.
const THEME = `try{var t=localStorage.getItem("mesh-theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t;if(localStorage.getItem("mesh-nav")==="side")document.documentElement.classList.add("side7")}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
