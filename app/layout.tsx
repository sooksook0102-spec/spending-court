import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "과소비 대법원 | 결제 내역 유죄 판결기",
  description:
    "방금 긁은 결제 내역을 올리면 대법관이 유죄 선고, 시급 노역형, 국밥 지수를 판결합니다.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "과소비 대법원",
  },
  openGraph: {
    title: "과소비 대법원 | 방금 그 결제, 유죄입니다",
    description:
      "영수증 캡처 한 장으로 확인하는 내 소비의 징역 시간과 국밥 환산 지수",
    type: "website",
    locale: "ko_KR",
  },
};

export const viewport: Viewport = {
  themeColor: "#F7F6F2",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="antialiased bg-[#EAE8E1] text-[#111111]">
        {children}
      </body>
    </html>
  );
}
