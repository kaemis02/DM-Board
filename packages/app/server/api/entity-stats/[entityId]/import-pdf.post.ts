import { readMultipartFormData } from 'h3'

// Map from D&D 5e official PDF form field names to our stat field names
const PDF_FIELD_MAP: Record<string, { field: string; transform?: (v: string) => unknown }> = {
  // Identity
  ClassLevel: { field: 'class', transform: v => v.replace(/\s*\d+$/, '').trim() },
  Race: { field: 'race' },
  Background: { field: 'background' },
  Alignment: { field: 'alignment' },
  XP: { field: 'xp', transform: v => Number(v.replace(/,/g, '')) || 0 },
  // Level extracted from ClassLevel
  // Ability scores
  STR: { field: 'str', transform: v => Number(v) || 10 },
  DEX: { field: 'dex', transform: v => Number(v) || 10 },
  CON: { field: 'con', transform: v => Number(v) || 10 },
  INT: { field: 'int', transform: v => Number(v) || 10 },
  WIS: { field: 'wis', transform: v => Number(v) || 10 },
  CHA: { field: 'cha', transform: v => Number(v) || 10 },
  // Combat
  AC: { field: 'ac', transform: v => Number(v) || 10 },
  Speed: { field: 'speed' },
  Initiative: { field: 'initiative', transform: v => Number(v) || 0 },
  ProfBonus: { field: 'proficiency_bonus', transform: v => Number(v.replace('+', '')) || 2 },
  HPMax: { field: 'hp', transform: v => ({ current: Number(v) || 0, max: Number(v) || 0 }) },
  // Hit dice
  HDTotal: { field: 'hit_dice_max', transform: v => Number(v) || 1 },
  HD: { field: 'hit_dice_type' },
  // Saving throws
  SavingThrowStr: { field: 'save_str', transform: v => Number(v.replace('+', '')) || 0 },
  SavingThrowDex: { field: 'save_dex', transform: v => Number(v.replace('+', '')) || 0 },
  SavingThrowCon: { field: 'save_con', transform: v => Number(v.replace('+', '')) || 0 },
  SavingThrowInt: { field: 'save_int', transform: v => Number(v.replace('+', '')) || 0 },
  SavingThrowWis: { field: 'save_wis', transform: v => Number(v.replace('+', '')) || 0 },
  SavingThrowCha: { field: 'save_cha', transform: v => Number(v.replace('+', '')) || 0 },
  // Skills
  Acrobatics: { field: 'acrobatics', transform: v => Number(v.replace('+', '')) || 0 },
  AnimalHandling: { field: 'animal_handling', transform: v => Number(v.replace('+', '')) || 0 },
  Arcana: { field: 'arcana', transform: v => Number(v.replace('+', '')) || 0 },
  Athletics: { field: 'athletics', transform: v => Number(v.replace('+', '')) || 0 },
  Deception: { field: 'deception', transform: v => Number(v.replace('+', '')) || 0 },
  History: { field: 'history', transform: v => Number(v.replace('+', '')) || 0 },
  Insight: { field: 'insight', transform: v => Number(v.replace('+', '')) || 0 },
  Intimidation: { field: 'intimidation', transform: v => Number(v.replace('+', '')) || 0 },
  Investigation: { field: 'investigation', transform: v => Number(v.replace('+', '')) || 0 },
  Medicine: { field: 'medicine', transform: v => Number(v.replace('+', '')) || 0 },
  Nature: { field: 'nature', transform: v => Number(v.replace('+', '')) || 0 },
  Perception: { field: 'perception', transform: v => Number(v.replace('+', '')) || 0 },
  Performance: { field: 'performance', transform: v => Number(v.replace('+', '')) || 0 },
  Persuasion: { field: 'persuasion', transform: v => Number(v.replace('+', '')) || 0 },
  Religion: { field: 'religion', transform: v => Number(v.replace('+', '')) || 0 },
  SleightOfHand: { field: 'sleight_of_hand', transform: v => Number(v.replace('+', '')) || 0 },
  Stealth: { field: 'stealth', transform: v => Number(v.replace('+', '')) || 0 },
  Survival: { field: 'survival', transform: v => Number(v.replace('+', '')) || 0 },
  // Personality
  PersonalityTraits: { field: 'personality_traits' },
  Ideals: { field: 'ideals' },
  Bonds: { field: 'bonds' },
  Flaws: { field: 'flaws' },
  FeaturesTraits: { field: 'class_features' },
}

export default defineEventHandler(async (event) => {
  const entityId = getRouterParam(event, 'entityId')
  if (!entityId) throw createError({ statusCode: 400, message: 'entityId required' })

  const parts = await readMultipartFormData(event)
  const filePart = parts?.find(p => p.name === 'file')
  if (!filePart?.data) throw createError({ statusCode: 400, message: 'PDF file required' })

  try {
    const { PDFDocument } = await import('pdf-lib')
    const pdfDoc = await PDFDocument.load(filePart.data)
    const form = pdfDoc.getForm()
    const fields = form.getFields()

    const extracted: Record<string, unknown> = {}

    for (const field of fields) {
      const name = field.getName()
      const mapping = PDF_FIELD_MAP[name]
      if (!mapping) continue

      let rawValue: string | null = null

      try {
        const constructor = field.constructor.name
        if (constructor === 'PDFTextField') {
          rawValue = (field as unknown as { getText: () => string | undefined }).getText() ?? null
        }
        else if (constructor === 'PDFCheckBox') {
          rawValue = (field as unknown as { isChecked: () => boolean }).isChecked() ? 'true' : 'false'
        }
      }
      catch { continue }

      if (rawValue === null || rawValue === '') continue

      extracted[mapping.field] = mapping.transform ? mapping.transform(rawValue) : rawValue
    }

    // Extract level from ClassLevel (e.g. "Fighter 5" → 5)
    const classLevelPart = fields.find(f => f.getName() === 'ClassLevel')
    if (classLevelPart) {
      try {
        const raw = (classLevelPart as unknown as { getText: () => string | undefined }).getText() ?? ''
        const match = raw.match(/(\d+)$/)
        if (match) extracted.level = Number(match[1])
      }
      catch { /* ignore */ }
    }

    return { fields: extracted, fieldCount: Object.keys(extracted).length }
  }
  catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to parse PDF'
    throw createError({ statusCode: 422, message: msg })
  }
})
