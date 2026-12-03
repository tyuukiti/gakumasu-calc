import { useRecalcStore } from '../../stores/recalcStore';

/**
 * 帯からの再計算が予約・実行中のあいだ「再計算中…」を出す。
 * 「計算結果」「選択デッキ」の見出しと同じ行に置くこと (独立行にすると出入りのたびに下の内容がずれる)。
 */
export default function RecalcIndicator({ className = '' }: { className?: string }) {
  const pending = useRecalcStore((s) => s.pending);
  if (!pending) return null;
  return (
    <span role="status" aria-live="polite" className={`text-sm text-[var(--color-accent)] ${className}`}>
      再計算中…
    </span>
  );
}
