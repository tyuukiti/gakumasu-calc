import { useAppStore } from '../../stores/appStore';
import { useRecalcStore } from '../../stores/recalcStore';
import type { CardScore } from '../../types/results';
import { useInventoryStateLookup } from '../../hooks/useInventoryStateLookup';
import { bandValueToState, entryToBandValue, type BandValue } from '../../services/inventoryView';
import { trackEvent } from '../../utils/analytics';
import OwnershipBand from '../inventory/OwnershipBand';

interface Props {
  cs: CardScore;
  mode: 'calc' | 'hif';
  /** 所持データを書き込んだ後に予約実行する再計算 (そのページの executeCalculate) */
  onAfterChange: () => void;
  size?: 'touch' | 'compact' | 'responsive' | 'dense';
  className?: string;
}

/**
 * 編成一覧の各カードに付ける所持申告の帯。押すと所持データに書き込み、再計算を予約する
 * (帯の表示と「再計算中…」を先に描画し、連続操作は 1 回にまとめる)。
 * 「持ってない」「凸が違う」を順に申告していけば、未確認を完凸所持として出した編成が
 * 自分の手持ちの編成に収束する。
 */
export default function DeckCardOwnershipBand({ cs, mode, onAfterChange, size = 'dense', className = '' }: Props) {
  const lookup = useInventoryStateLookup();
  const setCardState = useAppStore((s) => s.setCardState);
  const { entry, state } = lookup(cs.card.id);

  const handleChange = (next: BandValue) => {
    trackEvent('deck_card_state_set', {
      card_id: cs.card.id,
      card_name: cs.card.name,
      mode,
      prev_state: state,
      state_after: bandValueToState(next),
      uncap_after: typeof next === 'number' ? next : null,
      is_rental: cs.is_rental,
    });
    setCardState(cs.card.id, next);
    useRecalcStore.getState().schedule(onAfterChange);
  };

  return (
    <OwnershipBand
      value={entryToBandValue(entry)}
      onChange={handleChange}
      label={`${cs.card.name} の所持状態`}
      size={size}
      className={className}
    />
  );
}

/** 未確認カードの印。所持管理で申告していないため完凸所持として計算されていることを示す */
export function UnknownBadge() {
  return (
    <span
      className="text-[10px] font-bold px-1 py-0.5 rounded bg-amber-50 text-amber-700 shrink-0"
      title="所持管理で未確認のカード（完凸所持として計算）"
    >
      未確認
    </span>
  );
}
