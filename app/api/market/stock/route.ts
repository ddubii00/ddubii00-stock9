import { NextRequest, NextResponse } from "next/server";
import type { StockChartPoint, StockDetailData } from "../../../data/types";

export const dynamic = "force-dynamic";

const NAVER_MOBILE_URL = "https://m.stock.naver.com";
const NAVER_STOCK_URL = "https://stock.naver.com";
const headers = {
  Accept: "application/json",
  "User-Agent": "Mozilla/5.0 (compatible; STOCK9/1.0; market-dashboard)",
  Referer: `${NAVER_MOBILE_URL}/`,
};

interface NaverBasic {
  itemCode: string;
  stockName: string;
  marketValue?: string;
  marketValueText?: string;
  highPriceOf52Weeks?: string;
  lowPriceOf52Weeks?: string;
}

interface NaverDayBar {
  bizdate: string;
  closePrice: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  tradeVolume: string;
}

function number(value: string | undefined): number {
  return Number((value ?? "").replace(/[^0-9.-]/g, "")) || 0;
}

function dateLabel(value: string): string {
  return value.length === 8 ? `${value.slice(4, 6)}.${value.slice(6, 8)}` : value;
}

async function requestJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store", headers, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`네이버 증권 응답 오류: ${response.status}`);
  return response.json() as Promise<T>;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")?.trim();
  if (!code || !/^\d{6}$/.test(code)) return NextResponse.json({ error: "올바른 종목 코드가 필요합니다." }, { status: 400 });

  try {
    const [basic, bars] = await Promise.all([
      requestJson<NaverBasic>(`${NAVER_MOBILE_URL}/api/stock/${code}/basic`),
      requestJson<NaverDayBar[]>(`${NAVER_STOCK_URL}/api/domestic/detail/${code}/siseDay?pageSize=90`),
    ]);
    const chart: StockChartPoint[] = bars.slice(0, 60).reverse().map((bar) => ({
      date: dateLabel(bar.bizdate),
      close: number(bar.closePrice),
      open: number(bar.openPrice),
      high: number(bar.highPrice),
      low: number(bar.lowPrice),
      volume: number(bar.tradeVolume),
    }));
    const data: StockDetailData = {
      code: basic.itemCode,
      name: basic.stockName,
      marketCap: number(basic.marketValue),
      marketCapText: basic.marketValueText || (number(basic.marketValue) ? `${number(basic.marketValue).toLocaleString("ko-KR")}억원` : "-") ,
      high52Week: number(basic.highPriceOf52Weeks),
      low52Week: number(basic.lowPriceOf52Weeks),
      chart,
      sourceUrl: `${NAVER_STOCK_URL}/domestic/stock/${code}/total`,
    };
    return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "종목 상세 데이터를 불러오지 못했습니다.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
