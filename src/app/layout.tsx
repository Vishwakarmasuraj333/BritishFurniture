import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/providers/StoreProvider";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "British Furniture | Commercial Seating, Desks & Workspace Furniture UK",
    template: "%s | British Furniture",
  },
  description:
    "Refined British office seating, ergonomic posture chairs, soft seating, sit-stand desks, and coordinated workstation bundles delivered across the UK.",
  openGraph: {
    type: "website",
    locale: "en_GB",
    siteName: "British Furniture",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body className="min-h-screen flex flex-col bg-ivory text-charcoal">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
