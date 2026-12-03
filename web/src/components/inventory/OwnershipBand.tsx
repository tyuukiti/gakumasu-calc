import type { BandValue } from '../../services/inventoryView';

interface Props {
  value: BandValue;
  onChange: (next: BandValue) => void;
  /** 帯全体の aria-label (例: 「カード名 の所持状態」) */
  label: string;
  /**
   * touch = 36×40 (スマホ) / compact = 30×28 (PC) / responsive = sm 未満 touch、sm 以上 compact /
   * dense = 32×32、sm 以上 compact (編成一覧の行。除外ボタンと高さを揃える)
   */
  size?: 'touch' | 'compact' | 'responsive' | 'dense';
  /** sm 以上で帯を親の幅いっぱいに広げ、区画を等分する (size='responsive' のときだけ有効) */
  fluid?: boolean;
  className?: string;
}

const SEGMENTS: { key: BandValue; text: string; title: string }[] = [
  { key: 'unowned', text: '未', title: '未所持' },
  { key: 0, text: '0', title: '0凸で所持' },
  { key: 1, text: '1', title: '1凸で所持' },
  { key: 2, text: '2', title: '2凸で所持' },
  { key: 3, text: '3', title: '3凸で所持' },
  { key: 4, text: '4', title: '4凸で所持' },
];

const SIZE_CLASS: Record<NonNullable<Props['size']>, string> = {
  touch: 'w-9 h-10 text-sm',
  compact: 'w-[30px] h-7 text-[13px]',
  responsive: 'w-9 h-10 text-sm sm:w-[30px] sm:h-7 sm:text-[13px]',
  dense: 'w-8 h-8 text-sm sm:w-[30px] sm:h-7 sm:text-[13px]',
};

/** responsive の fluid 版。sm 以上は固定幅をやめ、親の幅を 6 等分する */
const FLUID_SIZE_CLASS = 'w-9 h-10 text-sm sm:w-auto sm:flex-1 sm:min-w-0 sm:h-7 sm:text-[13px]';

const BASE_CLASS =
  'inline-flex items-center justify-center rounded-md border font-semibold select-none cursor-pointer transition-colors ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]';

function segmentClass(selected: boolean, key: BandValue, sizeClass: string): string {
  let color: string;
  if (!selected) color = 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50';
  else if (key === 'unowned') color = 'bg-gray-600 border-gray-600 text-white';
  else color = 'bg-[var(--color-accent)] border-[var(--color-accent)] text-white';
  return `${BASE_CLASS} ${sizeClass} ${color}`;
}

/**
 * 所持状態の入力帯「未 0 1 2 3 4」。どの区画も非選択 = 未確認。
 * 選択中の区画を押しても何も起きない (未確認へ戻すのは一括操作で行う)。
 * 親の行/タイルのクリックと衝突しないよう、帯のルートでクリックを止める。
 */
export default function OwnershipBand({ value, onChange, label, size = 'responsive', fluid = false, className = '' }: Props) {
  const isFluid = fluid && size === 'responsive';
  const sizeClass = isFluid ? FLUID_SIZE_CLASS : SIZE_CLASS[size];
  return (
    <div
      role="group"
      aria-label={label}
      className={`inline-flex gap-1 shrink-0 ${isFluid ? 'sm:flex sm:w-full' : ''} ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {SEGMENTS.map((seg) => {
        const selected = value === seg.key;
        return (
          <button
            key={String(seg.key)}
            type="button"
            aria-pressed={selected}
            title={seg.title}
            className={segmentClass(selected, seg.key, sizeClass)}
            onClick={() => {
              if (!selected) onChange(seg.key);
            }}
          >
            {seg.text}
          </button>
        );
      })}
    </div>
  );
}
