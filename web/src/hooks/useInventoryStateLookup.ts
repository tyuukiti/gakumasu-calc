import { useMemo } from 'react';
import { useAppStore } from '../stores/appStore';
import type { CardInventoryEntry, InventoryEntryState } from '../types/inventory';
import { getEntryState } from '../services/inventoryCalc';

export interface InventoryStateLookupResult {
  entry: CardInventoryEntry | undefined;
  state: InventoryEntryState;
}

/** 所持データから card_id → エントリ/状態 を引く (編成一覧の各行で使う) */
export function useInventoryStateLookup(): (cardId: string) => InventoryStateLookupResult {
  const inventory = useAppStore((s) => s.inventory);
  return useMemo(() => {
    const map = new Map(inventory.map((e) => [e.card_id, e]));
    return (cardId: string) => {
      const entry = map.get(cardId);
      return { entry, state: getEntryState(entry) };
    };
  }, [inventory]);
}
