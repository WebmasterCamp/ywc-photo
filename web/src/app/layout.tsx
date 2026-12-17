import type { Metadata } from "next";
import { Chonburi, Playfair_Display, Prompt } from "next/font/google";
import "./globals.css";

const display = Chonburi({ variable: "--font-display-th", subsets: ["thai", "latin"], weight: "400" });
const body = Prompt({ variable: "--font-body", subsets: ["thai", "latin"], weight: ["300", "400", "500"] });
const serif = Playfair_Display({ variable: "--font-serif-en", subsets: ["latin"] });

const description = "บันทึกการเดินทาง YWC21 — เรื่องราวที่เราเขียนด้วยกัน ผ่านภาพถ่าย · หารูปตัวเองด้วยใบหน้าหรือชื่อเล่น";

export const metadata: Metadata = {
  metadataBase: new URL("https://photos.ywc.in.th"),
  title: "YWC21 Photos",
  description,
  // opengraph-image.jpg / twitter-image.jpg in this folder are picked up automatically
  openGraph: { title: "บันทึกการเดินทาง YWC21", description, siteName: "YWC21 Photos", locale: "th_TH", type: "website" },
  twitter: { card: "summary_large_image", title: "บันทึกการเดินทาง YWC21", description },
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
