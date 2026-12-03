import { describe, it, expect } from 'vitest';
import {
  getEntryState,
  isOwnedForCalc,
  normalizeInventory,
  hasConfirmedInventory,
  summarizeInventory,
  buildCardSelectionInputs,
  buildUncapLevels,
} from '../src/services/inventoryCalc';
import type { CardInventoryEntry } from '../src/types/inventory';
import { loadAllCards } from './helpers/loadRealData';

/**
 * 所持データ (3状態) の正規化・移行規則と、デッキ選出入力の構築 (C# 版 InventoryCalcTests と対)。
 * - 状態の導出: owned → owned / confirmed → unowned / それ以外 → unknown
 * - 旧形式の移行: 所持が 1 枚でもあれば未所持は確認済み、無ければ全て未確認。冪等
 * - ビルダー: OFF と「ON だが確認済み 0 件」は同じ入力。混在時は未所持を除外し未確認は完凸所持
 */

const allCards = loadAllCards();
const ids = allCards.map((c) => c.id);
const [A, B, C, D] = ids;

function entry(card_id: string, owned: boolean, uncap: number, confirmed: boolean): CardInventoryEntry {
  return { card_id, owned, uncap, confirmed };
}

describe('getEntryState / isOwnedForCalc', () => {
  it('owned なら confirmed に関わらず owned', () => {
    expect(getEntryState(entry(A, true, 2, true))).toBe('owned');
    expect(getEntryState(entry(A, true, 2, false))).toBe('owned');
  });
  it('owned=false は confirmed で unowned / unknown に分かれ、エントリ無しは unknown', () => {
    expect(getEntryState(entry(A, false, 4, true))).toBe('unowned');
    expect(getEntryState(entry(A, false, 4, false))).toBe('unknown');
    expect(getEntryState(undefined)).toBe('unknown');
  });
  it('計算上は unowned だけが非所持', () => {
    expect(isOwnedForCalc('owned')).toBe(true);
    expect(isOwnedForCalc('unknown')).toBe(true);
    expect(isOwnedForCalc('unowned')).toBe(false);
  });
});

describe('normalizeInventory', () => {
  it('配列以外は空、card_id が無い要素は捨て、重複は先勝ち', () => {
    expect(normalizeInventory(null)).toEqual([]);
    expect(normalizeInventory({})).toEqual([]);
    const out = normalizeInventory([
      { owned: true, uncap: 1 },
      { card_id: '', owned: true },
      { card_id: A, owned: true, uncap: 1 },
      { card_id: A, owned: false, uncap: 3 },
      null,
      'x',
    ]);
    expect(out).toEqual([entry(A, true, 1, true)]);
  });
  it('uncap は 0〜4 に丸め、無ければ 4。owned は true のときだけ', () => {
    const out = normalizeInventory([
      { card_id: A, owned: true, uncap: 9 },
      { card_id: B, owned: true, uncap: -1 },
      { card_id: C, owned: true },
      { card_id: D, owned: 'true', uncap: '2' },
    ]);
    expect(out.map((e) => e.uncap)).toEqual([4, 0, 4, 2]);
    expect(out[3].owned).toBe(false);
  });
  it('owned=true は confirmed=false と書かれていても confirmed=true', () => {
    expect(normalizeInventory([{ card_id: A, owned: true, uncap: 4, confirmed: false }])).toEqual([
      entry(A, true, 4, true),
    ]);
  });
  it('旧形式 + 所持あり: 触っていない未所持は確認済み未所持になる (従来の所持のみ結果を保つ)', () => {
    const out = normalizeInventory([
      { card_id: A, owned: true, uncap: 2 },
      { card_id: B, owned: false, uncap: 4 },
    ]);
    expect(out).toEqual([entry(A, true, 2, true), entry(B, false, 4, true)]);
  });
  it('旧形式 + 所持なし: 全て未確認', () => {
    const out = normalizeInventory([
      { card_id: A, owned: false, uncap: 4 },
      { card_id: B, owned: false, uncap: 4 },
    ]);
    expect(out.every((e) => !e.confirmed)).toBe(true);
  });
  it('confirmed が明示されたエントリは所持ありでも値を保つ (混在)', () => {
    const out = normalizeInventory([
      { card_id: A, owned: true, uncap: 4 },
      { card_id: B, owned: false, uncap: 4, confirmed: false },
      { card_id: C, owned: false, uncap: 4 },
    ]);
    expect(out.map((e) => e.confirmed)).toEqual([true, false, true]);
  });
  it('冪等: 正規化したものをもう一度正規化しても同じ', () => {
    const raw = [
      { card_id: A, owned: true, uncap: 4 },
      { card_id: B, owned: false, uncap: 4, confirmed: false },
      { card_id: C, owned: false, uncap: 1 },
      { card_id: D, owned: false },
    ];
    const once = normalizeInventory(raw);
    expect(normalizeInventory(once)).toEqual(once);
  });
});

describe('hasConfirmedInventory / summarizeInventory', () => {
  it('allCards に無い id の確認済みは数えない', () => {
    expect(hasConfirmedInventory([entry('NOPE', false, 4, true)], allCards)).toBe(false);
    expect(hasConfirmedInventory([entry(A, false, 4, true)], allCards)).toBe(true);
    expect(hasConfirmedInventory([entry(A, false, 4, false)], allCards)).toBe(false);
  });
  it('所持 / 未所持 / 未確認は allCards を母数に数える', () => {
    const s = summarizeInventory([entry(A, true, 3, true), entry(B, false, 4, true), entry('NOPE', true, 4, true)], allCards);
    expect(s).toEqual({ owned: 1, unowned: 1, unknown: allCards.length - 2, anyConfirmed: true });
    expect(summarizeInventory([], allCards).anyConfirmed).toBe(false);
  });
});

describe('buildCardSelectionInputs', () => {
  it('OFF: 候補=全カード・全部4凸・rentalPool 無し', () => {
    const r = buildCardSelectionInputs({ allCards, inventory: [entry(A, true, 1, true)], ownedOnly: false, contestMode: false });
    expect(r.effectiveOwnedOnly).toBe(false);
    expect(r.candidateCards.map((c) => c.id)).toEqual(ids);
    expect(Object.values(r.uncapLevels).every((v) => v === 4)).toBe(true);
    expect(r.rentalPool).toBeUndefined();
    expect(r.ownedIdSet.size).toBe(allCards.length);
  });
  it('ON + 確認済み 0 件 (全未確認 / 所持データ無し) は OFF と同じ入力', () => {
    const off = buildCardSelectionInputs({ allCards, inventory: [], ownedOnly: false, contestMode: false });
    const onEmpty = buildCardSelectionInputs({ allCards, inventory: [], ownedOnly: true, contestMode: false });
    const onUnknown = buildCardSelectionInputs({
      allCards,
      inventory: [entry(A, false, 4, false), entry(B, false, 2, false)],
      ownedOnly: true,
      contestMode: false,
    });
    for (const r of [onEmpty, onUnknown]) {
      expect(r.effectiveOwnedOnly).toBe(false);
      expect(r.anyConfirmed).toBe(false);
      expect(r.candidateCards).toEqual(off.candidateCards);
      expect(r.uncapLevels).toEqual(off.uncapLevels);
      expect(r.rentalPool).toBeUndefined();
    }
  });
  it('ON + 混在: 未所持は候補から外れ、未確認は完凸所持、所持は申告凸。キーは全カード分', () => {
    const r = buildCardSelectionInputs({
      allCards,
      inventory: [entry(A, true, 1, true), entry(B, false, 4, true), entry(C, false, 4, false)],
      ownedOnly: true,
      contestMode: false,
    });
    expect(r.effectiveOwnedOnly).toBe(true);
    const cand = new Set(r.candidateCards.map((c) => c.id));
    expect(cand.has(A)).toBe(true);
    expect(cand.has(B)).toBe(false);
    expect(cand.has(C)).toBe(true);
    expect(cand.has(D)).toBe(true);
    expect(r.uncapLevels[A]).toBe(1);
    expect(r.uncapLevels[B]).toBe(4);
    expect(r.uncapLevels[C]).toBe(4);
    expect(Object.keys(r.uncapLevels).length).toBe(allCards.length);
    expect(r.ownedIdSet.has(B)).toBe(false);
    expect(r.ownedIdSet.has(C)).toBe(true);
    expect(r.rentalPool).not.toBeUndefined();
    expect(r.rentalPool).not.toBe(allCards);
    expect(r.rentalPool!.map((c) => c.id)).toEqual(ids);
    expect(r.candidateCards).not.toBe(allCards);
  });
  it('コンテストモードは候補とレンタルプールの両方からスキル/試験アイテム付きを外す', () => {
    const r = buildCardSelectionInputs({
      allCards,
      inventory: [entry(A, true, 4, true)],
      ownedOnly: true,
      contestMode: true,
    });
    const bad = (id: string) => {
      const c = allCards.find((x) => x.id === id)!;
      return c.tag === 'skill' || c.tag === 'exam_item';
    };
    expect(r.candidateCards.some((c) => bad(c.id))).toBe(false);
    expect(r.rentalPool!.some((c) => bad(c.id))).toBe(false);
    expect(allCards.some((c) => bad(c.id))).toBe(true);
  });
  it('allCards に無い id は無視する (確認済み判定にも使わない)', () => {
    const r = buildCardSelectionInputs({
      allCards,
      inventory: [entry('NOPE', false, 4, true)],
      ownedOnly: true,
      contestMode: false,
    });
    expect(r.effectiveOwnedOnly).toBe(false);
    expect(r.uncapLevels['NOPE']).toBeUndefined();
  });
  it('buildUncapLevels はビルダーの uncapLevels と同じ', () => {
    const inv = [entry(A, true, 2, true), entry(B, false, 4, true)];
    expect(buildUncapLevels(allCards, inv, true)).toEqual(
      buildCardSelectionInputs({ allCards, inventory: inv, ownedOnly: true, contestMode: false }).uncapLevels,
    );
    expect(buildUncapLevels(allCards, inv, false)[A]).toBe(4);
  });
});
