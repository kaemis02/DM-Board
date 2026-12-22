import type { StatPreset } from '~~/types/stat-template'

const savageAttributes = [
  { name: 'agility', label: 'statPresets.savageWorlds.agility' },
  { name: 'smarts', label: 'statPresets.savageWorlds.smarts' },
  { name: 'spirit', label: 'statPresets.savageWorlds.spirit' },
  { name: 'strength', label: 'statPresets.savageWorlds.strength' },
  { name: 'vigor', label: 'statPresets.savageWorlds.vigor' },
].map(field => ({ ...field, field_type: 'string' as const }))

const savageSkills = [
  ['athletics', 'statPresets.savageWorlds.skills.athletics'],
  ['common_knowledge', 'statPresets.savageWorlds.skills.commonKnowledge'],
  ['notice', 'statPresets.savageWorlds.skills.notice'],
  ['persuasion', 'statPresets.savageWorlds.skills.persuasion'],
  ['stealth', 'statPresets.savageWorlds.skills.stealth'],
  ['research', 'statPresets.savageWorlds.skills.research'],
  ['survival', 'statPresets.savageWorlds.skills.survival'],
  ['fighting', 'statPresets.savageWorlds.skills.fighting'],
  ['shooting', 'statPresets.savageWorlds.skills.shooting'],
  ['healing', 'statPresets.savageWorlds.skills.healing'],
  ['intimidation', 'statPresets.savageWorlds.skills.intimidation'],
  ['performance', 'statPresets.savageWorlds.skills.performance'],
].map(([name, label]) => ({ name, label, field_type: 'string' as const }))

export const savageWorldsPreset: StatPreset = {
  system_key: 'savage-worlds',
  name: 'statPresets.savageWorlds.name',
  description: 'statPresets.savageWorlds.description',
  groups: [
    {
      name: 'statPresets.savageWorlds.groups.attributes',
      group_type: 'attributes',
      fields: savageAttributes,
    },
    {
      name: 'statPresets.savageWorlds.groups.skills',
      group_type: 'skills',
      fields: savageSkills,
    },
    {
      name: 'statPresets.savageWorlds.groups.combat',
      group_type: 'combat',
      fields: [
        { name: 'pace', label: 'statPresets.savageWorlds.pace', field_type: 'number' },
        { name: 'parry', label: 'statPresets.savageWorlds.parry', field_type: 'number' },
        { name: 'toughness', label: 'statPresets.savageWorlds.toughness', field_type: 'number' },
        { name: 'wounds', label: 'statPresets.savageWorlds.wounds', field_type: 'resource' },
        { name: 'fatigue', label: 'statPresets.savageWorlds.fatigue', field_type: 'resource' },
        { name: 'bennies', label: 'statPresets.savageWorlds.bennies', field_type: 'resource' },
        { name: 'initiative', label: 'statPresets.savageWorlds.initiative', field_type: 'string' },
      ],
    },
    {
      name: 'statPresets.savageWorlds.groups.traits',
      group_type: 'custom',
      fields: [
        { name: 'edges', label: 'statPresets.savageWorlds.edges', field_type: 'textarea' },
        { name: 'hindrances', label: 'statPresets.savageWorlds.hindrances', field_type: 'textarea' },
        { name: 'gear', label: 'statPresets.savageWorlds.gear', field_type: 'textarea' },
        { name: 'special_abilities', label: 'statPresets.savageWorlds.specialAbilities', field_type: 'textarea' },
        { name: 'notes', label: 'statPresets.savageWorlds.notes', field_type: 'textarea' },
      ],
    },
  ],
}

export const savageWorldsPlayerPreset: StatPreset = {
  ...savageWorldsPreset,
  system_key: 'savage-worlds-player',
  name: 'statPresets.savageWorldsPlayer.name',
  description: 'statPresets.savageWorldsPlayer.description',
  groups: [
    {
      name: 'statPresets.savageWorldsPlayer.groups.identity',
      group_type: 'custom',
      fields: [
        { name: 'ancestry', label: 'statPresets.savageWorldsPlayer.ancestry', field_type: 'string' },
        { name: 'background', label: 'statPresets.savageWorldsPlayer.background', field_type: 'string' },
        { name: 'rank', label: 'statPresets.savageWorldsPlayer.rank', field_type: 'string' },
        { name: 'advances', label: 'statPresets.savageWorldsPlayer.advances', field_type: 'number' },
      ],
    },
    ...savageWorldsPreset.groups,
  ],
}
