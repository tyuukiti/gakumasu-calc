import { describe, it, expect } from 'vitest';
import {
  entryToBandValue,
  bandValueToState,
  applyCardState,
  applyCardStateToAll,
  matchesOwnedFilter,
  ownedRank,
  countInventory,
  cardStateChangeEvent,
  filterInventoryCards,
  sortInventoryCards,
  uncapSortRank,
} from '../src/services/inventoryView';
import type { CardInventoryEntry, InventoryEntryState } from '../src/types/inventory';
import { loadAllCards } from './helpers/loadRealData';

/**
 * 所持管理画面の帯「未 0 1 2 3 4」とフィルタ/並び替えの純粋ロジック。
 * コンポーネントテストが無いので、画面の判断はここで検証する。
 */

function entry(card_id: string, owned: boolean, uncap: number, confirmed: boolean): CardInventoryEntry {
  return { card_id, owned, uncap, confirmed };
}

describe('entryToBandValue / bandValueToState', () => {
  it('所持は凸数、確認済み未所持は unowned、未確認は unknown', () => {
    expect(entryToBandValue(entry('a', true, 0, true))).toBe(0);
    expect(entryToBandValue(entry('a', true, 4, true))).toBe(4);
    expect(entryToBandValue(entry('a', false, 4, true))).toBe('unowned');
    expect(entryToBandValue(entry('a', false, 4, false))).toBe('unknown');
    expect(entryToBandValue(undefined)).toBe('unknown');
  });
  it('帯の値 → 状態', () => {
    expect(bandValueToState(3)).toBe('owned');
    expect(bandValueToState('unowned')).toBe('unowned');
    expect(bandValueToState('unknown')).toBe('unknown');
  });
});

describe('applyCardState', () => {
  it('数字は所持+確認済み+凸、unowned は凸を保って確認済み未所持、unknown は両フラグを落とす', () => {
    const base = entry('a', false, 2, false);
    expect(applyCardState(base, 3)).toEqual(entry('a', true, 3, true));
    expect(applyCardState(entry('a', true, 2, true), 'unowned')).toEqual(entry('a', false, 2, true));
    expect(applyCardState(entry('a', true, 2, true), 'unknown')).toEqual(entry('a', false, 2, false));
  });
  it('入力を破壊しない', () => {
    const base = entry('a', false, 4, false);
    applyCardState(base, 1);
    expect(base).toEqual(entry('a', false, 4, false));
  });
});

describe('applyCardStateToAll', () => {
  const entries = [entry('a', false, 1, false), entry('b', true, 3, true), entry('c', false, 4, true)];
  it('id 集合に含まれるものだけ変える。全所持は各カードの凸を保つ', () => {
    const out = applyCardStateToAll(entries, new Set(['a', 'c']), 'owned');
    expect(out[0]).toEqual(entry('a', true, 1, true));
    expect(out[1]).toBe(entries[1]);
    expect(out[2]).toEqual(entry('c', true, 4, true));
  });
  it('全未所持 / 全未確認', () => {
    expect(applyCardStateToAll(entries, new Set(['b']), 'unowned')[1]).toEqual(entry('b', false, 3, true));
    expect(applyCardStateToAll(entries, new Set(['b']), 'unknown')[1]).toEqual(entry('b', false, 3, false));
  });
});

describe('matchesOwnedFilter / ownedRank', () => {
  const states: InventoryEntryState[] = ['owned', 'unowned', 'unknown'];
  it('4 フィルタ × 3 状態', () => {
    expect(states.map((s) => matchesOwnedFilter(s, 'すべて'))).toEqual([true, true, true]);
    expect(states.map((s) => matchesOwnedFilter(s, '所持'))).toEqual([true, false, false]);
    expect(states.map((s) => matchesOwnedFilter(s, '未所持'))).toEqual([false, true, false]);
    expect(states.map((s) => matchesOwnedFilter(s, '未確認'))).toEqual([false, false, true]);
  });
  it('並び: 所持 → 未確認 → 未所持', () => {
    expect(ownedRank('owned')).toBeLessThan(ownedRank('unknown'));
    expect(ownedRank('unknown')).toBeLessThan(ownedRank('unowned'));
  });
});

describe('countInventory', () => {
  it('内訳の和が total', () => {
    const c = countInventory([entry('a', true, 1, true), entry('b', false, 4, true), entry('c', false, 4, false)]);
    expect(c).toEqual({ owned: 1, unowned: 1, unknown: 1, total: 3 });
    expect(countInventory([])).toEqual({ owned: 0, unowned: 0, unknown: 0, total: 0 });
  });
});

describe('cardStateChangeEvent', () => {
  it('凸変更 / 所持化 / 未所持化 / 未確認→未所持 / 変化なし', () => {
    expect(cardStateChangeEvent('a', entry('a', true, 2, true), 3)).toEqual({
      name: 'card_uncap_changed',
      params: { card_id: 'a', uncap_level: 3, state_after: 'owned', source: 'inventory' },
    });
    expect(cardStateChangeEvent('a', entry('a', false, 4, false), 4)).toEqual({
      name: 'card_ownership_toggled',
      params: { card_id: 'a', owned_after: true, state_after: 'owned', source: 'inventory', uncap_level: 4 },
    });
    expect(cardStateChangeEvent('a', entry('a', true, 4, true), 'unowned')).toEqual({
      name: 'card_ownership_toggled',
      params: { card_id: 'a', owned_after: false, state_after: 'unowned', source: 'inventory' },
    });
    expect(cardStateChangeEvent('a', undefined, 'unowned')?.params.state_after).toBe('unowned');
    expect(cardStateChangeEvent('a', entry('a', true, 2, true), 2)).toBeNull();
    expect(cardStateChangeEvent('a', entry('a', false, 4, true), 'unowned')).toBeNull();
    expect(cardStateChangeEvent('a', undefined, 'unknown')).toBeNull();
  });
});

describe('filterInventoryCards / sortInventoryCards (実データ)', () => {
  const cards = loadAllCards();
  const [A, B, C] = cards.map((c) => c.id);
  const entryMap = new Map<string, CardInventoryEntry>([
    [A, entry(A, true, 4, true)],
    [B, entry(B, false, 4, true)],
  ]);
  it('所持フィルタ「未確認」はエントリ無し・未確認だけを返す', () => {
    const out = filterInventoryCards(cards, entryMap, { text: '', rarity: 'すべて', type: 'すべて', owned: '未確認' });
    const outIds = new Set(out.map((c) => c.id));
    expect(outIds.has(A)).toBe(false);
    expect(outIds.has(B)).toBe(false);
    expect(outIds.has(C)).toBe(true);
    expect(out.length).toBe(cards.length - 2);
  });
  it('「所持」「未所持」フィルタ', () => {
    const owned = filterInventoryCards(cards, entryMap, { text: '', rarity: 'すべて', type: 'すべて', owned: '所持' });
    expect(owned.map((c) => c.id)).toEqual([A]);
    const unowned = filterInventoryCards(cards, entryMap, { text: '', rarity: 'すべて', type: 'すべて', owned: '未所持' });
    expect(unowned.map((c) => c.id)).toEqual([B]);
  });
  it('未所持を後ろに: 所持 → 未確認 → 未所持 の順で、同じ群の中は既定順', () => {
    const sorted = sortInventoryCards(cards, entryMap, 'default', true);
    expect(sorted[0].id).toBe(A);
    expect(sorted[sorted.length - 1].id).toBe(B);
    const plain = sortInventoryCards(cards, entryMap, 'default', false);
    const withoutAB = plain.filter((c) => c.id !== A && c.id !== B).map((c) => c.id);
    expect(sorted.slice(1, -1).map((c) => c.id)).toEqual(withoutAB);
  });
  it('入力配列を並べ替えない', () => {
    const copy = [...cards];
    sortInventoryCards(cards, entryMap, 'uncap', true);
    expect(cards).toEqual(copy);
  });
});

describe('上限解放数の並びは帯の表示どおり (実データ)', () => {
  // 同じレアリティの 6 枚。ID の降順に並べ、同順位のときの並び (ID 降順) を固定する
  const ssr = loadAllCards()
    .filter((c) => c.rarity === 'SSR')
    .slice(0, 6)
    .sort((a, b) => (a.id < b.id ? 1 : -1));
  const [unownedCard, owned0, unknownCard, owned4, noEntryCard, owned2] = ssr.map((c) => c.id);
  // 未確認・未所持のエントリも凸数 4 を保持している (新規エントリの既定値)
  const entryMap = new Map<string, CardInventoryEntry>([
    [unownedCard, entry(unownedCard, false, 4, true)],
    [owned0, entry(owned0, true, 0, true)],
    [unknownCard, entry(unknownCard, false, 4, false)],
    [owned4, entry(owned4, true, 4, true)],
    [owned2, entry(owned2, true, 2, true)],
  ]);
  const expected = [owned4, owned2, owned0, unknownCard, noEntryCard, unownedCard];

  it('uncapSortRank: 所持は凸数、未確認はその後ろ、未所持は最後', () => {
    expect(uncapSortRank(entry('a', true, 4, true))).toBe(4);
    expect(uncapSortRank(entry('a', true, 0, true))).toBe(0);
    expect(uncapSortRank(entry('a', false, 4, false))).toBe(-1);
    expect(uncapSortRank(undefined)).toBe(-1);
    expect(uncapSortRank(entry('a', false, 4, true))).toBe(-2);
  });
  it('上限解放数順: 所持 4→0 → 未確認 → 未所持 (4凸の所持カードの間に未確認・未所持が混ざらない)', () => {
    const sorted = sortInventoryCards(ssr, entryMap, 'uncap', false).map((c) => c.id);
    expect(sorted).toEqual(expected);
  });
  it('レアリティ順: 同じレアリティの中は上限解放数順と同じ並び', () => {
    const sorted = sortInventoryCards(ssr, entryMap, 'rarity', false).map((c) => c.id);
    expect(sorted).toEqual(expected);
  });
  it('デフォルト順は所持状態・凸数に左右されない', () => {
    const sorted = sortInventoryCards(ssr, entryMap, 'default', false).map((c) => c.id);
    const noInventory = sortInventoryCards(ssr, new Map(), 'default', false).map((c) => c.id);
    expect(sorted).toEqual(noInventory);
  });
});
