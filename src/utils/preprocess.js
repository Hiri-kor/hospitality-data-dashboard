export const DATASET_VERSION = 'hs-51a5890c'

export const normalizeWhitespace = (value) => value.trim().replace(/\s+/gu, ' ')

export function parseJsonl(text) {
  const lines = text.replace(/^\uFEFF/u, '').split(/\r\n?|\n/u)
  if (lines.at(-1) === '') lines.pop()

  const rows = []
  const diagnostics = { physicalLines: lines.length, blankLines: 0, jsonErrors: [], nonObjectRows: [] }

  lines.forEach((line, index) => {
    const lineNumber = index + 1
    if (!line.trim()) {
      diagnostics.blankLines += 1
      return
    }

    let value
    try {
      value = JSON.parse(line)
    } catch {
      diagnostics.jsonErrors.push(lineNumber)
      return
    }

    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      diagnostics.nonObjectRows.push(lineNumber)
      return
    }
    rows.push({ line: lineNumber, value })
  })

  return { rows, diagnostics }
}

const numericFields = {
  price_krw: (value) => Number.isSafeInteger(value) && value >= 0,
  user_rating: (value) => value >= 0 && value <= 5,
  booking_count: (value) => Number.isSafeInteger(value) && value >= 0,
  staff_to_guest_ratio: (value) => value >= 0,
}

const fields = ['service_name', 'location', ...Object.keys(numericFields)]

function normalizeField(record, key, counts) {
  let problem
  const value = record[key]
  if (!Object.hasOwn(record, key)) problem = 'missing'
  else if (value === null) problem = 'nulls'
  else if (typeof value === 'string' && !value.trim()) problem = 'blank'
  else if (Object.hasOwn(numericFields, key)) {
    if (!Number.isFinite(value)) problem = 'invalidType'
    else if (!numericFields[key](value)) problem = 'invalidValue'
  } else if (typeof value !== 'string') problem = 'invalidType'

  if (problem) {
    counts[problem] += 1
    counts.excluded += 1
    return null
  }

  return value
}

function recordSignature(record) {
  return JSON.stringify(record, (_key, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]]))
  })
}

function quantile(sorted, proportion) {
  const index = (sorted.length - 1) * proportion
  const lower = Math.floor(index)
  const higher = Math.ceil(index)
  return sorted[lower] + (sorted[higher] - sorted[lower]) * (index - lower)
}

export function reviewOutliers(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b)
  if (!sorted.length) return { count: 0, q1: null, q3: null, lower: null, upper: null, flagged: 0 }

  const q1 = quantile(sorted, 0.25)
  const q3 = quantile(sorted, 0.75)
  const spread = (q3 - q1) * 1.5
  const lower = q1 - spread
  const upper = q3 + spread
  return {
    count: sorted.length,
    q1,
    q3,
    lower,
    upper,
    flagged: sorted.filter((value) => value < lower || value > upper).length,
  }
}

export function preprocess(rows, { datasetVersion = DATASET_VERSION, diagnostics = {} } = {}) {
  const items = []
  const ids = new Set()
  const signatures = new Set()
  const seenByField = Object.fromEntries(fields.map((field) => [field, new Set()]))
  const fieldCounts = Object.fromEntries(fields.map((field) => [field, {
    missing: 0, nulls: 0, blank: 0, invalidType: 0, invalidValue: 0, excluded: 0, repeatedValues: 0,
  }]))
  const duplicateRows = []
  const unusableRows = []

  for (const { line, value } of rows) {
    const id = `${datasetVersion}-${String(line).padStart(5, '0')}`
    if (ids.has(id)) throw new Error(`항목 식별자가 중복되었습니다 (${line}행).`)
    ids.add(id)

    const signature = recordSignature(value)
    if (signatures.has(signature)) duplicateRows.push(line)
    signatures.add(signature)

    const normalized = {}
    for (const field of fields) {
      const fieldValue = normalizeField(value, field, fieldCounts[field])
      normalized[field] = fieldValue
      if (fieldValue === null) continue
      const comparable = typeof fieldValue === 'string' ? normalizeWhitespace(fieldValue) : fieldValue
      if (seenByField[field].has(comparable)) fieldCounts[field].repeatedValues += 1
      seenByField[field].add(comparable)
    }

    if (fields.every((field) => normalized[field] === null)) {
      unusableRows.push(line)
      continue
    }

    items.push({
      ...normalized,
      id,
      serviceType: normalizeWhitespace(normalized.service_name?.split('(', 1)[0] ?? '') || '미분류',
      region: normalizeWhitespace(normalized.location ?? '').split(' ', 1)[0] || '미분류',
    })
  }

  const outliers = Object.fromEntries(Object.keys(numericFields).map((field) => [
    field, reviewOutliers(items.map((item) => item[field])),
  ]))

  return {
    items,
    quality: { ...diagnostics, validRows: items.length, fieldCounts, duplicateRows, unusableRows, outliers },
  }
}
