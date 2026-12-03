import { create } from 'zustand';

/** 連続操作をまとめる待ち時間 (ms)。帯を 0→1→2 と続けて押しても計算は 1 回 */
export const RECALC_DEBOUNCE_MS = 800;

interface RecalcState {
  /** 再計算が予約中または実行中 (「再計算中…」の表示に使う) */
  pending: boolean;
  /**
   * 再計算を予約する。すぐには走らせず、操作の表示 (帯の選択・「再計算中…」) を先に描画させてから
   * 待ち時間後に 1 回だけ実行する。待ち時間内に再度呼ばれたら予約を置き換える。
   */
  schedule: (run: () => void) => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;

export const useRecalcStore = create<RecalcState>((set) => ({
  pending: false,
  schedule: (run) => {
    set({ pending: true });
    if (timer != null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      try {
        run();
      } finally {
        set({ pending: false });
      }
    }, RECALC_DEBOUNCE_MS);
  },
}));
