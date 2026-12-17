import type { Metadata } from "next";
import { Chonburi, Playfair_Display, Prompt } from "next/font/google";
import "./globals.css";

const display = Chonburi({ variable: "--font-display-th", subsets: ["thai", "latin"], weight: "400" });
const body = Prompt({ variable: "--font-body", subsets: ["thai", "latin"], weight: ["300", "400", "500"] });
const serif = Playfair_Display({ variable: "--font-serif-en", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "YWC21 Photos — หารูปตัวเอง",
  description: "อัปเซลฟี่ หารูปตัวเองในค่าย YWC21",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${display.variable} ${body.variable} ${serif.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans font-light">
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
