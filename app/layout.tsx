import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "주간 날씨",
  description: "기상청 단기예보 기반 주간 날씨 카드",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
