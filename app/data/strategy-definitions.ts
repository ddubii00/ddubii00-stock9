import type { StrategyZone } from "./types";

export const strategyDefinitions: StrategyZone[] = [
  { id: "fzone", name: "특징 종목", subtitle: "급등 초입·거래량 증가", holding: "당일~2일", description: "20일선 위에서 거래량이 전일의 2배 이상 증가하고 고가권을 돌파하는 초기 강세 구간입니다.", color: "pink" },
  { id: "sfzone", name: "SF존", subtitle: "20% 이상 급등·상한가 근접", holding: "당일", description: "당일 20% 이상 상승, 거래량 3배 이상, 5일선 상단과 상한가 근접 조건을 함께 확인합니다.", color: "teal" },
  { id: "gold", name: "골드존", subtitle: "급등 후 눌림·재상승", holding: "2~5일", description: "60일선 위에서 급등 후 3일 이상 조정하고, 감소했던 거래량이 양봉과 함께 다시 증가한 구간입니다.", color: "gold" },
  { id: "swing38", name: "38스윙", subtitle: "중기 수급·추세 반등", holding: "3~8일", description: "120일선 위에서 20일 평균 거래량의 2배와 최근 외국인·기관 순매수가 확인된 중기 반등 구간입니다.", color: "pink" },
];
