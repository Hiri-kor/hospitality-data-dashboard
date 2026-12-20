export const RATE_ENDPOINT = 'https://api.frankfurter.dev/v2/rate/KRW/USD'
export const RATE_SOURCE = 'https://frankfurter.dev/#rate'
const CACHE_MS = 60 * 60 * 1_000

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}

export function readRate(payload) {
  if (payload?.base !== 'KRW' || payload?.quote !== 'USD' || !validDate(payload?.date)
    || !Number.isFinite(payload?.rate) || payload.rate <= 0) {
    throw new Error('환율 응답의 통화 방향, 기준일 또는 값이 올바르지 않습니다.')
  }
  return { date: payload.date, rate: payload.rate }
}

export function convertKrwToUsd(price, quote) {
  if (!Number.isFinite(price) || price < 0) return null
  const amount = price * quote.rate
  return Number.isFinite(amount) ? amount : null
}

export function createRateLoader({ request = fetch, now = Date.now } = {}) {
  let cached = null
  let pending = null

  async function requestRate() {
    const signal = AbortSignal.timeout(6_000)
    let response
    try {
      response = await request(RATE_ENDPOINT, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal,
      })
    } catch (error) {
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
        throw new Error('환율 조회 시간이 초과되었습니다. 다시 시도해 주세요.')
      }
      throw new Error('환율 서비스에 연결하지 못했습니다. 연결 상태를 확인해 주세요.')
    }
    if (!response.ok) throw new Error(`환율 서비스가 응답하지 않았습니다. (HTTP ${response.status})`)

    let payload
    try {
      payload = await response.json()
    } catch (error) {
      if (signal.aborted || error?.name === 'TimeoutError') {
        throw new Error('환율 조회 시간이 초과되었습니다. 다시 시도해 주세요.')
      }
      throw new Error('환율 응답을 읽을 수 없습니다.')
    }
    return readRate(payload)
  }

  return function loadRate() {
    if (cached && now() < cached.expiresAt) return Promise.resolve(cached.value)
    if (!pending) {
      pending = requestRate().then((value) => {
        cached = { value, expiresAt: now() + CACHE_MS }
        return value
      }).finally(() => { pending = null })
    }
    return pending
  }
}

export const loadUsdRate = createRateLoader()
