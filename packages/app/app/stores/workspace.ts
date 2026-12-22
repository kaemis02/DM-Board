import { defineStore } from 'pinia'

export type BoardSaveState = 'saved' | 'saving' | 'saveFailed' | null

interface OpenBoard {
  id: string
  name: string
}

export const useWorkspaceStore = defineStore('workspace', {
  state: () => ({
    openBoards: [] as OpenBoard[],
    activeBoardId: null as string | null,
    boardSaveState: null as BoardSaveState,
    activeTileKinds: [] as string[],
  }),

  getters: {
    isOpen: state => (boardId: string) => state.openBoards.some(b => b.id === boardId),
    activeBoardName: (state) => {
      return state.openBoards.find(b => b.id === state.activeBoardId)?.name ?? null
    },
    tileKindCounts: (state): Record<string, number> => {
      const counts: Record<string, number> = {}
      for (const kind of state.activeTileKinds) {
        counts[kind] = (counts[kind] ?? 0) + 1
      }
      return counts
    },
  },

  actions: {
    openBoard(id: string, name: string) {
      if (!this.openBoards.some(b => b.id === id)) {
        this.openBoards.push({ id, name })
      }
      this.activeBoardId = id
    },

    closeBoard(id: string) {
      const idx = this.openBoards.findIndex(b => b.id === id)
      if (idx === -1) return
      this.openBoards.splice(idx, 1)
      if (this.activeBoardId === id) {
        this.activeBoardId = this.openBoards.length > 0
          ? this.openBoards[Math.max(0, idx - 1)]!.id
          : null
      }
      if (this.openBoards.length === 0) {
        this.boardSaveState = null
        this.activeTileKinds = []
      }
    },

    setActive(id: string) {
      this.activeBoardId = id
    },

    renameBoard(id: string, name: string) {
      const board = this.openBoards.find(b => b.id === id)
      if (board) board.name = name
    },

    setSaveState(state: BoardSaveState) {
      this.boardSaveState = state
    },

    setActiveBoardTiles(kinds: string[]) {
      this.activeTileKinds = kinds
    },

    clear() {
      this.openBoards = []
      this.activeBoardId = null
      this.boardSaveState = null
      this.activeTileKinds = []
    },
  },
})
