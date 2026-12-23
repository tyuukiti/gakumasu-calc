using System.Windows.Media;

namespace GakumasuCalc;

/// <summary>
/// Vo/Da/Vi の属性色。「文字 / 背景 / バー」の3役だけを持ち、これ以外の濃淡は足さない。
/// 値は Web版 web/src/styles/index.css の --color-{vo,da,vi}-{text,bg,bar} と同じ。
/// XAML からは Resources/Styles.xaml の {Vo,Da,Vi}{Text,Bg,Bar}Brush 経由で使う (定義元はここ)。
/// </summary>
public static class StatPalette
{
    // 文字 (白・薄い背景の上で読める濃色)
    public static readonly Color VoText = Color.FromRgb(0xC2, 0x18, 0x5B);
    public static readonly Color DaText = Color.FromRgb(0x15, 0x65, 0xC0);
    public static readonly Color ViText = Color.FromRgb(0xB8, 0x86, 0x0B);

    // 背景 (行・バッジ・タイル・文字を載せるバーの塗り)
    public static readonly Color VoBg = Color.FromRgb(0xFF, 0xC3, 0xD4);
    public static readonly Color DaBg = Color.FromRgb(0xC3, 0xDA, 0xFF);
    public static readonly Color ViBg = Color.FromRgb(0xFF, 0xF0, 0xC3);

    // バー (塗り。上に文字は載せない。文字を載せるバーは 背景 + 文字 の組で塗る)
    public static readonly Color VoBar = Color.FromRgb(0xFF, 0x6B, 0x8A);
    public static readonly Color DaBar = Color.FromRgb(0x6B, 0x9F, 0xFF);
    public static readonly Color ViBar = Color.FromRgb(0xFF, 0xD3, 0x6B);

    private static readonly Brush VoTextBrush = Frozen(VoText);
    private static readonly Brush DaTextBrush = Frozen(DaText);
    private static readonly Brush ViTextBrush = Frozen(ViText);
    private static readonly Brush VoBgBrush = Frozen(VoBg);
    private static readonly Brush DaBgBrush = Frozen(DaBg);
    private static readonly Brush ViBgBrush = Frozen(ViBg);
    private static readonly Brush VoBarBrush = Frozen(VoBar);
    private static readonly Brush DaBarBrush = Frozen(DaBar);
    private static readonly Brush ViBarBrush = Frozen(ViBar);

    /// <summary>属性キー ("vo" / "da" / "vi") の文字色。それ以外は null (呼び出し側で既定色を決める)。</summary>
    public static Brush? TextBrush(string? stat) => stat switch
    {
        "vo" => VoTextBrush,
        "da" => DaTextBrush,
        "vi" => ViTextBrush,
        _ => null,
    };

    /// <summary>属性キーの背景色。それ以外は null。</summary>
    public static Brush? BgBrush(string? stat) => stat switch
    {
        "vo" => VoBgBrush,
        "da" => DaBgBrush,
        "vi" => ViBgBrush,
        _ => null,
    };

    /// <summary>属性キーのバー色。それ以外は null。</summary>
    public static Brush? BarBrush(string? stat) => stat switch
    {
        "vo" => VoBarBrush,
        "da" => DaBarBrush,
        "vi" => ViBarBrush,
        _ => null,
    };

    private static Brush Frozen(Color color)
    {
        var brush = new SolidColorBrush(color);
        brush.Freeze();
        return brush;
    }
}
