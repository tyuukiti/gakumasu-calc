/** 所持データの状態。未確認は計算では「完凸所持」として扱う */
export type InventoryEntryState = 'unknown' | 'unowned' | 'owned';

export interface CardInventoryEntry {
  card_id: string;
  owned: boolean;
  uncap: number;
  /** 確認済みか。false=未確認。owned=true なら常に true (正規化で保証) */
  confirmed: boolean;
}

/** 保存データ・インポートJSONの生の形。旧形式は confirmed を持たない */
export interface RawCardInventoryEntry {
  card_id?: unknown;
  owned?: unknown;
  uncap?: unknown;
  confirmed?: unknown;
}
