import { useState, useMemo } from 'react';
import { useAppStore } from '../stores/appStore';
import { initializeFromCards, exportInventoryJson, importInventoryJson } from '../services/inventory';
import {
  applyCardStateToAll,
  cardStateChangeEvent,
  countInventory,
  filterInventoryCards,
  sortInventoryCards,
  type BulkStateMode,
  type InventoryOwnedFilter,
  type InventorySortMode,
} from '../services/inventoryView';
import { trackEvent } from '../utils/analytics';
import InventoryFilters from '../components/inventory/InventoryFilters';
import CardTile from '../components/inventory/CardTile';
import ImportExportPanel from '../components/inventory/ImportExportPanel';

export default function InventoryPage() {
  const { cards, inventory, applyInventory, setCardState } = useAppStore();
  const [filterText, setFilterText] = useState('');
  const [filterRarity, setFilterRarity] = useState('すべて');
  const [filterType, setFilterType] = useState('すべて');
  const [filterOwned, setFilterOwned] = useState<InventoryOwnedFilter>('すべて');
  const [sortMode, setSortMode] = useState<InventorySortMode>('default');
  const [unownedLast, setUnownedLast] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  // 全カード分のエントリ (無いカードは未確認) をメモリ上で揃える。保存は編集時に行う
  const entries = useMemo(() => initializeFromCards(cards, inventory), [cards, inventory]);

  const entryMap = useMemo(() => new Map(entries.map(e => [e.card_id, e])), [entries]);

  const filtered = useMemo(() => {
    const matched = filterInventoryCards(cards, entryMap, {
      text: filterText,
      rarity: filterRarity,
      type: filterType,
      owned: filterOwned,
    });
    return sortInventoryCards(matched, entryMap, sortMode, unownedLast);
  }, [cards, filterText, filterRarity, filterType, filterOwned, entryMap, sortMode, unownedLast]);

  const counts = useMemo(() => countInventory(entries), [entries]);

  const handleExport = () => {
    const json = exportInventoryJson(entries);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gakumasu_inventory.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('エクスポートしました');
    trackEvent('inventory_exported', { owned_count: counts.owned });
  };

  const handleImport = (json: string) => {
    try {
      const imported = importInventoryJson(json);
      const merged = initializeFromCards(cards, imported);
      applyInventory(merged);
      const ownedCount = imported.filter(e => e.owned).length;
      setStatusMessage(`インポートしました (${ownedCount}枚所持)`);
      trackEvent('inventory_imported', { owned_count: ownedCount });
    } catch {
      setStatusMessage('インポートエラー: 不正なJSONファイルです');
      trackEvent('inventory_import_error');
    }
  };

  const applyToVisible = (mode: BulkStateMode, eventName: string) => {
    const visibleIds = new Set(filtered.map(c => c.id));
    applyInventory(applyCardStateToAll(entries, visibleIds, mode));
    trackEvent(eventName, { count: filtered.length });
  };

  return (
    <div>
      <div className="mb-3">
        <h2 className="text-xl font-bold">サポートカード所持管理</h2>
        <p className="text-sm text-gray-500">
          所持 {counts.owned} / {counts.total} 枚（未確認 {counts.unknown}）
          <span className="ml-2">(表示: {filtered.length}枚)</span>
        </p>
      </div>

      <InventoryFilters
        filterText={filterText} setFilterText={setFilterText}
        filterRarity={filterRarity} setFilterRarity={setFilterRarity}
        filterType={filterType} setFilterType={setFilterType}
        filterOwned={filterOwned} setFilterOwned={setFilterOwned}
        sortMode={sortMode} setSortMode={setSortMode}
        unownedLast={unownedLast} setUnownedLast={setUnownedLast}
      />

      <div className="flex items-center justify-between mb-3">
        <ImportExportPanel
          onExport={handleExport}
          onImport={handleImport}
          onSelectAll={() => applyToVisible('owned', 'select_all_visible')}
          onDeselectAll={() => applyToVisible('unowned', 'deselect_all_visible')}
          onResetUnknown={() => applyToVisible('unknown', 'unknown_all_visible')}
        />
      </div>

      <p className="text-xs text-gray-500 mb-2">
        帯をタップ: 未＝持っていない、0〜4＝凸数。何も選んでいないカードは未確認（完凸所持として計算）。
      </p>

      <div className="bg-white rounded-lg shadow-sm overflow-hidden p-0 sm:overflow-visible sm:p-3">
        <div className="grid grid-cols-1 gap-0 sm:grid-cols-3 sm:gap-2 md:grid-cols-4 lg:grid-cols-5">
          {filtered.map(card => {
            const entry = entryMap.get(card.id) ?? { card_id: card.id, owned: false, uncap: 4, confirmed: false };
            return (
              <CardTile
                key={card.id}
                card={card}
                entry={entry}
                onChangeState={(next) => {
                  const ev = cardStateChangeEvent(card.id, entryMap.get(card.id), next);
                  if (ev) trackEvent(ev.name, ev.params);
                  setCardState(card.id, next);
                }}
              />
            );
          })}
        </div>
      </div>

      {statusMessage && (
        <p className="text-sm text-green-600 mt-2">{statusMessage}</p>
      )}
    </div>
  );
}
