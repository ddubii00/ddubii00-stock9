import { NextResponse } from "next/server";
import { strategyDefinitions, themeUniverse } from "../../data/theme-universe";
import type { DashboardData, MarketIndex, Stock, ThemeGroup } from "../../data/types";

export const dynamic = "force-dynamic";

const NAVER_BASE_URL = "https://m.stock.naver.com";
const requestHeaders = {
  Accept: "application/json",
  Referer: "https://m.stock.naver.com/",
  "User-Agent": "Mozilla/5.0 (compatible; STOCK9/1.0; market-dashboard)",
};

interface NaverBasicQuote {
  itemCode: string;
  stockName: string;
  closePrice: string;
  fluctuationsRatio: string;
  marketStatus: string;
  localTradedAt: string;
  endUrl: string;
  delayTime?: number;
}

interface NaverIntegration {
  totalInfos?: Array<{ code: string; value: string }>;
  dealTrendInfos?: Array<{
    bizdate: string;
    foreignerPureBuyQuant: string;
    organPureBuyQuant: string;
  }>;
}

interface NaverMarketIndex extends NaverBasicQuote {
  stockName: string;
}

interface NaverExchangeResponse {
  isSuccess: boolean;
  result: {
    closePrice: string;
    fluctuationsRatio: string;
    marketStatus: string;
    localTradedAt: string;
  };
}

function parseNumber(value: string | undefined): number {
  if (!value) return 0;
  const parsed = Number(value.replace(/[^0-9.+-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseTradingValue(value: string | undefined): number {
  if (!value) return 0;
  const trillion = value.match(/([\d,.]+)조/);
  const hundredMillion = value.match(/([\d,.]+)억/);
  return Math.round(parseNumber(trillion?.[1]) * 10_000 + parseNumber(hundredMillion?.[1]));
}

function formatSeoulTime(value: string): string {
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

async function fetchNaver<T>(path: string): Promise<T> {
  const response = await fetch(`${NAVER_BASE_URL}${path}`, {
    cache: "no-store",
    headers: requestHeaders,
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`시세 원천 응답 오류: ${response.status}`);
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) throw new Error("시세 원천이 JSON을 반환하지 않았습니다.");
  return response.json() as Promise<T>;
}

function buildStrength(change: number, turnover: number): number {
  const momentum = Math.max(0, Math.min(100, 50 + change * 5));
  const liquidity = Math.max(0, Math.min(100, Math.log10(turnover + 1) * 25));
  return Math.round(momentum * 0.72 + liquidity * 0.28);
}

async function fetchStock(code: string, fallbackName: string, theme: string): Promise<Stock> {
  const [basic, integration] = await Promise.all([
    fetchNaver<NaverBasicQuote>(`/api/stock/${code}/basic`),
    fetchNaver<NaverIntegration>(`/api/stock/${code}/integration`),
  ]);
  const infos = new Map((integration.totalInfos ?? []).map((item) => [item.code, item.value]));
  const price = parseNumber(basic.closePrice);
  const change = parseNumber(basic.fluctuationsRatio);
  const turnover = parseTradingValue(infos.get("accumulatedTradingValue"));
  const volume = parseNumber(infos.get("accumulatedTradingVolume"));
  const latestTrend = integration.dealTrendInfos?.[0];
  const history = [
    `시가 ${infos.get("openPrice") ?? "-"} · 고가 ${infos.get("highPrice") ?? "-"} · 저가 ${infos.get("lowPrice") ?? "-"}`,
    `거래량 ${infos.get("accumulatedTradingVolume") ?? "-"} · 거래대금 ${infos.get("accumulatedTradingValue") ?? "-"}`,
  ];
  if (latestTrend) {
    history.push(`최근 수급 외국인 ${latestTrend.foreignerPureBuyQuant}주 · 기관 ${latestTrend.organPureBuyQuant}주`);
  }

  return {
    id: code,
    name: basic.stockName || fallbackName,
    code,
    price,
    change,
    turnover,
    volume,
    strength: buildStrength(change, turnover),
    theme,
    signal: change >= 3 ? "strong" : change >= 0 ? "new" : "watch",
    summary: "실시간 등락률과 거래대금을 불러오는 중입니다.",
    history,
    updatedAt: basic.localTradedAt,
    sourceUrl: basic.endUrl,
  };
}

async function buildThemes(): Promise<ThemeGroup[]> {
  const themes = await Promise.all(themeUniverse.map(async (theme) => {
    const settled = await Promise.allSettled(
      theme.stocks.map((stock) => fetchStock(stock.code, stock.fallbackName, theme.name)),
    );
    const stocks = settled
      .filter((result): result is PromiseFulfilledResult<Stock> => result.status === "fulfilled")
      .map((result) => result.value)
      .sort((a, b) => (b.change * 2 + Math.log10(b.turnover + 1)) - (a.change * 2 + Math.log10(a.turnover + 1)));
    if (!stocks.length) return null;

    const averageChange = stocks.reduce((sum, stock) => sum + stock.change, 0) / stocks.length;
    const totalTurnover = stocks.reduce((sum, stock) => sum + stock.turnover, 0);
    const advancers = stocks.filter((stock) => stock.change > 0).length;
    const breadth = advancers / stocks.length;
    const score = Math.max(0, Math.min(100,
      50 + averageChange * 5 + (breadth - 0.5) * 24 + Math.log10(totalTurnover + 1) * 4,
    ));

    stocks.forEach((stock, index) => {
      stock.isLeader = index === 0;
      stock.summary = `${theme.name} 구성 종목 중 실시간 강도 ${index + 1}위입니다. 현재 등락률 ${stock.change > 0 ? "+" : ""}${stock.change.toFixed(2)}%, 거래대금 ${stock.turnover.toLocaleString("ko-KR")}억원입니다.`;
    });

    return {
      id: theme.id,
      name: theme.name,
      score: Number(score.toFixed(1)),
      change: Number(averageChange.toFixed(2)),
      turnover: totalTurnover,
      advancers,
      insight: `${stocks.length}종목 중 ${advancers}종목 상승 · 평균 ${averageChange > 0 ? "+" : ""}${averageChange.toFixed(2)}% · 거래대금 ${totalTurnover.toLocaleString("ko-KR")}억`,
      stocks,
    } satisfies ThemeGroup;
  }));

  return themes
    .filter((theme): theme is ThemeGroup => theme !== null)
    .sort((a, b) => b.score - a.score);
}

async function buildIndices(): Promise<MarketIndex[]> {
  const indexCodes = [
    { code: "KOSPI", name: "KOSPI" },
    { code: "KOSDAQ", name: "KOSDAQ" },
    { code: "KPI200", name: "KOSPI 200" },
  ];
  const settled = await Promise.allSettled(indexCodes.map(async (item) => {
    const quote = await fetchNaver<NaverMarketIndex>(`/api/index/${item.code}/basic`);
    return {
      name: item.name,
      value: quote.closePrice,
      change: parseNumber(quote.fluctuationsRatio),
      status: quote.marketStatus,
      updatedAt: quote.localTradedAt,
    } satisfies MarketIndex;
  }));
  const indices = settled
    .filter((result): result is PromiseFulfilledResult<MarketIndex> => result.status === "fulfilled")
    .map((result) => result.value);

  try {
    const exchange = await fetchNaver<NaverExchangeResponse>("/front-api/marketIndex/productDetail?category=exchange&reutersCode=FX_USDKRW");
    if (exchange.isSuccess) {
      indices.push({
        name: "USD/KRW",
        value: exchange.result.closePrice,
        change: parseNumber(exchange.result.fluctuationsRatio),
        status: exchange.result.marketStatus,
        updatedAt: exchange.result.localTradedAt,
      });
    }
  } catch {
    // The stock indices remain useful when the separate exchange endpoint is unavailable.
  }
  return indices;
}

export async function GET() {
  try {
    const [themes, indices] = await Promise.all([buildThemes(), buildIndices()]);
    if (!themes.length) throw new Error("조회 가능한 종목이 없습니다.");
    const latestTimestamp = themes
      .flatMap((theme) => theme.stocks)
      .map((stock) => stock.updatedAt)
      .sort()
      .at(-1) ?? new Date().toISOString();
    const marketStatus = indices[0]?.status === "OPEN" ? "OPEN" : indices[0]?.status === "CLOSE" ? "CLOSE" : "UNKNOWN";
    const payload: DashboardData = {
      updatedAt: formatSeoulTime(latestTimestamp),
      source: "네이버페이 증권 · 지연 0분",
      marketStatus,
      methodology: "테마 강도는 구성 종목의 평균 등락률, 상승 종목 비율, 누적 거래대금을 조합해 자동 산출합니다.",
      indices,
      themes,
      calendar: [],
      strategies: strategyDefinitions,
    };
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "실시간 시세 조회에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
