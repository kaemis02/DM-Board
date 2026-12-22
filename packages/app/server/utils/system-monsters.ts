/**
 * Small, local starter bestiaries for systems whose full compendia are not
 * bundled with the D&D dataset. Runtime code must only read this file (or a
 * generated local asset), never call the source websites.
 */
export interface SystemMonster {
  slug: string
  name: string
  cr: string
  type: string
  size: string
  alignment?: string
  ac: number
  hp: number
  speed: string
  str: number
  dex: number
  con: number
  int: number
  wis: number
  cha: number
  icon_type: string
  system_key: 'pf2e' | 'savage-worlds'
  source: string
}

const monster = (system_key: SystemMonster['system_key'], source: string, value: Omit<SystemMonster, 'system_key' | 'source'>): SystemMonster => ({
  ...value,
  system_key,
  source,
})

/** Pathfinder 2e starter creatures. Values are intentionally compact for encounter selection. */
export const PATHFINDER2E_MONSTERS: SystemMonster[] = [
  monster('pf2e', 'pf2e-local', { slug: 'pf2e-goblin-warrior', name: 'Goblin Warrior', cr: '1', type: 'humanoid', size: 'Small', ac: 16, hp: 6, speed: '25 ft', str: 12, dex: 18, con: 12, int: 10, wis: 10, cha: 10, icon_type: 'humanoid' }),
  monster('pf2e', 'pf2e-local', { slug: 'pf2e-orc-warrior', name: 'Orc Warrior', cr: '1', type: 'humanoid', size: 'Medium', ac: 18, hp: 25, speed: '25 ft', str: 18, dex: 12, con: 16, int: 10, wis: 10, cha: 10, icon_type: 'humanoid' }),
  monster('pf2e', 'pf2e-local', { slug: 'pf2e-kobold-scout', name: 'Kobold Scout', cr: '1', type: 'humanoid', size: 'Small', ac: 16, hp: 14, speed: '25 ft', str: 10, dex: 18, con: 12, int: 10, wis: 12, cha: 10, icon_type: 'humanoid' }),
  monster('pf2e', 'pf2e-local', { slug: 'pf2e-wolf', name: 'Wolf', cr: '1', type: 'animal', size: 'Medium', ac: 15, hp: 17, speed: '40 ft', str: 16, dex: 16, con: 14, int: 3, wis: 14, cha: 6, icon_type: 'beast' }),
  monster('pf2e', 'pf2e-local', { slug: 'pf2e-skeleton-guard', name: 'Skeleton Guard', cr: '1', type: 'undead', size: 'Medium', ac: 16, hp: 20, speed: '25 ft', str: 14, dex: 14, con: 10, int: 6, wis: 10, cha: 8, icon_type: 'undead' }),
  monster('pf2e', 'pf2e-local', { slug: 'pf2e-zombie-shambler', name: 'Zombie Shambler', cr: '1', type: 'undead', size: 'Medium', ac: 12, hp: 20, speed: '25 ft', str: 16, dex: 8, con: 16, int: 0, wis: 8, cha: 3, icon_type: 'undead' }),
  monster('pf2e', 'pf2e-local', { slug: 'pf2e-owlbear', name: 'Owlbear', cr: '4', type: 'animal', size: 'Large', ac: 21, hp: 70, speed: '25 ft', str: 20, dex: 16, con: 18, int: 3, wis: 12, cha: 7, icon_type: 'beast' }),
  monster('pf2e', 'pf2e-local', { slug: 'pf2e-young-red-dragon', name: 'Young Red Dragon', cr: '10', type: 'dragon', size: 'Large', ac: 29, hp: 190, speed: '40 ft, fly 100 ft', str: 26, dex: 18, con: 25, int: 16, wis: 17, cha: 21, icon_type: 'dragon' }),
]

/** Savage Worlds starter creatures using the compact encounter fields. */
export const SAVAGE_WORLDS_MONSTERS: SystemMonster[] = [
  monster('savage-worlds', 'savage-worlds-local', { slug: 'sw-aboleth', name: 'Aboleth', cr: 'Wild Card', type: 'aberration', size: 'Large', ac: 6, hp: 3, speed: '4', str: 12, dex: 8, con: 12, int: 10, wis: 12, cha: 0, icon_type: 'aberration' }),
  monster('savage-worlds', 'savage-worlds-local', { slug: 'sw-aasimar', name: 'Aasimar', cr: 'Extra', type: 'humanoid', size: 'Medium', ac: 4, hp: 1, speed: '6', str: 6, dex: 6, con: 8, int: 8, wis: 12, cha: 0, icon_type: 'humanoid' }),
  monster('savage-worlds', 'savage-worlds-local', { slug: 'sw-goblin', name: 'Goblin', cr: 'Extra', type: 'humanoid', size: 'Small', ac: 5, hp: 1, speed: '6', str: 6, dex: 8, con: 6, int: 6, wis: 6, cha: 0, icon_type: 'humanoid' }),
  monster('savage-worlds', 'savage-worlds-local', { slug: 'sw-orc', name: 'Orc', cr: 'Extra', type: 'humanoid', size: 'Medium', ac: 5, hp: 1, speed: '6', str: 10, dex: 6, con: 8, int: 6, wis: 6, cha: 0, icon_type: 'humanoid' }),
  monster('savage-worlds', 'savage-worlds-local', { slug: 'sw-wolf', name: 'Wolf', cr: 'Extra', type: 'animal', size: 'Medium', ac: 6, hp: 1, speed: '8', str: 8, dex: 10, con: 8, int: 4, wis: 8, cha: 0, icon_type: 'beast' }),
  monster('savage-worlds', 'savage-worlds-local', { slug: 'sw-zombie', name: 'Zombie', cr: 'Extra', type: 'undead', size: 'Medium', ac: 4, hp: 1, speed: '4', str: 8, dex: 4, con: 8, int: 4, wis: 4, cha: 0, icon_type: 'undead' }),
  monster('savage-worlds', 'savage-worlds-local', { slug: 'sw-dragon', name: 'Dragon', cr: 'Wild Card', type: 'dragon', size: 'Huge', ac: 8, hp: 3, speed: '8, fly 12', str: 12, dex: 8, con: 12, int: 10, wis: 10, cha: 0, icon_type: 'dragon' }),
  monster('savage-worlds', 'savage-worlds-local', { slug: 'sw-giant', name: 'Giant', cr: 'Wild Card', type: 'giant', size: 'Large', ac: 6, hp: 3, speed: '6', str: 12, dex: 6, con: 10, int: 6, wis: 6, cha: 0, icon_type: 'giant' }),
]
