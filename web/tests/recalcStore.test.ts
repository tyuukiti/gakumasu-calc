import { describe, it, expect, vi, afterEach } from 'vitest';
import { useRecalcStore, RECALC_DEBOUNCE_MS } from '../src/stores/recalcStore';

/**
 * 帯からの再計算の予約: 連続操作は待ち時間後に 1 回だけ実行し、その間は pending。
 */
describe('recalcStore.schedule', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('連続した schedule は待ち時間後に 1 回だけ実行され、完了まで pending', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const s = useRecalcStore.getState();
    s.schedule(run);
    s.schedule(run);
    s.schedule(run);
    expect(useRecalcStore.getState().pending).toBe(true);
    expect(run).not.toHaveBeenCalled();

    vi.advanceTimersByTime(RECALC_DEBOUNCE_MS - 1);
    expect(run).not.toHaveBeenCalled();
    expect(useRecalcStore.getState().pending).toBe(true);

    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
    expect(useRecalcStore.getState().pending).toBe(false);
  });

  it('待ち時間内の再予約は最後の関数だけを実行する', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    useRecalcStore.getState().schedule(first);
    vi.advanceTimersByTime(RECALC_DEBOUNCE_MS / 2);
    useRecalcStore.getState().schedule(second);
    vi.advanceTimersByTime(RECALC_DEBOUNCE_MS / 2);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    vi.advanceTimersByTime(RECALC_DEBOUNCE_MS / 2);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('実行中に例外が出ても pending は false に戻る', () => {
    vi.useFakeTimers();
    useRecalcStore.getState().schedule(() => {
      throw new Error('boom');
    });
    expect(() => vi.advanceTimersByTime(RECALC_DEBOUNCE_MS)).toThrow('boom');
    expect(useRecalcStore.getState().pending).toBe(false);
  });
});
