import { useCalcStore } from '../../stores/calcStore';
import type { PlanType } from '../../types/enums';
import { trackEvent, trackFunnelStep } from '../../utils/analytics';

const PLAN_TYPES: { value: PlanType; label: string }[] = [
  { value: 'sense', label: 'センス' },
  { value: 'logic', label: 'ロジック' },
  { value: 'anomaly', label: 'アノマリー' },
];

export default function PlanTypeSelector() {
  const selectedPlanType = useCalcStore((s) => s.selectedPlanType);
  const setSelectedPlanType = useCalcStore((s) => s.setSelectedPlanType);

  return (
    // 狭幅では選択肢が見出しの横に収まらないので、選択肢の並びごと次の行へ送る (文字の途中で折り返さない)
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <label className="text-sm font-semibold text-gray-700 shrink-0">育成タイプ</label>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {PLAN_TYPES.map(({ value, label }) => (
          <label key={value} className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
            <input
              type="radio"
              name="planType"
              value={value}
              checked={selectedPlanType === value}
              onChange={() => {
                trackEvent('plan_type_selected', { plan_type: value });
                trackFunnelStep('calculator', 2, 'config_set');
                setSelectedPlanType(value);
              }}
              className="accent-[var(--color-accent)]"
            />
            <span className="text-sm">{label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
