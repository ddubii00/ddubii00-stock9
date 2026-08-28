import { NextResponse } from "next/server";
import type { LeaderData, LeadingStock } from "../../../data/types";

export const dynamic = "force-dynamic";

const NAVER_STOCK_URL = "https://stock.naver.com";
const PAGE_SIZE = 50;

const requestHeaders = {
  Accept: "application/json",
  Referer: `${NAVER_STOCK_URL}/market/stock/kr/stocklist/priceTop`,
  "User-Agent": "Mozilla/5.0 (compatible; STOCK9/1.0; market-dashboard)",
};

interface NaverRankedStock {
  itemname: string;
  itemcode: string;
  nowPrice: string;
  prevChangePrice: string;
  prevChangeRate: string;
  tradeVolume: string;
  tradeAmount: string;
  highPrice: string;
  lowPrice: string;
  marketSum: string;
  tradableStatusUpdatedAt: string;
}

function parseNumber(value: string | undefined): number {
  if (!value) return 0;
  const parsed = Number(value.replace(/[^0-9.+-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

async function fetchRanking(orderType: "priceTop" | "searchTop"): Promise<NaverRankedStock[]> {
  const params = new URLSearchParams({
    tradeType: "KRX",
    marketType: "ALL",
    orderType,
    startIdx: "0",
    pageSize: String(PAGE_SIZE),
  });
  const response = await fetch(`${NAVER_STOCK_URL}/api/domestic/market/stock/default?${params}`, {
    cache: "no-store",
    headers: requestHeaders,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`네이버 ${orderType} 순위 응답 오류: ${response.status}`);
  const data = await response.json() as NaverRankedStock[];
  if (!Array.isArray(data)) throw new Error(`네이버 ${orderType} 순위 형식이 올바르지 않습니다.`);
  return data.slice(0, PAGE_SIZE);
}

function formatUpdatedAt(value: string | undefined): string {
  if (!value) return "갱신 시각 확인 중";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

export async function GET() {
  try {
    const [turnoverTop, popularityTop] = await Promise.all([
      fetchRanking("priceTop"),
      fetchRanking("searchTop"),
    ]);
    const popularityRanks = new Map(popularityTop.map((stock, index) => [stock.itemcode, index + 1]));
    const stocks = turnoverTop.flatMap((stock, index): LeadingStock[] => {
      const popularityRank = popularityRanks.get(stock.itemcode);
      if (!popularityRank) return [];
      return [{
        code: stock.itemcode,
        name: stock.itemname,
        turnoverRank: index + 1,
        popularityRank,
        price: parseNumber(stock.nowPrice),
        changePrice: parseNumber(stock.prevChangePrice),
        changeRate: parseNumber(stock.prevChangeRate),
        volume: parseNumber(stock.tradeVolume),
        turnover: Math.round(parseNumber(stock.tradeAmount) / 100_000_000),
        high: parseNumber(stock.highPrice),
        low: parseNumber(stock.lowPrice),
        marketCap: Math.round(parseNumber(stock.marketSum) / 100_000_000),
        sourceUrl: `${NAVER_STOCK_URL}/domestic/stock/${stock.itemcode}/total`,
      }];
    }).sort((a, b) => b.turnover - a.turnover || a.turnoverRank - b.turnoverRank);
    const payload: LeaderData = {
      updatedAt: formatUpdatedAt(new Date().toISOString()),
      turnoverTopCount: turnoverTop.length,
      popularityTopCount: popularityTop.length,
      intersectionCount: stocks.length,
      stocks,
      turnoverTopSourceUrl: `${NAVER_STOCK_URL}/market/stock/kr/stocklist/priceTop`,
      popularitySourceUrl: `${NAVER_STOCK_URL}/market/stock/kr/stocklist/searchTop`,
    };
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "주도주 순위를 불러오지 못했습니다.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
