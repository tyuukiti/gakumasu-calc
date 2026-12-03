import type { CardInventoryEntry } from '../types/inventory'
import type { SupportCard } from '../types/models'
import { normalizeInventory } from './inventoryCalc'

const STORAGE_KEY = 'gakumasu_inventory'

/** 保存データを読む。旧形式 (confirmed 無し) は normalizeInventory の移行規則で 3 状態に変換する */
export function loadInventory(): CardInventoryEntry[] {
  try {
    const json = localStorage.getItem(STORAGE_KEY)
    if (!json) return []
    return normalizeInventory(JSON.parse(json))
  } catch {
    return []
  }
}

/** 保存。localStorage が無い / 使えない環境 (node テスト・容量超過) では黙って諦め、メモリ上の状態だけ更新する */
export function saveInventory(entries: CardInventoryEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // no-op
  }
}

/** 全カード分のエントリを揃える。無いカードは未確認 (計算では完凸所持扱い) */
export function initializeFromCards(
  allCards: SupportCard[],
  existing: CardInventoryEntry[]
): CardInventoryEntry[] {
  const existingMap = new Map(existing.map(e => [e.card_id, e]))
  return allCards.map(card => {
    const entry = existingMap.get(card.id)
    if (entry) return entry
    return { card_id: card.id, owned: false, uncap: 4, confirmed: false }
  })
}

export function exportInventoryJson(entries: CardInventoryEntry[]): string {
  return JSON.stringify(entries, null, 2)
}

export function importInventoryJson(json: string): CardInventoryEntry[] {
  const parsed = JSON.parse(json)
  if (!Array.isArray(parsed)) throw new Error('Invalid format')
  return normalizeInventory(parsed)
}
