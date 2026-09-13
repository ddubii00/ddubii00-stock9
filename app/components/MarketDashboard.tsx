"use client";
/* eslint-disable jsx-a11y/label-has-associated-control */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DashboardData, LeaderData, LeadingStock, MinuteChartData, Stock, StockChartPoint, StockDetailData, ThemeDetailData, ThemeGroup } from "../data/types";
import { appPath } from "../services/app-path";
import { createMarketDataProvider } from "../services/market-data";

type View = "center" | "leaders" | "calendar" | "zones" | "market";
type DetailTab = "info" | "chart" | "orderbook" | "memo";
type ThemeSort = "change" | "turnover";
type ChartMode = "day" | "minute";
type MinuteInterval = MinuteChartData["interval"];

const formatter = new Intl.NumberFormat("ko-KR");
const marketData = createMarketDataProvider();
const INITIAL_THEME_COUNT = 12;
const THEME_BATCH_SIZE = 12;
const FAVORITES_KEY = "stock9-favorites";
const MEMO_KEY = "stock9-memos";
const DARK_MODE_KEY = "stock9-dark-mode";

function formatMarketCap(value: number): string {
  const trillion = Math.floor(value / 10_000);
  const hundredMillion = value % 10_000;
  if (!trillion) return `${formatter.format(hundredMillion)}억`;
  return `${formatter.format(trillion)}조${hundredMillion ? ` ${formatter.format(hundredMillion)}억` : ""}`;
}

function Change({ value, suffix = "%" }: { value: number; suffix?: string }) {
  const state = value > 0 ? "rise" : value < 0 ? "fall" : "flat";
  return <span className={`change ${state}`}>{value > 0 ? "+" : ""}{value.toFixed(2)}{suffix}</span>;
}

function Sparkline({ points }: { points: StockChartPoint[] }) {
  if (points.length < 2) return <div className="chart-placeholder">일봉 데이터를 불러오는 중입니다.</div>;
  const closes = points.map((point) => point.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;
  const path = closes.map((value, index) => {
    const x = index / (closes.length - 1) * 100;
    const y = 92 - (value - min) / range * 80;
    return `${index ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");
  return <div className="price-chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="최근 60거래일 종가 추이"><path d={path} /></svg><div><span>{points[0]?.date}</span><strong>{formatter.format(min)} - {formatter.format(max)}</strong><span>{points.at(-1)?.date}</span></div></div>;
}

function linePath(values: number[], minimum: number, maximum: number, width: number, height: number, top = 16): string {
  const range = maximum - minimum || 1;
  return values.map((value, index) => {
    const x = values.length > 1 ? index / (values.length - 1) * width : 0;
    const y = top + (maximum - value) / range * height;
    return `${index ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");
}

function RelativePerformanceChart({ detail }: { detail: StockDetailData }) {
  const { dates, stock, market, sector } = detail.relativeChart;
  if (dates.length < 2) return <div className="analysis-empty">상대 수익률 데이터를 불러오지 못했습니다.</div>;
  const values = [...stock, ...market, ...sector].filter(Number.isFinite);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const width = 960;
  const height = 230;
  const ticks = [0, 1, 2, 3].map((index) => maximum - (maximum - minimum) * index / 3);
  return (
    <div className="relative-chart-wrap">
      <div className="chart-legend"><span className="stock-line">종목</span><span className="market-line">{detail.benchmark}</span><span className="sector-line">{detail.sectorBenchmark.name}</span></div>
      <svg viewBox={`0 0 ${width} ${height + 45}`} role="img" aria-label="최근 1년 종목, 시장 지수, 업종지수 누적 수익률 비교">
        {ticks.map((tick, index) => <g key={tick}><line x1="0" x2={width} y1={16 + height * index / 3} y2={16 + height * index / 3} className="chart-grid-line" /><text x="6" y={12 + height * index / 3} className="chart-axis-label">{tick.toFixed(0)}</text></g>)}
        <path d={linePath(stock, minimum, maximum, width, height)} className="relative-stock-line" />
        <path d={linePath(market, minimum, maximum, width, height)} className="relative-market-line" />
        <path d={linePath(sector, minimum, maximum, width, height)} className="relative-sector-line" />
        <text x="0" y={height + 40} className="chart-date-label">{dates[0]}</text>
        <text x={width} y={height + 40} textAnchor="end" className="chart-date-label">{dates.at(-1)}</text>
      </svg>
    </div>
  );
}

function movingAverage(points: StockChartPoint[], period: number): (number | null)[] {
  return points.map((_, index) => {
    if (index < period - 1) return null;
    return points.slice(index - period + 1, index + 1).reduce((sum, point) => sum + point.close, 0) / period;
  });
}

function calculateMacd(points: StockChartPoint[]) {
  const closes = points.map((point) => point.close);
  const ema = (period: number) => {
    const multiplier = 2 / (period + 1);
    let current = closes[0] ?? 0;
    return closes.map((price, index) => {
      current = index === 0 ? price : price * multiplier + current * (1 - multiplier);
      return index < period - 1 ? null : current;
    });
  };
  const ema12 = ema(12);
  const ema26 = ema(26);
  const macd = closes.map((_, index) => ema12[index] == null || ema26[index] == null ? null : ema12[index]! - ema26[index]!);
  const signal: (number | null)[] = [];
  let currentSignal: number | null = null;
  let validCount = 0;
  macd.forEach((value) => {
    if (value == null) return signal.push(null);
    validCount += 1;
    currentSignal = currentSignal == null ? value : value * 0.2 + currentSignal * 0.8;
    signal.push(validCount < 9 ? null : currentSignal);
  });
  return { macd, signal, histogram: macd.map((value, index) => value == null || signal[index] == null ? null : value - signal[index]!) };
}

function calculateIchimoku(points: StockChartPoint[]) {
  const forward = 26;
  const tenkan: (number | null)[] = Array(points.length).fill(null);
  const kijun: (number | null)[] = Array(points.length).fill(null);
  const chikou: (number | null)[] = Array(points.length).fill(null);
  const spanA: (number | null)[] = Array(points.length).fill(null);
  const spanB: (number | null)[] = Array(points.length).fill(null);
  const midpoint = (index: number, period: number) => {
    if (index < period - 1) return null;
    const range = points.slice(index - period + 1, index + 1);
    return (Math.max(...range.map((point) => point.high)) + Math.min(...range.map((point) => point.low))) / 2;
  };
  points.forEach((point, index) => {
    tenkan[index] = midpoint(index, 9);
    kijun[index] = midpoint(index, 26);
    const shiftedIndex = index + forward;
    if (shiftedIndex < points.length && tenkan[index] != null && kijun[index] != null) spanA[shiftedIndex] = (tenkan[index]! + kijun[index]!) / 2;
    if (shiftedIndex < points.length) spanB[shiftedIndex] = midpoint(index, 52);
    if (index - forward >= 0) chikou[index - forward] = point.close;
  });
  return { tenkan, kijun, chikou, spanA, spanB };
}

function nullableLinePath(values: (number | null)[], minimum: number, maximum: number, width: number, height: number, top: number): string {
  const range = maximum - minimum || 1;
  let drawing = false;
  return values.map((value, index) => {
    if (value == null) { drawing = false; return ""; }
    const x = values.length > 1 ? index / (values.length - 1) * width : 0;
    const y = top + (maximum - value) / range * height;
    const command = drawing ? "L" : "M";
    drawing = true;
    return `${command}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");
}

function TechnicalChart({ points, showIchimoku = false, mode = "day", maxPoints = 90 }: { points: StockChartPoint[]; showIchimoku?: boolean; mode?: ChartMode; maxPoints?: number }) {
  if (points.length < 2) return <div className="analysis-empty">선택한 구간의 캔들 데이터가 부족합니다.</div>;
  const fullMa5 = movingAverage(points, 5);
  const fullMa20 = movingAverage(points, 20);
  const fullMa60 = movingAverage(points, 60);
  const fullMacd = calculateMacd(points);
  const fullIchimoku = calculateIchimoku(points);
  const start = Math.max(0, points.length - maxPoints);
  const data = points.slice(start);
  const ma5 = fullMa5.slice(start);
  const ma20 = fullMa20.slice(start);
  const ma60 = fullMa60.slice(start);
  const macd = fullMacd.macd.slice(start);
  const signal = fullMacd.signal.slice(start);
  const histogram = fullMacd.histogram.slice(start);
  const tenkan = fullIchimoku.tenkan.slice(start);
  const kijun = fullIchimoku.kijun.slice(start);
  const chikou = fullIchimoku.chikou.slice(start);
  const spanA = fullIchimoku.spanA.slice(start);
  const spanB = fullIchimoku.spanB.slice(start);
  const width = 960;
  const priceTop = 18;
  const priceHeight = 220;
  const volumeTop = 258;
  const volumeHeight = 72;
  const macdTop = 360;
  const macdHeight = 92;
  const ichimokuValues = showIchimoku ? [...tenkan, ...kijun, ...chikou, ...spanA, ...spanB].filter((value): value is number => value != null) : [];
  const minimum = Math.min(...data.map((point) => point.low), ...ichimokuValues);
  const maximum = Math.max(...data.map((point) => point.high), ...ichimokuValues);
  const volumeMax = Math.max(...data.map((point) => point.volume), 1);
  const macdValues = [...macd, ...signal, ...histogram].filter((value): value is number => value != null);
  const macdMin = macdValues.length ? Math.min(...macdValues, 0) : -1;
  const macdMax = macdValues.length ? Math.max(...macdValues, 0) : 1;
  const priceY = (value: number) => priceTop + (maximum - value) / (maximum - minimum || 1) * priceHeight;
  const macdY = (value: number) => macdTop + (macdMax - value) / (macdMax - macdMin || 1) * macdHeight;
  const step = width / data.length;
  return (
    <div className="technical-chart-wrap">
      <div className="chart-legend"><span className="ma5-line">5{mode === "day" ? "일" : "봉"}선</span><span className="ma20-line">20{mode === "day" ? "일" : "봉"}선</span><span className="ma60-line">60{mode === "day" ? "일" : "봉"}선</span>{showIchimoku && <><span className="tenkan-line">전환선</span><span className="kijun-line">기준선</span><span className="cloud-line">구름대</span></>}</div>
      <svg viewBox={`0 0 ${width} 490`} role="img" aria-label={`최근 ${data.length}${mode === "day" ? "거래일" : "개 분봉"} 캔들스틱, 이동평균선, 거래량과 MACD${showIchimoku ? ", 일목균형표" : ""}`}>
        {[0, 1, 2, 3].map((index) => <line key={index} x1="0" x2={width} y1={priceTop + priceHeight * index / 3} y2={priceTop + priceHeight * index / 3} className="chart-grid-line" />)}
        {showIchimoku && spanA.map((value, index) => {
          const nextA = spanA[index + 1];
          const currentB = spanB[index];
          const nextB = spanB[index + 1];
          if (value == null || nextA == null || currentB == null || nextB == null) return null;
          const x1 = index * step + step / 2;
          const x2 = (index + 1) * step + step / 2;
          return <polygon key={index} points={`${x1},${priceY(value)} ${x2},${priceY(nextA)} ${x2},${priceY(nextB)} ${x1},${priceY(currentB)}`} className={value >= currentB ? "ichimoku-positive-cloud" : "ichimoku-negative-cloud"} />;
        })}
        {data.map((point, index) => {
          const x = index * step + step / 2;
          const rising = point.close >= point.open;
          const previousVolume = points[start + index - 1]?.volume;
          const volumeClass = previousVolume != null && point.volume > previousVolume ? "volume-higher" : "volume-lower";
          return <g key={`${point.date}:${index}`} className={rising ? "candle-up" : "candle-down"}><line x1={x} x2={x} y1={priceY(point.high)} y2={priceY(point.low)} /><rect x={x - Math.max(1.5, step * .3)} width={Math.max(3, step * .6)} y={Math.min(priceY(point.open), priceY(point.close))} height={Math.max(2, Math.abs(priceY(point.open) - priceY(point.close)))} /><rect x={x - Math.max(1.5, step * .3)} width={Math.max(3, step * .6)} y={volumeTop + volumeHeight - point.volume / volumeMax * volumeHeight} height={point.volume / volumeMax * volumeHeight} className={`volume-bar ${volumeClass}`} /></g>;
        })}
        <path d={nullableLinePath(ma5, minimum, maximum, width, priceHeight, priceTop)} className="ma5-path" />
        <path d={nullableLinePath(ma20, minimum, maximum, width, priceHeight, priceTop)} className="ma20-path" />
        <path d={nullableLinePath(ma60, minimum, maximum, width, priceHeight, priceTop)} className="ma60-path" />
        {showIchimoku && <><path d={nullableLinePath(tenkan, minimum, maximum, width, priceHeight, priceTop)} className="tenkan-path" /><path d={nullableLinePath(kijun, minimum, maximum, width, priceHeight, priceTop)} className="kijun-path" /><path d={nullableLinePath(chikou, minimum, maximum, width, priceHeight, priceTop)} className="chikou-path" /><path d={nullableLinePath(spanA, minimum, maximum, width, priceHeight, priceTop)} className="span-a-path" /><path d={nullableLinePath(spanB, minimum, maximum, width, priceHeight, priceTop)} className="span-b-path" /></>}
        <line x1="0" x2={width} y1={macdY(0)} y2={macdY(0)} className="macd-zero" />
        {histogram.map((value, index) => value == null ? null : <rect key={index} x={index * step + step * .17} width={Math.max(2, step * .66)} y={Math.min(macdY(value), macdY(0))} height={Math.max(1, Math.abs(macdY(value) - macdY(0)))} className={value >= 0 ? "macd-positive" : "macd-negative"} />)}
        <path d={nullableLinePath(macd, macdMin, macdMax, width, macdHeight, macdTop)} className="macd-path" />
        <path d={nullableLinePath(signal, macdMin, macdMax, width, macdHeight, macdTop)} className="signal-path" />
        <text x="0" y="251" className="chart-section-label">가격 · 이동평균{showIchimoku ? " · 일목균형표" : ""}</text><text x="0" y="348" className="chart-section-label">거래량</text><text x="0" y="478" className="chart-section-label">MACD (12, 26, 9)</text>
        <text x={width} y="478" textAnchor="end" className="chart-date-label">{data.at(-1)?.date}</text>
      </svg>
    </div>
  );
}

function HorizontalCandle({ stock }: { stock: Stock }) {
  const position = (value: number) => {
    if (!stock.previousClose) return 50;
    const changeRate = (value / stock.previousClose - 1) * 100;
    return Math.max(0, Math.min(100, (changeRate + 30) / 60 * 100));
  };
  const open = position(stock.open);
  const close = position(stock.price);
  const low = position(stock.low);
  const high = position(stock.high);
  const bodyLeft = Math.min(open, close);
  const bodyWidth = Math.max(Math.abs(close - open), 2);
  return (
    <span className={`horizontal-candle ${stock.change >= 0 ? "up" : "down"}`} aria-label="전일 종가 기준 -30%에서 +30% 구간의 당일 시가 고가 저가 종가">
      <i className="candle-wick" style={{ left: `${low}%`, width: `${Math.max(high - low, 1)}%` }} />
      <i className="previous-marker" />
      <i className="candle-body" style={{ left: `${bodyLeft}%`, width: `${bodyWidth}%` }} />
    </span>
  );
}

function StockRow({ stock, active, favorite, onSelect, onFavorite }: { stock: Stock; active: boolean; favorite: boolean; onSelect: () => void; onFavorite: () => void }) {
  return (
    <div className={`stock-row ${active ? "active" : ""} ${stock.limitUpTime ? "limit-up" : ""}`}>
      <button className="stock-main" onClick={onSelect} type="button">
        <span className="stock-row-top">
          <span className="stock-name">
            <span className="leader-mark" aria-label={stock.isLeader ? "대장주" : undefined}>{stock.isLeader ? "1" : ""}</span>
            <strong>{stock.name}</strong>
          </span>
          <Change value={stock.change} />
        </span>
        <span className="stock-row-meta">
          <span><strong>{stock.price ? formatter.format(stock.price) : "-"}</strong>{stock.limitUpTime && <time>{stock.limitUpTime}</time>}</span>
          <span>{formatter.format(stock.turnover)}억</span>
        </span>
        <HorizontalCandle stock={stock} />
      </button>
      <button className={`favorite-button ${favorite ? "on" : ""}`} type="button" onClick={onFavorite} aria-label={`${stock.name} 관심종목`}>{favorite ? "★" : "☆"}</button>
    </div>
  );
}

function ThemeBoard({ themes, selected, favorites, onSelect, onFavorite, onOpenTheme }: { themes: ThemeGroup[]; selected: Stock; favorites: Set<string>; onSelect: (stock: Stock) => void; onFavorite: (code: string) => void; onOpenTheme: (theme: ThemeGroup) => void }) {
  return (
    <div className="theme-grid">
      {themes.map((theme) => (
        <section className="theme-panel" key={theme.id}>
          <header>
            <button type="button" onClick={() => onOpenTheme(theme)}>
              <span className="theme-rank">{theme.rank === 1 ? "★" : String(theme.rank).padStart(2, "0")}</span>
              <h3>{theme.name}</h3>
            </button>
            <span className="theme-turnover"><small>거래대금</small><strong>{formatter.format(theme.turnover)}억</strong></span>
          </header>
          <button className="theme-insight" type="button" onClick={() => onOpenTheme(theme)}>{theme.insight}</button>
          <div className="stock-list">
            {theme.stocks.map((stock) => (
              <StockRow key={stock.id} stock={stock} active={selected.id === stock.id} favorite={favorites.has(stock.code)} onSelect={() => onSelect(stock)} onFavorite={() => onFavorite(stock.code)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function ThemeDialog({ theme, selected, onClose, onSelect }: { theme: ThemeGroup; selected: Stock; onClose: () => void; onSelect: (stock: Stock) => void }) {
  const [sort, setSort] = useState<ThemeSort>("change");
  const [detail, setDetail] = useState<ThemeDetailData | null>(null);
  const [detailError, setDetailError] = useState("");
  const stocks = [...theme.stocks].sort((a, b) => sort === "change" ? b.change - a.change : b.turnover - a.turnover);
  useEffect(() => {
    void fetch(appPath(`/api/market/theme?code=${theme.id}`), { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "테마 개요를 불러오지 못했습니다.");
        return response.json() as Promise<ThemeDetailData>;
      })
      .then(setDetail)
      .catch((error: Error) => setDetailError(error.message));
  }, [theme.id]);
  return (
    <div className="dialog-backdrop">
      <button className="dialog-dismiss" type="button" onClick={onClose} aria-label="테마 상세 닫기" />
      <section className="theme-dialog" role="dialog" aria-modal="true" aria-label={`${theme.name} 테마 상세`}>
        <header>
          <div><span className="eyebrow">THEME DETAIL</span><h2>{theme.name}</h2><p>{theme.insight}</p></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="테마 상세 닫기">×</button>
        </header>
        <div className="theme-overview">
          <strong>테마 개요</strong>
          <p>{detail?.overview || detailError || "네이버페이 증권에서 테마 개요를 불러오는 중입니다."}</p>
          {detail && <a href={detail.sourceUrl} target="_blank" rel="noreferrer">네이버 원문</a>}
        </div>
        <div className="table-head"><strong>대표 종목</strong><div><button className={sort === "change" ? "active" : ""} type="button" onClick={() => setSort("change")}>등락률</button><button className={sort === "turnover" ? "active" : ""} type="button" onClick={() => setSort("turnover")}>거래대금</button></div></div>
        <div className="theme-stock-table">{stocks.map((stock) => <button type="button" key={stock.id} className={stock.id === selected.id ? "selected" : ""} onClick={() => { onSelect(stock); onClose(); }}><span><strong>{stock.name}</strong><small>{stock.code}</small></span><span>{formatter.format(stock.price)}</span><Change value={stock.change} /><span>{formatter.format(stock.turnover)}억</span></button>)}</div>
      </section>
    </div>
  );
}

function StockAnalysisDialog({ stock, onClose }: { stock: Stock; onClose: () => void }) {
  const [detail, setDetail] = useState<StockDetailData | null>(null);
  const [error, setError] = useState("");
  const [chartMode, setChartMode] = useState<ChartMode>("day");
  const [minuteInterval, setMinuteInterval] = useState<MinuteInterval>(1);
  const [minuteRangeInput, setMinuteRangeInput] = useState("200");
  const [minuteData, setMinuteData] = useState<MinuteChartData | null>(null);
  const [minuteLoading, setMinuteLoading] = useState(false);
  const [minuteError, setMinuteError] = useState("");
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    void fetch(appPath(`/api/market/stock?code=${stock.code}`), { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "종목 분석을 불러오지 못했습니다.");
      return response.json() as Promise<StockDetailData>;
    }).then(setDetail).catch((loadError: Error) => setError(loadError.message));
    return () => { document.body.style.overflow = originalOverflow; window.removeEventListener("keydown", closeOnEscape); };
  }, [onClose, stock.code]);
  const refreshMinute = useCallback(async () => {
    setMinuteLoading(true);
    try {
      const response = await fetch(appPath(`/api/market/stock?code=${stock.code}&interval=${minuteInterval}`), { cache: "no-store" });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "분봉 데이터를 불러오지 못했습니다.");
      setMinuteData(await response.json() as MinuteChartData);
      setMinuteError("");
    } catch (loadError) {
      setMinuteError(loadError instanceof Error ? loadError.message : "분봉 데이터를 불러오지 못했습니다.");
    } finally {
      setMinuteLoading(false);
    }
  }, [minuteInterval, stock.code]);
  useEffect(() => {
    if (chartMode !== "minute") return;
    const initial = window.setTimeout(() => void refreshMinute(), 0);
    const timer = window.setInterval(() => void refreshMinute(), 30_000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, [chartMode, refreshMinute]);
  const periodLabels = { "1D": "당일", "1W": "1주일", "1M": "1개월", "3M": "3개월", "6M": "6개월", "12M": "12개월" };
  const minuteIntervals: MinuteInterval[] = [1, 3, 5, 15, 30, 60];
  const minuteRange = Math.min(1440, Math.max(1, Number.parseInt(minuteRangeInput, 10) || 200));
  const minuteVisiblePoints = Math.max(2, Math.ceil(minuteRange / minuteInterval));
  return (
    <div className="analysis-backdrop">
      <button className="dialog-dismiss" type="button" onClick={onClose} aria-label="종목 분석 닫기" />
      <section className="analysis-dialog" role="dialog" aria-modal="true" aria-label={`${stock.name} 종목 분석`}>
        <header className="analysis-header">
          <div><span className="eyebrow">RELATIVE RETURN & TECHNICAL ANALYSIS</span><h2>{detail?.name ?? stock.name}</h2><p>{stock.code} · {detail ? `${detail.market} · ${detail.sectorName}` : stock.theme}</p></div>
          <div className="analysis-quote"><strong>{stock.price ? formatter.format(stock.price) : "-"}</strong><Change value={stock.change} /><button className="icon-button" type="button" onClick={onClose} aria-label="종목 분석 닫기">×</button></div>
        </header>
        {error && <div className="analysis-error"><strong>분석을 불러오지 못했습니다.</strong><span>{error}</span></div>}
        {!detail && !error && <div className="analysis-loading"><i /><strong>기간별 상대 수익률과 기술 차트를 계산하고 있습니다.</strong><span>최대 20초 정도 걸릴 수 있습니다.</span></div>}
        {detail && <div className="analysis-content">
          <section className="analysis-card performance-card"><div className="analysis-title"><div><span>PERFORMANCE</span><h3>상대 수익률 요약</h3></div><small>종목 수익률 - 비교지수 수익률</small></div>
            {detail.performance.length ? <div className="performance-table"><div className="performance-head"><span>기간</span><span>종목 수익률</span><span>{detail.benchmark} 대비</span><span>업종지수 대비</span></div>{detail.performance.map((row) => <div key={row.period}><strong>{periodLabels[row.period]}</strong><Change value={row.stockReturn} /><Change value={row.vsMarket} /><Change value={row.vsSector} /></div>)}</div> : <div className="analysis-empty">상대 수익률 요약 데이터가 없습니다.</div>}
          </section>
          <section className="analysis-card"><div className="analysis-title"><div><span>RELATIVE PERFORMANCE</span><h3>누적 수익률 흐름 비교</h3></div><small>최근 1년 시작값 100 기준</small></div><RelativePerformanceChart detail={detail} /></section>
          <section className="analysis-card benchmark-card"><div><span>업종지수 벤치마크</span><strong>{detail.sectorBenchmark.name}{detail.sectorBenchmark.code ? ` (${detail.sectorBenchmark.code})` : ""}</strong></div><p>{detail.sectorName} 업종 평균 비교 기준으로 사용합니다. 출처: {detail.sectorBenchmark.source}</p></section>
          <section className="analysis-card technical-card">
            <div className="analysis-title"><div><span>TECHNICAL</span><h3>{chartMode === "day" ? "일봉 기술차트와 일목균형표" : `${minuteInterval}분봉 캔들차트`}</h3></div><small>{chartMode === "day" ? "최근 90거래일" : `${minuteData?.updatedAt || "실시간 조회 중"} · 30초 갱신`}</small></div>
            <div className="technical-controls">
              <div className="chart-mode-control" aria-label="차트 주기"><button type="button" className={chartMode === "day" ? "active" : ""} onClick={() => setChartMode("day")}>일봉</button><button type="button" className={chartMode === "minute" ? "active" : ""} onClick={() => { if (chartMode !== "minute") { setMinuteData(null); setChartMode("minute"); } }}>분봉</button></div>
              {chartMode === "minute" && <div className="minute-options"><div className="minute-interval-control" aria-label="분봉 간격">{minuteIntervals.map((interval) => <button type="button" key={interval} className={minuteInterval === interval ? "active" : ""} onClick={() => { if (minuteInterval !== interval) { setMinuteData(null); setMinuteInterval(interval); } }}>{interval}분</button>)}</div><label className="minute-range-control">구간 <input type="number" min="1" max="1440" step="10" inputMode="numeric" aria-label="분봉 표시 구간(분)" value={minuteRangeInput} onChange={(event) => setMinuteRangeInput(event.target.value)} onBlur={() => setMinuteRangeInput(String(minuteRange))} />분</label></div>}
            </div>
            {chartMode === "day" && <TechnicalChart points={detail.chart} showIchimoku mode="day" />}
            {chartMode === "minute" && minuteData && <TechnicalChart points={minuteData.chart} mode="minute" maxPoints={minuteVisiblePoints} />}
            {chartMode === "minute" && minuteLoading && !minuteData && <div className="minute-chart-loading"><i />{minuteInterval}분봉을 불러오고 있습니다.</div>}
            {chartMode === "minute" && minuteError && !minuteData && <div className="analysis-empty">{minuteError}</div>}
            <p className="analysis-note">{chartMode === "day" ? "전환선(9), 기준선(26), 후행스팬, 선행스팬 1·2와 구름대를 기본 표시합니다. " : `최근 ${minuteRange}분 구간의 실제 시가·고가·저가·종가와 거래량입니다. `}거래량은 {chartMode === "day" ? "전일" : "이전 분봉"}보다 많으면 빨간색, 적거나 같으면 파란색으로 표시합니다. 이동평균선과 MACD 계산은 stock1 저장소의 산식을 적용했습니다.</p>
          </section>
          <div className="analysis-links"><a href={detail.sourceUrl} target="_blank" rel="noreferrer">네이버 종목 원문</a><a href={detail.analysisSourceUrl} target="_blank" rel="noreferrer">stock1 분석 원문</a></div>
        </div>}
      </section>
    </div>
  );
}

function StockDetail({ stock, favorite, onFavorite, onOpenAnalysis }: { stock: Stock; favorite: boolean; onFavorite: () => void; onOpenAnalysis: () => void }) {
  const [tab, setTab] = useState<DetailTab>("info");
  const [detail, setDetail] = useState<StockDetailData | null>(null);
  const [detailError, setDetailError] = useState("");
  const [memo, setMemo] = useState("");
  useEffect(() => {
    queueMicrotask(() => { try { setMemo(JSON.parse(localStorage.getItem(MEMO_KEY) ?? "{}")[stock.code] ?? ""); } catch { setMemo(""); } });
    void fetch(appPath(`/api/market/stock?code=${stock.code}`), { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "상세 시세를 불러오지 못했습니다.");
      return response.json() as Promise<StockDetailData>;
    }).then(setDetail).catch((error: Error) => setDetailError(error.message));
  }, [stock.code]);
  const saveMemo = (value: string) => { setMemo(value); try { const memos = JSON.parse(localStorage.getItem(MEMO_KEY) ?? "{}"); localStorage.setItem(MEMO_KEY, JSON.stringify({ ...memos, [stock.code]: value })); } catch { /* Storage can be unavailable in privacy modes. */ } };
  const tabs: { id: DetailTab; label: string }[] = [{ id: "info", label: "정보" }, { id: "chart", label: "차트" }, { id: "orderbook", label: "호가" }, { id: "memo", label: "메모" }];
  return <aside className="detail-panel"><div className="detail-heading"><div><span className="eyebrow">STOCK DETAIL</span><h2>{stock.name}</h2><span className="code">{stock.code} · {stock.theme}</span></div><div className="detail-actions"><button className={`favorite-button ${favorite ? "on" : ""}`} type="button" onClick={onFavorite} aria-label="관심종목 설정">{favorite ? "★" : "☆"}</button><span className={`signal ${stock.zone?.id ?? stock.signal ?? "watch"}`}>{stock.zone?.label ?? (stock.signal === "strong" ? "강세" : stock.signal === "new" ? "NEW" : "관찰")}</span></div></div><div className="price-block"><strong>{stock.price ? formatter.format(stock.price) : "-"}</strong><Change value={stock.change} /></div><button className="open-analysis-button" type="button" onClick={onOpenAnalysis}><strong>상대수익률·기술차트 보기</strong><span>기간별 비교와 MACD 분석 열기</span></button><div className="detail-tabs">{tabs.map((item) => <button key={item.id} type="button" onClick={() => setTab(item.id)} className={tab === item.id ? "active" : ""}>{item.label}</button>)}</div>{tab === "info" && <div className="detail-content"><div className="metric-grid"><div><span>거래대금</span><strong>{formatter.format(stock.turnover)}억</strong></div><div><span>시가총액</span><strong>{detail?.marketCapText ?? "불러오는 중"}</strong></div><div><span>52주 고가</span><strong>{detail?.high52Week ? formatter.format(detail.high52Week) : "-"}</strong></div><div><span>52주 저가</span><strong>{detail?.low52Week ? formatter.format(detail.low52Week) : "-"}</strong></div></div><div className="issue-box"><span>{stock.zone ? `${stock.zone.label} 조건 감지` : "테마 내 시세 정보"}</span><p>{stock.zone ? `${stock.zone.rationale}. ${stock.summary}` : stock.summary}</p></div><div className="history"><div className="section-title"><h3>당일 시세</h3><a href={stock.sourceUrl} target="_blank" rel="noreferrer">네이버 원문</a></div>{stock.history.map((item) => <div className="history-row" key={item}><span className="dot" />{item}</div>)}</div></div>}{tab === "chart" && <div className="detail-content"><div className="section-title"><h3>최근 60거래일 일봉</h3><span>종가 기준</span></div>{detail ? <Sparkline points={detail.chart.slice(-60)} /> : <div className="chart-placeholder">{detailError || "일봉 데이터를 불러오는 중입니다."}</div>}<a className="source-link" href={detail?.sourceUrl ?? stock.sourceUrl} target="_blank" rel="noreferrer">원문 차트 보기</a></div>}{tab === "orderbook" && <div className="detail-content unavailable"><strong>통합 호가 데이터 준비</strong><p>현재 연결한 공개 시세 데이터에는 실시간 통합 호가가 포함되지 않습니다. 별도 공식 호가 데이터 API가 연결되면 이 탭에 실시간 매수·매도 잔량을 표시합니다.</p><a href={stock.sourceUrl} target="_blank" rel="noreferrer">원문 시세에서 확인</a></div>}{tab === "memo" && <div className="detail-content memo-box"><label htmlFor={`memo-${stock.code}`}>나만의 메모</label><textarea id={`memo-${stock.code}`} value={memo} onChange={(event) => saveMemo(event.target.value)} placeholder="매매 계획과 확인할 이슈를 기록하세요." /><small>이 기기 브라우저에만 저장됩니다.</small></div>}</aside>;
}

function LeaderRow({ stock, rank, onSelect }: { stock: LeadingStock; rank: number; onSelect: () => void }) {
  return (
    <button className="leader-stock-row" type="button" onClick={onSelect} role="row">
      <span className="leader-rank" role="cell">{rank}</span>
      <span className="leader-stock-name" role="cell"><strong>{stock.name}</strong><small>{stock.code} · 거래대금 {stock.turnoverRank}위</small></span>
      <strong role="cell">{formatter.format(stock.price)}</strong>
      <span className={stock.changeRate > 0 ? "rise-text" : stock.changeRate < 0 ? "fall-text" : ""} role="cell"><b>{stock.changePrice > 0 ? "+" : ""}{formatter.format(stock.changePrice)}</b><small>({stock.changeRate > 0 ? "+" : ""}{stock.changeRate.toFixed(2)}%)</small></span>
      <span role="cell">{formatter.format(stock.volume)}주</span>
      <strong role="cell">{formatter.format(stock.turnover)}억</strong>
      <span role="cell">{formatter.format(stock.high)}</span>
      <span role="cell">{formatter.format(stock.low)}</span>
      <span role="cell">{formatMarketCap(stock.marketCap)}</span>
      <span className="popularity-rank" role="cell">인기 {stock.popularityRank}위</span>
    </button>
  );
}

function LeaderView({ data, loading, error, onRefresh, onSelect }: { data: LeaderData | null; loading: boolean; error: string; onRefresh: () => void; onSelect: (stock: LeadingStock) => void }) {
  return (
    <div className="leaders-layout">
      <section className="leaders-head">
        <div><span className="eyebrow">TURNOVER TOP 50 ∩ POPULAR SEARCH TOP 50</span><h2>주도주</h2><p>네이버 거래대금 상위 50개와 인기검색 상위 50개를 동시에 만족하는 종목만 표시합니다.</p></div>
        <div className="leaders-meta"><strong>{data ? `${data.intersectionCount}종목` : "집계 중"}</strong><span>{data?.updatedAt ?? "실시간 순위 확인 중"}</span><button type="button" onClick={onRefresh} disabled={loading}>{loading ? "갱신 중" : "새로고침"}</button></div>
      </section>
      {error && <div className="data-error"><strong>갱신 지연</strong><span>{error}</span></div>}
      <div className="leaders-source"><span>거래대금·인기검색 교집합을 거래대금 순으로 정렬 · 30초 자동 갱신</span><div>{data && <><a href={data.turnoverTopSourceUrl} target="_blank" rel="noreferrer">거래대금 상위 원문</a><a href={data.popularitySourceUrl} target="_blank" rel="noreferrer">인기검색 원문</a></>}</div></div>
      <div className="leader-stock-table" role="table" aria-label="거래대금 상위와 인기검색 상위 교집합">
        <div className="leader-stock-head" role="row">
          <span role="columnheader">순위</span><span role="columnheader">종목명</span><span role="columnheader">현재가</span><span role="columnheader">전일대비</span><span role="columnheader">거래량</span><span role="columnheader">거래대금</span><span role="columnheader">고가</span><span role="columnheader">저가</span><span role="columnheader">시가총액</span><span role="columnheader">인기순위</span>
        </div>
        {data?.stocks.map((stock, index) => <LeaderRow stock={stock} rank={index + 1} onSelect={() => onSelect(stock)} key={stock.code} />)}
        {!loading && data && !data.stocks.length && <div className="leaders-empty">현재 두 순위에 동시에 포함된 종목이 없습니다.</div>}
        {loading && !data && <div className="leaders-empty">네이버 거래대금·인기검색 순위 각 50개를 대조하고 있습니다.</div>}
      </div>
    </div>
  );
}

function CalendarView({ data }: { data: DashboardData }) {
  const [category, setCategory] = useState("전체");
  const categories = ["전체", "상장", "공모", "실적", "배당", "경제", "기타"];
  const events = category === "전체" ? data.calendar : data.calendar.filter((event) => event.category === category);
  return (
    <div className="calendar-layout">
      <section className="calendar-head"><span className="eyebrow">MARKET CALENDAR · 30SEC LIVE</span><h2>다가오는 시장 일정을 날짜순으로 봅니다.</h2><p>네이버 금융·네이버페이 증권의 공모주 일정을 30초마다 갱신합니다.</p></section>
      <div className="calendar-controls"><div>{categories.map((item) => <button key={item} type="button" className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div><a href="https://finance.naver.com/sise/ipo.naver" target="_blank" rel="noreferrer">네이버 금융 원문</a></div>
      <div className="calendar-list">
        {events.length ? events.map((event) => (
          <article className="calendar-item" key={event.id}>
            <div className="calendar-date"><strong>{event.date}</strong><span>{event.day}</span></div>
            <span className={`category category-${event.category}`}>{event.category}</span>
            <div className="event-title"><a href={event.sourceUrl} target="_blank" rel="noreferrer"><strong>{event.title}</strong><small>{event.description}</small></a><span className="importance">{Array.from({ length: 3 }, (_, index) => <i className={index < event.importance ? "on" : ""} key={index} />)}</span></div>
          </article>
        )) : <div className="calendar-empty"><strong>확인된 일정이 없습니다.</strong><span>검증되지 않은 샘플 일정은 표시하지 않습니다.</span></div>}
      </div>
    </div>
  );
}

function ZoneView({ data, onSelect }: { data: DashboardData; onSelect: (stock: Stock) => void }) {
  const stocks = [...new Map(data.themes.flatMap((theme) => theme.stocks).filter((stock) => stock.zone).map((stock) => [stock.code, stock])).values()];
  return <div className="zone-layout"><section className="zone-intro"><span className="eyebrow">FEATURED STOCKS</span><h2>특징 종목을<br />조건별로 확인합니다.</h2><p>급등 초입, 상한가 근접, 눌림, 수급 반등 등 가격·거래량·이동평균·수급 조건으로 자동 분류한 관찰 목록입니다.</p></section><div className="zone-list">{data.strategies.map((zone, index) => { const candidates = stocks.filter((stock) => stock.zone?.id === zone.id); return <article className={`zone-card ${zone.color}`} key={zone.id}><span className="zone-index">0{index + 1}</span><div><h3>{zone.name}</h3><strong>{zone.subtitle}</strong><p>{zone.description}</p><div className="zone-candidates">{candidates.length ? candidates.slice(0, 5).map((stock) => <button key={stock.id} type="button" onClick={() => onSelect(stock)}><b>{stock.name}</b><Change value={stock.change} /></button>) : <span className="no-signal">현재 조건 충족 종목 없음</span>}</div></div><span className="holding">관찰 {zone.holding}</span></article>; })}</div></div>;
}

function MarketView({ data }: { data: DashboardData }) {
  const themes = data.themes.slice(0, 12);
  const stocks = themes.flatMap((theme) => theme.stocks);
  const rising = stocks.filter((stock) => stock.change > 0).length;
  const falling = stocks.filter((stock) => stock.change < 0).length;
  const turnover = themes.reduce((sum, theme) => sum + theme.turnover, 0);
  const averageChange = stocks.length ? stocks.reduce((sum, stock) => sum + stock.change, 0) / stocks.length : 0;
  return (
    <div className="market-summary">
      <section className="market-summary-head"><span className="eyebrow">MARKET SUMMARY</span><h2>시장 흐름을 숫자로 빠르게 확인합니다.</h2><p>{data.updatedAt} 기준 · 30초 자동 갱신</p></section>
      <div className="market-index-cards">{data.indices.map((index) => <article key={index.name}><span>{index.name}</span><strong>{index.value}</strong><Change value={index.change} /><small>{index.status === "OPEN" ? "장중" : "최근 종가"}</small></article>)}</div>
      <section className="breadth-panel"><div><span>상승 종목</span><strong className="rise-text">{rising}</strong></div><div><span>하락 종목</span><strong className="fall-text">{falling}</strong></div><div><span>평균 등락률</span><Change value={averageChange} /></div><div><span>상위 테마 거래대금</span><strong>{formatter.format(turnover)}억</strong></div></section>
      <section className="leaderboard"><div className="section-title"><h2>주도 테마 순위</h2><span>등락률·상승비율·거래대금 종합</span></div>{themes.map((theme) => <div className="leader-row" key={theme.id}><span>{String(theme.rank).padStart(2, "0")}</span><strong>{theme.name}</strong><div><i style={{ width: `${theme.score}%` }} /></div><span>{formatter.format(theme.turnover)}억</span><Change value={theme.change} /></div>)}</section>
    </div>
  );
}

export function MarketDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [view, setView] = useState<View>("center");
  const [selected, setSelected] = useState<Stock | null>(null);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visibleThemeCount, setVisibleThemeCount] = useState(INITIAL_THEME_COUNT);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [dark, setDark] = useState(false);
  const [openTheme, setOpenTheme] = useState<ThemeGroup | null>(null);
  const [leaderData, setLeaderData] = useState<LeaderData | null>(null);
  const [leaderLoading, setLeaderLoading] = useState(false);
  const [leaderError, setLeaderError] = useState("");
  const [analysisStock, setAnalysisStock] = useState<Stock | null>(null);
  const refresh = useCallback(async (manual = false) => { if (manual) setRefreshing(true); try { const dashboard = await marketData.getDashboard(); setData(dashboard); setSelected((current) => dashboard.themes.flatMap((theme) => theme.stocks).find((stock) => stock.id === current?.id) ?? dashboard.themes[0]?.stocks[0] ?? null); setError(null); } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "실시간 시세를 불러오지 못했습니다."); } finally { if (manual) setRefreshing(false); } }, []);
  const refreshLeaders = useCallback(async () => {
    setLeaderLoading(true);
    try {
      const response = await fetch(appPath("/api/market/leaders"), { cache: "no-store" });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "주도주 순위를 불러오지 못했습니다.");
      setLeaderData(await response.json() as LeaderData);
      setLeaderError("");
    } catch (loadError) {
      setLeaderError(loadError instanceof Error ? loadError.message : "주도주 순위를 불러오지 못했습니다.");
    } finally {
      setLeaderLoading(false);
    }
  }, []);
  useEffect(() => { queueMicrotask(() => { try { setFavorites(new Set(JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? "[]"))); const isDark = localStorage.getItem(DARK_MODE_KEY) === "true"; setDark(isDark); document.documentElement.dataset.theme = isDark ? "dark" : "light"; } catch { /* Defaults preserve access in private windows. */ } }); const initial = window.setTimeout(() => void refresh(), 0); const timer = window.setInterval(() => void refresh(), 30_000); return () => { window.clearTimeout(initial); window.clearInterval(timer); }; }, [refresh]);
  useEffect(() => {
    if (view !== "leaders") return;
    const initial = window.setTimeout(() => void refreshLeaders(), 0);
    const timer = window.setInterval(() => void refreshLeaders(), 30_000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, [refreshLeaders, view]);
  const updateDark = (next: boolean) => { setDark(next); document.documentElement.dataset.theme = next ? "dark" : "light"; try { localStorage.setItem(DARK_MODE_KEY, String(next)); } catch { /* Ignore storage errors. */ } };
  const toggleFavorite = (code: string) => setFavorites((current) => { const next = new Set(current); if (next.has(code)) next.delete(code); else next.add(code); try { localStorage.setItem(FAVORITES_KEY, JSON.stringify([...next])); } catch { /* Ignore storage errors. */ } return next; });
  const filteredThemes = useMemo(() => { if (!data || !query.trim()) return data?.themes ?? []; const q = query.trim().toLowerCase(); return data.themes.map((theme) => ({ ...theme, stocks: theme.stocks.filter((stock) => `${stock.name} ${stock.code} ${stock.theme}`.toLowerCase().includes(q)) })).filter((theme) => theme.stocks.length); }, [data, query]);
  const visibleThemes = query.trim() ? filteredThemes : filteredThemes.slice(0, visibleThemeCount); const hasMoreThemes = !query.trim() && visibleThemeCount < filteredThemes.length; const favoriteStocks = data?.themes.flatMap((theme) => theme.stocks).filter((stock, index, list) => favorites.has(stock.code) && list.findIndex((item) => item.code === stock.code) === index) ?? [];
  const selectStock = (stock: Stock) => { setSelected(stock); setView("center"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const openStockAnalysis = (stock: Stock) => { setSelected(stock); setAnalysisStock(stock); };
  const openLeaderAnalysis = (leader: LeadingStock) => {
    const previousClose = leader.price - leader.changePrice;
    setAnalysisStock({
      id: `leader:${leader.code}`,
      name: leader.name,
      code: leader.code,
      price: leader.price,
      change: leader.changeRate,
      turnover: leader.turnover,
      volume: leader.volume,
      open: previousClose,
      high: leader.high,
      low: leader.low,
      previousClose,
      strength: 0,
      theme: "주도주",
      signal: leader.changeRate >= 3 ? "strong" : leader.changeRate >= 0 ? "new" : "watch",
      summary: `거래대금 ${leader.turnoverRank}위와 인기검색 ${leader.popularityRank}위를 동시에 만족한 주도주입니다.`,
      history: [`거래량 ${formatter.format(leader.volume)}주 · 거래대금 ${formatter.format(leader.turnover)}억원`],
      updatedAt: leaderData?.updatedAt ?? "",
      sourceUrl: leader.sourceUrl,
    });
  };
  const closeAnalysis = useCallback(() => setAnalysisStock(null), []);
  if (!data || !selected) return <main className="loading-screen"><div className="brand-mark">S9</div><span>{error ?? "실시간 시장 데이터를 불러오고 있습니다"}</span>{error && <button type="button" onClick={() => void refresh(true)}>다시 시도</button>}</main>;
  const navigation: { id: View; label: string }[] = [{ id: "center", label: "테마검색" }, { id: "leaders", label: "주도주" }, { id: "calendar", label: "마켓일정" }, { id: "zones", label: "특징 종목" }, { id: "market", label: "시장종합" }];
  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => { setView("center"); void refresh(true); }} aria-label="STOCK9 새로고침"><span className="brand-mark">S9</span><span><strong>STOCK9</strong><small>THEME MARKET SIGNAL</small></span></button>
        <label className="search"><span className="sr-only">테마 또는 종목 검색</span><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setVisibleThemeCount(INITIAL_THEME_COUNT); setView("center"); }} placeholder={`${data.themeCount}개 테마, 종목명, 코드 검색`} aria-label="테마 또는 종목 검색" />{query && <button type="button" onClick={() => setQuery("")} aria-label="검색어 지우기">×</button>}</label>
        <div className="live-meta"><span className={`live-dot ${data.marketStatus !== "OPEN" ? "closed" : ""}`} /><span>{data.marketStatus === "OPEN" ? "실시간" : "장 마감"} · {data.source}</span><strong>{data.updatedAt}</strong><button className={refreshing ? "spinning" : ""} type="button" onClick={() => void refresh(true)} title="시세 새로고침" aria-label="시세 새로고침">↻</button></div>
        <button className="settings-button" type="button" onClick={() => setSettingsOpen(!settingsOpen)} aria-expanded={settingsOpen} aria-label="관심종목과 환경설정">☰</button>
        <button className="menu-button" type="button" aria-label="메뉴" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><i /><i /><i /></button>
      </header>
      <nav className={`main-nav ${menuOpen ? "open" : ""}`} aria-label="주요 메뉴">{navigation.map((item) => <button type="button" className={view === item.id ? "active" : ""} key={item.id} onClick={() => { setView(item.id); setMenuOpen(false); }}>{item.label}</button>)}</nav>
      {settingsOpen && <aside className="settings-panel"><header><strong>나의 설정</strong><button type="button" className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="설정 닫기">×</button></header><label className="switch-row"><span><b>다크 모드</b><small>이 기기에서만 적용</small></span><input type="checkbox" checked={dark} onChange={(event) => updateDark(event.target.checked)} /></label><div className="watchlist"><div><b>관심종목</b><small>{favoriteStocks.length}개</small></div>{favoriteStocks.length ? favoriteStocks.map((stock) => <button type="button" key={stock.code} onClick={() => { selectStock(stock); setSettingsOpen(false); }}><span>{stock.name}</span><Change value={stock.change} /></button>) : <p>별표를 눌러 관심종목을 추가하세요.</p>}</div></aside>}
      <section className="index-strip" aria-label="시장 지수">{data.indices.map((index) => <div key={index.name}><span>{index.name}</span><strong>{index.value}</strong><Change value={index.change} /></div>)}</section>
      <div className="content-wrap">
        {error && <div className="data-error"><strong>갱신 지연</strong><span>{error} 마지막으로 받은 데이터를 표시합니다.</span></div>}
        {view === "center" && <>
          <section className="page-heading"><div><span className="eyebrow">LIVE THEME RANKING · {data.themeCount} THEMES</span><h1>오늘의 <em>주도 테마</em>와 주도주</h1></div><p>{data.methodology}<br />30초마다 자동 갱신 · 테마명을 누르면 실제 개요 표시</p></section>
          {filteredThemes.length ? <div className="dashboard-layout"><div className="theme-board-column"><ThemeBoard themes={visibleThemes} selected={selected} favorites={favorites} onSelect={openStockAnalysis} onFavorite={toggleFavorite} onOpenTheme={setOpenTheme} />{hasMoreThemes && <button className="load-more" type="button" onClick={() => setVisibleThemeCount((count) => Math.min(count + THEME_BATCH_SIZE, filteredThemes.length))}><strong>추천 테마 더보기</strong><span>{Math.min(visibleThemeCount, filteredThemes.length)} / {data.themeCount}</span></button>}</div><StockDetail key={selected.code} stock={selected} favorite={favorites.has(selected.code)} onFavorite={() => toggleFavorite(selected.code)} onOpenAnalysis={() => setAnalysisStock(selected)} /></div> : <div className="empty-state"><strong>검색 결과가 없습니다.</strong><span>종목명, 코드 또는 테마를 다시 입력해 주세요.</span></div>}
        </>}
        {view === "leaders" && <LeaderView data={leaderData} loading={leaderLoading} error={leaderError} onRefresh={() => void refreshLeaders()} onSelect={openLeaderAnalysis} />}
        {view === "calendar" && <CalendarView data={data} />}
        {view === "zones" && <ZoneView data={data} onSelect={openStockAnalysis} />}
        {view === "market" && <MarketView data={data} />}
      </div>
      {openTheme && <ThemeDialog theme={openTheme} selected={selected} onClose={() => setOpenTheme(null)} onSelect={openStockAnalysis} />}
      {analysisStock && <StockAnalysisDialog stock={analysisStock} onClose={closeAnalysis} />}
      <footer><strong>STOCK9</strong><p>시세 출처: {data.source}. 테마 강도와 특징 종목 판정은 데이터 조건 감지값이며 추천종목 또는 매수 추천가가 아닙니다. 모든 투자의 책임은 투자자 본인에게 있습니다.</p><span>{data.marketStatus === "OPEN" ? "실시간 장중 데이터" : "최근 장 마감 데이터"}</span></footer>
    </main>
  );
}
