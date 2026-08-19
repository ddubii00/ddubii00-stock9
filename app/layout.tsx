import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "STOCK9",
  description: "테마 중심 한국 주식시장 정보 대시보드",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
