import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import "./globals.css";

const display = Bebas_Neue({ variable: "--font-display", weight: "400", subsets: ["latin"] });
const body = Inter({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MESH Games",
  description: "Daily sports games anyone can build. Play in seconds, share with your group chat.",
};

export const viewport: Viewport = { themeColor: "#0b0b12", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} bg-[#0b0b12] font-[family-name:var(--font-body)] text-white antialiased`}>
        {children}
      </body>
    </html>
  );
}
