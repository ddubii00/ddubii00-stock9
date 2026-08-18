import type { DashboardData } from "./types";

export const mockDashboardData: DashboardData = {
  updatedAt: "08.19 15:30",
  indices: [
    { name: "KOSPI", value: "2,718.42", change: 0.84 },
    { name: "KOSDAQ", value: "782.31", change: -0.27 },
    { name: "USD/KRW", value: "1,366.20", change: 0.12 },
    { name: "NXT", value: "1,021.64", change: 1.18 },
  ],
  themes: [
    {
      id: "semiconductor", name: "반도체 장비", score: 15.26, change: 7.84,
      insight: "HBM 투자 확대와 장비 수주 기대감이 동시에 반영되는 흐름",
      stocks: [
        { id: "soulbrain", name: "솔브레인", code: "357780", price: 238500, change: 12.42, turnover: 1864, strength: 87, theme: "반도체 장비", isLeader: true, signal: "strong", summary: "반도체 공정 소재 공급과 신규 라인 증설 기대가 부각되고 있습니다.", history: ["08.19 반도체 소재 수요 회복 기대", "08.13 기관 4거래일 연속 순매수", "08.07 신규 생산라인 가동 공시"] },
        { id: "hpsp", name: "HPSP", code: "403870", price: 32750, change: 8.62, turnover: 1421, strength: 78, theme: "반도체 장비", signal: "new", summary: "고압 수소 어닐링 장비 수요가 시장의 관심을 받고 있습니다.", history: ["08.19 거래대금 전일 대비 186%", "08.14 외국인 순매수 전환", "08.05 장비 공급계약 체결"] },
        { id: "hanmi", name: "한미반도체", code: "042700", price: 124800, change: 6.14, turnover: 3902, strength: 71, theme: "반도체 장비", signal: "watch", summary: "HBM용 TC본더 관련 기대가 이어지고 있습니다.", history: ["08.18 HBM 장비 테마 강세", "08.11 프로그램 순매수 유입", "07.31 수주 잔고 증가"] },
      ],
    },
    {
      id: "robot", name: "로봇·자동화", score: 13.21, change: 6.31,
      insight: "대기업 협업과 물류 자동화 투자 확대 뉴스에 순환매 유입",
      stocks: [
        { id: "rainbow", name: "레인보우로보틱스", code: "277810", price: 184300, change: 9.84, turnover: 2248, strength: 82, theme: "로봇·자동화", isLeader: true, signal: "strong", summary: "휴머노이드 로봇 상용화 기대와 대기업 협업 이슈가 이어집니다.", history: ["08.19 로봇 테마 거래대금 1위", "08.12 기술 협력 기대 보도", "08.01 외국인 보유비중 증가"] },
        { id: "robotis", name: "로보티즈", code: "108490", price: 35950, change: 7.17, turnover: 711, strength: 69, theme: "로봇·자동화", signal: "new", summary: "서비스 로봇 플랫폼 확대 기대가 반영되고 있습니다.", history: ["08.19 장중 신고가 근접", "08.08 로봇 플랫폼 공개", "07.29 개인 순매수 확대"] },
        { id: "doosan", name: "두산로보틱스", code: "454910", price: 68100, change: 4.93, turnover: 1358, strength: 62, theme: "로봇·자동화", summary: "협동로봇 해외 매출 성장 가능성이 주목받고 있습니다.", history: ["08.18 거래량 증가", "08.06 북미 판매망 확대", "07.30 공매도 잔고 감소"] },
      ],
    },
    {
      id: "bio", name: "바이오 플랫폼", score: 12.44, change: 5.18,
      insight: "기술이전과 임상 일정이 겹치며 개별 종목 중심의 강세",
      stocks: [
        { id: "altes", name: "알테오젠", code: "196170", price: 436000, change: 10.26, turnover: 3144, strength: 90, theme: "바이오 플랫폼", isLeader: true, signal: "strong", summary: "피하주사 제형 플랫폼의 글로벌 계약 기대가 반영되고 있습니다.", history: ["08.19 바이오 거래대금 상위", "08.12 기술수출 기대감", "08.02 기관 수급 개선"] },
        { id: "liga", name: "리가켐바이오", code: "141080", price: 112400, change: 6.73, turnover: 968, strength: 73, theme: "바이오 플랫폼", signal: "watch", summary: "ADC 플랫폼의 추가 기술이전 가능성이 부각되고 있습니다.", history: ["08.19 외국인 순매수", "08.09 파이프라인 업데이트", "07.26 연구개발비 확대"] },
        { id: "pep", name: "펩트론", code: "087010", price: 72100, change: 4.12, turnover: 604, strength: 58, theme: "바이오 플랫폼", summary: "장기지속형 약물 전달 기술의 사업화 기대가 이어집니다.", history: ["08.18 거래량 94% 증가", "08.04 임상 일정 안내", "07.22 특허 등록"] },
      ],
    },
    {
      id: "energy", name: "전력기기", score: 11.78, change: 4.64,
      insight: "북미 전력망 투자와 데이터센터 전력 수요 증가 기대",
      stocks: [
        { id: "hdhe", name: "HD현대일렉트릭", code: "267260", price: 382000, change: 7.06, turnover: 2784, strength: 79, theme: "전력기기", isLeader: true, signal: "strong", summary: "북미 변압기 공급 부족과 수주 잔고 증가가 핵심입니다.", history: ["08.19 전력기기 테마 강세", "08.10 북미 수주 확대", "07.25 분기 실적 상향"] },
        { id: "hyosung", name: "효성중공업", code: "298040", price: 451500, change: 5.31, turnover: 1102, strength: 68, theme: "전력기기", signal: "watch", summary: "초고압 변압기 수출 확대 기대가 반영되고 있습니다.", history: ["08.19 기관 순매수", "08.07 수주 공시", "07.29 목표가 상향"] },
        { id: "ls", name: "LS ELECTRIC", code: "010120", price: 209500, change: 3.76, turnover: 936, strength: 61, theme: "전력기기", summary: "배전·자동화 사업의 해외 성장성이 주목받고 있습니다.", history: ["08.18 프로그램 매수", "08.05 스마트그리드 협약", "07.24 실적 발표"] },
      ],
    },
  ],
  calendar: [
    { id: "c1", date: "08.19", day: "수", category: "실적", title: "주요 상장사 2분기 실적 발표 마감", importance: 3 },
    { id: "c2", date: "08.20", day: "목", category: "경제", title: "한국 생산자물가지수 발표", importance: 2 },
    { id: "c3", date: "08.21", day: "금", category: "상장", title: "신규 상장 및 보호예수 해제 일정", importance: 2 },
    { id: "c4", date: "08.24", day: "월", category: "배당", title: "분기배당 기준일 종목 확인", importance: 1 },
    { id: "c5", date: "08.25", day: "화", category: "경제", title: "미국 소비자신뢰지수 발표", importance: 3 },
    { id: "c6", date: "08.26", day: "수", category: "기타", title: "코스피200 정기변경 예상 종목 점검", importance: 2 },
  ],
  strategies: [
    { id: "fzone", name: "F존", subtitle: "장중 눌림 관찰", holding: "당일", description: "강한 수급이 확인된 종목의 장중 조정 구간을 추적합니다.", color: "pink" },
    { id: "sfzone", name: "SF존", subtitle: "상한가 추적", holding: "당일", description: "가격 제한폭 근처의 거래대금과 체결 강도를 함께 확인합니다.", color: "teal" },
    { id: "gold", name: "골드존", subtitle: "스윙·눌림 관찰", holding: "1~5일", description: "주도 테마 안에서 추세가 유지되는 가격 구간을 표시합니다.", color: "gold" },
    { id: "swing38", name: "38스윙", subtitle: "중기 스윙 관찰", holding: "1~2주", description: "상승 이후 38% 되돌림 부근의 지지 여부를 점검합니다.", color: "pink" },
  ],
};
