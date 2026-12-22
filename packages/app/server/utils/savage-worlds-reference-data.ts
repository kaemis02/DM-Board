import type { ReferenceTableDef } from './dnd5e-reference-data'

/** Savage Worlds core concepts used by the campaign reference-data seeder. */
export const SAVAGE_WORLDS_REFERENCE_TABLES: ReferenceTableDef[] = [
  {
    name: 'Attributes',
    columns: [
      { key: 'name', label: 'Attribute', type: 'text' },
      { key: 'die', label: 'Starting Die', type: 'text' },
      { key: 'use', label: 'Common Use', type: 'text' },
    ],
    rows: [
      { name: 'Agility', die: 'd4', use: 'Athletics, Fighting, Shooting, Stealth and physical coordination' },
      { name: 'Smarts', die: 'd4', use: 'Knowledge, Notice, language and reasoning' },
      { name: 'Spirit', die: 'd4', use: 'Willpower, fear, recovery and social resilience' },
      { name: 'Strength', die: 'd4', use: 'Melee damage, carrying and physical power' },
      { name: 'Vigor', die: 'd4', use: 'Toughness, stamina and resistance' },
    ],
  },
  {
    name: 'Skills',
    columns: [
      { key: 'name', label: 'Skill', type: 'text' },
      { key: 'linked_attribute', label: 'Linked Attribute', type: 'text' },
      { key: 'default', label: 'Default', type: 'text' },
    ],
    rows: [
      { name: 'Athletics', linked_attribute: 'Agility', default: 'Untrained at d4-2' },
      { name: 'Common Knowledge', linked_attribute: 'Smarts', default: 'Smarts at d4-2' },
      { name: 'Fighting', linked_attribute: 'Agility', default: 'Untrained at d4-2' },
      { name: 'Healing', linked_attribute: 'Smarts', default: 'Untrained at d4-2' },
      { name: 'Intimidation', linked_attribute: 'Spirit', default: 'Untrained at d4-2' },
      { name: 'Notice', linked_attribute: 'Smarts', default: 'Smarts' },
      { name: 'Performance', linked_attribute: 'Spirit', default: 'Untrained at d4-2' },
      { name: 'Persuasion', linked_attribute: 'Spirit', default: 'Untrained at d4-2' },
      { name: 'Research', linked_attribute: 'Smarts', default: 'Untrained at d4-2' },
      { name: 'Shooting', linked_attribute: 'Agility', default: 'Untrained at d4-2' },
      { name: 'Stealth', linked_attribute: 'Agility', default: 'Untrained at d4-2' },
      { name: 'Survival', linked_attribute: 'Smarts', default: 'Untrained at d4-2' },
    ],
  },
  {
    name: 'Edges',
    columns: [
      { key: 'name', label: 'Edge', type: 'text' },
      { key: 'requirements', label: 'Requirements', type: 'text' },
      { key: 'effect', label: 'Effect', type: 'text' },
    ],
    rows: [
      { name: 'Alertness', requirements: 'Novice', effect: '+2 Notice rolls.' },
      { name: 'Attractive', requirements: 'Novice, Spirit d6+', effect: '+1 Persuasion; +2 with very attractive characters.' },
      { name: 'Block', requirements: 'Seasoned, Fighting d8+', effect: '-1 to enemy Fighting rolls against you.' },
      { name: 'Command', requirements: 'Novice, Smarts d6+', effect: 'Allies within command range add +1 to recover from Shaken.' },
      { name: 'Frenzy', requirements: 'Novice, Fighting d10+', effect: 'Make an additional Fighting attack at -2.' },
      { name: 'Luck', requirements: 'Novice', effect: 'Gain one extra Benny per session.' },
      { name: 'First Strike', requirements: 'Novice, Agility d8+', effect: 'Free Fighting attack when an adjacent foe moves.' },
      { name: 'Quick', requirements: 'Novice, Agility d8+', effect: 'Action cards 5 or lower are treated as a 5.' },
      { name: 'Trademark Weapon', requirements: 'Novice, Fighting or Shooting d10+', effect: '+1 Fighting/Shooting and +1 Parry with a chosen weapon.' },
      { name: 'Woodsman', requirements: 'Novice, Agility d6+, Smarts d6+', effect: '+2 to Stealth and Survival in the wilderness.' },
    ],
  },
  {
    name: 'Hindrances',
    columns: [
      { key: 'name', label: 'Hindrance', type: 'text' },
      { key: 'severity', label: 'Severity', type: 'text' },
      { key: 'effect', label: 'Effect', type: 'text' },
    ],
    rows: [
      { name: 'All Thumbs', severity: 'Minor', effect: '-2 to use and repair mechanical or electrical devices.' },
      { name: 'Anemic', severity: 'Minor', effect: '-2 to Vigor rolls made to resist poison or disease.' },
      { name: 'Arrogant', severity: 'Major', effect: 'Must humiliate or defeat the most powerful opponent in sight.' },
      { name: 'Bloodthirsty', severity: 'Major', effect: 'Never takes prisoners and must make a special Spirit check to do so.' },
      { name: 'Code of Honor', severity: 'Major', effect: 'Keeps their word and acts honorably even when inconvenient.' },
      { name: 'Enemy', severity: 'Minor/Major', effect: 'A recurring foe or organization actively works against the character.' },
      { name: 'Habit', severity: 'Minor/Major', effect: 'A physical or psychological habit creates complications.' },
      { name: 'Loyal', severity: 'Minor', effect: 'Risks their life to protect companions.' },
      { name: 'Obligation', severity: 'Minor/Major', effect: 'A duty or responsibility regularly demands time and attention.' },
      { name: 'Vengeful', severity: 'Minor/Major', effect: 'Will go to great lengths to settle a score.' },
    ],
  },
  {
    name: 'Conditions',
    columns: [
      { key: 'name', label: 'State', type: 'text' },
      { key: 'effect', label: 'Core Effect', type: 'text' },
    ],
    rows: [
      { name: 'Shaken', effect: 'The character cannot take actions other than movement; a Spirit roll removes the state.' },
      { name: 'Wounded', effect: 'Each wound imposes -1 to all trait rolls; three wounds incapacitate a character.' },
      { name: 'Incapacitated', effect: 'The character cannot act and may be unconscious; further damage can cause death.' },
      { name: 'Stunned', effect: 'The character is unable to act until recovering from the stun.' },
      { name: 'Distracted', effect: '-2 to all trait rolls until the end of the next turn.' },
      { name: 'Vulnerable', effect: 'Attackers gain +2 to rolls against the character until the end of the next turn.' },
    ],
  },
  {
    name: 'Ranks',
    columns: [
      { key: 'rank', label: 'Rank', type: 'text' },
      { key: 'advances', label: 'Advances', type: 'number' },
      { key: 'summary', label: 'Campaign Milestone', type: 'text' },
    ],
    rows: [
      { rank: 'Novice', advances: 0, summary: 'Starting characters' },
      { rank: 'Seasoned', advances: 4, summary: 'Experienced adventurers' },
      { rank: 'Veteran', advances: 8, summary: 'Proven heroes' },
      { rank: 'Heroic', advances: 12, summary: 'Exceptional champions' },
      { rank: 'Legendary', advances: 16, summary: 'The greatest living legends' },
    ],
  },
  {
    name: 'Derived Combat',
    columns: [
      { key: 'name', label: 'Statistic', type: 'text' },
      { key: 'formula', label: 'Formula / Basis', type: 'text' },
      { key: 'notes', label: 'Notes', type: 'text' },
    ],
    rows: [
      { name: 'Pace', formula: '6 (typical human)', notes: 'Movement in inches on the tabletop.' },
      { name: 'Parry', formula: '2 + half Fighting', notes: 'Target number for melee attacks.' },
      { name: 'Toughness', formula: '2 + half Vigor + armor', notes: 'Damage target number; wounds can apply beyond it.' },
      { name: 'Wild Die', formula: 'd6 for Wild Cards', notes: 'Wild Cards roll their trait die and a d6, keeping the best result.' },
      { name: 'Bennies', formula: 'Usually 3 per session', notes: 'Spend to reroll, recover from Shaken or soak wounds.' },
    ],
  },
]
