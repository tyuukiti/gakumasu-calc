using GakumasuCalc.Models;

namespace GakumasuCalc.Services;

/// <summary>所持データの状態。未確認は計算では「完凸所持」として扱う</summary>
public enum InventoryEntryState
{
    Unknown,
    Unowned,
    Owned,
}

/// <summary>
/// 所持データ (3状態) の正規化と、デッキ選出に渡す候補カード・凸レベル・レンタルプールの構築。
/// Web 版 inventoryCalc.ts と 1:1 対応。計算結果を両版で揃えるため、所持データの解釈はここ以外に置かない。
/// WPF 非依存 (テストから直接使う)。
/// </summary>
public static class InventoryCalcService
{
    /// <summary>エントリの状態を導出する。エントリ無し = 未確認</summary>
    public static InventoryEntryState GetEntryState(CardInventoryEntry? entry)
    {
        if (entry == null) return InventoryEntryState.Unknown;
        if (entry.Owned) return InventoryEntryState.Owned;
        return entry.Confirmed == true ? InventoryEntryState.Unowned : InventoryEntryState.Unknown;
    }

    /// <summary>計算上「所持」として扱うか (未確認は所持扱い)</summary>
    public static bool IsOwnedForCalc(InventoryEntryState state) => state != InventoryEntryState.Unowned;

    /// <summary>
    /// 読み込んだ所持データを正規化する (冪等)。
    /// - card_id が無い要素は捨て、重複は先勝ち。uncap は 0〜4 に丸める。
    /// - confirmed が無い旧形式: 所持が 1 枚でもあれば未所持は「確認済み未所持」、所持が無ければ全て「未確認」。
    ///   owned=true は常に confirmed=true。
    /// </summary>
    public static List<CardInventoryEntry> Normalize(IEnumerable<CardInventoryEntry>? raw)
    {
        var kept = new List<CardInventoryEntry>();
        var seen = new HashSet<string>();
        if (raw != null)
        {
            foreach (var e in raw)
            {
                if (e == null || string.IsNullOrEmpty(e.CardId)) continue;
                if (!seen.Add(e.CardId)) continue;
                kept.Add(new CardInventoryEntry
                {
                    CardId = e.CardId,
                    Owned = e.Owned,
                    Uncap = Math.Clamp(e.Uncap, 0, 4),
                    Confirmed = e.Confirmed,
                });
            }
        }

        bool anyOwned = kept.Any(e => e.Owned);
        foreach (var e in kept)
            e.Confirmed = e.Owned ? true : (e.Confirmed ?? anyOwned);
        return kept;
    }

    /// <summary>allCards に存在するカードで確認済み (所持 or 確認済み未所持) が 1 件でもあるか</summary>
    public static bool HasConfirmedInventory(List<CardInventoryEntry> inventory, List<SupportCard> allCards)
    {
        var ids = allCards.Select(c => c.Id).ToHashSet();
        return inventory.Any(e => e.Confirmed == true && ids.Contains(e.CardId));
    }

    public sealed record InventorySummary(int Owned, int Unowned, int Unknown, bool AnyConfirmed);

    /// <summary>allCards を母数にした所持 / 未所持 / 未確認の枚数 (診断表示用)</summary>
    public static InventorySummary Summarize(List<CardInventoryEntry> inventory, List<SupportCard> allCards)
    {
        var entryMap = BuildEntryMap(inventory, allCards);
        int owned = 0, unowned = 0;
        foreach (var c in allCards)
        {
            var s = GetEntryState(entryMap.GetValueOrDefault(c.Id));
            if (s == InventoryEntryState.Owned) owned++;
            else if (s == InventoryEntryState.Unowned) unowned++;
        }
        return new InventorySummary(owned, unowned, allCards.Count - owned - unowned, owned + unowned > 0);
    }

    private static Dictionary<string, CardInventoryEntry> BuildEntryMap(
        List<CardInventoryEntry> inventory, List<SupportCard> allCards)
    {
        var ids = allCards.Select(c => c.Id).ToHashSet();
        var map = new Dictionary<string, CardInventoryEntry>();
        foreach (var e in inventory)
        {
            if (ids.Contains(e.CardId) && !map.ContainsKey(e.CardId))
                map[e.CardId] = e;
        }
        return map;
    }

    /// <summary>デッキ選出の入力</summary>
    /// <param name="CandidateCards">候補カード (新しいリスト)</param>
    /// <param name="UncapLevels">allCards 全カード分のキーを持つ凸レベル。所持は申告値、それ以外は 4</param>
    /// <param name="RentalPool">レンタルプール (新しいリスト)。所持モードが無効なら null (= 全カード所持扱い)</param>
    /// <param name="OwnedIdSet">計算上所持として扱う id (未確認を含む)。所持モードが無効なら全 id</param>
    /// <param name="AnyConfirmed">確認済みが 1 件以上あるか</param>
    /// <param name="EffectiveOwnedOnly">ownedOnly かつ確認済みが 1 件以上あるときだけ所持モードで計算する</param>
    public sealed record CardSelectionInputs(
        List<SupportCard> CandidateCards,
        Dictionary<string, int> UncapLevels,
        List<SupportCard>? RentalPool,
        HashSet<string> OwnedIdSet,
        bool AnyConfirmed,
        bool EffectiveOwnedOnly);

    private static bool ContestOk(SupportCard card, bool contestMode)
        => !contestMode || card.Tag is not ("skill" or "exam_item");

    /// <summary>
    /// デッキ選出の入力を構築する。
    /// 所持モードで確認済みが 0 件のときは全カード理論値 (OFF) と同じ経路にする。
    /// レンタルモードは所持枠5＋レンタル1で評価するため、何も申告していない状態で
    /// 1 枚が「レンタル」扱いになるのを避ける。
    /// </summary>
    public static CardSelectionInputs Build(
        List<SupportCard> allCards, List<CardInventoryEntry> inventory, bool ownedOnly, bool contestMode)
    {
        var entryMap = BuildEntryMap(inventory, allCards);
        bool anyConfirmed = entryMap.Values.Any(e => e.Confirmed == true);
        bool effectiveOwnedOnly = ownedOnly && anyConfirmed;

        var uncapLevels = new Dictionary<string, int>();
        var ownedIdSet = new HashSet<string>();
        foreach (var c in allCards)
        {
            if (!effectiveOwnedOnly)
            {
                uncapLevels[c.Id] = 4;
                ownedIdSet.Add(c.Id);
                continue;
            }
            var entry = entryMap.GetValueOrDefault(c.Id);
            var state = GetEntryState(entry);
            uncapLevels[c.Id] = state == InventoryEntryState.Owned && entry != null ? entry.Uncap : 4;
            if (IsOwnedForCalc(state)) ownedIdSet.Add(c.Id);
        }

        var candidateCards = allCards.Where(c => ownedIdSet.Contains(c.Id) && ContestOk(c, contestMode)).ToList();
        var rentalPool = effectiveOwnedOnly ? allCards.Where(c => ContestOk(c, contestMode)).ToList() : null;
        return new CardSelectionInputs(candidateCards, uncapLevels, rentalPool, ownedIdSet, anyConfirmed, effectiveOwnedOnly);
    }

    /// <summary>凸レベル辞書だけが必要な箇所 (パターン適用・最終計算) 向け</summary>
    public static Dictionary<string, int> BuildUncapLevels(
        List<SupportCard> allCards, List<CardInventoryEntry> inventory, bool ownedOnly)
        => Build(allCards, inventory, ownedOnly, false).UncapLevels;
}
