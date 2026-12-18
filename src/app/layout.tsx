import type { Metadata, Viewport } from "next";
import { Archivo, Geist, Geist_Mono } from "next/font/google";
import { Shell } from "./Shell";
import "./globals.css";

const display = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });
const body = Geist({ variable: "--font-geist", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MESH Games",
  description: "Daily sports games anyone can build. Play in seconds, share with your group chat.",
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#000000" }, { color: "#f5f5f7" }],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Applies the player's light/dark pick before the page paints, so it never flashes the other one.
const THEME = `try{var t=localStorage.getItem("mesh-theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body className={`${display.variable} ${body.variable} ${mono.variable} bg-bg font-sans text-ink antialiased`}>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
