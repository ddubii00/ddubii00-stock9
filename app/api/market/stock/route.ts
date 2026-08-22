import { NextRequest, NextResponse } from "next/server";
import type { MinuteChartData, StockChartPoint, StockDetailData } from "../../../data/types";

export const dynamic = "force-dynamic";

const NAVER_MOBILE_URL = "https://m.stock.naver.com";
const NAVER_STOCK_URL = "https://stock.naver.com";
const STOCK1_URL = "https://ddubii00-stock1.vercel.app";
const NAVER_CHART_URL = "https://api.stock.naver.com/chart";
const MINUTE_INTERVALS = [1, 3, 5, 15, 30, 60] as const;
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

interface NaverMinuteBar {
  localDateTime: string;
  currentPrice: number;
  openPrice: number;
  highPrice: number;
  lowPrice: number;
  accumulatedTradingVolume: number;
}

interface Stock1Performance {
  stock: {
    code: string;
    name: string;
    market: string;
    sector_name: string;
  };
  benchmark: string;
  sector_benchmark: {
    code?: string;
    name?: string;
    source?: string;
  };
  table: {
    period: "1D" | "1W" | "1M" | "3M" | "6M" | "12M";
    stock_return: number;
    market_return: number;
    sector_return: number;
    vs_market: number;
    vs_sector: number;
  }[];
  chart: {
    dates: string[];
    stock: number[];
    market: number[];
    sector: number[];
  };
  ohlc: {
    date: string;
    close: number;
    open: number;
    high: number;
    low: number;
    volume: number;
  }[];
}

function number(value: string | undefined): number {
  return Number((value ?? "").replace(/[^0-9.-]/g, "")) || 0;
}

function dateLabel(value: string): string {
  return value.length === 8 ? `${value.slice(4, 6)}.${value.slice(6, 8)}` : value;
}

function minuteDateLabel(value: string): string {
  if (value.length < 12) return value;
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)} ${value.slice(8, 10)}:${value.slice(10, 12)}`;
}

async function requestJson<T>(url: string, timeout = 10_000): Promise<T> {
  const response = await fetch(url, { cache: "no-store", headers, signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`네이버 증권 응답 오류: ${response.status}`);
  return response.json() as Promise<T>;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")?.trim();
  if (!code || !/^\d{6}$/.test(code)) return NextResponse.json({ error: "올바른 종목 코드가 필요합니다." }, { status: 400 });

  const intervalValue = Number(request.nextUrl.searchParams.get("interval"));
  if (intervalValue) {
    if (!MINUTE_INTERVALS.includes(intervalValue as typeof MINUTE_INTERVALS[number])) {
      return NextResponse.json({ error: "분봉 간격은 1, 3, 5, 15, 30, 60분만 지원합니다." }, { status: 400 });
    }
    const interval = intervalValue as MinuteChartData["interval"];
    const frame = interval === 1 ? "minute" : `minute${interval}`;
    try {
      const bars = await requestJson<NaverMinuteBar[]>(`${NAVER_CHART_URL}/domestic/item/${code}/${frame}`);
      const chart = bars.map((bar) => ({
        date: minuteDateLabel(bar.localDateTime),
        close: bar.currentPrice,
        open: bar.openPrice,
        high: bar.highPrice,
        low: bar.lowPrice,
        volume: bar.accumulatedTradingVolume,
      } satisfies StockChartPoint));
      const payload: MinuteChartData = {
        code,
        interval,
        chart,
        updatedAt: chart.at(-1)?.date ?? "",
        sourceUrl: `${NAVER_MOBILE_URL}/fchart/domestic/stock/${code}`,
      };
      return NextResponse.json(payload, {
        headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "분봉 데이터를 불러오지 못했습니다.";
      return NextResponse.json({ error: message }, { status: 502 });
    }
  }

  try {
    const [basicResult, barsResult, performanceResult] = await Promise.allSettled([
      requestJson<NaverBasic>(`${NAVER_MOBILE_URL}/api/stock/${code}/basic`),
      requestJson<NaverDayBar[]>(`${NAVER_STOCK_URL}/api/domestic/detail/${code}/siseDay?pageSize=120`),
      requestJson<Stock1Performance>(`${STOCK1_URL}/api/performance?code=${code}`, 25_000),
    ]);
    const basic = basicResult.status === "fulfilled" ? basicResult.value : null;
    const performance = performanceResult.status === "fulfilled" ? performanceResult.value : null;
    const bars = barsResult.status === "fulfilled" ? barsResult.value : [];
    if (!basic && !performance) throw new Error("종목 기본 정보와 상대 수익률을 불러오지 못했습니다.");
    const chart: StockChartPoint[] = performance?.ohlc?.length
      ? performance.ohlc.map((bar) => ({
        date: bar.date,
        close: bar.close,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        volume: bar.volume,
      }))
      : bars.slice(0, 120).reverse().map((bar) => ({
        date: dateLabel(bar.bizdate),
        close: number(bar.closePrice),
        open: number(bar.openPrice),
        high: number(bar.highPrice),
        low: number(bar.lowPrice),
        volume: number(bar.tradeVolume),
      }));
    const data: StockDetailData = {
      code: basic?.itemCode ?? performance?.stock.code ?? code,
      name: basic?.stockName ?? performance?.stock.name ?? code,
      market: performance?.stock.market ?? "국내",
      sectorName: performance?.stock.sector_name ?? "업종 확인 중",
      marketCap: number(basic?.marketValue),
      marketCapText: basic?.marketValueText || (number(basic?.marketValue) ? `${number(basic?.marketValue).toLocaleString("ko-KR")}억원` : "-"),
      high52Week: number(basic?.highPriceOf52Weeks),
      low52Week: number(basic?.lowPriceOf52Weeks),
      chart,
      benchmark: performance?.benchmark ?? "시장 지수",
      sectorBenchmark: {
        code: performance?.sector_benchmark?.code ?? "",
        name: performance?.sector_benchmark?.name ?? "업종지수",
        source: performance?.sector_benchmark?.source ?? "stock1 분석 API",
      },
      performance: performance?.table.map((row) => ({
        period: row.period,
        stockReturn: row.stock_return,
        marketReturn: row.market_return,
        sectorReturn: row.sector_return,
        vsMarket: row.vs_market,
        vsSector: row.vs_sector,
      })) ?? [],
      relativeChart: performance?.chart ?? { dates: [], stock: [], market: [], sector: [] },
      sourceUrl: `${NAVER_STOCK_URL}/domestic/stock/${code}/total`,
      analysisSourceUrl: `${STOCK1_URL}/`,
    };
    return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "종목 상세 데이터를 불러오지 못했습니다.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
