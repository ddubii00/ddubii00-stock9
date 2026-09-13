# STOCK9 테마 시장 대시보드

티마 앱의 정보 구조를 참고해 만든 독립형 Next.js 웹앱입니다. ChatGPT 로그인이나 OpenAI 연동 없이 실행되며, GitHub에서 Vercel로 바로 배포할 수 있습니다.

현재 국내 종목과 지수 시세는 서버의 `/api/market` 경로에서 네이버페이 증권 데이터를 조회하며 30초마다 갱신됩니다. 테마 순위는 구성 종목의 평균 등락률, 상승 종목 비율, 누적 거래대금을 조합해 자동 산출합니다.

## 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`을 엽니다.

## Vercel 배포

1. Vercel에서 `ddubii00/ddubii00-stock9` 저장소를 가져옵니다.
2. Framework Preset은 `Next.js`를 선택합니다.
3. 기본 실시간 데이터 연동은 환경변수 없이 동작합니다.
4. 별도의 유료·공식 데이터 API로 교체할 때만 Vercel 환경변수에 `NEXT_PUBLIC_MARKET_API_URL`을 추가합니다.

## `/stock9-7` 하위 경로 배포

일반 프로덕션 서버에서는 기본적으로 `/stock9-7`을 base path로 사용하고, Vercel과 로컬 개발에서는 루트 경로를 사용합니다. 다른 하위 경로가 필요하면 빌드할 때 `NEXT_PUBLIC_BASE_PATH`를 지정합니다.

```bash
NEXT_PUBLIC_BASE_PATH=/stock9-7 npm run build
```

## 데이터 구조

기본 제공자는 내부 `/api/market` 경로를 사용합니다. 로컬의 `.env.local` 또는 Vercel 환경변수에 별도 API 기본 주소를 지정하면 `ApiMarketDataProvider`가 자동으로 선택됩니다.

```bash
NEXT_PUBLIC_MARKET_API_URL=https://api.example.com/v1
```

필요한 API 응답 형식은 `app/data/types.ts`의 `DashboardData`와 `Stock` 타입을 기준으로 합니다.

- `GET /dashboard`: 지수, 테마, 종목, 일정, 전략존 데이터
- `GET /stocks/search?q=검색어`: 검색된 종목 배열

연결 로직은 `app/services/market-data.ts`, 샘플 데이터는 `app/data/mock-market.ts`, 화면은 `app/components/MarketDashboard.tsx`에 있습니다.

테마 구성 종목은 `app/data/theme-universe.ts`에서 관리합니다. 시세 조회와 테마 강도 계산은 `app/api/market/route.ts`에 있습니다.

표시되는 시세는 정보 제공처의 전송 상태와 장 운영 상태에 따라 달라질 수 있습니다. 테마 강도는 STOCK9 계산값이며 투자 추천 정보가 아닙니다.
