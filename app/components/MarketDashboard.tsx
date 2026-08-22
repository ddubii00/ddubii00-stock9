"use client";
/* eslint-disable jsx-a11y/label-has-associated-control */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DashboardData, LeaderData, LeadingStock, Stock, StockChartPoint, StockDetailData, ThemeDetailData, ThemeGroup } from "../data/types";
import { createMarketDataProvider } from "../services/market-data";

type View = "center" | "leaders" | "calendar" | "zones" | "market";
type DetailTab = "info" | "chart" | "orderbook" | "memo";
type ThemeSort = "change" | "turnover";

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
    void fetch(`/api/market/theme?code=${theme.id}`, { cache: "no-store" })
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

function StockDetail({ stock, favorite, onFavorite }: { stock: Stock; favorite: boolean; onFavorite: () => void }) {
  const [tab, setTab] = useState<DetailTab>("info");
  const [detail, setDetail] = useState<StockDetailData | null>(null);
  const [detailError, setDetailError] = useState("");
  const [memo, setMemo] = useState("");
  useEffect(() => {
    queueMicrotask(() => { try { setMemo(JSON.parse(localStorage.getItem(MEMO_KEY) ?? "{}")[stock.code] ?? ""); } catch { setMemo(""); } });
    void fetch(`/api/market/stock?code=${stock.code}`, { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? "상세 시세를 불러오지 못했습니다.");
      return response.json() as Promise<StockDetailData>;
    }).then(setDetail).catch((error: Error) => setDetailError(error.message));
  }, [stock.code]);
  const saveMemo = (value: string) => { setMemo(value); try { const memos = JSON.parse(localStorage.getItem(MEMO_KEY) ?? "{}"); localStorage.setItem(MEMO_KEY, JSON.stringify({ ...memos, [stock.code]: value })); } catch { /* Storage can be unavailable in privacy modes. */ } };
  const tabs: { id: DetailTab; label: string }[] = [{ id: "info", label: "정보" }, { id: "chart", label: "차트" }, { id: "orderbook", label: "호가" }, { id: "memo", label: "메모" }];
  return <aside className="detail-panel"><div className="detail-heading"><div><span className="eyebrow">STOCK DETAIL</span><h2>{stock.name}</h2><span className="code">{stock.code} · {stock.theme}</span></div><div className="detail-actions"><button className={`favorite-button ${favorite ? "on" : ""}`} type="button" onClick={onFavorite} aria-label="관심종목 설정">{favorite ? "★" : "☆"}</button><span className={`signal ${stock.zone?.id ?? stock.signal ?? "watch"}`}>{stock.zone?.label ?? (stock.signal === "strong" ? "강세" : stock.signal === "new" ? "NEW" : "관찰")}</span></div></div><div className="price-block"><strong>{stock.price ? formatter.format(stock.price) : "-"}</strong><Change value={stock.change} /></div><div className="detail-tabs">{tabs.map((item) => <button key={item.id} type="button" onClick={() => setTab(item.id)} className={tab === item.id ? "active" : ""}>{item.label}</button>)}</div>{tab === "info" && <div className="detail-content"><div className="metric-grid"><div><span>거래대금</span><strong>{formatter.format(stock.turnover)}억</strong></div><div><span>시가총액</span><strong>{detail?.marketCapText ?? "불러오는 중"}</strong></div><div><span>52주 고가</span><strong>{detail?.high52Week ? formatter.format(detail.high52Week) : "-"}</strong></div><div><span>52주 저가</span><strong>{detail?.low52Week ? formatter.format(detail.low52Week) : "-"}</strong></div></div><div className="issue-box"><span>{stock.zone ? `${stock.zone.label} 조건 감지` : "테마 내 시세 정보"}</span><p>{stock.zone ? `${stock.zone.rationale}. ${stock.summary}` : stock.summary}</p></div><div className="history"><div className="section-title"><h3>당일 시세</h3><a href={stock.sourceUrl} target="_blank" rel="noreferrer">네이버 원문</a></div>{stock.history.map((item) => <div className="history-row" key={item}><span className="dot" />{item}</div>)}</div></div>}{tab === "chart" && <div className="detail-content"><div className="section-title"><h3>최근 60거래일 일봉</h3><span>종가 기준</span></div>{detail ? <Sparkline points={detail.chart} /> : <div className="chart-placeholder">{detailError || "일봉 데이터를 불러오는 중입니다."}</div>}<a className="source-link" href={detail?.sourceUrl ?? stock.sourceUrl} target="_blank" rel="noreferrer">원문 차트 보기</a></div>}{tab === "orderbook" && <div className="detail-content unavailable"><strong>통합 호가 데이터 준비</strong><p>현재 연결한 공개 시세 데이터에는 실시간 통합 호가가 포함되지 않습니다. 별도 공식 호가 데이터 API가 연결되면 이 탭에 실시간 매수·매도 잔량을 표시합니다.</p><a href={stock.sourceUrl} target="_blank" rel="noreferrer">원문 시세에서 확인</a></div>}{tab === "memo" && <div className="detail-content memo-box"><label htmlFor={`memo-${stock.code}`}>나만의 메모</label><textarea id={`memo-${stock.code}`} value={memo} onChange={(event) => saveMemo(event.target.value)} placeholder="매매 계획과 확인할 이슈를 기록하세요." /><small>이 기기 브라우저에만 저장됩니다.</small></div>}</aside>;
}

function LeaderRow({ stock }: { stock: LeadingStock }) {
  return (
    <a className="leader-stock-row" href={stock.sourceUrl} target="_blank" rel="noreferrer" role="row">
      <span className="leader-rank" role="cell">{stock.turnoverRank}</span>
      <span className="leader-stock-name" role="cell"><strong>{stock.name}</strong><small>{stock.code}</small></span>
      <strong role="cell">{formatter.format(stock.price)}</strong>
      <span className={stock.changeRate > 0 ? "rise-text" : stock.changeRate < 0 ? "fall-text" : ""} role="cell"><b>{stock.changePrice > 0 ? "+" : ""}{formatter.format(stock.changePrice)}</b><small>({stock.changeRate > 0 ? "+" : ""}{stock.changeRate.toFixed(2)}%)</small></span>
      <span role="cell">{formatter.format(stock.volume)}주</span>
      <strong role="cell">{formatter.format(stock.turnover)}억</strong>
      <span role="cell">{formatter.format(stock.high)}</span>
      <span role="cell">{formatter.format(stock.low)}</span>
      <span role="cell">{formatMarketCap(stock.marketCap)}</span>
      <span className="popularity-rank" role="cell">인기 {stock.popularityRank}위</span>
    </a>
  );
}

function LeaderView({ data, loading, error, onRefresh }: { data: LeaderData | null; loading: boolean; error: string; onRefresh: () => void }) {
  return (
    <div className="leaders-layout">
      <section className="leaders-head">
        <div><span className="eyebrow">TURNOVER TOP 100 ∩ POPULAR TOP 100</span><h2>거래가 몰리고 관심도 높은 주도주</h2><p>네이버 거래대금 상위 100개와 인기 종목 100개를 동시에 만족하는 종목만 표시합니다.</p></div>
        <div className="leaders-meta"><strong>{data ? `${data.intersectionCount}종목` : "집계 중"}</strong><span>{data?.updatedAt ?? "실시간 순위 확인 중"}</span><button type="button" onClick={onRefresh} disabled={loading}>{loading ? "갱신 중" : "새로고침"}</button></div>
      </section>
      {error && <div className="data-error"><strong>갱신 지연</strong><span>{error}</span></div>}
      <div className="leaders-source"><span>교집합은 거래대금 순위대로 정렬 · 30초 자동 갱신</span><div>{data && <><a href={data.priceTopSourceUrl} target="_blank" rel="noreferrer">거래대금 상위 원문</a><a href={data.popularitySourceUrl} target="_blank" rel="noreferrer">인기 종목 원문</a></>}</div></div>
      <div className="leader-stock-table" role="table" aria-label="거래대금 상위와 인기 종목 교집합">
        <div className="leader-stock-head" role="row">
          <span role="columnheader">순위</span><span role="columnheader">종목명</span><span role="columnheader">현재가</span><span role="columnheader">전일대비</span><span role="columnheader">거래량</span><span role="columnheader">거래대금</span><span role="columnheader">고가</span><span role="columnheader">저가</span><span role="columnheader">시가총액</span><span role="columnheader">인기순위</span>
        </div>
        {data?.stocks.map((stock) => <LeaderRow stock={stock} key={stock.code} />)}
        {!loading && data && !data.stocks.length && <div className="leaders-empty">현재 두 순위에 동시에 포함된 종목이 없습니다.</div>}
        {loading && !data && <div className="leaders-empty">네이버 실시간 순위 200개를 대조하고 있습니다.</div>}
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
  const refresh = useCallback(async (manual = false) => { if (manual) setRefreshing(true); try { const dashboard = await marketData.getDashboard(); setData(dashboard); setSelected((current) => dashboard.themes.flatMap((theme) => theme.stocks).find((stock) => stock.id === current?.id) ?? dashboard.themes[0]?.stocks[0] ?? null); setError(null); } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "실시간 시세를 불러오지 못했습니다."); } finally { if (manual) setRefreshing(false); } }, []);
  const refreshLeaders = useCallback(async () => {
    setLeaderLoading(true);
    try {
      const response = await fetch("/api/market/leaders", { cache: "no-store" });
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
          {filteredThemes.length ? <div className="dashboard-layout"><div className="theme-board-column"><ThemeBoard themes={visibleThemes} selected={selected} favorites={favorites} onSelect={setSelected} onFavorite={toggleFavorite} onOpenTheme={setOpenTheme} />{hasMoreThemes && <button className="load-more" type="button" onClick={() => setVisibleThemeCount((count) => Math.min(count + THEME_BATCH_SIZE, filteredThemes.length))}><strong>추천 테마 더보기</strong><span>{Math.min(visibleThemeCount, filteredThemes.length)} / {data.themeCount}</span></button>}</div><StockDetail key={selected.code} stock={selected} favorite={favorites.has(selected.code)} onFavorite={() => toggleFavorite(selected.code)} /></div> : <div className="empty-state"><strong>검색 결과가 없습니다.</strong><span>종목명, 코드 또는 테마를 다시 입력해 주세요.</span></div>}
        </>}
        {view === "leaders" && <LeaderView data={leaderData} loading={leaderLoading} error={leaderError} onRefresh={() => void refreshLeaders()} />}
        {view === "calendar" && <CalendarView data={data} />}
        {view === "zones" && <ZoneView data={data} onSelect={selectStock} />}
        {view === "market" && <MarketView data={data} />}
      </div>
      {openTheme && <ThemeDialog theme={openTheme} selected={selected} onClose={() => setOpenTheme(null)} onSelect={setSelected} />}
      <footer><strong>STOCK9</strong><p>시세 출처: {data.source}. 테마 강도와 특징 종목 판정은 데이터 조건 감지값이며 추천종목 또는 매수 추천가가 아닙니다. 모든 투자의 책임은 투자자 본인에게 있습니다.</p><span>{data.marketStatus === "OPEN" ? "실시간 장중 데이터" : "최근 장 마감 데이터"}</span></footer>
    </main>
  );
}
