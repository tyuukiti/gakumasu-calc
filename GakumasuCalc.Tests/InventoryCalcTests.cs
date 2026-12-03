using GakumasuCalc.Models;
using GakumasuCalc.Services;
using GakumasuCalc.Tests.Helpers;

namespace GakumasuCalc.Tests;

/// <summary>
/// 所持データ (3状態) の正規化・移行規則と、デッキ選出入力の構築 (Web 版 inventoryCalc.test.ts と対)。
/// - 状態の導出: Owned → Owned / Confirmed → Unowned / それ以外 → Unknown
/// - 旧形式の移行: 所持が 1 枚でもあれば未所持は確認済み、無ければ全て未確認。冪等
/// - ビルダー: OFF と「ON だが確認済み 0 件」は同じ入力。混在時は未所持を除外し未確認は完凸所持
/// </summary>
public class InventoryCalcTests
{
    private static readonly List<SupportCard> AllCards = RepoData.LoadAllCards();
    private static string Id(int i) => AllCards[i].Id;

    private static CardInventoryEntry E(string id, bool owned, int uncap, bool? confirmed)
        => new() { CardId = id, Owned = owned, Uncap = uncap, Confirmed = confirmed };

    [Fact]
    public void 状態の導出()
    {
        Assert.Equal(InventoryEntryState.Owned, InventoryCalcService.GetEntryState(E("a", true, 2, true)));
        Assert.Equal(InventoryEntryState.Owned, InventoryCalcService.GetEntryState(E("a", true, 2, false)));
        Assert.Equal(InventoryEntryState.Unowned, InventoryCalcService.GetEntryState(E("a", false, 4, true)));
        Assert.Equal(InventoryEntryState.Unknown, InventoryCalcService.GetEntryState(E("a", false, 4, false)));
        Assert.Equal(InventoryEntryState.Unknown, InventoryCalcService.GetEntryState(E("a", false, 4, null)));
        Assert.Equal(InventoryEntryState.Unknown, InventoryCalcService.GetEntryState(null));
        Assert.True(InventoryCalcService.IsOwnedForCalc(InventoryEntryState.Unknown));
        Assert.False(InventoryCalcService.IsOwnedForCalc(InventoryEntryState.Unowned));
    }

    [Fact]
    public void 正規化_id欠落と重複とuncap丸め()
    {
        var outp = InventoryCalcService.Normalize(new[]
        {
            E("", true, 1, null),
            E("a", true, 9, null),
            E("a", false, 3, null),
            E("b", true, -1, null),
        });
        Assert.Equal(new[] { "a", "b" }, outp.Select(e => e.CardId));
        Assert.Equal(new[] { 4, 0 }, outp.Select(e => e.Uncap));
        Assert.All(outp, e => Assert.True(e.Confirmed == true));
        Assert.Empty(InventoryCalcService.Normalize(null));
    }

    [Fact]
    public void 正規化_所持はconfirmedfalseでも確認済み()
    {
        var outp = InventoryCalcService.Normalize(new[] { E("a", true, 4, false) });
        Assert.True(outp[0].Confirmed);
    }

    [Fact]
    public void 移行_所持ありなら未所持は確認済み未所持()
    {
        var outp = InventoryCalcService.Normalize(new[] { E("a", true, 2, null), E("b", false, 4, null) });
        Assert.True(outp[1].Confirmed);
        Assert.Equal(InventoryEntryState.Unowned, InventoryCalcService.GetEntryState(outp[1]));
    }

    [Fact]
    public void 移行_所持なしなら全て未確認()
    {
        var outp = InventoryCalcService.Normalize(new[] { E("a", false, 4, null), E("b", false, 4, null) });
        Assert.All(outp, e => Assert.False(e.Confirmed));
    }

    [Fact]
    public void 移行_明示値は所持ありでも保つ_冪等()
    {
        var raw = new[] { E("a", true, 4, null), E("b", false, 4, false), E("c", false, 1, null) };
        var once = InventoryCalcService.Normalize(raw);
        Assert.Equal(new bool?[] { true, false, true }, once.Select(e => e.Confirmed));
        var twice = InventoryCalcService.Normalize(once);
        Assert.Equal(once.Select(e => (e.CardId, e.Owned, e.Uncap, e.Confirmed)), twice.Select(e => (e.CardId, e.Owned, e.Uncap, e.Confirmed)));
    }

    [Fact]
    public void 確認済み判定と内訳はallCardsを母数にする()
    {
        Assert.False(InventoryCalcService.HasConfirmedInventory(new List<CardInventoryEntry> { E("NOPE", false, 4, true) }, AllCards));
        Assert.True(InventoryCalcService.HasConfirmedInventory(new List<CardInventoryEntry> { E(Id(0), false, 4, true) }, AllCards));
        var s = InventoryCalcService.Summarize(
            new List<CardInventoryEntry> { E(Id(0), true, 3, true), E(Id(1), false, 4, true), E("NOPE", true, 4, true) }, AllCards);
        Assert.Equal((1, 1, AllCards.Count - 2, true), (s.Owned, s.Unowned, s.Unknown, s.AnyConfirmed));
        Assert.False(InventoryCalcService.Summarize(new List<CardInventoryEntry>(), AllCards).AnyConfirmed);
    }

    [Fact]
    public void ビルダー_OFFは全カード4凸でレンタルプール無し()
    {
        var r = InventoryCalcService.Build(AllCards, new List<CardInventoryEntry> { E(Id(0), true, 1, true) }, ownedOnly: false, contestMode: false);
        Assert.False(r.EffectiveOwnedOnly);
        Assert.Equal(AllCards.Select(c => c.Id), r.CandidateCards.Select(c => c.Id));
        Assert.All(r.UncapLevels.Values, v => Assert.Equal(4, v));
        Assert.Null(r.RentalPool);
        Assert.Equal(AllCards.Count, r.OwnedIdSet.Count);
    }

    [Fact]
    public void ビルダー_ONでも確認済み0件ならOFFと同じ()
    {
        var off = InventoryCalcService.Build(AllCards, new List<CardInventoryEntry>(), false, false);
        var onEmpty = InventoryCalcService.Build(AllCards, new List<CardInventoryEntry>(), true, false);
        var onUnknown = InventoryCalcService.Build(AllCards,
            new List<CardInventoryEntry> { E(Id(0), false, 4, false), E(Id(1), false, 2, false) }, true, false);
        foreach (var r in new[] { onEmpty, onUnknown })
        {
            Assert.False(r.EffectiveOwnedOnly);
            Assert.False(r.AnyConfirmed);
            Assert.Equal(off.CandidateCards.Select(c => c.Id), r.CandidateCards.Select(c => c.Id));
            Assert.Equal(off.UncapLevels, r.UncapLevels);
            Assert.Null(r.RentalPool);
        }
    }

    [Fact]
    public void ビルダー_混在は未所持除外_未確認は完凸_所持は申告凸_キーは全カード分()
    {
        string a = Id(0), b = Id(1), c = Id(2), d = Id(3);
        var r = InventoryCalcService.Build(AllCards,
            new List<CardInventoryEntry> { E(a, true, 1, true), E(b, false, 4, true), E(c, false, 4, false) }, true, false);
        Assert.True(r.EffectiveOwnedOnly);
        var cand = r.CandidateCards.Select(x => x.Id).ToHashSet();
        Assert.Contains(a, cand);
        Assert.DoesNotContain(b, cand);
        Assert.Contains(c, cand);
        Assert.Contains(d, cand);
        Assert.Equal(1, r.UncapLevels[a]);
        Assert.Equal(4, r.UncapLevels[b]);
        Assert.Equal(4, r.UncapLevels[c]);
        Assert.Equal(AllCards.Count, r.UncapLevels.Count);
        Assert.DoesNotContain(b, r.OwnedIdSet);
        Assert.Contains(c, r.OwnedIdSet);
        Assert.NotNull(r.RentalPool);
        Assert.NotSame(AllCards, r.RentalPool);
        Assert.NotSame(AllCards, r.CandidateCards);
        Assert.Equal(AllCards.Select(x => x.Id), r.RentalPool!.Select(x => x.Id));
    }

    [Fact]
    public void ビルダー_コンテストモードは候補とレンタルプールから対象タグを外す()
    {
        var r = InventoryCalcService.Build(AllCards, new List<CardInventoryEntry> { E(Id(0), true, 4, true) }, true, true);
        static bool Bad(SupportCard c) => c.Tag is "skill" or "exam_item";
        Assert.DoesNotContain(r.CandidateCards, Bad);
        Assert.DoesNotContain(r.RentalPool!, Bad);
        Assert.Contains(AllCards, Bad);
    }

    [Fact]
    public void ビルダー_allCardsに無いidは無視()
    {
        var r = InventoryCalcService.Build(AllCards, new List<CardInventoryEntry> { E("NOPE", false, 4, true) }, true, false);
        Assert.False(r.EffectiveOwnedOnly);
        Assert.False(r.UncapLevels.ContainsKey("NOPE"));
    }

    [Fact]
    public void BuildUncapLevelsはビルダーと同じ()
    {
        var inv = new List<CardInventoryEntry> { E(Id(0), true, 2, true), E(Id(1), false, 4, true) };
        Assert.Equal(InventoryCalcService.Build(AllCards, inv, true, false).UncapLevels,
            InventoryCalcService.BuildUncapLevels(AllCards, inv, true));
        Assert.Equal(4, InventoryCalcService.BuildUncapLevels(AllCards, inv, false)[Id(0)]);
    }
}
