import Section from '../components/Section';

const linkClass = 'text-[var(--color-accent)] underline break-all';

/**
 * プライバシーポリシー。Google アナリティクス利用規約 (第7条) が求める開示と、
 * 外部送信規律 (電気通信事業法) が求める「送信される情報・送信先・利用目的」の公表を 1 ページにまとめる。
 */
export default function PrivacyPage() {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">プライバシーポリシー</h2>

      <Section title="アクセス解析について">
        <p className="text-sm text-gray-700 leading-relaxed">
          当サイトは、Google LLC が提供するアクセス解析ツール「Google アナリティクス（GA4）」を利用しています。
          Google アナリティクスは Cookie 等を使って、ページの閲覧状況と操作内容（計算の実行、設定の選択、所持管理の操作など）を収集します。
          収集されるデータは匿名で、個人を特定するものではありません。
        </p>
        <p className="text-sm text-gray-700 leading-relaxed mt-2">
          収集したデータが Google によってどのように利用されるかは、
          <a className={linkClass} href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener noreferrer">
            「Google のサービスを使用するサイトやアプリから収集した情報の Google による使用」
          </a>
          をご覧ください。
        </p>
        <p className="text-sm text-gray-700 leading-relaxed mt-2">
          データの収集を望まない場合は、
          <a className={linkClass} href="https://tools.google.com/dlpage/gaoptout?hl=ja" target="_blank" rel="noopener noreferrer">
            Google アナリティクス オプトアウト アドオン
          </a>
          を導入するか、ブラウザの設定で Cookie を無効にすることで拒否できます。
          Google アナリティクスの規約は
          <a className={linkClass} href="https://marketingplatform.google.com/about/analytics/terms/jp/" target="_blank" rel="noopener noreferrer">
            Google アナリティクス利用規約
          </a>
          をご覧ください。
        </p>
      </Section>

      <Section title="外部送信される情報">
        <p className="text-sm text-gray-700 leading-relaxed mb-2">
          当サイトを利用すると、お使いのブラウザから次の情報が外部に送信されます。
        </p>
        <div className="overflow-x-auto">
          <table className="text-sm text-gray-700 border-collapse w-full">
            <tbody>
              <tr className="border-t border-gray-200">
                <th className="text-left align-top py-2 pr-3 whitespace-nowrap font-semibold">送信される情報</th>
                <td className="py-2">
                  閲覧ページの URL と参照元、端末やブラウザの種類、操作イベント（計算の実行、設定の選択、所持枚数などの集計値）、Cookie に保存された識別子。
                  カード名や所持データそのものは送信しません。
                </td>
              </tr>
              <tr className="border-t border-gray-200">
                <th className="text-left align-top py-2 pr-3 whitespace-nowrap font-semibold">送信先</th>
                <td className="py-2">Google LLC（Google アナリティクス）</td>
              </tr>
              <tr className="border-t border-b border-gray-200">
                <th className="text-left align-top py-2 pr-3 whitespace-nowrap font-semibold">利用目的</th>
                <td className="py-2">サイトの利用状況の把握と、機能の改善</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="ブラウザに保存するデータ">
        <p className="text-sm text-gray-700 leading-relaxed">
          所持カード、各種プリセット、設定はお使いのブラウザ（localStorage）に保存され、当サイトのサーバーには送信しません。
          「X で結果をシェア」で作られる共有 URL は、計算結果の内容を URL 自体に含めます。
        </p>
      </Section>

      <Section title="お問い合わせ">
        <p className="text-sm text-gray-700 leading-relaxed">
          本ポリシーに関するお問い合わせは GitHub の Issue、または X（旧Twitter）でお知らせください。
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          <a
            href="https://github.com/tyuukiti/gakumasu-calc/issues/new"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-[var(--color-accent)] text-white rounded text-sm font-bold hover:opacity-90"
          >
            GitHubでIssueを立てる
          </a>
          <a
            href="https://x.com/nakayoshi_2nd"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded text-sm font-bold hover:bg-gray-50"
          >
            X（@中吉）に連絡
          </a>
        </div>
      </Section>
    </div>
  );
}
