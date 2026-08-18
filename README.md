# STOCK9 테마 시장 대시보드

티마 앱의 정보 구조를 참고해 만든 독립형 Next.js 웹앱입니다. ChatGPT 로그인이나 OpenAI 연동 없이 실행되며, GitHub에서 Vercel로 바로 배포할 수 있습니다.

현재 화면에는 샘플 데이터가 표시됩니다. 실제 데이터 API를 연결할 수 있도록 화면과 데이터 제공자를 분리했습니다.

## 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`을 엽니다.

## Vercel 배포

1. Vercel에서 `ddubii00/ddubii00-stock9` 저장소를 가져옵니다.
2. Framework Preset은 `Next.js`를 선택합니다.
3. 실제 API가 아직 없다면 환경변수 없이 배포합니다.
4. 실제 API를 붙일 때 Vercel 환경변수에 `NEXT_PUBLIC_MARKET_API_URL`을 추가합니다.

## 실제 API 연결

로컬의 `.env.local` 또는 Vercel 환경변수에 API 기본 주소를 지정하면 `ApiMarketDataProvider`가 자동으로 선택됩니다.

```bash
NEXT_PUBLIC_MARKET_API_URL=https://api.example.com/v1
```

필요한 API 응답 형식은 `app/data/types.ts`의 `DashboardData`와 `Stock` 타입을 기준으로 합니다.

- `GET /dashboard`: 지수, 테마, 종목, 일정, 전략존 데이터
- `GET /stocks/search?q=검색어`: 검색된 종목 배열

연결 로직은 `app/services/market-data.ts`, 샘플 데이터는 `app/data/mock-market.ts`, 화면은 `app/components/MarketDashboard.tsx`에 있습니다.

화면에 표시된 종목과 가격은 기능 확인용 샘플이며 투자 추천 정보가 아닙니다.
