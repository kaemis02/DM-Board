import type { SourceEntityType, QuickLinkSelection } from '~~/types/quick-link'

interface UseQuickLinkOptions {
  entityId: number
  entityName: string
  sourceType: SourceEntityType
  onLinked?: () => void
}

/**
 * Composable for Quick Link context menu functionality
 * Provides all state and handlers needed for right-click linking
 */
export function useQuickLink(options: UseQuickLinkOptions) {
  const { entityId, entityName, sourceType, onLinked } = options

  // Use global context menu manager (only one menu open at a time)
  const contextMenuManager = useContextMenuManager()

  // Context Menu State - computed from global manager
  const showContextMenu = computed({
    get: () => contextMenuManager.isActive(entityId),
    set: (value: boolean) => {
      if (value) {
        contextMenuManager.setActive(entityId)
      }
      else if (contextMenuManager.isActive(entityId)) {
        contextMenuManager.setActive(null)
      }
    },
  })
  const contextMenuPosition = ref({ x: 0, y: 0 })

  // Entity Select Dialog State
  const showEntitySelectDialog = ref(false)
  const selectedTargetType = ref<'NPC' | 'Location' | 'Item' | 'Faction' | 'Lore' | 'Player'>('NPC')
  const selectedRelationType = ref('')

  // Get the appropriate counts reload function based on source type
  const countsReloader = getCountsReloader(sourceType)

  /**
   * Open context menu at mouse position
   */
  function openContextMenu(event: MouseEvent) {
    contextMenuPosition.value = { x: event.clientX, y: event.clientY }
    // This will close any other open context menu and open this one
    contextMenuManager.setActive(entityId)
  }

  const campaignStore = useCampaignStore()
  const snackbarStore = useSnackbarStore()
  const { t } = useI18n()

  /**
   * Handle selection from context menu.
   * If entityId is provided (direct selection), create the link immediately.
   * Otherwise open the entity-select dialog.
   */
  async function handleQuickLinkSelect(selection: QuickLinkSelection) {
    showContextMenu.value = false
    if (selection.entityId != null) {
      // Direct entity selected — skip dialog and create link immediately
      try {
        await $fetch('/api/entity-relations', {
          method: 'POST',
          body: {
            fromEntityId: entityId,
            toEntityId: selection.entityId,
            relationType: selection.relationType,
            campaignId: campaignStore.activeCampaignId,
          },
        })
        snackbarStore.success(t('quickLink.linkCreated', { name: selection.entityName ?? '' }))
        await handleLinked()
      }
      catch (err: unknown) {
        const e = err as { data?: { statusMessage?: string } }
        snackbarStore.error(e?.data?.statusMessage ?? t('common.error'))
      }
      return
    }
    selectedTargetType.value = selection.targetType as typeof selectedTargetType.value
    selectedRelationType.value = selection.relationType
    showEntitySelectDialog.value = true
  }

  /**
   * Handle successful linking - reload counts and notify parent
   */
  async function handleLinked() {
    // Reload counts for this entity to update badges
    if (countsReloader) {
      await countsReloader([entityId])
    }
    onLinked?.()
  }

  // Props for QuickLinkContextMenu component
  const contextMenuProps = computed(() => ({
    position: contextMenuPosition.value,
    sourceEntity: { id: entityId, name: entityName },
    sourceType,
  }))

  // Props for QuickLinkEntitySelectDialog component
  const entitySelectDialogProps = computed(() => ({
    sourceEntity: { id: entityId, name: entityName },
    sourceType,
    targetType: selectedTargetType.value,
    relationType: selectedRelationType.value,
  }))

  return {
    // State
    showContextMenu,
    showEntitySelectDialog,

    // Handlers
    openContextMenu,
    handleQuickLinkSelect,
    handleLinked,

    // Component props (for cleaner template binding)
    contextMenuProps,
    entitySelectDialogProps,
  }
}

/**
 * Get the counts reload function for a given source type
 */
function getCountsReloader(sourceType: SourceEntityType): ((ids: number[]) => Promise<void>) | null {
  switch (sourceType) {
    case 'NPC': {
      const { reloadCountsFor } = useNpcCounts()
      return reloadCountsFor
    }
    case 'Item': {
      const { reloadCountsFor } = useItemCounts()
      return reloadCountsFor
    }
    case 'Faction': {
      const { reloadCountsFor } = useFactionCounts()
      return reloadCountsFor
    }
    case 'Lore': {
      const { reloadCountsFor } = useLoreCounts()
      return reloadCountsFor
    }
    case 'Player': {
      const { reloadCountsFor } = usePlayerCounts()
      return reloadCountsFor
    }
    case 'Location':
      // Location doesn't have a counts composable yet
      return null
    default:
      return null
  }
}
