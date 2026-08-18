import type { Metadata } from "next";
import { MarketDashboard } from "./components/MarketDashboard";

export const metadata: Metadata = {
  title: "STOCK9 | 테마 중심 시장 대시보드",
  description: "주도테마, 주도주, 종목 핵심 정보와 시장 일정을 한 화면에서 확인하는 투자 정보 대시보드",
};

export default function Home() {
  return <MarketDashboard />;
}
