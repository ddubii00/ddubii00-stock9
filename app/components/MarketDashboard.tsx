"use client";

import { useEffect, useMemo, useState } from "react";
import type { DashboardData, Stock, ThemeGroup } from "../data/types";
import { createMarketDataProvider } from "../services/market-data";

type View = "themes" | "calendar" | "zones" | "market";

const formatter = new Intl.NumberFormat("ko-KR");
const marketData = createMarketDataProvider();

function Change({ value, suffix = "%" }: { value: number; suffix?: string }) {
  const state = value > 0 ? "rise" : value < 0 ? "fall" : "flat";
  return <span className={`change ${state}`}>{value > 0 ? "+" : ""}{value.toFixed(2)}{suffix}</span>;
}

function StockRow({ stock, active, onSelect }: { stock: Stock; active: boolean; onSelect: () => void }) {
  return (
    <button className={`stock-row ${active ? "active" : ""}`} onClick={onSelect} type="button">
      <span className="stock-name">
        <span className="leader-mark" aria-label={stock.isLeader ? "대장주" : undefined}>{stock.isLeader ? "1" : ""}</span>
        <span><strong>{stock.name}</strong><small>{stock.code}</small></span>
      </span>
      <span className="stock-price"><strong>{formatter.format(stock.price)}</strong><Change value={stock.change} /></span>
      <span className="stock-turnover"><strong>{formatter.format(stock.turnover)}억</strong><small>거래대금</small></span>
      <span className="strength"><span style={{ width: `${stock.strength}%` }} /><small>{stock.strength}</small></span>
    </button>
  );
}

function ThemeBoard({ themes, selected, onSelect }: { themes: ThemeGroup[]; selected: Stock; onSelect: (stock: Stock) => void }) {
  return (
    <div className="theme-grid">
      {themes.map((theme, themeIndex) => (
        <section className="theme-panel" key={theme.id}>
          <header>
            <div><span className="theme-rank">0{themeIndex + 1}</span><h3>{theme.name}</h3></div>
            <div className="theme-score"><strong>{theme.score.toFixed(2)}</strong><Change value={theme.change} /></div>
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
        <span className={`signal ${stock.signal ?? "watch"}`}>{stock.signal === "strong" ? "강세" : stock.signal === "new" ? "NEW" : "관찰"}</span>
      </div>
      <div className="price-block"><strong>{formatter.format(stock.price)}</strong><Change value={stock.change} /></div>
      <div className="metric-grid">
        <div><span>거래대금</span><strong>{formatter.format(stock.turnover)}억</strong></div>
        <div><span>체결강도</span><strong>{stock.strength}</strong></div>
      </div>
      <div className="issue-box"><span>테마 이슈</span><p>{stock.summary}</p></div>
      <div className="history">
        <div className="section-title"><h3>종목 히스토리</h3><span>최근 이슈</span></div>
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
  return (
    <div className="zone-layout">
      <section className="zone-intro"><span className="eyebrow">STRATEGY ZONES</span><h2>매매법이 아니라<br />관찰 기준을 정리합니다.</h2><p>가격만 보지 않고 거래대금, 체결 강도, 주도 테마 여부를 함께 확인하는 화면입니다.</p></section>
      <div className="zone-list">
        {data.strategies.map((zone, index) => (
          <article className={`zone-card ${zone.color}`} key={zone.id}>
            <span className="zone-index">0{index + 1}</span><div><h3>{zone.name}</h3><strong>{zone.subtitle}</strong><p>{zone.description}</p></div><span className="holding">관찰 {zone.holding}</span>
          </article>
        ))}
      </div>
    </div>
  );
}

function MarketView({ data }: { data: DashboardData }) {
  const bars = [42, 59, 38, 74, 66, 91, 71, 84, 57, 76, 88, 68];
  return (
    <div className="market-layout">
      <section className="market-chart">
        <div className="section-title"><div><span className="eyebrow">MARKET PULSE</span><h2>시장 체온</h2></div><span className="market-status">매수 우위 64</span></div>
        <div className="bar-chart" aria-label="시장 강도 막대 차트">{bars.map((bar, i) => <i key={i} style={{ height: `${bar}%` }} />)}</div>
        <div className="chart-axis"><span>09:00</span><span>12:00</span><span>15:30</span></div>
      </section>
      <section className="leaderboard">
        <div className="section-title"><h2>테마 강도 순위</h2><span>거래대금 반영</span></div>
        {data.themes.map((theme, i) => <div className="leader-row" key={theme.id}><span>0{i + 1}</span><strong>{theme.name}</strong><div><i style={{ width: `${Math.min(100, theme.score * 6)}%` }} /></div><Change value={theme.change} /></div>)}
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

  useEffect(() => {
    marketData.getDashboard().then((dashboard) => {
      setData(dashboard);
      setSelected(dashboard.themes[0].stocks[0]);
    });
  }, []);

  const filteredThemes = useMemo(() => {
    if (!data || !query.trim()) return data?.themes ?? [];
    const q = query.trim().toLowerCase();
    return data.themes.map((theme) => ({ ...theme, stocks: theme.stocks.filter((stock) => `${stock.name} ${stock.code} ${stock.theme}`.toLowerCase().includes(q)) })).filter((theme) => theme.stocks.length);
  }, [data, query]);

  if (!data || !selected) return <main className="loading-screen"><div className="brand-mark">S9</div><span>시장 데이터를 정리하고 있습니다</span></main>;

  const navigation: { id: View; label: string }[] = [
    { id: "themes", label: "마켓중심" }, { id: "market", label: "시장종합" }, { id: "calendar", label: "마켓일정" }, { id: "zones", label: "전략존" },
  ];

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => setView("themes")} aria-label="STOCK9 홈"><span className="brand-mark">S9</span><span><strong>STOCK9</strong><small>THEME MARKET SIGNAL</small></span></button>
        <label className="search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setView("themes"); }} placeholder="종목명, 코드, 테마 검색" aria-label="종목 검색" />{query && <button type="button" onClick={() => setQuery("")} aria-label="검색어 지우기">×</button>}</label>
        <div className="live-meta"><span className="live-dot" />샘플 데이터 <strong>{data.updatedAt}</strong></div>
        <button className="menu-button" type="button" aria-label="메뉴" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><i /><i /><i /></button>
      </header>

      <nav className={`main-nav ${menuOpen ? "open" : ""}`} aria-label="주요 메뉴">
        {navigation.map((item) => <button type="button" className={view === item.id ? "active" : ""} key={item.id} onClick={() => { setView(item.id); setMenuOpen(false); }}>{item.label}</button>)}
      </nav>

      <section className="index-strip" aria-label="시장 지수">
        {data.indices.map((index) => <div key={index.name}><span>{index.name}</span><strong>{index.value}</strong><Change value={index.change} /></div>)}
      </section>

      <div className="content-wrap">
        {view === "themes" && <>
          <section className="page-heading"><div><span className="eyebrow">TODAY&apos;S LEADERS</span><h1>오늘의 <em>주도테마</em>와 주도주</h1></div><p>거래대금과 상승 강도를 기준으로<br />시장을 빠르게 훑어봅니다.</p></section>
          {filteredThemes.length ? <div className="dashboard-layout"><ThemeBoard themes={filteredThemes} selected={selected} onSelect={setSelected} /><StockDetail stock={selected} /></div> : <div className="empty-state"><strong>검색 결과가 없습니다.</strong><span>종목명, 코드 또는 테마를 다시 입력해 주세요.</span></div>}
        </>}
        {view === "calendar" && <CalendarView data={data} />}
        {view === "zones" && <ZoneView data={data} />}
        {view === "market" && <MarketView data={data} />}
      </div>

      <footer><strong>STOCK9</strong><p>화면의 종목과 참고값은 샘플이며 추천종목 또는 매수 추천가가 아닙니다. 모든 투자의 책임은 투자자 본인에게 있습니다.</p><span>데이터 제공자 교체 가능 구조</span></footer>
    </main>
  );
}
