import type { EventCountTemplate } from '../types/models';
import type { PlanType } from '../types/enums';

/** 育成タイプ → テンプレート名に含まれる語 (テンプレートは名前で育成タイプを区別している) */
const PLAN_TYPE_KEYWORDS: Record<PlanType, string> = {
  sense: 'センス',
  logic: 'ロジック',
  anomaly: 'アノマリー',
};

/**
 * シナリオ (plan_id) と育成タイプに合うイベント回数テンプレートを、定義順のまま返す。
 * プルダウンの並びと同じで、先頭が既定の選択になる。
 * デスクトップ版 MainViewModel.FilterEventCountTemplates と同じ規則。
 */
export function filterEventTemplates(
  templates: EventCountTemplate[],
  planId: string,
  planType: PlanType,
): EventCountTemplate[] {
  const keyword = PLAN_TYPE_KEYWORDS[planType];
  return templates.filter((t) => {
    if (t.plan_id && t.plan_id !== planId) return false;
    if (keyword && !t.name.includes(keyword)) return false;
    return true;
  });
}

/** シナリオと育成タイプに合うテンプレートのうち先頭 (既定の選択)。無ければ null */
export function defaultEventTemplate(
  templates: EventCountTemplate[],
  planId: string,
  planType: PlanType,
): EventCountTemplate | null {
  return filterEventTemplates(templates, planId, planType)[0] ?? null;
}
