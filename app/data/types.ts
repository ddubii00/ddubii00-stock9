export interface MarketIndex {
  name: string;
  value: string;
  change: number;
}

export interface Stock {
  id: string;
  name: string;
  code: string;
  price: number;
  change: number;
  turnover: number;
  strength: number;
  theme: string;
  isLeader?: boolean;
  signal?: "new" | "watch" | "strong";
  summary: string;
  history: string[];
}

export interface ThemeGroup {
  id: string;
  name: string;
  score: number;
  change: number;
  insight: string;
  stocks: Stock[];
}

export interface CalendarEvent {
  id: string;
  date: string;
  day: string;
  category: "실적" | "배당" | "상장" | "경제" | "기타";
  title: string;
  importance: 1 | 2 | 3;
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
  indices: MarketIndex[];
  themes: ThemeGroup[];
  calendar: CalendarEvent[];
  strategies: StrategyZone[];
}

export interface MarketDataProvider {
  getDashboard(): Promise<DashboardData>;
  searchStocks(query: string): Promise<Stock[]>;
}
