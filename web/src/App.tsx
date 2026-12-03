import { BrowserRouter, Routes, Route, NavLink, Link, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useAppStore } from './stores/appStore'
import CalculatorPage from './pages/CalculatorPage'
import InventoryPage from './pages/InventoryPage'
import HifPage from './pages/HifPage'
import UsagePage from './pages/UsagePage'
import PrivacyPage from './pages/PrivacyPage'
import LegacyMigrationNotice from './components/LegacyMigrationNotice'
import { siteBasePath } from './services/siteBase'

// デフォルト表示タブ。新シナリオが増えたらここを変更する。
const DEFAULT_PATH = '/hif'

function Header() {
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `shrink-0 hover:opacity-80 ${isActive ? 'border-b-2 border-white' : 'opacity-70'}`
  return (
    // sm 未満: タイトルとタブを 2 段にし、タブは折り返さず横スクロール。sm 以上は従来どおり 1 行
    <header className="bg-[var(--color-accent)] text-white px-4 py-2.5 flex flex-col gap-2 sm:px-6 sm:py-3 sm:flex-row sm:items-center sm:gap-6">
      <h1 className="text-lg font-bold whitespace-nowrap shrink-0">学マス 育成計算ツール</h1>
      <nav className="flex gap-4 overflow-x-auto whitespace-nowrap -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0 sm:overflow-visible">
        <NavLink to="/hif" className={navClass}>HIF</NavLink>
        <NavLink to="/legend" className={navClass}>初レジェンド</NavLink>
        <NavLink to="/nia" className={navClass}>NIA</NavLink>
        <NavLink to="/inventory" className={navClass}>所持管理</NavLink>
        <NavLink to="/usage" className={navClass}>使い方</NavLink>
      </nav>
    </header>
  )
}

function Footer() {
  return (
    <footer className="text-center text-sm text-gray-400 py-4 mt-8 border-t border-gray-200">
      <div className="flex flex-wrap items-center justify-center gap-4">
        <a
          href="https://github.com/tyuukiti/gakumasu-calc"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-gray-600 transition-colors"
        >
          GitHub
        </a>
        <a
          href="https://x.com/nakayoshi_2nd"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-gray-600 transition-colors"
        >
          X @中吉
        </a>
        <Link to="/privacy" className="hover:text-gray-600 transition-colors">
          プライバシーポリシー
        </Link>
      </div>
    </footer>
  )
}

export default function App() {
  const { isLoading, error, initialize } = useAppStore()

  useEffect(() => {
    initialize()
  }, [initialize])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-lg text-gray-500">データを読み込み中...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-lg text-red-500">読み込みエラー: {error}</p>
      </div>
    )
  }

  return (
    <BrowserRouter basename={siteBasePath()}>
      <Header />
      <LegacyMigrationNotice />
      <main className="max-w-5xl mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<Navigate to={DEFAULT_PATH} replace />} />
          <Route path="/hif" element={<HifPage />} />
          <Route path="/legend" element={<CalculatorPage fixedPlanId="hatsu_legend" heading="初レジェンド" />} />
          <Route path="/nia" element={<CalculatorPage fixedPlanId="nia" heading="NIA" />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/usage" element={<UsagePage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
        </Routes>
      </main>
      <Footer />
    </BrowserRouter>
  )
}
