import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '../src/stores/appStore';
import { useCalcStore } from '../src/stores/calcStore';
import { emptyAdditionalCounts } from '../src/types/models';
import type { PlanType } from '../src/types/enums';
import { filterEventTemplates, defaultEventTemplate } from '../src/services/eventTemplates';
import { loadPlans, loadTemplates, templateAdditionalCounts } from './helpers/loadRealData';

/**
 * イベント回数テンプレートの既定選択。
 * - シナリオのタブを開くと、シナリオ×育成タイプに合うテンプレートの先頭 (プルダウンの一番上) が適用される
 * - 育成タイプを変えると、そのタイプの先頭テンプレートへ切り替わる
 * - 同じシナリオへ戻っただけ・プリセット読込では、設定済みの回数を上書きしない
 */

const templates = loadTemplates();
const PLAN_IDS = ['hif', 'hatsu_legend', 'nia'];
const PLAN_TYPES: PlanType[] = ['sense', 'logic', 'anomaly'];

function resetStores() {
  useAppStore.setState({ plans: loadPlans(), templates, isLoading: false, error: null });
  useCalcStore.setState({
    selectedPlanId: '',
    selectedPlanType: 'sense',
    additionalCounts: emptyAdditionalCounts(),
    selectedTemplateName: null,
    eventTemplatePlanId: null,
    eventCountsByPlan: {},
    scheduleChoices: {},
    deckResults: [],
    calculationResult: null,
    calculationResultWithoutCharacter: null,
    shareView: null,
  });
}

const calc = () => useCalcStore.getState();

describe('filterEventTemplates', () => {
  it('シナリオと育成タイプで絞り込み、定義順を保つ', () => {
    expect(filterEventTemplates(templates, 'hif', 'logic').map((t) => t.name)).toEqual([
      'ロジック(好印象)',
      'ロジック(やる気)',
    ]);
    expect(filterEventTemplates(templates, 'hatsu_legend', 'sense').map((t) => t.name)).toEqual([
      'センス（活動支給軸）',
      'センス（相談削除軸）',
    ]);
    expect(filterEventTemplates(templates, 'nia', 'anomaly').map((t) => t.name)).toEqual([
      'アノマリー（強気）',
      'アノマリー（全力）',
    ]);
  });

  it('全シナリオ×全育成タイプに既定テンプレートがある', () => {
    for (const planId of PLAN_IDS) {
      for (const planType of PLAN_TYPES) {
        const t = defaultEventTemplate(templates, planId, planType);
        expect(t, `${planId} × ${planType}`).not.toBeNull();
        expect(t!.plan_id).toBe(planId);
      }
    }
  });

  it('合うテンプレートが無ければ null', () => {
    expect(defaultEventTemplate(templates, 'no_such_plan', 'sense')).toBeNull();
  });
});

describe('ensureDefaultTemplate (タブを開いたとき)', () => {
  beforeEach(resetStores);

  it('初回は先頭のテンプレートを適用する', () => {
    calc().ensureDefaultTemplate('hif');
    expect(calc().selectedTemplateName).toBe('センス');
    expect(calc().eventTemplatePlanId).toBe('hif');
    expect(calc().additionalCounts).toEqual(templateAdditionalCounts('hif', 'センス'));
  });

  it('同じシナリオへ戻っただけなら、手で変えた回数を上書きしない', () => {
    calc().ensureDefaultTemplate('hif');
    calc().setAdditionalCount('skill_delete', 9);
    calc().ensureDefaultTemplate('hif');
    expect(calc().additionalCounts.skill_delete).toBe(9);
    expect(calc().selectedTemplateName).toBe('センス');
  });

  it('別シナリオを開いたら、そのシナリオの先頭テンプレートへ切り替える (同名テンプレートでも回数は入れ替わる)', () => {
    calc().ensureDefaultTemplate('hif');
    expect(calc().additionalCounts.active_acquire).toBe(8);

    calc().setSelectedPlanId('nia');
    calc().ensureDefaultTemplate('nia');
    expect(calc().selectedTemplateName).toBe('センス');
    expect(calc().eventTemplatePlanId).toBe('nia');
    expect(calc().additionalCounts).toEqual(templateAdditionalCounts('nia', 'センス'));
    expect(calc().additionalCounts.active_acquire).toBe(11);
  });

  it('初レジェンドは先頭テンプレートの週の行動も日程へ反映する', () => {
    calc().setSelectedPlanId('hatsu_legend');
    calc().ensureDefaultTemplate('hatsu_legend');
    expect(calc().selectedTemplateName).toBe('センス（活動支給軸）');
    const schedule = calc().scheduleChoices.hatsu_legend;
    expect(schedule[3]).toEqual({ action: 'activity_supply' });
    expect(schedule[8]).toEqual({ action: 'consultation' });
  });

  it('プリセット読込で入った回数は、同じタブを開き直しても上書きしない', () => {
    calc().ensureDefaultTemplate('hif');
    const custom = { ...emptyAdditionalCounts(), skill_delete: 7, p_drink_acquire: 3 };
    calc().applyHifConditionCalcFields({
      selectedPlanType: 'logic',
      additionalCounts: custom,
      selectedTemplateName: null,
    });
    expect(calc().selectedPlanType).toBe('logic');
    expect(calc().additionalCounts).toEqual(custom);
    expect(calc().selectedTemplateName).toBeNull();

    calc().ensureDefaultTemplate('hif');
    expect(calc().additionalCounts).toEqual(custom);
    expect(calc().selectedTemplateName).toBeNull();
  });
});

describe('シナリオの行き来 (タブ切替)', () => {
  beforeEach(resetStores);

  /** 計算機タブ (初レジェンド / NIA) を開く: CalculatorPage の effect と同じ順序 */
  const openCalcTab = (planId: string) => {
    calc().setSelectedPlanId(planId);
    calc().ensureDefaultTemplate(planId);
  };
  /** HIF タブを開く: HifPage の effect と同じ (selectedPlanId は変えない) */
  const openHifTab = () => calc().ensureDefaultTemplate('hif');

  it('同じタブを開き直しても、選択中のテンプレートと回数を保つ', () => {
    openCalcTab('hatsu_legend');
    calc().setAdditionalCount('skill_delete', 9);
    openCalcTab('hatsu_legend');
    expect(calc().selectedTemplateName).toBe('センス（活動支給軸）');
    expect(calc().additionalCounts.skill_delete).toBe(9);
  });

  it('別シナリオから戻ると、手で選んだテンプレート・変えた回数・日程が戻る', () => {
    openCalcTab('hatsu_legend');
    const second = filterEventTemplates(templates, 'hatsu_legend', 'sense')[1];
    calc().applyTemplate(second); // センス（相談削除軸）: 11週=休む
    calc().setAdditionalCount('skill_delete', 9);
    expect(calc().scheduleChoices.hatsu_legend[11]).toEqual({ action: 'rest' });

    openHifTab();
    expect(calc().selectedTemplateName).toBe('センス');
    expect(calc().additionalCounts).toEqual(templateAdditionalCounts('hif', 'センス'));
    calc().setAdditionalCount('p_drink_acquire', 21);

    openCalcTab('nia');
    expect(calc().selectedTemplateName).toBe('センス');
    expect(calc().additionalCounts).toEqual(templateAdditionalCounts('nia', 'センス'));

    openCalcTab('hatsu_legend');
    expect(calc().selectedTemplateName).toBe('センス（相談削除軸）');
    expect(calc().additionalCounts.skill_delete).toBe(9);
    expect(calc().scheduleChoices.hatsu_legend[11]).toEqual({ action: 'rest' });

    openHifTab();
    expect(calc().selectedTemplateName).toBe('センス');
    expect(calc().additionalCounts.p_drink_acquire).toBe(21);
  });

  it('離れている間に育成タイプが変わっていたら、控えは使わずそのタイプの先頭テンプレートにする', () => {
    openCalcTab('hatsu_legend');
    calc().setAdditionalCount('skill_delete', 9);

    openHifTab();
    calc().setSelectedPlanType('logic');
    expect(calc().selectedTemplateName).toBe('ロジック(好印象)');

    openCalcTab('hatsu_legend');
    expect(calc().selectedTemplateName).toBe('ロジック（好印象）（活動支給軸）');
    expect(calc().additionalCounts).toEqual(
      templateAdditionalCounts('hatsu_legend', 'ロジック（好印象）（活動支給軸）'),
    );
  });
});

describe('setSelectedPlanType (育成タイプを変えたとき)', () => {
  beforeEach(resetStores);

  it('全シナリオで、新しいタイプの先頭テンプレートへ切り替える', () => {
    for (const planId of PLAN_IDS) {
      resetStores();
      if (planId !== 'hif') calc().setSelectedPlanId(planId);
      calc().ensureDefaultTemplate(planId);
      for (const planType of ['logic', 'anomaly', 'sense'] as PlanType[]) {
        calc().setSelectedPlanType(planType);
        const expected = defaultEventTemplate(templates, planId, planType)!;
        expect(calc().selectedTemplateName, `${planId} × ${planType}`).toBe(expected.name);
        expect(calc().additionalCounts, `${planId} × ${planType}`).toEqual(
          templateAdditionalCounts(planId, expected.name),
        );
      }
    }
  });

  it('前のタイプ向けの回数が残らない', () => {
    calc().ensureDefaultTemplate('hif');
    expect(calc().additionalCounts.good_condition_acquire).toBe(8);

    calc().setSelectedPlanType('logic');
    expect(calc().selectedTemplateName).toBe('ロジック(好印象)');
    expect(calc().additionalCounts.good_condition_acquire).toBe(0);
    expect(calc().additionalCounts.good_impression_acquire).toBe(8);
  });

  it('同じタイプを選び直しても、手で変えた回数を上書きしない', () => {
    calc().ensureDefaultTemplate('hif');
    calc().setAdditionalCount('skill_delete', 9);
    calc().setSelectedPlanType('sense');
    expect(calc().additionalCounts.skill_delete).toBe(9);
  });

  it('シナリオのタブをまだ開いていなければ、タイプだけ変える', () => {
    calc().setSelectedPlanType('logic');
    expect(calc().selectedPlanType).toBe('logic');
    expect(calc().selectedTemplateName).toBeNull();
    expect(calc().additionalCounts).toEqual(emptyAdditionalCounts());
  });
});
