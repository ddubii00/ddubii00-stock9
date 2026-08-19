"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DashboardData, Stock, ThemeGroup } from "../data/types";
import { createMarketDataProvider } from "../services/market-data";

type View = "themes" | "calendar" | "zones" | "market";

const formatter = new Intl.NumberFormat("ko-KR");
const marketData = createMarketDataProvider();
const INITIAL_THEME_COUNT = 12;
const THEME_BATCH_SIZE = 12;

function Change({ value, suffix = "%" }: { value: number; suffix?: string }) {
  const state = value > 0 ? "rise" : value < 0 ? "fall" : "flat";
  return <span className={`change ${state}`}>{value > 0 ? "+" : ""}{value.toFixed(2)}{suffix}</span>;
}

function StockRow({ stock, active, onSelect }: { stock: Stock; active: boolean; onSelect: () => void }) {
  return (
    <button className={`stock-row ${active ? "active" : ""}`} onClick={onSelect} type="button">
      <span className="stock-name">
        <span className="leader-mark" aria-label={stock.isLeader ? "대장주" : undefined}>{stock.isLeader ? "1" : ""}</span>
        <span><strong>{stock.name}</strong><small>{stock.code}{stock.zone && <b className={`zone-badge ${stock.zone.id}`}>{stock.zone.label}</b>}</small></span>
      </span>
      <span className="stock-price"><strong>{stock.price ? formatter.format(stock.price) : "-"}</strong><Change value={stock.change} /></span>
      <span className="stock-turnover"><strong>{formatter.format(stock.turnover)}억</strong><small>거래대금</small></span>
      <span className="strength"><span style={{ width: `${stock.strength}%` }} /><small>{stock.strength}</small></span>
    </button>
  );
}

function ThemeBoard({ themes, selected, onSelect }: { themes: ThemeGroup[]; selected: Stock; onSelect: (stock: Stock) => void }) {
  return (
    <div className="theme-grid">
      {themes.map((theme) => (
        <section className="theme-panel" key={theme.id}>
          <header>
            <div><span className="theme-rank">{String(theme.rank).padStart(2, "0")}</span><h3>{theme.name}</h3></div>
            <div className="theme-score"><small>강도</small><strong>{theme.score.toFixed(1)}</strong><Change value={theme.change} /></div>
          </header>
          <p>{theme.insight}</p>
          <div className="stock-list">
            {theme.stocks.map((stock) => <StockRow key={stock.id} stock={stock} active={selected.id === stock.id} onSelect={() => onSelect(stock)} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function StockDetail({ stock }: { stock: Stock }) {
  return (
    <aside className="detail-panel">
      <div className="detail-heading">
        <div><span className="eyebrow">종목 핵심 정보</span><h2>{stock.name}</h2><span className="code">{stock.code} · {stock.theme}</span></div>
        <span className={`signal ${stock.zone?.id ?? stock.signal ?? "watch"}`}>{stock.zone?.label ?? (stock.signal === "strong" ? "강세" : stock.signal === "new" ? "NEW" : "관찰")}</span>
      </div>
      <div className="price-block"><strong>{stock.price ? formatter.format(stock.price) : "-"}</strong><Change value={stock.change} /></div>
      <div className="metric-grid">
        <div><span>거래대금</span><strong>{formatter.format(stock.turnover)}억</strong></div>
        <div><span>강도지수</span><strong>{stock.strength}</strong></div>
      </div>
      <div className="issue-box"><span>{stock.zone ? `${stock.zone.label} 조건 감지` : "테마 데이터"}</span><p>{stock.zone ? `${stock.zone.rationale}. ${stock.summary}` : stock.summary}</p></div>
      <div className="history">
        <div className="section-title"><h3>실시간 데이터</h3><a href={stock.sourceUrl} target="_blank" rel="noreferrer">원문 시세</a></div>
        {stock.history.map((item) => <div className="history-row" key={item}><span className="dot" />{item}</div>)}
      </div>
    </aside>
  );
}

function CalendarView({ data }: { data: DashboardData }) {
  return (
    <div className="calendar-layout">
      <section className="calendar-head"><span className="eyebrow">MARKET CALENDAR</span><h2>놓치기 쉬운 시장 일정을 먼저 봅니다.</h2><p>실적, 배당, 상장, 주요 경제지표를 중요도 순으로 모았습니다.</p></section>
      <div className="calendar-list">
        {!data.calendar.length && <div className="calendar-empty"><strong>시장 일정 데이터 연동 준비 중</strong><span>정확하지 않은 샘플 일정은 표시하지 않습니다.</span></div>}
        {data.calendar.map((event) => (
          <article className="calendar-item" key={event.id}>
            <div className="calendar-date"><strong>{event.date}</strong><span>{event.day}</span></div>
            <span className={`category category-${event.category}`}>{event.category}</span>
            <div className="event-title"><strong>{event.title}</strong><span className="importance" aria-label={`중요도 ${event.importance}`}>{Array.from({ length: 3 }, (_, i) => <i className={i < event.importance ? "on" : ""} key={i} />)}</span></div>
          </article>
        ))}
      </div>
    </div>
  );
}

function ZoneView({ data }: { data: DashboardData }) {
  const classifiedStocks = [...new Map(
    data.themes.flatMap((theme) => theme.stocks).filter((stock) => stock.zone).map((stock) => [stock.code, stock]),
  ).values()];
  return (
    <div className="zone-layout">
      <section className="zone-intro"><span className="eyebrow">LIVE STRATEGY ZONES</span><h2>테마 강도와<br />매매 구간을 함께 봅니다.</h2><p>추천 상위 테마의 주도주를 130거래일 일봉, 거래량, 이동평균선, 최근 외국인·기관 수급으로 다시 확인합니다.</p></section>
      <div className="zone-list">
        {data.strategies.map((zone, index) => {
          const candidates = classifiedStocks.filter((stock) => stock.zone?.id === zone.id);
          return (
            <article className={`zone-card ${zone.color}`} key={zone.id}>
              <span className="zone-index">0{index + 1}</span>
              <div><h3>{zone.name}</h3><strong>{zone.subtitle}</strong><p>{zone.description}</p><div className="zone-candidates">{candidates.length ? candidates.slice(0, 5).map((stock) => <span key={stock.id}><b>{stock.name}</b><Change value={stock.change} /></span>) : <span className="no-signal">현재 조건 충족 종목 없음</span>}</div></div>
              <span className="holding">관찰 {zone.holding}</span>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function MarketView({ data }: { data: DashboardData }) {
  const rankedThemes = data.themes.slice(0, 20);
  const stocks = rankedThemes.flatMap((theme) => theme.stocks).slice(0, 40);
  const bars = stocks.map((stock) => ({ value: stock.strength, rising: stock.change >= 0 }));
  const advancers = stocks.filter((stock) => stock.change > 0).length;
  return (
    <div className="market-layout">
      <section className="market-chart">
        <div className="section-title"><div><span className="eyebrow">MARKET PULSE</span><h2>구성 종목 강도</h2></div><span className="market-status">상승 {advancers}/{stocks.length}</span></div>
        <div className="bar-chart" aria-label="실시간 구성 종목 강도 막대 차트">{bars.map((bar, i) => <i className={bar.rising ? "positive" : "negative"} key={i} style={{ height: `${Math.max(5, bar.value)}%` }} />)}</div>
        <div className="chart-axis"><span>약세</span><span>{data.updatedAt}</span><span>강세</span></div>
      </section>
      <section className="leaderboard">
        <div className="section-title"><h2>테마 강도 순위</h2><span>거래대금 반영</span></div>
        {rankedThemes.map((theme) => <div className="leader-row" key={theme.id}><span>{String(theme.rank).padStart(2, "0")}</span><strong>{theme.name}</strong><div><i style={{ width: `${theme.score}%` }} /></div><Change value={theme.change} /></div>)}
      </section>
    </div>
  );
}

export function MarketDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [view, setView] = useState<View>("themes");
  const [selected, setSelected] = useState<Stock | null>(null);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visibleThemeCount, setVisibleThemeCount] = useState(INITIAL_THEME_COUNT);

  const refresh = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const dashboard = await marketData.getDashboard();
      setData(dashboard);
      setSelected((current) => dashboard.themes.flatMap((theme) => theme.stocks).find((stock) => stock.id === current?.id) ?? dashboard.themes[0].stocks[0]);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "실시간 시세를 불러오지 못했습니다.");
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const filteredThemes = useMemo(() => {
    if (!data || !query.trim()) return data?.themes ?? [];
    const q = query.trim().toLowerCase();
    return data.themes.map((theme) => ({ ...theme, stocks: theme.stocks.filter((stock) => `${stock.name} ${stock.code} ${stock.theme}`.toLowerCase().includes(q)) })).filter((theme) => theme.stocks.length);
  }, [data, query]);

  const visibleThemes = query.trim() ? filteredThemes : filteredThemes.slice(0, visibleThemeCount);
  const hasMoreThemes = !query.trim() && visibleThemeCount < filteredThemes.length;

  if (!data || !selected) return <main className="loading-screen"><div className="brand-mark">S9</div><span>{error ?? "실시간 시장 데이터를 불러오고 있습니다"}</span>{error && <button type="button" onClick={() => void refresh(true)}>다시 시도</button>}</main>;

  const navigation: { id: View; label: string }[] = [
    { id: "themes", label: "마켓중심" }, { id: "market", label: "시장종합" }, { id: "calendar", label: "마켓일정" }, { id: "zones", label: "전략존" },
  ];

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => setView("themes")} aria-label="STOCK9 홈"><span className="brand-mark">S9</span><span><strong>STOCK9</strong><small>THEME MARKET SIGNAL</small></span></button>
        <label className="search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setVisibleThemeCount(INITIAL_THEME_COUNT); setView("themes"); }} placeholder="266개 테마, 종목명, 코드 검색" aria-label="종목 검색" />{query && <button type="button" onClick={() => setQuery("")} aria-label="검색어 지우기">×</button>}</label>
        <div className="live-meta"><span className={`live-dot ${data.marketStatus !== "OPEN" ? "closed" : ""}`} /><span>{data.marketStatus === "OPEN" ? "실시간" : "장 마감"} · {data.source}</span><strong>{data.updatedAt}</strong><button className={refreshing ? "spinning" : ""} type="button" onClick={() => void refresh(true)} title="시세 새로고침" aria-label="시세 새로고침">↻</button></div>
        <button className="menu-button" type="button" aria-label="메뉴" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><i /><i /><i /></button>
      </header>

      <nav className={`main-nav ${menuOpen ? "open" : ""}`} aria-label="주요 메뉴">
        {navigation.map((item) => <button type="button" className={view === item.id ? "active" : ""} key={item.id} onClick={() => { setView(item.id); setMenuOpen(false); }}>{item.label}</button>)}
      </nav>

      <section className="index-strip" aria-label="시장 지수">
        {data.indices.map((index) => <div key={index.name}><span>{index.name}</span><strong>{index.value}</strong><Change value={index.change} /></div>)}
      </section>

      <div className="content-wrap">
        {error && <div className="data-error"><strong>갱신 지연</strong><span>{error} 마지막으로 받은 데이터를 표시합니다.</span></div>}
        {view === "themes" && <>
          <section className="page-heading"><div><span className="eyebrow">LIVE THEME RANKING · {data.themeCount} THEMES</span><h1>실시간 <em>추천 테마</em>와 주도주</h1></div><p>{data.methodology}<br />네이버 {data.themeCount}개 테마 전체 평가 · 30초마다 자동 갱신</p></section>
          {filteredThemes.length ? <div className="dashboard-layout"><div className="theme-board-column"><ThemeBoard themes={visibleThemes} selected={selected} onSelect={setSelected} />{hasMoreThemes && <button className="load-more" type="button" onClick={() => setVisibleThemeCount((count) => Math.min(count + THEME_BATCH_SIZE, filteredThemes.length))}><strong>추천 테마 더보기</strong><span>{Math.min(visibleThemeCount, filteredThemes.length)} / {data.themeCount}</span></button>}</div><StockDetail stock={selected} /></div> : <div className="empty-state"><strong>검색 결과가 없습니다.</strong><span>종목명, 코드 또는 테마를 다시 입력해 주세요.</span></div>}
        </>}
        {view === "calendar" && <CalendarView data={data} />}
        {view === "zones" && <ZoneView data={data} />}
        {view === "market" && <MarketView data={data} />}
      </div>

      <footer><strong>STOCK9</strong><p>시세 출처: {data.source}. 테마 강도와 존 판정은 데이터 조건 감지값이며 추천종목 또는 매수 추천가가 아닙니다. 모든 투자의 책임은 투자자 본인에게 있습니다.</p><span>{data.marketStatus === "OPEN" ? "실시간 장중 데이터" : "최근 장 마감 데이터"}</span></footer>
    </main>
  );
}
