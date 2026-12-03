using System.Windows;
using System.Windows.Controls;

namespace GakumasuCalc.Views;

public partial class MainWindow : Window
{
    public MainWindow()
    {
        InitializeComponent();
    }

    /// <summary>
    /// メインタブ切り替え時、開いたタブのシナリオを ViewModel へ伝える。
    /// 初レジェンド/NIA タブは対応する育成プランに固定され、HIF タブ (Tag なし) は HifVm を使うため
    /// SelectedPlan を変更しない。イベント回数テンプレートはどのタブでもそのシナリオ向けに切り替わる。
    /// </summary>
    private void OnMainTabChanged(object sender, SelectionChangedEventArgs e)
    {
        // タブ内 ComboBox 等のバブリングを除外し、メインタブ切り替えだけを拾う
        if (e.Source is not TabControl tc) return;
        if (DataContext is not ViewModels.MainViewModel vm) return;

        var planId = (tc.SelectedItem as TabItem)?.Tag as string;
        vm.SelectScenario(string.IsNullOrEmpty(planId) ? ViewModels.MainViewModel.HifScenarioId : planId);
    }
}
