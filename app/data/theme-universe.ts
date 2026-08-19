import type { StrategyZone } from "./types";

export interface ThemeUniverseItem {
  id: string;
  name: string;
  stocks: Array<{ code: string; fallbackName: string }>;
}

export const themeUniverse: ThemeUniverseItem[] = [
  {
    id: "semiconductor",
    name: "반도체 장비",
    stocks: [
      { code: "357780", fallbackName: "솔브레인" },
      { code: "403870", fallbackName: "HPSP" },
      { code: "042700", fallbackName: "한미반도체" },
    ],
  },
  {
    id: "robot",
    name: "로봇·자동화",
    stocks: [
      { code: "277810", fallbackName: "레인보우로보틱스" },
      { code: "108490", fallbackName: "로보티즈" },
      { code: "454910", fallbackName: "두산로보틱스" },
    ],
  },
  {
    id: "bio",
    name: "바이오 플랫폼",
    stocks: [
      { code: "196170", fallbackName: "알테오젠" },
      { code: "141080", fallbackName: "리가켐바이오" },
      { code: "087010", fallbackName: "펩트론" },
    ],
  },
  {
    id: "energy",
    name: "전력기기",
    stocks: [
      { code: "267260", fallbackName: "HD현대일렉트릭" },
      { code: "298040", fallbackName: "효성중공업" },
      { code: "010120", fallbackName: "LS ELECTRIC" },
    ],
  },
];

export const strategyDefinitions: StrategyZone[] = [
  { id: "fzone", name: "F존", subtitle: "장중 눌림 관찰", holding: "당일", description: "강한 수급이 확인된 종목의 장중 조정 구간을 추적합니다.", color: "pink" },
  { id: "sfzone", name: "SF존", subtitle: "상한가 추적", holding: "당일", description: "가격 제한폭 근처의 거래대금과 상승 강도를 함께 확인합니다.", color: "teal" },
  { id: "gold", name: "골드존", subtitle: "스윙·눌림 관찰", holding: "1~5일", description: "주도 테마 안에서 추세가 유지되는 가격 구간을 표시합니다.", color: "gold" },
  { id: "swing38", name: "38스윙", subtitle: "중기 스윙 관찰", holding: "1~2주", description: "상승 이후 38% 되돌림 부근의 지지 여부를 점검합니다.", color: "pink" },
];
