import { mockDashboardData } from "../data/mock-market";
import type { DashboardData, MarketDataProvider, Stock } from "../data/types";

class MockMarketDataProvider implements MarketDataProvider {
  async getDashboard(): Promise<DashboardData> {
    return structuredClone(mockDashboardData);
  }

  async searchStocks(query: string): Promise<Stock[]> {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    return mockDashboardData.themes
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
  return apiUrl ? new ApiMarketDataProvider(apiUrl) : new MockMarketDataProvider();
}
