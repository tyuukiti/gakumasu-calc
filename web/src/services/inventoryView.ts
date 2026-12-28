import type { CardInventoryEntry, InventoryEntryState } from '../types/inventory';
import type { SupportCard } from '../types/models';
import { getEntryState } from './inventoryCalc';

/**
 * 所持管理画面・編成一覧の「未 0 1 2 3 4」帯と、所持一覧のフィルタ/並び替えの純粋ロジック。
 * コンポーネントテストが無いので、画面側の判断はここに寄せて単体テストする。
 */

/** 帯が表す値。'unknown' = どの区画も非選択 (未確認) */
export type BandValue = 'unknown' | 'unowned' | number;

export type InventoryOwnedFilter = 'すべて' | '所持' | '未所持' | '未確認';
export type InventorySortMode = 'default' | 'rarity' | 'uncap';
export type BulkStateMode = 'owned' | 'unowned' | 'unknown';

export const INVENTORY_OWNED_FILTERS: InventoryOwnedFilter[] = ['すべて', '所持', '未所持', '未確認'];

export function bandValueToState(value: BandValue): InventoryEntryState {
  return typeof value === 'number' ? 'owned' : value;
}

export function entryToBandValue(entry: CardInventoryEntry | undefined): BandValue {
  const state = getEntryState(entry);
  if (state === 'owned') return entry!.uncap;
  return state;
}

/** 帯の値をエントリに適用する (入力は破壊しない)。未所持にしても凸数は保持する */
export function applyCardState(entry: CardInventoryEntry, value: BandValue): CardInventoryEntry {
  if (typeof value === 'number') {
    return { ...entry, owned: true, confirmed: true, uncap: Math.min(4, Math.max(0, Math.trunc(value))) };
  }
  if (value === 'unowned') return { ...entry, owned: false, confirmed: true };
  return { ...entry, owned: false, confirmed: false };
}

/** 一括操作。所持にするときは各カードの凸数を保持する */
export function applyCardStateToAll(
  entries: CardInventoryEntry[],
  ids: Set<string>,
  mode: BulkStateMode,
): CardInventoryEntry[] {
  return entries.map((e) => {
    if (!ids.has(e.card_id)) return e;
    if (mode === 'owned') return applyCardState(e, e.uncap);
    return applyCardState(e, mode);
  });
}

export function matchesOwnedFilter(state: InventoryEntryState, filter: InventoryOwnedFilter): boolean {
  switch (filter) {
    case '所持': return state === 'owned';
    case '未所持': return state === 'unowned';
    case '未確認': return state === 'unknown';
    default: return true;
  }
}

/** 「未所持を後ろに」の並び順: 所持 → 未確認 (要確認なので前) → 未所持 */
export function ownedRank(state: InventoryEntryState): number {
  if (state === 'owned') return 0;
  if (state === 'unknown') return 1;
  return 2;
}

export interface InventoryCounts {
  owned: number;
  unowned: number;
  unknown: number;
  total: number;
}

export function countInventory(entries: CardInventoryEntry[]): InventoryCounts {
  const c: InventoryCounts = { owned: 0, unowned: 0, unknown: 0, total: entries.length };
  for (const e of entries) {
    const s = getEntryState(e);
    if (s === 'owned') c.owned++;
    else if (s === 'unowned') c.unowned++;
    else c.unknown++;
  }
  return c;
}

export interface CardStateChangeEvent {
  name: 'card_ownership_toggled' | 'card_uncap_changed';
  params: Record<string, unknown>;
}

/** 所持管理画面での帯操作を計測イベントに写す。状態が変わらなければ null */
export function cardStateChangeEvent(
  cardId: string,
  prev: CardInventoryEntry | undefined,
  next: BandValue,
): CardStateChangeEvent | null {
  const prevState = getEntryState(prev);
  const nextState = bandValueToState(next);
  if (prevState === 'owned' && nextState === 'owned') {
    if (prev!.uncap === next) return null;
    return {
      name: 'card_uncap_changed',
      params: { card_id: cardId, uncap_level: next, state_after: 'owned', source: 'inventory' },
    };
  }
  if (prevState === nextState) return null;
  const params: Record<string, unknown> = {
    card_id: cardId,
    owned_after: nextState === 'owned',
    state_after: nextState,
    source: 'inventory',
  };
  if (typeof next === 'number') params.uncap_level = next;
  return { name: 'card_ownership_toggled', params };
}

// ─── 一覧のフィルタ / 並び替え ───

const RARITY_ORDER: Record<string, number> = { SSR: 0, SR: 1, R: 2 };
const TYPE_ORDER: Record<string, number> = { vo: 0, da: 1, vi: 2, as: 3, all: 3 };

export function cardIdNumber(id: string): number {
  const m = id.match(/(\d+)$/);
  return m ? parseInt(m[1], 10) : 0;
}

/**
 * 並び替えに使う凸数の順位 (大きいほど前)。帯の表示どおりに並べる: 所持は凸数 (4→0)、
 * その後ろに未確認、最後に未所持。未確認・未所持のエントリも uncap (既定 4) を保持しているが、
 * 帯には出ない値なので並び順には使わない (使うと 4凸の所持カードの間に混ざる)
 */
export function uncapSortRank(entry: CardInventoryEntry | undefined): number {
  const state = getEntryState(entry);
  if (state === 'owned') return entry!.uncap;
  return state === 'unknown' ? -1 : -2;
}

export interface InventoryFilterOptions {
  text: string;
  rarity: string;
  type: string;
  owned: InventoryOwnedFilter;
}

export function filterInventoryCards(
  cards: SupportCard[],
  entryMap: Map<string, CardInventoryEntry>,
  f: InventoryFilterOptions,
): SupportCard[] {
  const text = f.text.toLowerCase();
  return cards.filter((card) => {
    if (text && !card.name.toLowerCase().includes(text)) return false;
    if (f.rarity !== 'すべて' && card.rarity !== f.rarity) return false;
    if (f.type !== 'すべて' && card.type !== f.type) return false;
    return matchesOwnedFilter(getEntryState(entryMap.get(card.id)), f.owned);
  });
}

export function sortInventoryCards(
  cards: SupportCard[],
  entryMap: Map<string, CardInventoryEntry>,
  sortMode: InventorySortMode,
  unownedLast: boolean,
): SupportCard[] {
  return [...cards].sort((a, b) => {
    if (unownedLast) {
      const oa = ownedRank(getEntryState(entryMap.get(a.id)));
      const ob = ownedRank(getEntryState(entryMap.get(b.id)));
      if (oa !== ob) return oa - ob;
    }
    const ra = RARITY_ORDER[a.rarity] ?? 3;
    const rb = RARITY_ORDER[b.rarity] ?? 3;
    const ua = uncapSortRank(entryMap.get(a.id));
    const ub = uncapSortRank(entryMap.get(b.id));
    if (sortMode === 'uncap') {
      if (ua !== ub) return ub - ua;
      if (ra !== rb) return ra - rb;
    } else if (sortMode === 'rarity') {
      if (ra !== rb) return ra - rb;
      if (ua !== ub) return ub - ua;
    } else {
      if (ra !== rb) return ra - rb;
      const ta = TYPE_ORDER[a.type] ?? 3;
      const tb = TYPE_ORDER[b.type] ?? 3;
      if (ta !== tb) return ta - tb;
    }
    return cardIdNumber(b.id) - cardIdNumber(a.id);
  });
}
