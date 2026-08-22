import { NextRequest, NextResponse } from "next/server";
import type { ThemeDetailData } from "../../../data/types";

export const dynamic = "force-dynamic";

const NAVER_STOCK_URL = "https://stock.naver.com";
const headers = {
  Accept: "application/json",
  "User-Agent": "Mozilla/5.0 (compatible; STOCK9/1.0; market-dashboard)",
  Referer: `${NAVER_STOCK_URL}/market/stock/kr/theme`,
};

interface NaverThemeInfo {
  name: string;
  categoryInfo: string;
  totalTradeAmount: string;
}

function number(value: string | undefined): number {
  return Number((value ?? "").replace(/[^0-9.-]/g, "")) || 0;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")?.trim();
  if (!code || !/^\d+$/.test(code)) {
    return NextResponse.json({ error: "올바른 테마 코드가 필요합니다." }, { status: 400 });
  }

  try {
    const response = await fetch(
      `${NAVER_STOCK_URL}/api/domestic/market/theme/${code}/info?marketType=ALL`,
      { cache: "no-store", headers, signal: AbortSignal.timeout(10_000) },
    );
    if (!response.ok) throw new Error(`네이버 테마 응답 오류: ${response.status}`);
    const info = await response.json() as NaverThemeInfo;
    const data: ThemeDetailData = {
      code,
      name: info.name,
      overview: info.categoryInfo || "테마 개요가 아직 제공되지 않았습니다.",
      totalTurnover: Math.round(number(info.totalTradeAmount) / 100_000_000),
      sourceUrl: `${NAVER_STOCK_URL}/market/stock/kr/theme/${code}`,
    };
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "테마 개요를 불러오지 못했습니다.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
