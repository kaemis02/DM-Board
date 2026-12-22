import type { StatTemplate, StatValues } from '~~/types/stat-template'

/** Reject unknown keys and values that do not match the template's field type. */
export function validateStatValues(template: StatTemplate, values: StatValues) {
  const fields = new Map(template.groups.flatMap(group => group.fields.map(field => [field.name, field] as const)))
  for (const [key, value] of Object.entries(values)) {
    const field = fields.get(key)
    if (!field) throw createError({ statusCode: 400, message: `Unknown stat field: ${key}` })
    if (value === null) continue
    const objectValue = typeof value === 'object' && value !== null ? value as unknown as Record<string, unknown> : null
    const valid = field.field_type === 'string' || field.field_type === 'textarea'
      ? typeof value === 'string'
      : field.field_type === 'boolean'
        ? typeof value === 'boolean'
        : field.field_type === 'number'
          ? typeof value === 'number' || (typeof objectValue?.value === 'number' && typeof objectValue.modifier === 'number')
          : typeof objectValue?.current === 'number' && typeof objectValue.max === 'number'
    if (!valid) throw createError({ statusCode: 400, message: `Invalid value for stat field: ${key}` })
  }
}
