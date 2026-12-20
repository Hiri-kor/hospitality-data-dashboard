const integer = new Intl.NumberFormat('ko-KR')

export const fmtNumber = (value) => Number.isFinite(value) ? integer.format(value) : '정보 없음'

export function fmtMetric(value, unit = '', decimals = 0) {
  if (!Number.isFinite(value)) return '정보 없음'
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(value) + unit
}

export const fmtWon = (value) => fmtMetric(value, '원')

export function fmtDate(iso) {
  if (!iso) return '작성 시각 정보 없음'
  const date = new Date(iso)
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }).format(date)
    : '작성 시각 정보 없음'
}
