import { useEffect } from 'react';
import { useAppStore } from '../stores/appStore';
import { useHifStore } from '../stores/hifStore';
import { useCalcStore } from '../stores/calcStore';
import { trackEvent } from '../utils/analytics';
import ScheduleConfig from '../components/hif/ScheduleConfig';
import HifBulkSettings from '../components/hif/HifBulkSettings';
import HifSchedulePresets from '../components/hif/HifSchedulePresets';
import HifConditionPresets from '../components/hif/HifConditionPresets';
import HifBonusConfig from '../components/hif/HifBonusConfig';
import HifPouchConfig from '../components/hif/HifPouchConfig';
import { useHifPouchCounts } from '../components/hif/useHifPouchCounts';
import HifOverflowPenaltyToggle from '../components/hif/HifOverflowPenaltyToggle';
import SpCountConfig from '../components/hif/SpCountConfig';
import HifResultDisplay from '../components/hif/HifResultDisplay';
import DiagnosticCopyButton from '../components/calculator/DiagnosticCopyButton';
import ShareResultButton from '../components/calculator/ShareResultButton';
import SharedResultBanner from '../components/calculator/SharedResultBanner';
import { useSharedResultFromUrl } from '../hooks/useSharedResultFromUrl';
import HifPatternResultList from '../components/hif/HifPatternResultList';
import HifDeckCardList from '../components/hif/HifDeckCardList';
import PlanTypeSelector from '../components/calculator/PlanTypeSelector';
import EventCountConfig from '../components/calculator/EventCountConfig';
import OwnedOnlyToggle from '../components/calculator/OwnedOnlyToggle';
import ContestModeToggle from '../components/calculator/ContestModeToggle';
import RequiredCardSelector from '../components/calculator/RequiredCardSelector';
import ExcludedCardSelector from '../components/calculator/ExcludedCardSelector';
import CharacterSelector from '../components/calculator/CharacterSelector';
import MemoryBonusInput from '../components/calculator/MemoryBonusInput';

export default function HifPage() {
  const { plans } = useAppStore();
  const { executeCalculate, errorMessage, calculationResult, deckResults, applySharedResult } = useHifStore();

  // HIFページ訪問イベント (一般の page_view と別に HIF 専用シグナルとして送る)
  useEffect(() => {
    trackEvent('hif_page_viewed');
  }, []);

  // イベント回数が HIF 向けでなければ、既定のテンプレート (プルダウンの先頭) を適用する。
  // 共有 URL の復元より先に走らせる (復元された回数を上書きしないため、この effect を先に置く)
  const ensureDefaultTemplate = useCalcStore((s) => s.ensureDefaultTemplate);
  useEffect(() => {
    ensureDefaultTemplate('hif');
  }, [ensureDefaultTemplate]);

  // 共有 URL (#s=...) で開かれた場合は共有元の結果を復元して表示する
  const shareError = useSharedResultFromUrl('hif', applySharedResult);

  // ポーチ (カスタムPアイテム) の自動加算分。イベント回数欄の「（＋ポーチ N）」表示に使う
  const pouchCounts = useHifPouchCounts();

  const hifPlan = plans.find((p) => p.id === 'hif');

  if (!hifPlan) {
    return (
      <div>
        <h2 className="text-xl font-bold mb-4">HIF (Hatsuboshi IDOL FESTIVAL)</h2>
        <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-4">
          <p className="text-sm text-yellow-800">
            HIFプランデータの読み込みに失敗しました。Data/Plans/hif.yaml を確認してください。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">HIF (Hatsuboshi IDOL FESTIVAL)</h2>

      {/* 共有結果の表示中バナー (共有 URL で開いたとき) */}
      <SharedResultBanner mode="hif" />
      {shareError && (
        <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3 mb-4">
          <p className="text-sm text-yellow-800">{shareError}</p>
        </div>
      )}

      <div className="bg-white rounded-lg p-4 shadow-sm mb-4 space-y-4">
        {/* 育成タイプ */}
        <PlanTypeSelector />

        {/* 一括設定 (囲いの外) */}
        <HifBulkSettings />

        {/* スケジュール調整: プリセット + 個別調整 (育成タイプの次に配置) */}
        <div className="space-y-3 bg-white rounded-md p-3 border border-gray-200">
          <HifSchedulePresets />
          <ScheduleConfig />
        </div>

        {/* HIFボーナス (囲いの外、SP枚数設定の上) */}
        <HifBonusConfig />

        {/* カスタムPアイテム (ポーチ): 日程から発動回数を自動集計してイベント回数へ加算 */}
        <HifPouchConfig />

        {/* SP枚数設定（Vo/Da/Vi 独立） */}
        <SpCountConfig />

        {/* イベント回数 (HIFテンプレートで絞り込み。ポーチの自動加算分を各欄の横に表示) */}
        <EventCountConfig planIdOverride="hif" autoCounts={{ label: 'ポーチ', counts: pouchCounts.counts }} />

        {/* 必須カード */}
        <RequiredCardSelector />

        {/* 除外カード */}
        <ExcludedCardSelector />

        {/* キャラ選択 */}
        <CharacterSelector />

        {/* 持ち込みメモリー */}
        <MemoryBonusInput />

        {/* 全体プリセット (このタブの入力条件一式を保存・呼び出し) */}
        <HifConditionPresets />

        <div className="flex items-center gap-4 flex-wrap">
          <OwnedOnlyToggle />
          <ContestModeToggle />
          <HifOverflowPenaltyToggle />
          <button
            onClick={executeCalculate}
            className="px-6 py-2 bg-[var(--color-accent)] text-white rounded font-bold hover:opacity-90 cursor-pointer"
          >
            計算実行
          </button>
        </div>

        {errorMessage && (
          <p className="text-red-500 text-sm">{errorMessage}</p>
        )}
      </div>

      {/* 結果セクション */}
      {calculationResult && (
        <div className="space-y-4">
          <div className="bg-white rounded-lg p-4 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
              <div className="flex-1 order-2 sm:order-1">
                <HifResultDisplay />
              </div>
              <div className="flex flex-wrap justify-end gap-2 self-end order-1 sm:order-2 sm:self-auto">
                <ShareResultButton mode="hif" />
                <DiagnosticCopyButton mode="hif" />
              </div>
            </div>
          </div>

          {deckResults.length > 0 && (
            <div className="bg-white rounded-lg p-4 shadow-sm">
              <HifPatternResultList />
              <div className="mt-4">
                <HifDeckCardList />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
