import type { StatPreset } from '~~/types/stat-template'

/** Pathfinder 2e Core Rulebook character-sheet oriented preset. */
export const pathfinder2ePlayerPreset: StatPreset = {
  system_key: 'pathfinder2e-player',
  name: 'statPresets.pathfinder2ePlayer.name',
  description: 'statPresets.pathfinder2ePlayer.description',
  groups: [
    {
      name: 'statPresets.pathfinder2ePlayer.groups.identity',
      group_type: 'custom',
      fields: [
        { name: 'ancestry', label: 'statPresets.pathfinder2ePlayer.ancestry', field_type: 'string' },
        { name: 'background', label: 'statPresets.pathfinder2ePlayer.background', field_type: 'string' },
        { name: 'class', label: 'statPresets.pathfinder2ePlayer.class', field_type: 'string' },
        { name: 'level', label: 'statPresets.pathfinder2ePlayer.level', field_type: 'number' },
        { name: 'hero_points', label: 'statPresets.pathfinder2ePlayer.heroPoints', field_type: 'resource' },
      ],
    },
    {
      name: 'statPresets.pathfinder2ePlayer.groups.abilities',
      group_type: 'attributes',
      fields: [
        { name: 'str', label: 'statPresets.pathfinder2e.str', field_type: 'number', has_modifier: true },
        { name: 'dex', label: 'statPresets.pathfinder2e.dex', field_type: 'number', has_modifier: true },
        { name: 'con', label: 'statPresets.pathfinder2e.con', field_type: 'number', has_modifier: true },
        { name: 'int', label: 'statPresets.pathfinder2e.int', field_type: 'number', has_modifier: true },
        { name: 'wis', label: 'statPresets.pathfinder2e.wis', field_type: 'number', has_modifier: true },
        { name: 'cha', label: 'statPresets.pathfinder2e.cha', field_type: 'number', has_modifier: true },
      ],
    },
    {
      name: 'statPresets.pathfinder2ePlayer.groups.combat',
      group_type: 'combat',
      fields: [
        { name: 'hp', label: 'statPresets.pathfinder2e.hp', field_type: 'resource' },
        { name: 'ac', label: 'statPresets.pathfinder2e.ac', field_type: 'number' },
        { name: 'speed', label: 'statPresets.pathfinder2e.speed', field_type: 'string' },
        { name: 'perception', label: 'statPresets.pathfinder2e.perception', field_type: 'number' },
        { name: 'initiative', label: 'statPresets.pathfinder2ePlayer.initiative', field_type: 'number' },
        { name: 'dying', label: 'statPresets.pathfinder2ePlayer.dying', field_type: 'number' },
        { name: 'wounded', label: 'statPresets.pathfinder2ePlayer.wounded', field_type: 'number' },
        { name: 'doomed', label: 'statPresets.pathfinder2ePlayer.doomed', field_type: 'number' },
      ],
    },
    {
      name: 'statPresets.pathfinder2ePlayer.groups.saves',
      group_type: 'saves',
      fields: [
        { name: 'fortitude', label: 'statPresets.pathfinder2e.fortitude', field_type: 'number' },
        { name: 'reflex', label: 'statPresets.pathfinder2e.reflex', field_type: 'number' },
        { name: 'will', label: 'statPresets.pathfinder2e.will', field_type: 'number' },
      ],
    },
    {
      name: 'statPresets.pathfinder2ePlayer.groups.skills',
      group_type: 'skills',
      fields: [
        { name: 'acrobatics', label: 'statPresets.pathfinder2e.skills.acrobatics', field_type: 'number' },
        { name: 'arcana', label: 'statPresets.pathfinder2e.skills.arcana', field_type: 'number' },
        { name: 'athletics', label: 'statPresets.pathfinder2e.skills.athletics', field_type: 'number' },
        { name: 'crafting', label: 'statPresets.pathfinder2e.skills.crafting', field_type: 'number' },
        { name: 'deception', label: 'statPresets.pathfinder2e.skills.deception', field_type: 'number' },
        { name: 'diplomacy', label: 'statPresets.pathfinder2e.skills.diplomacy', field_type: 'number' },
        { name: 'intimidation', label: 'statPresets.pathfinder2e.skills.intimidation', field_type: 'number' },
        { name: 'medicine', label: 'statPresets.pathfinder2e.skills.medicine', field_type: 'number' },
        { name: 'nature', label: 'statPresets.pathfinder2e.skills.nature', field_type: 'number' },
        { name: 'occultism', label: 'statPresets.pathfinder2e.skills.occultism', field_type: 'number' },
        { name: 'performance', label: 'statPresets.pathfinder2e.skills.performance', field_type: 'number' },
        { name: 'religion', label: 'statPresets.pathfinder2e.skills.religion', field_type: 'number' },
        { name: 'society', label: 'statPresets.pathfinder2e.skills.society', field_type: 'number' },
        { name: 'stealth', label: 'statPresets.pathfinder2e.skills.stealth', field_type: 'number' },
        { name: 'survival', label: 'statPresets.pathfinder2e.skills.survival', field_type: 'number' },
        { name: 'thievery', label: 'statPresets.pathfinder2e.skills.thievery', field_type: 'number' },
        { name: 'lore', label: 'statPresets.pathfinder2e.skills.lore', field_type: 'number' },
      ],
    },
    {
      name: 'statPresets.pathfinder2ePlayer.groups.features',
      group_type: 'custom',
      fields: [
        { name: 'feats', label: 'statPresets.pathfinder2ePlayer.feats', field_type: 'textarea' },
        { name: 'class_features', label: 'statPresets.pathfinder2ePlayer.classFeatures', field_type: 'textarea' },
        { name: 'ancestry_features', label: 'statPresets.pathfinder2ePlayer.ancestryFeatures', field_type: 'textarea' },
        { name: 'equipment', label: 'statPresets.pathfinder2ePlayer.equipment', field_type: 'textarea' },
        { name: 'spells', label: 'statPresets.pathfinder2ePlayer.spells', field_type: 'textarea' },
        { name: 'notes', label: 'statPresets.pathfinder2ePlayer.notes', field_type: 'textarea' },
      ],
    },
  ],
}
