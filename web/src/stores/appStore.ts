import { create } from 'zustand'
import type { SupportCard, TrainingPlan, EventCountTemplate, Character, HifPouchDefinition } from '../types/models'
import type { CardInventoryEntry } from '../types/inventory'
import { loadSupportCards, loadTrainingPlans, loadEventCountTemplates, loadCharacters, loadHifPouch } from '../services/yamlLoader'
import { loadInventory, saveInventory, initializeFromCards } from '../services/inventory'
import { hasConfirmedInventory, summarizeInventory } from '../services/inventoryCalc'
import { applyCardState, type BandValue } from '../services/inventoryView'
import { trackEvent, setUserProperties } from '../utils/analytics'

interface AppState {
  cards: SupportCard[]
  plans: TrainingPlan[]
  templates: EventCountTemplate[]
  characters: Character[]
  /** HIF カスタムPアイテム (ポーチ) 定義。読込失敗時は null (ポーチ機能は無効) */
  hifPouch: HifPouchDefinition | null
  inventory: CardInventoryEntry[]
  isLoading: boolean
  error: string | null
  initialize: () => Promise<void>
  setInventory: (inventory: CardInventoryEntry[]) => void
  /** 所持データを確定する: ストア更新 + localStorage 保存 + ユーザープロパティ同期 */
  applyInventory: (inventory: CardInventoryEntry[]) => void
  /** 1 枚の状態を帯の値で更新して確定する (所持管理・編成一覧の両方から使う) */
  setCardState: (cardId: string, value: BandValue) => void
}

function syncInventoryUserProperties(inventory: CardInventoryEntry[], cards: SupportCard[]): void {
  const owned = inventory.filter(e => e.owned)
  const avgUncap = owned.length > 0
    ? +(owned.reduce((s, e) => s + e.uncap, 0) / owned.length).toFixed(1)
    : 0
  const summary = summarizeInventory(inventory, cards)
  setUserProperties({
    owned_card_count: owned.length,
    avg_uncap_level: avgUncap,
    total_card_count: cards.length,
    confirmed_card_count: summary.owned + summary.unowned,
    has_inventory: hasConfirmedInventory(inventory, cards),
  })
}

export const useAppStore = create<AppState>((set, get) => ({
  cards: [],
  plans: [],
  templates: [],
  characters: [],
  hifPouch: null,
  inventory: [],
  isLoading: true,
  error: null,

  initialize: async () => {
    const startTime = Date.now()
    try {
      const [cards, plans, templates, characters, hifPouch] = await Promise.all([
        loadSupportCards(),
        loadTrainingPlans(),
        loadEventCountTemplates(),
        loadCharacters(),
        loadHifPouch(),
      ])
      const inventory = loadInventory()
      set({ cards, plans, templates, characters, hifPouch, inventory, isLoading: false })

      syncInventoryUserProperties(inventory, cards)

      trackEvent('data_load_completed', {
        load_time_ms: Date.now() - startTime,
        cards_count: cards.length,
        plans_count: plans.length,
        templates_count: templates.length,
      })
    } catch (e) {
      set({ error: (e as Error).message, isLoading: false })
      trackEvent('data_load_error', { error_message: (e as Error).message })
    }
  },

  setInventory: (inventory) => set({ inventory }),

  applyInventory: (inventory) => {
    set({ inventory })
    saveInventory(inventory)
    syncInventoryUserProperties(inventory, get().cards)
  },

  setCardState: (cardId, value) => {
    const { cards, inventory } = get()
    const entries = initializeFromCards(cards, inventory)
    const next = entries.map(e => (e.card_id === cardId ? applyCardState(e, value) : e))
    get().applyInventory(next)
  },
}))
