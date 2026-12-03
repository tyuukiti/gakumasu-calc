import type { CardInventoryEntry, InventoryEntryState, RawCardInventoryEntry } from '../types/inventory';
import type { SupportCard } from '../types/models';

/**
 * 所持データ (3状態) の正規化と、デッキ選出に渡す候補カード・凸レベル・レンタルプールの構築。
 * デスクトップ版 InventoryCalcService と 1:1 対応。計算結果を両版で揃えるため、
 * 所持データの解釈はここ以外に置かない。
 */

/** エントリの状態を導出する。エントリ無し = 未確認 */
export function getEntryState(entry: CardInventoryEntry | undefined): InventoryEntryState {
  if (!entry) return 'unknown';
  if (entry.owned) return 'owned';
  return entry.confirmed ? 'unowned' : 'unknown';
}

/** 計算上「所持」として扱うか (未確認は所持扱い) */
export function isOwnedForCalc(state: InventoryEntryState): boolean {
  return state !== 'unowned';
}

function toUncap(raw: unknown): number {
  const n = typeof raw === 'number'
    ? raw
    : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return 4;
  return Math.min(4, Math.max(0, Math.trunc(n)));
}

/**
 * 保存データ / インポートJSONを正規化する (冪等)。
 * - 配列でなければ空。card_id が無い要素は捨て、重複は先勝ち。
 * - owned は true のときだけ所持。uncap は 0〜4 に丸め、無ければ 4。
 * - confirmed が無い旧形式: 所持が 1 枚でもあれば未所持は「確認済み未所持」、
 *   所持が無ければ全て「未確認」。owned=true は常に confirmed=true。
 */
export function normalizeInventory(raw: unknown): CardInventoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const kept: { card_id: string; owned: boolean; uncap: number; confirmedRaw: boolean | null }[] = [];
  for (const item of raw) {
    if (item == null || typeof item !== 'object') continue;
    const e = item as RawCardInventoryEntry;
    if (typeof e.card_id !== 'string' || e.card_id === '') continue;
    if (seen.has(e.card_id)) continue;
    seen.add(e.card_id);
    kept.push({
      card_id: e.card_id,
      owned: e.owned === true,
      uncap: toUncap(e.uncap),
      confirmedRaw: typeof e.confirmed === 'boolean' ? e.confirmed : null,
    });
  }
  const anyOwned = kept.some((k) => k.owned);
  return kept.map((k) => ({
    card_id: k.card_id,
    owned: k.owned,
    uncap: k.uncap,
    confirmed: k.owned ? true : (k.confirmedRaw ?? anyOwned),
  }));
}

/** allCards に存在するカードで確認済み (所持 or 確認済み未所持) が 1 件でもあるか */
export function hasConfirmedInventory(inventory: CardInventoryEntry[], allCards: SupportCard[]): boolean {
  const ids = new Set(allCards.map((c) => c.id));
  return inventory.some((e) => e.confirmed && ids.has(e.card_id));
}

export interface InventorySummary {
  owned: number;
  unowned: number;
  unknown: number;
  anyConfirmed: boolean;
}

/** allCards を母数にした所持 / 未所持 / 未確認の枚数 (診断表示用) */
export function summarizeInventory(inventory: CardInventoryEntry[], allCards: SupportCard[]): InventorySummary {
  const entryMap = buildEntryMap(inventory, allCards);
  let owned = 0;
  let unowned = 0;
  for (const c of allCards) {
    const s = getEntryState(entryMap.get(c.id));
    if (s === 'owned') owned++;
    else if (s === 'unowned') unowned++;
  }
  return { owned, unowned, unknown: allCards.length - owned - unowned, anyConfirmed: owned + unowned > 0 };
}

function buildEntryMap(inventory: CardInventoryEntry[], allCards: SupportCard[]): Map<string, CardInventoryEntry> {
  const ids = new Set(allCards.map((c) => c.id));
  const map = new Map<string, CardInventoryEntry>();
  for (const e of inventory) {
    if (ids.has(e.card_id) && !map.has(e.card_id)) map.set(e.card_id, e);
  }
  return map;
}

export interface CardSelectionInputs {
  /** 候補カード (新しい配列) */
  candidateCards: SupportCard[];
  /** allCards 全カード分のキーを持つ凸レベル。所持は申告値、それ以外は 4 */
  uncapLevels: Record<string, number>;
  /** レンタルプール (新しい配列)。所持モードが無効なら undefined (= 全カード所持扱い) */
  rentalPool: SupportCard[] | undefined;
  /** 計算上所持として扱う id (未確認を含む)。所持モードが無効なら全 id */
  ownedIdSet: Set<string>;
  anyConfirmed: boolean;
  /** ownedOnly かつ確認済みが 1 件以上あるときだけ所持モードで計算する */
  effectiveOwnedOnly: boolean;
}

function contestOk(card: SupportCard, contestMode: boolean): boolean {
  return !contestMode || (card.tag !== 'skill' && card.tag !== 'exam_item');
}

/**
 * デッキ選出の入力を構築する。
 * 所持モードで確認済みが 0 件のときは全カード理論値 (OFF) と同じ経路にする。
 * レンタルモードは所持枠5＋レンタル1で評価するため、何も申告していない状態で
 * 1 枚が「レンタル」扱いになるのを避ける。
 */
export function buildCardSelectionInputs(args: {
  allCards: SupportCard[];
  inventory: CardInventoryEntry[];
  ownedOnly: boolean;
  contestMode: boolean;
}): CardSelectionInputs {
  const { allCards, inventory, ownedOnly, contestMode } = args;
  const entryMap = buildEntryMap(inventory, allCards);
  let anyConfirmed = false;
  for (const e of entryMap.values()) {
    if (e.confirmed) { anyConfirmed = true; break; }
  }
  const effectiveOwnedOnly = ownedOnly && anyConfirmed;

  const uncapLevels: Record<string, number> = {};
  const ownedIdSet = new Set<string>();
  for (const c of allCards) {
    if (!effectiveOwnedOnly) {
      uncapLevels[c.id] = 4;
      ownedIdSet.add(c.id);
      continue;
    }
    const entry = entryMap.get(c.id);
    const state = getEntryState(entry);
    uncapLevels[c.id] = state === 'owned' && entry ? entry.uncap : 4;
    if (isOwnedForCalc(state)) ownedIdSet.add(c.id);
  }

  const candidateCards = allCards.filter((c) => ownedIdSet.has(c.id) && contestOk(c, contestMode));
  const rentalPool = effectiveOwnedOnly ? allCards.filter((c) => contestOk(c, contestMode)) : undefined;
  return { candidateCards, uncapLevels, rentalPool, ownedIdSet, anyConfirmed, effectiveOwnedOnly };
}

/** 凸レベル辞書だけが必要な箇所 (パターン適用・最終計算) 向け */
export function buildUncapLevels(
  allCards: SupportCard[],
  inventory: CardInventoryEntry[],
  ownedOnly: boolean,
): Record<string, number> {
  return buildCardSelectionInputs({ allCards, inventory, ownedOnly, contestMode: false }).uncapLevels;
}
