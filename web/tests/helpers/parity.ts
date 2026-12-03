import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { selectMultiplePatterns, selectMultiplePatternsHif, buildTurnChoices } from '../../src/services/cardScoring';
import { scoreDeck } from './scoreDeck';
import { lessonAllocationFrom } from './hif';
import { templateAdditionalCounts, loadHifPouch, REPO_ROOT } from './loadRealData';
import { computeHifPouchCounts, mergeAdditionalCounts } from '../../src/services/hifPouch';
import { normalizeInventory, buildCardSelectionInputs, type CardSelectionInputs } from '../../src/services/inventoryCalc';
import { emptyAdditionalCounts } from '../../src/types/models';
import type { SupportCard, TrainingPlan, AdditionalCounts } from '../../src/types/models';
import type { RawCardInventoryEntry } from '../../src/types/inventory';

/**
 * クロス実装パリティ用の共有計算。TS版・C#版が同じ設定から同じ結果を出すことを保証する。
 * 通常モード(selectMultiplePatterns) と HIFモード(selectMultiplePatternsHif) の両方に対応。
 * 所持データ (inventory / inventoryFile) と ownedOnly を指定すると、両実装の所持ロジック
 * (normalize → buildCardSelectionInputs) を通して候補・凸・レンタルプールを渡す。
 * 出力はパターン順の {ids(ソート済), total(cap後合計), rental(レンタル採用カード id)} 配列。
 */

export interface ParityScenario {
  id: string;
  mainStats: string[];
  subStat: string;
  spCounts?: Record<string, number>;
  /** 'hif' なら selectMultiplePatternsHif を使う。省略時は通常モード。 */
  mode?: 'normal' | 'hif';
  /** シナリオ個別のプランID。省略時は config.planId。 */
  planId?: string;
  /** イベント回数テンプレート名 (plan は plan.id で解決)。指定時は counts を additionalCounts に渡す。 */
  templateName?: string;
  /** HIF のポーチ選択 (hif モードのみ)。日程 (buildTurnChoices) から発動回数を集計して counts に合算する。 */
  pouch?: { color: string; plush: string | null; deco: string | null };
  /** 「所持カードで計算」。省略時は false (全カード理論値)。 */
  ownedOnly?: boolean;
  /** 所持データ (インライン)。旧形式 (confirmed 無し) も可。 */
  inventory?: RawCardInventoryEntry[];
  /** 所持データのファイル (TestFixtures/ 相対)。inventory より優先。 */
  inventoryFile?: string;
}

export interface ParityConfig {
  planId: string;
  scenarios: ParityScenario[];
}

export interface PatternResult {
  ids: string[];
  total: number;
  rental: string | null;
}

export function lessonWeekCount(plan: TrainingPlan): number {
  return plan.schedule.filter(
    (w) => w.lessons.length > 0 && w.type !== 'fixed_event',
  ).length;
}

function selectionInputs(allCards: SupportCard[], scenario: ParityScenario): CardSelectionInputs {
  const raw: unknown = scenario.inventoryFile
    ? JSON.parse(readFileSync(resolve(REPO_ROOT, 'TestFixtures', scenario.inventoryFile), 'utf-8'))
    : (scenario.inventory ?? []);
  return buildCardSelectionInputs({
    allCards,
    inventory: normalizeInventory(raw),
    ownedOnly: scenario.ownedOnly ?? false,
    contestMode: false,
  });
}

/** 採点用の凸レベル: レンタル採用カードは常に 4 */
function scoringUncap(inputs: CardSelectionInputs, rentalId: string | null): Record<string, number> {
  const levels = { ...inputs.uncapLevels };
  if (rentalId) levels[rentalId] = 4;
  return levels;
}

/** 1 シナリオの全パターン結果を計算 (通常 / HIF)。 */
export function computeScenario(
  plan: TrainingPlan,
  allCards: SupportCard[],
  scenario: ParityScenario,
): PatternResult[] {
  let counts: AdditionalCounts | undefined = scenario.templateName
    ? templateAdditionalCounts(plan.id, scenario.templateName)
    : undefined;
  const inputs = selectionInputs(allCards, scenario);

  if (scenario.mode === 'hif') {
    const tc = buildTurnChoices(plan, scenario.mainStats);
    const alloc = lessonAllocationFrom(tc);
    if (scenario.pouch) {
      const pouchCounts = computeHifPouchCounts(loadHifPouch(), scenario.pouch, tc).counts;
      counts = mergeAdditionalCounts(counts ?? emptyAdditionalCounts(), pouchCounts);
    }
    const patterns = selectMultiplePatternsHif(
      plan, inputs.candidateCards, scenario.mainStats, alloc,
      scenario.spCounts, undefined, counts, inputs.uncapLevels, inputs.rentalPool, undefined,
      null, null, tc,
    );
    return patterns.map((pat) => {
      const cards = pat.selected_cards.map((c) => c.card);
      const ids = cards.map((c) => c.id).sort();
      const rental = pat.selected_cards.find((c) => c.is_rental)?.card.id ?? null;
      const total = scoreDeck(plan, cards, scenario.mainStats, {
        uncapLevels: scoringUncap(inputs, rental), turnChoices: tc, additionalCounts: counts,
      }).cappedTotal;
      return { ids, total, rental };
    });
  }

  const patterns = selectMultiplePatterns(
    plan,
    inputs.candidateCards,
    scenario.mainStats,
    scenario.subStat,
    lessonWeekCount(plan),
    scenario.spCounts,
    undefined,
    counts,
    inputs.uncapLevels,
    inputs.rentalPool,
  );
  return patterns.map((pat) => {
    const cards = pat.selected_cards.map((c) => c.card);
    const ids = cards.map((c) => c.id).sort();
    const rental = pat.selected_cards.find((c) => c.is_rental)?.card.id ?? null;
    const total = scoreDeck(plan, cards, scenario.mainStats, {
      uncapLevels: scoringUncap(inputs, rental), additionalCounts: counts,
    }).cappedTotal;
    return { ids, total, rental };
  });
}

/** 全シナリオを計算し id -> PatternResult[] のマップを返す。 */
export function computeParity(
  config: ParityConfig,
  getPlan: (id: string) => TrainingPlan,
  allCards: SupportCard[],
): Record<string, PatternResult[]> {
  const out: Record<string, PatternResult[]> = {};
  for (const sc of config.scenarios) {
    const plan = getPlan(sc.planId ?? config.planId);
    out[sc.id] = computeScenario(plan, allCards, sc);
  }
  return out;
}
