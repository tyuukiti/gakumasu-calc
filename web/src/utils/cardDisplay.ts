/**
 * カード表示用の共通定義 (属性色・ラベル)。
 * データの type は 'vo' | 'da' | 'vi' | 'as'。旧コードの 'all' キーも互換のため残す。
 */

/**
 * Vo/Da/Vi の属性色は「文字 / 背景 / バー」の3役だけ (値は styles/index.css)。
 * コンポーネント側で var(--color-*) を直接書いたり独自の対応表を持ったりせず、ここから import する。
 */
/** 文字色 */
export const STAT_TEXT: Record<string, string> = {
  vo: 'var(--color-vo-text)',
  da: 'var(--color-da-text)',
  vi: 'var(--color-vi-text)',
};

/** 背景色 (行・バッジ・バーの溝・文字を載せるバーの塗り) */
export const STAT_BG: Record<string, string> = {
  vo: 'var(--color-vo-bg)',
  da: 'var(--color-da-bg)',
  vi: 'var(--color-vi-bg)',
};

/** バーの塗り色。上に文字は載せない (文字を載せるバーは STAT_BG + STAT_TEXT で塗る) */
export const STAT_BAR: Record<string, string> = {
  vo: 'var(--color-vo-bar)',
  da: 'var(--color-da-bar)',
  vi: 'var(--color-vi-bar)',
};

/** カード属性バッジの背景 (Vo/Da/Vi + As) */
export const TYPE_BG: Record<string, string> = {
  ...STAT_BG,
  as: 'var(--color-all-bg)',
  all: 'var(--color-all-bg)',
};

/** カード属性バッジの文字 (Vo/Da/Vi + As) */
export const TYPE_TEXT: Record<string, string> = {
  ...STAT_TEXT,
  as: 'var(--color-all-text)',
  all: 'var(--color-all-text)',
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
