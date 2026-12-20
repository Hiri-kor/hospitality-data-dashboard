import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { createGmsMiddleware } from '../server/gms.js'
import { convertKrwToUsd, createRateLoader, RATE_ENDPOINT, readRate } from '../src/api/exchange.js'

const fixture = Object.freeze({ date: '2024-02-29', base: 'KRW', quote: 'USD', rate: 0.00075 })
const draft = { title: '서울 5성급 호텔', content: '비교 조건을 확인했습니다.' }
const writing = { task: 'writing', data: draft }
const insights = { task: 'insights', data: { sampleSize: 466 } }
const chatPath = '/gms/v1/chat/completions'
const statusPath = '/gms/status'

async function mockServer(t, config) {
  const middleware = createGmsMiddleware(config)
  const server = createServer((req, res) => {
    void middleware(req, res, () => { res.statusCode = 404; res.end() })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  return `http://127.0.0.1:${server.address().port}`
}

function clientBody(value) {
  return { messages: [{ role: 'system', content: 'JSON만 반환하세요.' }, { role: 'user', content: JSON.stringify(value) }] }
}

function callChat(base, body = clientBody(writing), headers = {}) {
  return fetch(`${base}${chatPath}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

test('GMS missing key and fixed path/method return sanitized status', async (t) => {
  const base = await mockServer(t, { fetchUpstream: () => assert.fail('no upstream with key missing') })
  const status = await fetch(`${base}${statusPath}`)
  assert.deepEqual(await status.json(), { available: false, mode: 'disabled' })
  assert.equal(status.headers.get('cache-control'), 'no-store')
  const missing = await callChat(base)
  assert.equal(missing.status, 503)
  assert.deepEqual(await missing.json(), { code: 'KEY_MISSING' })
  assert.equal((await fetch(`${base}${chatPath}`)).status, 405)
  assert.equal((await fetch(`${base}/gms/other`)).status, 404)
})

test('GMS mock success writes draft suggestion and analysis without contacting upstream', async (t) => {
  const base = await mockServer(t, { mock: 'success', fetchUpstream: () => assert.fail('mock made an external request') })
  assert.deepEqual(await (await fetch(`${base}${statusPath}`)).json(), { available: true, mode: 'mock' })
  const response = await callChat(base)
  const { content } = await response.json()
  assert.equal(response.status, 200)
  assert.match(JSON.parse(content).content, /추가 확인 질문/)
  assert.equal(draft.content, '비교 조건을 확인했습니다.')
  const result = await (await callChat(base, clientBody(insights))).json()
  assert.deepEqual(Object.keys(JSON.parse(result.content)), ['observations', 'hypotheses', 'nextChecks'])
})

test('GMS protects the local proxy against cross-origin, wrong schema and oversized requests', async (t) => {
  const base = await mockServer(t, { mock: 'success' })
  assert.equal((await callChat(base, undefined, { Origin: 'https://test.invalid' })).status, 403)
  assert.equal((await callChat(base, undefined, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await callChat(base, { messages: [null, null] })).status, 400)
  assert.equal((await callChat(base, { messages: ['a'.repeat(26_000)] })).status, 413)
})

test('GMS forwards only the fixed upstream model, injects key server-side, and strips key from responses', async (t) => {
  const sentinel = 'STAYSCOPE_INTEGRATION_TEST_KEY_SENTINEL'
  let calls = 0
  const base = await mockServer(t, {
    key: sentinel,
    fetchUpstream: async (url, config) => {
      calls += 1
      assert.equal(url, 'https://gms.ssafy.io/gmsapi/api.openai.com/v1/chat/completions')
      assert.equal(config.method, 'POST')
      assert.equal(config.redirect, 'error')
      assert.equal(config.headers.Authorization, `Bearer ${sentinel}`)
      assert.deepEqual(JSON.parse(config.body), {
        model: 'gpt-5-nano', messages: clientBody(writing).messages, response_format: { type: 'json_object' },
      })

      if (calls === 1) return Response.json({ choices: [{ message: { content: '{"ok":true}' } }] })
      if (calls === 2) return Response.json({ message: sentinel }, { status: 401 })
      return Response.json({ choices: [{ message: { content: sentinel } }] })
    },
  })
  const status = await fetch(`${base}${statusPath}`)
  assert.deepEqual(await status.json(), { available: true, mode: 'live' })
  assert.deepEqual(await (await callChat(base, { ...clientBody(writing), model: 'invalid' })).json(), { content: '{"ok":true}' })
  const auth = await callChat(base)
  assert.deepEqual(await auth.json(), { code: 'AUTH' })
  const leak = await callChat(base)
  assert.deepEqual(await leak.json(), { code: 'INVALID_RESPONSE' })
  assert.equal(calls, 3)
})

test('GMS delay preserves a snapshot and mock failures remain predictable', async (t) => {
  for (const [mode, status, body] of [
    ['error', 429, { code: 'RATE_LIMIT' }],
    ['timeout', 504, { code: 'TIMEOUT' }],
    ['invalid', 200, { content: '{}' }],
  ]) {
    const base = await mockServer(t, { mock: mode })
    const response = await callChat(base)
    assert.equal(response.status, status)
    assert.deepEqual(await response.json(), body)
  }

  const base = await mockServer(t, { mock: 'delay' })
  const before = Date.now()
  const request = callChat(base)
  const replacement = { ...draft, title: '변경된 초안' }
  const delayed = JSON.parse((await (await request).json()).content)
  assert.ok(Date.now() - before >= 1_000)
  assert.match(delayed.title, /서울 5성급 호텔/)
  assert.equal(replacement.title, '변경된 초안')
})

test('GMS time limit returns a safe error when a mock transport aborts', async (t) => {
  const base = await mockServer(t, {
    key: 'dummy', timeoutMs: 10,
    fetchUpstream: (url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    }),
  })
  const response = await callChat(base)
  assert.equal(response.status, 504)
  assert.deepEqual(await response.json(), { code: 'TIMEOUT' })
})

test('Frankfurter mock response has correct currency direction, valid date and conversion', () => {
  const rate = readRate(fixture)
  assert.equal(convertKrwToUsd(400_000, rate), 300)
  assert.equal(convertKrwToUsd(null, rate), null)
  assert.equal(convertKrwToUsd(0, rate), 0)
  assert.throws(() => readRate({ ...fixture, base: 'USD', quote: 'KRW' }), /통화 방향/)
  assert.throws(() => readRate({ ...fixture, date: '2023-02-29' }), /기준일/)
  assert.throws(() => readRate({ ...fixture, rate: '0.00075' }), /값/)
})

test('Frankfurter request deduplicates active loads, caches successful results and retries after failure', async () => {
  let requests = 0
  let now = 0
  const load = createRateLoader({
    now: () => now,
    request: async (url, options) => {
      requests += 1
      assert.equal(url, RATE_ENDPOINT)
      assert.equal(options.credentials, 'omit')
      assert.equal(options.referrerPolicy, 'no-referrer')
      if (requests === 2) return new Response(null, { status: 503 })
      return Response.json(fixture)
    },
  })
  const first = load()
  assert.equal(load(), first)
  const quote = await first
  assert.deepEqual(await load(), quote)
  assert.equal(requests, 1)
  now += 60 * 60 * 1_000
  await assert.rejects(load(), /HTTP 503/)
  assert.deepEqual(await load(), quote)
  assert.equal(requests, 3)
})

test('Frankfurter timeout and network errors preserve separate actionable messages', async () => {
  const timeout = createRateLoader({ request: async () => { throw new DOMException('test', 'TimeoutError') } })
  await assert.rejects(timeout(), /시간이 초과/)
  const network = createRateLoader({ request: async () => { throw new TypeError('test') } })
  await assert.rejects(network(), /연결하지 못했습니다/)
})
