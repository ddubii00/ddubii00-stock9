import type { DashboardData, MarketDataProvider, Stock } from "../data/types";
import { appPath } from "./app-path";

class LiveMarketDataProvider implements MarketDataProvider {
  constructor(private readonly baseUrl = "") {}

  async getDashboard(): Promise<DashboardData> {
    const response = await fetch(appPath(`${this.baseUrl}/api/market`), { cache: "no-store" });
    if (!response.ok) {
      const body = await response.json().catch(() => null) as { error?: string } | null;
      throw new Error(body?.error ?? "실시간 시장 데이터를 불러오지 못했습니다.");
    }
    return response.json() as Promise<DashboardData>;
  }

  async searchStocks(query: string): Promise<Stock[]> {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    const dashboard = await this.getDashboard();
    return dashboard.themes
      .flatMap((theme) => theme.stocks)
      .filter((stock) => `${stock.name} ${stock.code} ${stock.theme}`.toLowerCase().includes(normalized));
  }
}

class ApiMarketDataProvider implements MarketDataProvider {
  constructor(private readonly baseUrl: string) {}

  async getDashboard(): Promise<DashboardData> {
    const response = await fetch(`${this.baseUrl}/dashboard`);
    if (!response.ok) throw new Error("시장 데이터를 불러오지 못했습니다.");
    return response.json() as Promise<DashboardData>;
  }

  async searchStocks(query: string): Promise<Stock[]> {
    const response = await fetch(`${this.baseUrl}/stocks/search?q=${encodeURIComponent(query)}`);
    if (!response.ok) throw new Error("종목 검색에 실패했습니다.");
    return response.json() as Promise<Stock[]>;
  }
}

export function createMarketDataProvider(): MarketDataProvider {
  const apiUrl = process.env.NEXT_PUBLIC_MARKET_API_URL;
  return apiUrl ? new ApiMarketDataProvider(apiUrl) : new LiveMarketDataProvider();
}
