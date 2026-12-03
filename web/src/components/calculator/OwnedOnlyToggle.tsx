import { useCalcStore } from '../../stores/calcStore';
import { trackEvent } from '../../utils/analytics';

/**
 * 計算モードの切替。ON (既定) = 所持カードで計算 (確認済みは申告どおり、未確認は完凸所持扱い)。
 * OFF = 全カード完凸の理論値。
 */
export default function OwnedOnlyToggle() {
  const ownedOnly = useCalcStore((s) => s.ownedOnly);
  const setOwnedOnly = useCalcStore((s) => s.setOwnedOnly);

  return (
    <label
      className="flex items-center gap-2 cursor-pointer select-none"
      title="確認済みは申告どおり、未確認は完凸所持扱い。オフで全カード理論値"
    >
      <input
        type="checkbox"
        checked={ownedOnly}
        onChange={(e) => {
          trackEvent('owned_only_toggled', { enabled: e.target.checked });
          setOwnedOnly(e.target.checked);
        }}
        className="w-4 h-4 accent-[var(--color-accent)] rounded"
      />
      <span className="text-sm text-gray-700">所持カードで計算</span>
    </label>
  );
}
