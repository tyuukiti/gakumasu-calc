using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;
using GakumasuCalc.Models;
using GakumasuCalc.Services;
using GakumasuCalc.Tests.Helpers;

namespace GakumasuCalc.Tests;

/// <summary>
/// L4: クロス実装パリティ (C#側)。
/// TS版が生成・コミットした expected.json に対して C#版の編成・合計・レンタル採用が一致することを検証する。
/// 不一致 = TS版とC#版のロジックが乖離している証拠 (feedback_fix_both_csharp_and_web 違反)。
/// 所持データ付きシナリオは両実装の所持ロジック (Normalize → Build) を通す。
/// </summary>
public class ParityTests
{
    private static readonly CardScoringService Svc = new();
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    private sealed class ParityScenario
    {
        public string Id { get; set; } = "";
        public List<string> MainStats { get; set; } = new();
        public string SubStat { get; set; } = "";
        public Dictionary<string, int>? SpCounts { get; set; }
        public string? Mode { get; set; }   // "hif" なら HIF モード
        public string? PlanId { get; set; } // シナリオ個別プランID (省略時は config.PlanId)
        public string? TemplateName { get; set; } // イベント回数テンプレート名
        public PouchScenario? Pouch { get; set; } // HIF のポーチ選択 (hif モードのみ)
        public bool? OwnedOnly { get; set; } // 「所持カードで計算」。省略時は false
        public List<InventoryEntryJson>? Inventory { get; set; } // 所持データ (インライン)
        public string? InventoryFile { get; set; } // 所持データのファイル (TestFixtures/ 相対)。Inventory より優先
    }

    private sealed class PouchScenario
    {
        public string Color { get; set; } = "";
        public string? Plush { get; set; }
        public string? Deco { get; set; }
    }

    /// <summary>Web 版のエクスポート JSON と同じ形。旧形式 (confirmed 無し) も読める</summary>
    private sealed class InventoryEntryJson
    {
        [JsonPropertyName("card_id")] public string CardId { get; set; } = "";
        [JsonPropertyName("owned")] public bool Owned { get; set; }
        [JsonPropertyName("uncap")] public int Uncap { get; set; } = 4;
        [JsonPropertyName("confirmed")] public bool? Confirmed { get; set; }

        public CardInventoryEntry ToEntry() => new() { CardId = CardId, Owned = Owned, Uncap = Uncap, Confirmed = Confirmed };
    }

    private sealed class ParityConfig
    {
        public string PlanId { get; set; } = "";
        public List<ParityScenario> Scenarios { get; set; } = new();
    }

    private sealed class PatternResult
    {
        public List<string> Ids { get; set; } = new();
        public int Total { get; set; }
        public string? Rental { get; set; }
    }

    private static string ParityDir() => Path.Combine(RepoData.RepoRoot(), "TestFixtures", "parity");

    private static InventoryCalcService.CardSelectionInputs SelectionInputs(List<SupportCard> allCards, ParityScenario sc)
    {
        List<InventoryEntryJson> raw;
        if (sc.InventoryFile != null)
        {
            var path = Path.Combine(RepoData.RepoRoot(), "TestFixtures", sc.InventoryFile);
            raw = JsonSerializer.Deserialize<List<InventoryEntryJson>>(File.ReadAllText(path), JsonOpts) ?? new();
        }
        else
        {
            raw = sc.Inventory ?? new();
        }
        var inventory = InventoryCalcService.Normalize(raw.Select(e => e.ToEntry()));
        return InventoryCalcService.Build(allCards, inventory, sc.OwnedOnly ?? false, contestMode: false);
    }

    /// <summary>採点用の凸レベル: レンタル採用カードは常に 4</summary>
    private static Dictionary<string, int> ScoringUncap(InventoryCalcService.CardSelectionInputs inputs, string? rentalId)
    {
        var levels = new Dictionary<string, int>(inputs.UncapLevels);
        if (rentalId != null) levels[rentalId] = 4;
        return levels;
    }

    private static List<PatternResult> ComputeScenario(TrainingPlan plan, List<SupportCard> allCards, ParityScenario sc)
    {
        var counts = sc.TemplateName != null ? RepoData.TemplateCounts(plan.Id, sc.TemplateName) : null;
        var inputs = SelectionInputs(allCards, sc);

        if (sc.Mode == "hif")
        {
            var tc = CardScoringService.BuildTurnChoices(plan, sc.MainStats);
            var alloc = LessonAllocationFrom(tc);
            if (sc.Pouch != null)
            {
                // Merge は新しいインスタンスを返す (RepoData.TemplateCounts のキャッシュ実体を汚さない)
                var pouchCounts = HifPouchService.Compute(RepoData.LoadHifPouch(), sc.Pouch.Color, sc.Pouch.Plush, sc.Pouch.Deco, tc).Counts;
                counts = HifPouchService.Merge(counts ?? new AdditionalCounts(), pouchCounts);
            }
            var hifPatterns = Svc.SelectMultiplePatternsHif(
                plan, inputs.CandidateCards, sc.MainStats, alloc, sc.SpCounts,
                additionalCounts: counts, uncapLevels: inputs.UncapLevels, rentalPool: inputs.RentalPool,
                turnChoicesOverride: tc);
            return hifPatterns.Select(pat =>
            {
                var cards = pat.SelectedCards.Select(c => c.Card).ToList();
                var rental = pat.SelectedCards.FirstOrDefault(c => c.IsRental)?.Card.Id;
                return new PatternResult
                {
                    Ids = cards.Select(c => c.Id).OrderBy(x => x, StringComparer.Ordinal).ToList(),
                    Total = DeckScorer.ScoreDeck(plan, cards, sc.MainStats, ScoringUncap(inputs, rental), tc, counts),
                    Rental = rental,
                };
            }).ToList();
        }

        int lessonWeeks = plan.Schedule.Count(w => w.Lessons.Count > 0 && w.Type != "fixed_event");
        var patterns = Svc.SelectMultiplePatterns(
            plan, inputs.CandidateCards, sc.MainStats, sc.SubStat, lessonWeeks, sc.SpCounts,
            additionalCounts: counts, uncapLevels: inputs.UncapLevels, rentalPool: inputs.RentalPool);
        return patterns.Select(pat =>
        {
            var cards = pat.SelectedCards.Select(c => c.Card).ToList();
            var rental = pat.SelectedCards.FirstOrDefault(c => c.IsRental)?.Card.Id;
            return new PatternResult
            {
                Ids = cards.Select(c => c.Id).OrderBy(x => x, StringComparer.Ordinal).ToList(),
                Total = DeckScorer.ScoreDeck(plan, cards, sc.MainStats, ScoringUncap(inputs, rental), null, counts),
                Rental = rental,
            };
        }).ToList();
    }

    private static Dictionary<string, int> LessonAllocationFrom(List<TurnChoice> turnChoices)
    {
        var alloc = new Dictionary<string, int> { ["vo"] = 0, ["da"] = 0, ["vi"] = 0 };
        foreach (var tc in turnChoices)
        {
            if (tc.ChosenAction == ActionType.VoLesson) alloc["vo"]++;
            else if (tc.ChosenAction == ActionType.DaLesson) alloc["da"]++;
            else if (tc.ChosenAction == ActionType.ViLesson) alloc["vi"]++;
        }
        return alloc;
    }

    [Fact]
    public void TS基準のexpected_jsonとC実装が一致する()
    {
        var configPath = Path.Combine(ParityDir(), "configs.json");
        var expectedPath = Path.Combine(ParityDir(), "expected.json");
        Assert.True(File.Exists(expectedPath),
            "expected.json が無い。先に TS パリティテスト (npm --prefix web test) で生成すること。");

        var config = JsonSerializer.Deserialize<ParityConfig>(File.ReadAllText(configPath), JsonOpts)!;
        var expected = JsonSerializer.Deserialize<Dictionary<string, List<PatternResult>>>(
            File.ReadAllText(expectedPath), JsonOpts)!;

        var allCards = RepoData.LoadAllCards();

        foreach (var sc in config.Scenarios)
        {
            var plan = RepoData.LoadPlan(sc.PlanId ?? config.PlanId);
            var actual = ComputeScenario(plan, allCards, sc);
            var exp = expected[sc.Id];
            Assert.Equal(exp.Count, actual.Count);
            for (int i = 0; i < exp.Count; i++)
            {
                bool sameIds = exp[i].Ids.SequenceEqual(actual[i].Ids);
                bool sameRental = exp[i].Rental == actual[i].Rental;
                Assert.True(sameIds && sameRental && exp[i].Total == actual[i].Total,
                    $"[{sc.Id}] pattern#{i}: " +
                    $"sameDeck={sameIds} / rental TS={exp[i].Rental ?? "-"} C#={actual[i].Rental ?? "-"} / " +
                    $"total TS={exp[i].Total} C#={actual[i].Total} / " +
                    $"TS_ids=[{string.Join(",", exp[i].Ids)}] C#_ids=[{string.Join(",", actual[i].Ids)}]");
            }
        }
    }
}
