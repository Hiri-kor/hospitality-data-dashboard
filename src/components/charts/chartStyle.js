const integer = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })

export const chartColors = {
  ink: '#15332d',
  muted: '#516a60',
  line: '#dde6df',
  green: '#247968',
  teal: '#155c51',
  pale: '#b6ded0',
  white: '#ffffff',
}

export const wholeNumber = (number) => integer.format(number)
export const won = (number) => number == null ? '정보 없음' : `${wholeNumber(number)}원`

export function compactNumber(number) {
  return number >= 10000 ? `${number / 10000}만` : wholeNumber(number)
}

export const axisLabel = { color: chartColors.muted, fontSize: 11, hideOverlap: true }
export const gridLine = { lineStyle: { color: chartColors.line } }

export const echartsBase = {
  animation: false,
  backgroundColor: chartColors.white,
  textStyle: { fontFamily: 'system-ui, sans-serif', color: chartColors.ink },
  tooltip: { renderMode: 'richText', confine: true },
}

export function binLabel(bin) {
  return `${compactNumber(bin.min)}–${compactNumber(bin.max)}`
}

export function priceRange(bin) {
  return `${won(bin.min)} 이상 · ${won(bin.max)} ${bin.inclusiveMax ? '이하' : '미만'}`
}

export function signedCorrelation(r) {
  if (r == null) return '계산할 수 없음'
  return `${r > 0 ? '+' : ''}${r.toFixed(3)}`
}
