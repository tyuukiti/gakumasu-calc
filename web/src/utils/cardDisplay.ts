/**
 * カード表示用の共通定義 (属性色・ラベル)。
 * データの type は 'vo' | 'da' | 'vi' | 'as'。旧コードの 'all' キーも互換のため残す。
 */
export const TYPE_BG: Record<string, string> = {
  vo: 'var(--color-vo-bg)',
  da: 'var(--color-da-bg)',
  vi: 'var(--color-vi-bg)',
  as: 'var(--color-all-bg)',
  all: 'var(--color-all-bg)',
};

export const TYPE_TEXT: Record<string, string> = {
  vo: 'var(--color-vo-text)',
  da: 'var(--color-da-text)',
  vi: 'var(--color-vi-text)',
  as: '#2e7d32',
  all: '#2e7d32',
};

export const TYPE_LABELS: Record<string, string> = {
  vo: 'Vo',
  da: 'Da',
  vi: 'Vi',
  as: 'As',
  all: 'All',
};

export const PLAN_LABELS: Record<string, string> = {
  sense: 'センス',
  logic: 'ロジック',
  anomaly: 'アノマリー',
  free: 'フリー',
};

export const PLAN_LABELS_SHORT: Record<string, string> = {
  sense: 'セ',
  logic: 'ロ',
  anomaly: 'ア',
  free: 'フリー',
};

export const STAT_COLORS: Record<string, string> = {
  vo: 'var(--color-vo)',
  da: 'var(--color-da)',
  vi: 'var(--color-vi)',
};
