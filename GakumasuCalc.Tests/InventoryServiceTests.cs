using System.IO;
using GakumasuCalc.Models;
using GakumasuCalc.Services;

namespace GakumasuCalc.Tests;

/// <summary>
/// 所持 YAML の読み書き: confirmed の往復、旧形式 (confirmed 無し) の移行、新規エントリの既定。
/// </summary>
public class InventoryServiceTests : IDisposable
{
    private readonly string _dir = Path.Combine(Path.GetTempPath(), "gakumasu_inv_" + Guid.NewGuid().ToString("N"));
    private string PathOf(string name) => Path.Combine(_dir, name);

    public InventoryServiceTests() => Directory.CreateDirectory(_dir);
    public void Dispose() { try { Directory.Delete(_dir, true); } catch { /* ignore */ } }

    [Fact]
    public void 保存したconfirmedは読み戻しても保たれる()
    {
        var svc = new InventoryService(PathOf("inv.yaml"));
        svc.Save(new List<CardInventoryEntry>
        {
            new() { CardId = "a", Owned = true, Uncap = 2, Confirmed = true },
            new() { CardId = "b", Owned = false, Uncap = 4, Confirmed = true },
            new() { CardId = "c", Owned = false, Uncap = 4, Confirmed = false },
        });
        var yaml = File.ReadAllText(PathOf("inv.yaml"));
        Assert.Contains("confirmed: true", yaml);
        Assert.Contains("confirmed: false", yaml);
        Assert.DoesNotContain("confirmed:\n", yaml.Replace("\r\n", "\n") + "\n");

        var loaded = svc.Load();
        Assert.Equal(new[] { InventoryEntryState.Owned, InventoryEntryState.Unowned, InventoryEntryState.Unknown },
            loaded.Select(InventoryCalcService.GetEntryState));
    }

    [Fact]
    public void 旧形式_所持ありは未所持が確認済み未所持になる()
    {
        File.WriteAllText(PathOf("old.yaml"),
            "inventory:\n- card_id: a\n  owned: true\n  uncap: 3\n- card_id: b\n  owned: false\n  uncap: 4\n");
        var loaded = new InventoryService(PathOf("old.yaml")).Load();
        Assert.Equal(InventoryEntryState.Owned, InventoryCalcService.GetEntryState(loaded[0]));
        Assert.Equal(InventoryEntryState.Unowned, InventoryCalcService.GetEntryState(loaded[1]));
        Assert.True(loaded[1].Confirmed);
    }

    [Fact]
    public void 旧形式_所持なしは全て未確認()
    {
        File.WriteAllText(PathOf("old.yaml"),
            "inventory:\n- card_id: a\n  owned: false\n  uncap: 4\n- card_id: b\n  owned: false\n  uncap: 4\n");
        var loaded = new InventoryService(PathOf("old.yaml")).Load();
        Assert.All(loaded, e => Assert.Equal(InventoryEntryState.Unknown, InventoryCalcService.GetEntryState(e)));
    }

    [Fact]
    public void 保存時にnullのconfirmedは補完される()
    {
        var svc = new InventoryService(PathOf("inv.yaml"));
        svc.Save(new List<CardInventoryEntry>
        {
            new() { CardId = "a", Owned = true, Uncap = 4, Confirmed = null },
            new() { CardId = "b", Owned = false, Uncap = 4, Confirmed = null },
        });
        var loaded = svc.Load();
        Assert.True(loaded[0].Confirmed);
        Assert.True(loaded[1].Confirmed);
    }

    [Fact]
    public void InitializeFromCardsの新規エントリは未確認()
    {
        var svc = new InventoryService(PathOf("inv.yaml"));
        var cards = new List<SupportCard>
        {
            new() { Id = "a", Name = "A" },
            new() { Id = "b", Name = "B" },
        };
        var existing = new List<CardInventoryEntry> { new() { CardId = "a", Owned = true, Uncap = 1, Confirmed = true } };
        var result = svc.InitializeFromCards(cards, existing);
        Assert.Equal(2, result.Count);
        Assert.Same(existing[0], result[0]);
        Assert.Equal(("b", false, 4, false), (result[1].CardId, result[1].Owned, result[1].Uncap, result[1].Confirmed));
    }
}
