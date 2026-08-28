export interface MarketIndex {
  name: string;
  value: string;
  change: number;
  status: string;
  updatedAt: string;
}

export interface Stock {
  id: string;
  name: string;
  code: string;
  price: number;
  change: number;
  turnover: number;
  volume: number;
  open: number;
  high: number;
  low: number;
  previousClose: number;
  strength: number;
  theme: string;
  isLeader?: boolean;
  signal?: "new" | "watch" | "strong";
  summary: string;
  history: string[];
  updatedAt: string;
  sourceUrl: string;
  limitUpTime?: string;
  zone?: {
    id: "fzone" | "sfzone" | "gold" | "swing38";
    label: "특징 종목" | "SF존" | "골드존" | "38스윙";
    rationale: string;
  };
}

export interface StockChartPoint {
  date: string;
  close: number;
  open: number;
  high: number;
  low: number;
  volume: number;
}

export interface StockDetailData {
  code: string;
  name: string;
  market: string;
  sectorName: string;
  marketCap: number;
  marketCapText: string;
  high52Week: number;
  low52Week: number;
  chart: StockChartPoint[];
  benchmark: string;
  sectorBenchmark: {
    code: string;
    name: string;
    source: string;
  };
  performance: {
    period: "1D" | "1W" | "1M" | "3M" | "6M" | "12M";
    stockReturn: number;
    marketReturn: number;
    sectorReturn: number;
    vsMarket: number;
    vsSector: number;
  }[];
  relativeChart: {
    dates: string[];
    stock: number[];
    market: number[];
    sector: number[];
  };
  sourceUrl: string;
  analysisSourceUrl: string;
}

export interface MinuteChartData {
  code: string;
  interval: 1 | 3 | 5 | 15 | 30 | 60;
  chart: StockChartPoint[];
  updatedAt: string;
  sourceUrl: string;
}

export interface ThemeGroup {
  id: string;
  rank: number;
  name: string;
  score: number;
  change: number;
  turnover: number;
  advancers: number;
  insight: string;
  stocks: Stock[];
}

export interface CalendarEvent {
  id: string;
  date: string;
  day: string;
  category: "실적" | "배당" | "상장" | "공모" | "경제" | "기타";
  title: string;
  description: string;
  importance: 1 | 2 | 3;
  sourceUrl: string;
}

export interface ThemeDetailData {
  code: string;
  name: string;
  overview: string;
  totalTurnover: number;
  sourceUrl: string;
}

export interface LeadingStock {
  code: string;
  name: string;
  turnoverRank: number;
  popularityRank: number;
  price: number;
  changePrice: number;
  changeRate: number;
  volume: number;
  turnover: number;
  high: number;
  low: number;
  marketCap: number;
  sourceUrl: string;
}

export interface LeaderData {
  updatedAt: string;
  turnoverTopCount: number;
  popularityTopCount: number;
  intersectionCount: number;
  stocks: LeadingStock[];
  turnoverTopSourceUrl: string;
  popularitySourceUrl: string;
}

export interface StrategyZone {
  id: string;
  name: string;
  subtitle: string;
  holding: string;
  description: string;
  color: "pink" | "teal" | "gold";
}

export interface DashboardData {
  updatedAt: string;
  source: string;
  themeCount: number;
  marketStatus: "OPEN" | "CLOSE" | "PREOPEN" | "UNKNOWN";
  methodology: string;
  indices: MarketIndex[];
  themes: ThemeGroup[];
  calendar: CalendarEvent[];
  strategies: StrategyZone[];
}

export interface MarketDataProvider {
  getDashboard(): Promise<DashboardData>;
  searchStocks(query: string): Promise<Stock[]>;
}
