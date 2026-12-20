import { normalizeWhitespace } from './preprocess.js'

const collator = new Intl.Collator('ko')
const histogramBinCount = 9
const relationshipXBins = 20
const relationshipYBins = 16

export function listCategories(items, key) {
  return [...new Set(items.map((item) => item[key]).filter(Boolean))].sort(collator.compare)
}

export function filterItems(items, { serviceType, region, search, minPrice, maxPrice } = {}) {
  const exactType = normalizeWhitespace(serviceType ?? '')
  const exactRegion = normalizeWhitespace(region ?? '')
  const term = normalizeWhitespace(search ?? '').toLocaleLowerCase('ko')
  const min = minPrice == null || minPrice === '' ? null : Number(minPrice)
  const max = maxPrice == null || maxPrice === '' ? null : Number(maxPrice)
  if ((min !== null && !Number.isFinite(min)) || (max !== null && !Number.isFinite(max))) return []

  return items.filter((item) => {
    if (exactType && item.serviceType !== exactType) return false
    if (exactRegion && item.region !== exactRegion) return false
    if (min !== null && (!Number.isFinite(item.price_krw) || item.price_krw < min)) return false
    if (max !== null && (!Number.isFinite(item.price_krw) || item.price_krw > max)) return false
    if (!term) return true

    return [item.service_name, item.location].some((value) =>
      value && normalizeWhitespace(value).toLocaleLowerCase('ko').includes(term),
    )
  })
}

export function summarize(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b)
  const count = sorted.length
  if (!count) return { count, min: null, max: null, mean: null, median: null }

  const sum = sorted.reduce((total, value) => total + value, 0)
  const mean = Number.isFinite(sum) ? sum / count : sorted.reduce((total, value) => total + value / count, 0)
  const mid = Math.floor(count / 2)
  const median = count % 2 ? sorted[mid] : sorted[mid - 1] / 2 + sorted[mid] / 2
  return { count, min: sorted[0], max: sorted.at(-1), mean, median }
}

function groupByPrice(items, key) {
  const groups = new Map()
  for (const item of items) {
    const label = item[key]
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label).push(item.price_krw)
  }
  return [...groups].map(([name, prices]) => ({ name, count: prices.length, price: summarize(prices) }))
    .sort((a, b) => collator.compare(a.name, b.name))
}

export function pearson(pairs) {
  if (pairs.length < 2) return null

  let xScale = 0
  let yScale = 0
  for (const [x, y] of pairs) {
    xScale = Math.max(xScale, Math.abs(x))
    yScale = Math.max(yScale, Math.abs(y))
  }
  if (!xScale || !yScale) return null

  // The first pair anchors the centered values so constant series stay exactly zero.
  const xOrigin = pairs[0][0] / xScale
  const yOrigin = pairs[0][1] / yScale
  let xMean = 0
  let yMean = 0
  for (const [x, y] of pairs) {
    xMean += (x / xScale - xOrigin) / pairs.length
    yMean += (y / yScale - yOrigin) / pairs.length
  }

  let xx = 0
  let yy = 0
  let xy = 0
  for (const [x, y] of pairs) {
    const dx = x / xScale - xOrigin - xMean
    const dy = y / yScale - yOrigin - yMean
    xx += dx * dx
    yy += dy * dy
    xy += dx * dy
  }
  return xx && yy ? Math.max(-1, Math.min(1, xy / (Math.sqrt(xx) * Math.sqrt(yy)))) : null
}

export function createDashboardBounds(items) {
  let maxPrice = 900000
  let maxRatio = 2.5
  let maxBookings = 80000
  for (const item of items) {
    maxPrice = Math.max(maxPrice, item.price_krw ?? 0)
    maxRatio = Math.max(maxRatio, item.staff_to_guest_ratio ?? 0)
    maxBookings = Math.max(maxBookings, item.booking_count ?? 0)
  }

  return {
    priceStep: Math.ceil(maxPrice / 900000) * 100000,
    xMax: maxRatio > Number.MAX_VALUE / 2 ? maxRatio : Math.ceil(maxRatio * 2) / 2,
    yMax: Math.ceil(maxBookings / 10000) * 10000,
  }
}

function binIndex(value, step, total) {
  return Math.min(total - 1, Math.floor(value / step))
}

function computeHistogram(items, priceStep) {
  const bins = Array.from({ length: histogramBinCount }, (_, index) => ({
    min: index * priceStep,
    max: (index + 1) * priceStep,
    count: 0,
    inclusiveMax: index === histogramBinCount - 1,
  }))

  let count = 0
  for (const { price_krw } of items) {
    if (!Number.isFinite(price_krw)) continue
    bins[binIndex(price_krw, priceStep, bins.length)].count += 1
    count += 1
  }
  return { count, bins }
}

function computeRelationship(items, { xMax, yMax }) {
  const xStep = xMax / relationshipXBins
  const yStep = yMax / relationshipYBins
  const pairs = []
  const cells = new Map()
  for (const { staff_to_guest_ratio: x, booking_count: y } of items) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    pairs.push([x, y])

    const column = binIndex(x, xStep, relationshipXBins)
    const row = binIndex(y, yStep, relationshipYBins)
    const key = row * relationshipXBins + column
    if (cells.has(key)) {
      cells.get(key).count += 1
      continue
    }

    const xMin = column * xStep
    const yMin = row * yStep
    cells.set(key, {
      x: xMin + xStep / 2,
      y: yMin + yStep / 2,
      xMin,
      xMax: column === relationshipXBins - 1 ? xMax : (column + 1) * xStep,
      yMin,
      yMax: row === relationshipYBins - 1 ? yMax : (row + 1) * yStep,
      count: 1,
    })
  }
  return { r: pearson(pairs), count: pairs.length, cells: [...cells.values()], xMin: 0, yMin: 0, xMax, yMax }
}

export function computeDashboard(items, bounds = createDashboardBounds(items)) {
  return {
    count: items.length,
    price: summarize(items.map((item) => item.price_krw)),
    rating: summarize(items.map((item) => item.user_rating)),
    booking: summarize(items.map((item) => item.booking_count)),
    ratio: summarize(items.map((item) => item.staff_to_guest_ratio)),
    typeGroups: groupByPrice(items, 'serviceType'),
    regionGroups: groupByPrice(items, 'region'),
    histogram: computeHistogram(items, bounds.priceStep),
    relationship: computeRelationship(items, bounds),
  }
}
