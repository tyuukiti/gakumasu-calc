import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '../src/stores/appStore';
import { useCalcStore } from '../src/stores/calcStore';
import { useHifStore, defaultHifPouchPresets, type HifChoice } from '../src/stores/hifStore';
import { defaultHifBonusLevels } from '../src/types/hifBonus';
import { emptyMemoryBonus, emptyHifPouchSelection } from '../src/types/models';
import type { CardInventoryEntry } from '../src/types/inventory';
import {
  loadAllCards,
  loadPlans,
  loadPlan,
  loadCharacters,
  loadTemplates,
  loadHifPouch,
  templateAdditionalCounts,
} from './helpers/loadRealData';

/**
 * 所持データ (3状態) をストア経由で計算に通す (HIF)。
 * - 「所持カードで計算」の既定は ON
 * - ON でも確認済みが 0 件なら OFF と同じ編成 (レンタル表示が出ない)
 * - 必須カード: 未確認は所持扱い、確認済み未所持が 2 枚でエラー
 * - setCardState → executeCalculate で編成が追従する
 */

// 既定値はどのテストより先に読む (resetStores が上書きするため)
const DEFAULT_OWNED_ONLY = useCalcStore.getState().ownedOnly;

const plan = loadPlan('hif');
const allCards = loadAllCards();

function buildChoices(): Record<number, HifChoice> {
  const out: Record<number, HifChoice> = {};
  for (const w of plan.schedule) {
    if (w.available_actions.length === 0) continue;
    if (w.type === 'public_lesson') {
      out[w.week] = { action: 'da_lesson', sub_stat: 'vi' };
    } else if (w.available_actions.every((a) => a.endsWith('_class'))) {
      out[w.week] = { action: 'vi_class' };
    } else {
      const pick = ['activity_supply', 'outing', 'consultation', 'special_training']
        .find((a) => w.available_actions.includes(a)) as 'outing' | 'consultation' | 'activity_supply' | 'special_training';
      out[w.week] = { action: pick };
    }
  }
  return out;
}

function entry(card_id: string, owned: boolean, uncap: number, confirmed: boolean): CardInventoryEntry {
  return { card_id, owned, uncap, confirmed };
}

function resetStores(inventory: CardInventoryEntry[], ownedOnly: boolean) {
  useAppStore.setState({
    cards: allCards,
    plans: loadPlans(),
    templates: loadTemplates(),
    characters: loadCharacters(),
    hifPouch: loadHifPouch(),
    inventory,
    isLoading: false,
    error: null,
  });
  useHifStore.setState({
    scheduleChoices: buildChoices(),
    examAllocations: {},
    examRatio: { vo: 34, da: 33, vi: 33 },
    bulkLessonDefault: { mainStat: 'da', subStat: 'vi' },
    bulkClassStat: 'vi',
    pouch: emptyHifPouchSelection(),
    pouchPresets: defaultHifPouchPresets(),
    schedulePresets: [],
    conditionPresets: [],
    bonusLevels: defaultHifBonusLevels(),
    deckResults: [],
    selectedPatternIndex: 0,
    calculationResult: null,
    calculationResultWithoutCharacter: null,
    errorMessage: null,
    _lastMainStats: [],
    _lastPlan: null,
    _lastTurnChoices: [],
    shareView: null,
  });
  useCalcStore.setState({
    selectedPlanId: '',
    selectedPlanType: 'sense',
    voSpCount: 0,
    daSpCount: 0,
    viSpCount: 0,
    additionalCounts: templateAdditionalCounts('hif', 'センス'),
    selectedTemplateName: 'センス',
    ownedOnly,
    contestMode: false,
    requiredCardIds: [],
    excludedCardIds: [],
    selectedCharacterId: null,
    uncap3BonusEnabled: false,
    step4BonusEnabled: true,
    uncap3BonusByChar: {},
    step4BonusByChar: {},
    memoryBonuses: [emptyMemoryBonus(), emptyMemoryBonus(), emptyMemoryBonus(), emptyMemoryBonus()],
    deckResults: [],
    selectedPatternIndex: 0,
    calculationResult: null,
    calculationResultWithoutCharacter: null,
    errorMessage: null,
    _lastMainStats: [],
    _lastTurnChoices: [],
    scheduleChoices: {},
    niaAuditionTierByWeek: {},
    shareView: null,
  });
}

function calc() {
  useHifStore.getState().executeCalculate();
  return useHifStore.getState();
}

function deckSummary() {
  const s = useHifStore.getState();
  return s.deckResults.map((d) => ({
    ids: d.selected_cards.map((c) => c.card.id).sort(),
    rental: d.selected_cards.find((c) => c.is_rental)?.card.id ?? null,
    total: d.total_value,
  }));
}

describe('所持カードで計算 (ストア経由・HIF)', () => {
  beforeEach(() => resetStores([], true));

  it('既定は ON', () => {
    expect(DEFAULT_OWNED_ONLY).toBe(true);
  });

  it('ON でも確認済みが 0 件なら OFF と同じ編成で、レンタル表示が出ない', () => {
    const on = calc();
    expect(on.errorMessage).toBeNull();
    const onDecks = deckSummary();
    expect(onDecks.length).toBeGreaterThan(0);
    expect(onDecks.every((d) => d.rental === null)).toBe(true);

    resetStores([entry(allCards[0].id, false, 4, false)], false);
    calc();
    expect(deckSummary()).toEqual(onDecks);
  });

  it('必須カード: 未確認は所持扱いで採用、確認済み未所持 2 枚はエラー、1 枚＋未確認は OK', () => {
    const [a, b] = allCards.map((c) => c.id);
    // 確認済みが 1 件あれば所持モード。a は未確認のまま必須にする
    resetStores([entry(b, true, 4, true)], true);
    useCalcStore.setState({ requiredCardIds: [a] });
    let s = calc();
    expect(s.errorMessage).toBeNull();
    const deck = s.deckResults[s.selectedPatternIndex].selected_cards;
    // 全候補が 4 凸 (未確認=完凸所持) のときレンタル印はどのカードにも付き得るので、採用だけを見る
    expect(deck.some((c) => c.card.id === a)).toBe(true);

    resetStores([entry(a, false, 4, true), entry(b, false, 4, true)], true);
    useCalcStore.setState({ requiredCardIds: [a, b] });
    s = calc();
    expect(s.errorMessage).toBe('未所持の必須カードは最大1枚です（レンタル枠使用）');

    resetStores([entry(a, false, 4, true)], true);
    useCalcStore.setState({ requiredCardIds: [a, b] });
    s = calc();
    expect(s.errorMessage).toBeNull();
  });

  it('setCardState で「未」にすると次の計算で非レンタル採用から外れ、凸を下げると凸が反映される', () => {
    let s = calc();
    const first = s.deckResults[s.selectedPatternIndex].selected_cards[0].card.id;

    useAppStore.getState().setCardState(first, 'unowned');
    expect(useAppStore.getState().inventory.find((e) => e.card_id === first)).toEqual(entry(first, false, 4, true));
    s = calc();
    expect(s.errorMessage).toBeNull();
    const deck = s.deckResults[s.selectedPatternIndex].selected_cards;
    expect(deck.every((c) => c.card.id !== first || c.is_rental)).toBe(true);

    const second = deck.find((c) => !c.is_rental)!.card.id;
    useAppStore.getState().setCardState(second, 0);
    s = calc();
    const again = s.deckResults[s.selectedPatternIndex].selected_cards.find((c) => c.card.id === second);
    if (again && !again.is_rental) expect(again.uncap_level).toBe(0);
  });
});
