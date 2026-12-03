import type { SupportCard } from '../../types/models';
import type { CardInventoryEntry } from '../../types/inventory';
import { getEntryState } from '../../services/inventoryCalc';
import { entryToBandValue, type BandValue } from '../../services/inventoryView';
import { TYPE_BG, TYPE_TEXT, TYPE_LABELS, PLAN_LABELS } from '../../utils/cardDisplay';
import OwnershipBand from './OwnershipBand';

interface Props {
  card: SupportCard;
  entry: CardInventoryEntry;
  onChangeState: (next: BandValue) => void;
}

/**
 * 所持管理の 1 カード。sm 未満は 1 行 1 枚の行形式、sm 以上はグリッドのタイル。
 * 操作は帯「未 0 1 2 3 4」だけ (タイル全体のタップでは何も起きない)。
 */
export default function CardTile({ card, entry, onChangeState }: Props) {
  const state = getEntryState(entry);
  const typeBg = TYPE_BG[card.type] ?? TYPE_BG.all;
  const typeText = TYPE_TEXT[card.type] ?? TYPE_TEXT.all;

  const bgClass = state === 'unowned' ? 'bg-gray-50' : 'bg-white';
  const ownedStyle = state === 'owned'
    ? { backgroundColor: `color-mix(in srgb, ${typeBg} 45%, white)` }
    : undefined;

  const rarityBadge = (extra: string) => (
    <span className={`shrink-0 text-[11px] font-bold px-1 rounded bg-white/70 text-gray-700 ${extra}`}>
      {card.rarity}
    </span>
  );

  return (
    <div
      className={`flex flex-col gap-2 px-2 py-2.5 border-b border-gray-200 last:border-b-0 sm:border sm:last:border-b sm:rounded-lg sm:p-2.5 ${bgClass}`}
      style={ownedStyle}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        {state === 'owned' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4 shrink-0 text-green-600 sm:hidden"
          >
            <path d="M3 8.5l3.2 3L13 4.5" />
          </svg>
        )}
        <span
          className={`flex-1 min-w-0 truncate text-[15px] font-semibold sm:text-sm ${state === 'unowned' ? 'text-gray-400' : 'text-gray-800'}`}
          title={card.name}
        >
          {card.name}
        </span>
        {rarityBadge('sm:hidden')}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-stretch sm:gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {rarityBadge('hidden sm:inline')}
          <span
            className="text-[11px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap"
            style={{ backgroundColor: typeBg, color: typeText }}
          >
            {TYPE_LABELS[card.type] ?? card.type} {PLAN_LABELS[card.plan] ?? card.plan}
          </span>
        </div>
        {/* グリッドのタイルは固定幅の帯 (200px) より狭くなるので、sm 以上はタイル幅に合わせて等分する (fluid) */}
        <OwnershipBand
          value={entryToBandValue(entry)}
          onChange={onChangeState}
          label={`${card.name} の所持状態`}
          fluid
        />
      </div>
    </div>
  );
}
