import { useState } from 'react';
import { useCalcStore } from '../../stores/calcStore';
import type { CardScore } from '../../types/results';
import { trackEvent } from '../../utils/analytics';
import { TYPE_BG, TYPE_TEXT, TYPE_LABELS, PLAN_LABELS_SHORT, STAT_TEXT } from '../../utils/cardDisplay';
import AbilitySummaryRow from '../AbilitySummaryRow';
import DeckCardOwnershipBand, { UnknownBadge } from './DeckCardOwnershipBand';
import RecalcIndicator from './RecalcIndicator';
import { useInventoryStateLookup } from '../../hooks/useInventoryStateLookup';

function BreakdownPanel({ cs }: { cs: CardScore }) {
  return (
    <div className="px-3 pb-2 text-xs space-y-1">
      <div className="flex gap-3 font-mono text-gray-600">
        <span style={{ color: STAT_TEXT.vo }}>Vo:{cs.raw_vo}</span>
        <span style={{ color: STAT_TEXT.da }}>Da:{cs.raw_da}</span>
        <span style={{ color: STAT_TEXT.vi }}>Vi:{cs.raw_vi}</span>
      </div>
      {cs.breakdowns.map((b, i) => (
        <div key={i} className="flex justify-between font-mono text-gray-500">
          <span className="truncate mr-2">{b.reason}</span>
          <span className="shrink-0" style={{ color: STAT_TEXT[b.stat] }}>
            {b.value === 0 ? '' : (b.value > 0 ? '+' : '') + b.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function DeckCardList() {
  const deckResults = useCalcStore((s) => s.deckResults);
  const selectedPatternIndex = useCalcStore((s) => s.selectedPatternIndex);
  const addExcludedCard = useCalcStore((s) => s.addExcludedCard);
  const executeCalculate = useCalcStore((s) => s.executeCalculate);
  const ownedOnly = useCalcStore((s) => s.ownedOnly);
  const shareView = useCalcStore((s) => s.shareView);
  const lookup = useInventoryStateLookup();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  if (deckResults.length === 0 || selectedPatternIndex >= deckResults.length) {
    return null;
  }

  const pattern = deckResults[selectedPatternIndex];
  // 共有結果の表示中は編成が固定なので、所持の申告 (即再計算) は出さない
  const canDeclare = shareView == null;

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
        選択デッキ
        <RecalcIndicator className="font-normal" />
      </h3>
      <div className="space-y-1">
        {pattern.selected_cards.map((cs, index) => {
          const typeBg = TYPE_BG[cs.card.type] ?? TYPE_BG.all;
          const typeText = TYPE_TEXT[cs.card.type] ?? TYPE_TEXT.all;
          const suffix = `${cs.is_rental ? ' (レンタル)' : ''}${cs.is_required ? ' (必須)' : ''}`;
          const displayName = cs.card.name + suffix;
          const isExpanded = expandedIndex === index;
          const uncapLevel = cs.is_rental ? 4 : cs.uncap_level;
          const isUnknown = ownedOnly && !cs.is_rental && lookup(cs.card.id).state === 'unknown';

          return (
            <div
              key={`${cs.card.id}-${index}`}
              className="rounded-md bg-white border border-gray-200 hover:border-gray-300 transition-colors cursor-pointer"
              onClick={() => {
                if (!isExpanded) {
                  trackEvent('deck_card_expanded', {
                    card_id: cs.card.id,
                    card_name: cs.card.name,
                    is_rental: cs.is_rental,
                  });
                }
                setExpandedIndex(isExpanded ? null : index);
              }}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 py-2 sm:flex-nowrap sm:gap-2">
                {/* Type badge */}
                <span
                  className="text-xs font-bold px-1.5 py-0.5 rounded"
                  style={{ backgroundColor: typeBg, color: typeText }}
                >
                  {TYPE_LABELS[cs.card.type] ?? cs.card.type}
                </span>

                {/* Rarity */}
                <span className="text-xs text-gray-500">{cs.card.rarity}</span>

                {/* 凸数バッジ */}
                <span className="text-[10px] font-bold px-1 py-0.5 rounded bg-indigo-50 text-indigo-600">
                  {uncapLevel}凸
                </span>

                {/* 未確認 (所持管理で申告していないため完凸所持として計算) */}
                {isUnknown && <UnknownBadge />}

                {/* Plan */}
                {cs.card.plan && (
                  <span className="text-xs text-gray-400">
                    {PLAN_LABELS_SHORT[cs.card.plan] ?? cs.card.plan}
                  </span>
                )}

                {/* SP率バッジ */}
                {cs.card.effects.some(e => e.trigger === 'equip' && e.value_type === 'sp_rate') && (
                  <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-green-50 text-green-700">
                    SP
                  </span>
                )}

                {/* Card name: 狭幅では独立行に全幅表示して名前を省略させない */}
                <span className={`order-first w-full break-words text-sm sm:order-none sm:w-auto sm:flex-1 sm:min-w-0 sm:truncate ${cs.is_rental ? 'text-orange-600' : cs.is_required ? 'text-purple-600' : 'text-gray-800'}`}>
                  {displayName}
                </span>

                {/* Stat value (狭幅では2行目の右寄せ起点) */}
                <span className="ml-auto sm:ml-0 text-sm font-mono font-bold text-[var(--color-accent)]">
                  +{cs.total_value}
                  {cs.team_bonus_total > 0 && (
                    <span className="text-xs font-normal text-gray-500 ml-1">
                      (+{cs.team_bonus_total})
                    </span>
                  )}
                </span>

                {/* 所持の申告帯と除外ボタン。狭幅では最下行にまとめ、高さを揃える。帯は共有表示中は出さない。必須カードは帯だけ出す (除外はできない) */}
                {(canDeclare || !cs.is_required) && (
                  <div className="order-last w-full flex items-center justify-end gap-2 sm:order-none sm:w-auto">
                    {canDeclare && (
                      <DeckCardOwnershipBand cs={cs} mode="calc" onAfterChange={executeCalculate} />
                    )}
                    {cs.is_required ? (
                      // 帯の位置を他の行と揃えるため、除外ボタンの幅だけ空ける
                      <span aria-hidden="true" className="invisible h-8 px-2.5 text-xs font-semibold border shrink-0 sm:h-7">
                        除外
                      </span>
                    ) : (
                      <button
                        type="button"
                        title="このカードを除外して再計算"
                        className="h-8 px-2.5 text-xs font-semibold rounded-md border border-red-200 text-red-500 hover:bg-red-50 cursor-pointer shrink-0 sm:h-7"
                        onClick={(e) => {
                          e.stopPropagation();
                          trackEvent('deck_card_excluded', {
                            card_id: cs.card.id,
                            card_name: cs.card.name,
                          });
                          addExcludedCard(cs.card.id);
                          executeCalculate();
                        }}
                      >
                        除外
                      </button>
                    )}
                  </div>
                )}

                {/* Expand indicator */}
                <span className={`text-xs text-gray-600 transition-transform ${isExpanded ? 'rotate-90' : ''}`}>
                  &#9654;
                </span>
              </div>

              {isExpanded && <BreakdownPanel cs={cs} />}
            </div>
          );
        })}
        <AbilitySummaryRow entries={pattern.ability_summary} />
      </div>
    </div>
  );
}
