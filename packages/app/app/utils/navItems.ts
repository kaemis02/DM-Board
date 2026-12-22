import type { NavKey } from '~~/types/navigation'

// What each sidebar entry is: icon, label, target. Order comes from the DM's layout.
interface NavItem {
  icon: () => string
  title: string
  to?: string
  needsCampaign: boolean
}

const fixed = (icon: string) => () => icon

export const NAV_ITEMS: Record<NavKey, NavItem> = {
  search: { icon: fixed('mdi-magnify'), title: 'nav.search', needsCampaign: true },
  npcs: { icon: fixed('mdi-account-group'), title: 'nav.npcs', to: '/npcs', needsCampaign: true },
  monsters: { icon: fixed('mdi-skull-crossbones'), title: 'nav.monsters', to: '/monsters', needsCampaign: true },
  locations: { icon: fixed('mdi-map-marker'), title: 'nav.locations', to: '/locations', needsCampaign: true },
  items: { icon: fixed('mdi-sword'), title: 'nav.items', to: '/items', needsCampaign: true },
  factions: { icon: fixed('mdi-shield'), title: 'nav.factions', to: '/factions', needsCampaign: true },
  lore: { icon: fixed('mdi-book-open-variant'), title: 'nav.lore', to: '/lore', needsCampaign: true },
  players: { icon: fixed('mdi-account-star'), title: 'nav.players', to: '/players', needsCampaign: true },
  sessions: { icon: fixed('mdi-clock-outline'), title: 'nav.sessions', to: '/sessions', needsCampaign: true },
  encounters: { icon: fixed('mdi-sword-cross'), title: 'nav.encounters', to: '/encounters', needsCampaign: true },
  calendar: { icon: fixed('mdi-calendar'), title: 'calendar.title', to: '/calendar', needsCampaign: true },
  maps: { icon: fixed('mdi-map'), title: 'nav.maps', to: '/maps', needsCampaign: true },
  notes: { icon: fixed('mdi-notebook-outline'), title: 'nav.notes', to: '/notes', needsCampaign: true },
  library: { icon: fixed('mdi-bookshelf'), title: 'nav.library', to: '/library', needsCampaign: true },
  dice: { icon: fixed('mdi-dice-multiple'), title: 'nav.dice', needsCampaign: false },
}
