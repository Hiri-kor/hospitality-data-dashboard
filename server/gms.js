import { setTimeout as wait } from 'node:timers/promises'
import { POST_LIMITS } from '../src/utils/posts.js'

const UPSTREAM = 'https://gms.ssafy.io/gmsapi/api.openai.com/v1/chat/completions'
const MODEL = 'gpt-5-nano'
const STATUS_PATH = '/gms/status'
const CHAT_PATH = '/gms/v1/chat/completions'
const MAX_BODY_BYTES = 24 * 1024
const MAX_REPLY_CHARS = 24_000
const MOCK_MODES = new Set(['success', 'error', 'delay', 'timeout', 'invalid'])

function reply(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(JSON.stringify(body))
}

function allowedOrigin(request) {
  if (request.headers['sec-fetch-site'] === 'cross-site') return false
  const origin = request.headers.origin
  if (!origin) return true

  try {
    return new URL(origin).host === request.headers.host
  } catch {
    return false
  }
}

function receiveJson(request) {
  return new Promise((resolve) => {
    let size = 0
    const chunks = []
    request.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        chunks.length = 0
        resolve({ error: 'BODY_TOO_LARGE' })
      } else {
        chunks.push(chunk)
      }
    })
    request.on('end', () => {
      if (size > MAX_BODY_BYTES) return
      try {
        resolve({ data: JSON.parse(Buffer.concat(chunks).toString('utf8')) })
      } catch {
        resolve({ error: 'BAD_INPUT' })
      }
    })
    request.on('error', () => resolve({ error: 'BAD_INPUT' }))
    request.on('aborted', () => resolve({ error: 'BAD_INPUT' }))
  })
}

function validMessages(messages) {
  return Array.isArray(messages)
    && messages.length === 2
    && messages[0]?.role === 'system'
    && messages[1]?.role === 'user'
    && messages.every((message) => typeof message?.content === 'string'
      && message.content.trim() && message.content.length <= 16_000)
}

function mockContent({ task, data }) {
  if (task === 'writing') {
    const followup = '\n\n추가 확인 질문: 같은 조건에서 이 결과가 반복되는지 어떤 자료로 확인할 수 있을까요?'
    const title = `${data.title} 살펴보기`
    const content = `${data.content}${followup}`
    return {
      feedback: ['비교 조건과 관찰 결과가 드러나도록 문장을 나누고, 확인할 질문으로 글을 마무리해 보세요.'],
      title: title.length <= POST_LIMITS.title ? title : data.title,
      content: content.length <= POST_LIMITS.content ? content : data.content,
    }
  }

  return {
    observations: ['선택한 조건의 표본 수와 가격 분포를 함께 읽어 보세요.'],
    hypotheses: ['서비스 유형의 구성이 전체 표본에서 보이는 관계에 영향을 줄 수 있습니다.'],
    nextChecks: ['같은 유형 안에서 지역과 관측 기간을 맞춘 자료를 추가로 확인해 보세요.'],
  }
}

export function createGmsMiddleware({ key, mock, fetchUpstream = fetch, timeoutMs = 30_000 } = {}) {
  const mockMode = mock === '1' ? 'success' : mock
  const useMock = MOCK_MODES.has(mockMode)
  const secret = typeof key === 'string' ? key.trim() : ''
  const mode = useMock ? 'mock' : secret ? 'live' : 'disabled'

  return async function handleGms(request, response, next) {
    const pathname = request.url?.split('?')[0]
    if (pathname !== STATUS_PATH && pathname !== CHAT_PATH) return next()

    if (!allowedOrigin(request)) return reply(response, 403, { code: 'ORIGIN_FORBIDDEN' })

    const method = pathname === STATUS_PATH ? 'GET' : 'POST'
    if (request.method !== method) {
      response.setHeader('Allow', method)
      return reply(response, 405, { code: 'METHOD_NOT_ALLOWED' })
    }
    if (pathname === STATUS_PATH) {
      return reply(response, 200, { available: mode !== 'disabled', mode })
    }
    if (mode === 'disabled') return reply(response, 503, { code: 'KEY_MISSING' })

    if (request.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
      return reply(response, 415, { code: 'BAD_INPUT' })
    }
    if (Number(request.headers['content-length']) > MAX_BODY_BYTES) {
      return reply(response, 413, { code: 'BODY_TOO_LARGE' })
    }

    const { data, error } = await receiveJson(request)
    if (error) return reply(response, error === 'BODY_TOO_LARGE' ? 413 : 400, { code: error })
    if (!validMessages(data?.messages)) return reply(response, 400, { code: 'BAD_INPUT' })
    const messages = data.messages.map(({ role, content }) => ({ role, content }))

    if (useMock) {
      if (mockMode === 'delay') await wait(1_200)
      if (mockMode === 'error') return reply(response, 429, { code: 'RATE_LIMIT' })
      if (mockMode === 'timeout') return reply(response, 504, { code: 'TIMEOUT' })
      if (mockMode === 'invalid') return reply(response, 200, { content: '{}' })
      try {
        return reply(response, 200, { content: JSON.stringify(mockContent(JSON.parse(messages[1].content))) })
      } catch {
        return reply(response, 400, { code: 'BAD_INPUT' })
      }
    }

    try {
      const upstream = await fetchUpstream(UPSTREAM, {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODEL, messages, response_format: { type: 'json_object' } }),
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      })

      if ([401, 403].includes(upstream.status)) return reply(response, 502, { code: 'AUTH' })
      if (upstream.status === 429) return reply(response, 429, { code: 'RATE_LIMIT' })
      if (!upstream.ok) return reply(response, 502, { code: 'UPSTREAM' })

      let payload
      try {
        payload = await upstream.json()
      } catch (error) {
        if (error.name === 'TimeoutError' || error.name === 'AbortError') throw error
        return reply(response, 502, { code: 'INVALID_RESPONSE' })
      }
      const content = payload?.choices?.[0]?.message?.content
      if (typeof content !== 'string' || !content.trim() || content.length > MAX_REPLY_CHARS) {
        return reply(response, 502, { code: 'INVALID_RESPONSE' })
      }
      if (content.includes(secret)) return reply(response, 502, { code: 'INVALID_RESPONSE' })

      return reply(response, 200, { content })
    } catch (error) {
      if (error.name === 'TimeoutError' || error.name === 'AbortError') {
        return reply(response, 504, { code: 'TIMEOUT' })
      }
      return reply(response, 502, { code: 'UPSTREAM' })
    }
  }
}
