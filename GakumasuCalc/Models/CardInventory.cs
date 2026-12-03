using YamlDotNet.Serialization;

namespace GakumasuCalc.Models;

public class CardInventoryFile
{
    [YamlMember(Alias = "inventory")]
    public List<CardInventoryEntry> Inventory { get; set; } = new();
}

public class CardInventoryEntry
{
    [YamlMember(Alias = "card_id")]
    public string CardId { get; set; } = string.Empty;

    [YamlMember(Alias = "owned")]
    public bool Owned { get; set; }

    /// <summary>凸数 (0〜4)</summary>
    [YamlMember(Alias = "uncap")]
    public int Uncap { get; set; }

    /// <summary>
    /// 確認済みか。false = 未確認 (計算では完凸所持扱い)。owned=true なら常に true。
    /// null は旧形式 (未指定) で、InventoryCalcService.Normalize が所持の有無から補完する。
    /// </summary>
    [YamlMember(Alias = "confirmed")]
    public bool? Confirmed { get; set; }
}
