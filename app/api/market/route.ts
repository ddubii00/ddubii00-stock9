import { NextResponse } from "next/server";
import { strategyDefinitions } from "../../data/strategy-definitions";
import type { DashboardData, MarketIndex, Stock, ThemeGroup } from "../../data/types";

export const dynamic = "force-dynamic";

const NAVER_MOBILE_URL = "https://m.stock.naver.com";
const NAVER_STOCK_URL = "https://stock.naver.com";
const THEME_PAGE_SIZE = 100;
const QUOTE_BATCH_SIZE = 80;
const ZONE_THEME_LIMIT = 12;
const ZONE_ANALYSIS_BATCH_SIZE = 8;

const requestHeaders = {
  Accept: "application/json",
  "User-Agent": "Mozilla/5.0 (compatible; STOCK9/1.0; market-dashboard)",
};

interface NaverBasicQuote {
  closePrice: string;
  fluctuationsRatio: string;
  marketStatus: string;
  localTradedAt: string;
}

interface NaverMarketIndex extends NaverBasicQuote {
  stockName: string;
}

interface NaverExchangeResponse {
  isSuccess: boolean;
  result: NaverBasicQuote;
}

interface NaverThemeStock {
  code: string;
  name: string;
  value: string;
}

interface NaverThemeRanking {
  ranking: string;
  code: string;
  name: string;
  changeRate: string;
  risingCount: string;
  fallingCount: string;
  unchangedCount: string;
  totalMarketCap: string;
  totalTradingVolume: string;
  totalTradingValue: string;
  topByChangeRate: NaverThemeStock[];
  updatedAt: string;
}

interface NaverThemeRankingPage {
  hasNext: boolean;
  items: NaverThemeRanking[];
  cursor?: string;
}

interface NaverPollingStock {
  itemCode: string;
  stockName: string;
  closePriceRaw: string;
  fluctuationsRatioRaw: string;
  openPriceRaw: string;
  highPriceRaw: string;
  lowPriceRaw: string;
  accumulatedTradingVolumeRaw: string;
  accumulatedTradingValueRaw: string;
  marketStatus: string;
  localTradedAt: string;
}

interface NaverPollingResponse {
  datas?: NaverPollingStock[];
}

interface NaverDayBar {
  bizdate: string;
  closePrice: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  tradeVolume: string;
  prevChangeRate: string;
}

interface NaverInvestorTrend {
  bizdate: string;
  organPureBuyQuant: string;
  foreignerPureBuyQuant: string;
}

interface ThemeSnapshot {
  themes: ThemeGroup[];
  count: number;
  updatedAt: string;
  marketStatus: string;
}

type ZoneSignal = NonNullable<Stock["zone"]>;

function parseNumber(value: string | undefined): number {
  if (!value) return 0;
  const parsed = Number(value.replace(/[^0-9.+-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function clamp(value: number, minimum = 0, maximum = 100): number {
  return Math.max(minimum, Math.min(maximum, value));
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

async function fetchNaver<T>(baseUrl: string, path: string, referer: string): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    cache: "no-store",
    headers: { ...requestHeaders, Referer: referer },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`네이버 증권 응답 오류: ${response.status}`);
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) throw new Error("네이버 증권이 JSON을 반환하지 않았습니다.");
  return response.json() as Promise<T>;
}

async function fetchMobileNaver<T>(path: string): Promise<T> {
  return fetchNaver<T>(NAVER_MOBILE_URL, path, `${NAVER_MOBILE_URL}/`);
}

async function fetchStockNaver<T>(path: string): Promise<T> {
  return fetchNaver<T>(NAVER_STOCK_URL, path, `${NAVER_STOCK_URL}/market/stock/kr/theme`);
}

async function fetchAllThemeRankings(): Promise<NaverThemeRanking[]> {
  const themes: NaverThemeRanking[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < 10; page += 1) {
    const params = new URLSearchParams({
      sortType: "changeRate",
      size: String(THEME_PAGE_SIZE),
      period: "daily",
    });
    if (cursor) params.set("cursor", cursor);

    const response = await fetchStockNaver<NaverThemeRankingPage>(
      `/api/stockSecurity/rankings/v2/domestic/themes?${params.toString()}`,
    );
    themes.push(...response.items);
    if (!response.hasNext || !response.cursor) break;
    cursor = response.cursor;
  }

  if (!themes.length) throw new Error("네이버 테마 순위를 불러오지 못했습니다.");
  return themes;
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size));
  return chunks;
}

async function fetchThemeLeaderQuotes(themes: NaverThemeRanking[]): Promise<Map<string, NaverPollingStock>> {
  const codes = [...new Set(themes.flatMap((theme) => theme.topByChangeRate.map((stock) => stock.code)))];
  const settled = await Promise.allSettled(chunk(codes, QUOTE_BATCH_SIZE).map((batch) => (
    fetchStockNaver<NaverPollingResponse>(
      `/api/polling/domestic/stock?itemCodes=${encodeURIComponent(batch.join(","))}`,
    )
  )));
  const quotes = settled
    .filter((result): result is PromiseFulfilledResult<NaverPollingResponse> => result.status === "fulfilled")
    .flatMap((result) => result.value.datas ?? []);

  if (!quotes.length) throw new Error("테마 주도주 실시간 시세를 불러오지 못했습니다.");
  return new Map(quotes.map((quote) => [quote.itemCode, quote]));
}

function average(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function analyzeZone(bars: NaverDayBar[], trends: NaverInvestorTrend[]): ZoneSignal | undefined {
  if (bars.length < 20) return undefined;
  const current = bars[0];
  const previous = bars[1];
  const close = parseNumber(current.closePrice);
  const open = parseNumber(current.openPrice);
  const high = parseNumber(current.highPrice);
  const currentVolume = parseNumber(current.tradeVolume);
  const previousVolume = parseNumber(previous?.tradeVolume);
  const previousClose = parseNumber(previous?.closePrice);
  const dailyChange = parseNumber(current.prevChangeRate);
  const openChange = open ? (close - open) / open * 100 : 0;
  const volumeVsPrevious = previousVolume ? currentVolume / previousVolume : 0;
  const closePrices = bars.map((bar) => parseNumber(bar.closePrice));
  const ma5 = average(closePrices.slice(0, 5));
  const ma20 = average(closePrices.slice(0, 20));
  const twentyDayHigh = Math.max(...bars.slice(0, 20).map((bar) => parseNumber(bar.highPrice)));
  const fiveDayHigh = Math.max(...bars.slice(0, 5).map((bar) => parseNumber(bar.highPrice)));
  const nearTwentyDayHigh = fiveDayHigh >= twentyDayHigh || close >= twentyDayHigh * 0.95;

  const sfZone = dailyChange >= 20
    && volumeVsPrevious >= 3
    && close > ma5
    && previousClose > 0
    && high >= previousClose * 1.29;
  if (sfZone) {
    return {
      id: "sfzone",
      label: "SF존",
      rationale: `당일 +${dailyChange.toFixed(2)}% · 거래량 전일 대비 ${volumeVsPrevious.toFixed(1)}배 · 상한가 근접`,
    };
  }

  const fZone = close > ma20
    && volumeVsPrevious >= 2
    && nearTwentyDayHigh
    && openChange >= 3;
  if (fZone) {
    return {
      id: "fzone",
      label: "F존",
      rationale: `20일선 상단 · 거래량 전일 대비 ${volumeVsPrevious.toFixed(1)}배 · 시가 대비 +${openChange.toFixed(2)}%`,
    };
  }

  if (bars.length >= 60) {
    const surgeIndex = bars.findIndex((bar, index) => index >= 4 && index <= 6 && parseNumber(bar.prevChangeRate) >= 20);
    if (surgeIndex > 0) {
      const correctionBars = bars.slice(1, surgeIndex);
      const declineDays = correctionBars.filter((bar) => parseNumber(bar.prevChangeRate) < 0).length;
      const surgeVolume = parseNumber(bars[surgeIndex].tradeVolume);
      const correctionVolume = average(correctionBars.map((bar) => parseNumber(bar.tradeVolume)));
      const ma60 = average(closePrices.slice(0, 60));
      const goldZone = close > ma60
        && declineDays >= 3
        && correctionVolume < surgeVolume
        && volumeVsPrevious >= 1.5
        && close > open;
      if (goldZone) {
        return {
          id: "gold",
          label: "골드존",
          rationale: `${surgeIndex}거래일 전 급등 후 ${declineDays}일 조정 · 거래량 ${volumeVsPrevious.toFixed(1)}배 재증가 · 양봉`,
        };
      }
    }
  }

  if (bars.length >= 120) {
    const ma120 = average(closePrices.slice(0, 120));
    const averageVolume20 = average(bars.slice(0, 20).map((bar) => parseNumber(bar.tradeVolume)));
    const volumeVsAverage = averageVolume20 ? currentVolume / averageVolume20 : 0;
    const netBuyDays = trends.slice(0, 3).filter((trend) => (
      parseNumber(trend.foreignerPureBuyQuant) > 0 || parseNumber(trend.organPureBuyQuant) > 0
    )).length;
    const threeBullishDays = bars.slice(0, 3).every((bar) => parseNumber(bar.closePrice) > parseNumber(bar.openPrice));
    const swingZone = close > ma120
      && volumeVsAverage >= 2
      && netBuyDays >= 2
      && close > ma20
      && (threeBullishDays || openChange >= 2);
    if (swingZone) {
      return {
        id: "swing38",
        label: "38스윙",
        rationale: `120일선 상단 · 20일 평균 거래량 대비 ${volumeVsAverage.toFixed(1)}배 · 최근 3일 중 ${netBuyDays}일 외인·기관 순매수`,
      };
    }
  }

  return undefined;
}

async function fetchZoneSignal(code: string): Promise<ZoneSignal | undefined> {
  const [barsResult, trendsResult] = await Promise.allSettled([
    fetchStockNaver<NaverDayBar[]>(`/api/domestic/detail/${code}/siseDay?pageSize=130`),
    fetchStockNaver<NaverInvestorTrend[]>(`/api/domestic/detail/${code}/trend?tradeType=KRX&startIdx=0&pageSize=10`),
  ]);
  if (barsResult.status !== "fulfilled") return undefined;
  return analyzeZone(barsResult.value, trendsResult.status === "fulfilled" ? trendsResult.value : []);
}

async function fetchZoneSignals(themes: NaverThemeRanking[]): Promise<Map<string, ZoneSignal>> {
  const codes = [...new Set(themes.slice(0, ZONE_THEME_LIMIT).flatMap((theme) => (
    theme.topByChangeRate.slice(0, 3).map((stock) => stock.code)
  )))];
  const signals = new Map<string, ZoneSignal>();

  for (const batch of chunk(codes, ZONE_ANALYSIS_BATCH_SIZE)) {
    const settled = await Promise.allSettled(batch.map(async (code) => ({ code, signal: await fetchZoneSignal(code) })));
    settled.forEach((result) => {
      if (result.status === "fulfilled" && result.value.signal) signals.set(result.value.code, result.value.signal);
    });
  }
  return signals;
}

function buildStrength(change: number, turnover: number): number {
  const momentum = clamp(50 + change * 5);
  const liquidity = clamp(Math.log10(turnover + 1) * 25);
  return Math.round(momentum * 0.72 + liquidity * 0.28);
}

function calculateThemeScore(theme: NaverThemeRanking, liquidityPercentile: number): number {
  const change = parseNumber(theme.changeRate);
  const rising = parseNumber(theme.risingCount);
  const falling = parseNumber(theme.fallingCount);
  const unchanged = parseNumber(theme.unchangedCount);
  const total = rising + falling + unchanged;
  const momentumScore = clamp(50 + change * 10);
  const breadthScore = total ? (rising / total) * 100 : 0;
  const reliability = 0.85 + Math.min(total, 10) / 10 * 0.15;
  const directionPenalty = change <= 0 ? 12 : 0;
  const score = (momentumScore * 0.5 + breadthScore * 0.3 + liquidityPercentile * 0.2) * reliability - directionPenalty;
  return Number(clamp(score).toFixed(1));
}

function buildStock(
  candidate: NaverThemeStock,
  quote: NaverPollingStock | undefined,
  theme: NaverThemeRanking,
  themeRank: number,
  stockRank: number,
  zone: ZoneSignal | undefined,
): Stock {
  const price = parseNumber(quote?.closePriceRaw);
  const change = quote ? parseNumber(quote.fluctuationsRatioRaw) : parseNumber(candidate.value);
  const turnover = Math.round(parseNumber(quote?.accumulatedTradingValueRaw) / 100_000_000);
  const volume = parseNumber(quote?.accumulatedTradingVolumeRaw);
  const history = quote ? [
    `시가 ${parseNumber(quote.openPriceRaw).toLocaleString("ko-KR")} · 고가 ${parseNumber(quote.highPriceRaw).toLocaleString("ko-KR")} · 저가 ${parseNumber(quote.lowPriceRaw).toLocaleString("ko-KR")}`,
    `거래량 ${volume.toLocaleString("ko-KR")}주 · 거래대금 ${turnover.toLocaleString("ko-KR")}억원`,
  ] : ["상세 시세 갱신을 기다리고 있습니다."];

  return {
    id: `${theme.code}:${candidate.code}`,
    name: quote?.stockName || candidate.name,
    code: candidate.code,
    price,
    change,
    turnover,
    volume,
    strength: buildStrength(change, turnover),
    theme: theme.name,
    isLeader: stockRank === 0,
    signal: change >= 3 ? "strong" : change >= 0 ? "new" : "watch",
    summary: `${theme.name}은 전체 테마 데이터 강도 ${themeRank}위이며, ${candidate.name}은 테마 내 등락률 상위 ${stockRank + 1}위입니다. 현재 등락률 ${change > 0 ? "+" : ""}${change.toFixed(2)}%, 거래대금 ${turnover.toLocaleString("ko-KR")}억원입니다.`,
    history,
    updatedAt: quote?.localTradedAt ?? theme.updatedAt,
    sourceUrl: `${NAVER_STOCK_URL}/domestic/stock/${candidate.code}/total`,
    zone,
  };
}

async function buildThemes(): Promise<ThemeSnapshot> {
  const rankings = await fetchAllThemeRankings();
  const quoteMap = await fetchThemeLeaderQuotes(rankings);
  const liquidityOrder = [...rankings].sort(
    (a, b) => parseNumber(b.totalTradingValue) - parseNumber(a.totalTradingValue),
  );
  const liquidityPercentiles = new Map(liquidityOrder.map((theme, index) => [
    theme.code,
    liquidityOrder.length > 1 ? 100 - index / (liquidityOrder.length - 1) * 100 : 100,
  ]));

  const sorted = [...rankings].sort((a, b) => {
    const scoreA = calculateThemeScore(a, liquidityPercentiles.get(a.code) ?? 0);
    const scoreB = calculateThemeScore(b, liquidityPercentiles.get(b.code) ?? 0);
    return scoreB - scoreA || parseNumber(b.changeRate) - parseNumber(a.changeRate);
  });
  const zoneSignals = await fetchZoneSignals(sorted);

  const themes = sorted.map((theme, index) => {
    const rank = index + 1;
    const change = parseNumber(theme.changeRate);
    const advancers = parseNumber(theme.risingCount);
    const decliners = parseNumber(theme.fallingCount);
    const unchanged = parseNumber(theme.unchangedCount);
    const total = advancers + decliners + unchanged;
    const turnover = Math.round(parseNumber(theme.totalTradingValue) / 100_000_000);
    const stocks = theme.topByChangeRate.slice(0, 3).map((candidate, stockIndex) => (
      buildStock(candidate, quoteMap.get(candidate.code), theme, rank, stockIndex, zoneSignals.get(candidate.code))
    ));

    return {
      id: theme.code,
      rank,
      name: theme.name,
      score: calculateThemeScore(theme, liquidityPercentiles.get(theme.code) ?? 0),
      change,
      turnover,
      advancers,
      insight: `${total}종목 중 ${advancers}종목 상승 · 평균 ${change > 0 ? "+" : ""}${change.toFixed(2)}% · 거래대금 ${turnover.toLocaleString("ko-KR")}억`,
      stocks,
    } satisfies ThemeGroup;
  });

  const latestQuote = [...quoteMap.values()].map((quote) => quote.localTradedAt).sort().at(-1);
  return {
    themes,
    count: rankings.length,
    updatedAt: latestQuote ?? rankings.map((theme) => theme.updatedAt).sort().at(-1) ?? new Date().toISOString(),
    marketStatus: [...quoteMap.values()][0]?.marketStatus ?? "UNKNOWN",
  };
}

async function buildIndices(): Promise<MarketIndex[]> {
  const indexCodes = [
    { code: "KOSPI", name: "KOSPI" },
    { code: "KOSDAQ", name: "KOSDAQ" },
    { code: "KPI200", name: "KOSPI 200" },
  ];
  const settled = await Promise.allSettled(indexCodes.map(async (item) => {
    const quote = await fetchMobileNaver<NaverMarketIndex>(`/api/index/${item.code}/basic`);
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
    const exchange = await fetchMobileNaver<NaverExchangeResponse>(
      "/front-api/marketIndex/productDetail?category=exchange&reutersCode=FX_USDKRW",
    );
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
    // Stock indices remain available if the separate exchange endpoint is delayed.
  }
  return indices;
}

export async function GET() {
  try {
    const [snapshot, indices] = await Promise.all([buildThemes(), buildIndices()]);
    const marketStatus = snapshot.marketStatus === "OPEN"
      ? "OPEN"
      : snapshot.marketStatus === "CLOSE"
        ? "CLOSE"
        : "UNKNOWN";
    const payload: DashboardData = {
      updatedAt: formatSeoulTime(snapshot.updatedAt),
      source: "네이버페이 증권",
      themeCount: snapshot.count,
      marketStatus,
      methodology: "네이버 전체 테마의 당일 등락률 50%, 상승 종목 비율 30%, 거래대금 순위 20%를 합산해 데이터 강도를 계산합니다.",
      indices,
      themes: snapshot.themes,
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
