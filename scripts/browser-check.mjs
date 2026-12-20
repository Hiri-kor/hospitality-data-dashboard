import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.STAYSCOPE_PLAYWRIGHT || 'playwright')
const base = process.env.STAYSCOPE_URL || 'http://127.0.0.1:5173/'
const preview = process.env.STAYSCOPE_PREVIEW_URL
const captureDir = fileURLToPath(new URL('../docs/screenshots/', import.meta.url))
const scratch = await mkdtemp(join(tmpdir(), 'stayscope-browser-'))
const errors = []
const browser = await chromium.launch({
  ...(process.env.STAYSCOPE_BROWSER ? { executablePath: process.env.STAYSCOPE_BROWSER } : {}),
  headless: true,
})

function watchErrors(page) {
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().startsWith('[Vue warn]')) errors.push(message.text())
  })
}

async function checkText(locator, expected) {
  const matching = locator.filter({ hasText: expected })
  await matching.waitFor({ state: 'visible' })
  assert.match(await matching.innerText(), expected)
}

async function count(page, testId, expected) {
  await checkText(page.getByTestId(testId), new RegExp(expected))
}

function compactNumbers(total) {
  return total.toLocaleString('en-US')
}

async function checkDashboard(page, n, median, r) {
  const countCard = page.getByTestId('insights-count')
  await checkText(countCard, new RegExp(compactNumbers(n) + '건'))
  assert.equal(await countCard.getAttribute('data-count'), String(n))
  for (const id of ['category-chart', 'price-chart', 'relationship-chart']) {
    const panel = page.getByTestId(id)
    assert.equal(await panel.getAttribute('data-chart-count'), String(n))
    assert.equal(await panel.locator('canvas').count() > 0, true)
  }
  assert.equal(Number(await page.getByTestId('insights-median').getAttribute('data-value')), median)
  assert.ok(Math.abs(Number(await page.getByTestId('relationship-summary').getAttribute('data-r')) - r) < 1e-6)
}

async function capture(page, name) {
  await page.screenshot({ path: join(captureDir, name), fullPage: true, animations: 'disabled' })
}

async function open(page, route, origin = base) {
  await page.goto(new URL(route, origin).href)
}

async function noOverflow(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
}

try {
  await mkdir(captureDir, { recursive: true })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true })
  const page = await context.newPage()
  watchErrors(page)
  await open(page, '/')
  await checkText(page.locator('h1'), /같은 유형에서/)
  await checkText(page.getByRole('region', { name: '숙박·서비스 데이터' }), /10,000건/)
  await capture(page, '01-home.png')

  await page.getByRole('link', { name: '대시보드 열기' }).click()
  await checkDashboard(page, 10_000, 346_735.5, -0.476935794)
  await page.getByLabel('서비스 유형', { exact: true }).selectOption('5성급 호텔')
  await checkDashboard(page, 2185, 596_118, 0.017314311)
  await page.getByLabel('지역', { exact: true }).selectOption('서울')
  await checkDashboard(page, 466, 593_704.5, -0.020597966)
  await page.getByRole('button', { name: '필터 초기화' }).click()
  await checkDashboard(page, 10_000, 346_735.5, -0.476935794)
  assert.equal(await page.getByRole('button', { name: 'AI 해석 요청' }).isDisabled(), true)
  await checkText(page.getByText('서버에 GMS 키가 설정되면', { exact: false }), /설정되면/)
  await page.getByLabel('서비스 유형', { exact: true }).selectOption('5성급 호텔')
  await page.getByLabel('지역', { exact: true }).selectOption('서울')
  const chart = page.getByTestId('price-chart')
  const downloadEvent = page.waitForEvent('download')
  await chart.getByRole('button', { name: 'PNG 다운로드' }).click()
  const download = await downloadEvent
  const pngPath = join(scratch, download.suggestedFilename())
  await download.saveAs(pngPath)
  const png = await readFile(pngPath)
  assert.ok(png.length > 1_000)
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  const image = await context.newPage()
  await image.goto(new URL('file:///' + pngPath.replaceAll('\\', '/')).href)
  const imageSize = await image.locator('img').evaluate((element) => [element.naturalWidth, element.naturalHeight])
  assert.ok(imageSize[0] > 100 && imageSize[1] > 100)
  await image.close()
  await chart.getByRole('button', { name: '글 첨부용 보관' }).click()
  await checkText(page.getByRole('status').filter({ hasText: '차트로 보관' }), /가격 분포/)
  console.log('PASS dashboard filters, medians, r, chart totals, no-key and PNG decode ' + imageSize.join('x'))

  await page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name: '항목 탐색' }).click()
  await count(page, 'item-count', '10,000건')
  assert.equal(await page.locator('.item-card').count(), 24)
  const firstCard = await page.locator('.item-card h3 a').first().getAttribute('href')
  await page.getByRole('button', { name: '다음', exact: true }).click()
  await checkText(page.getByRole('navigation', { name: '항목 페이지' }), /2 \/ 417/)
  assert.notEqual(await page.locator('.item-card h3 a').first().getAttribute('href'), firstCard)
  await page.getByLabel('서비스 유형', { exact: true }).selectOption('5성급 호텔')
  await count(page, 'item-count', '2,185건')
  await page.getByLabel('지역', { exact: true }).selectOption('서울')
  await count(page, 'item-count', '^466건$')
  await page.getByLabel('이름·위치 검색').fill('강남구')
  await page.waitForURL(/search=/)
  assert.ok(await page.locator('.item-card').count() > 0)
  assert.match(await page.locator('.item-card').first().innerText(), /강남구/)
  await page.getByLabel('이름·위치 검색').fill('존재하지않는서비스')
  await checkText(page.getByRole('heading', { name: '조건에 맞는 항목이 없습니다' }), /없습니다/)
  await page.getByLabel('이름·위치 검색').fill('')
  await count(page, 'item-count', '^466건$')
  await page.getByLabel('정렬').selectOption('cheap')
  await page.waitForURL(/sort=cheap/)
  const prices = await page.locator('.item-card-stats div:first-child dd').allTextContents()
  const numbers = prices.map((value) => Number(value.replace(/[^0-9]/g, '')))
  assert.deepEqual(numbers, [...numbers].sort((a, b) => a - b))
  await page.screenshot({ path: join(captureDir, '02-items-filter.png'), animations: 'disabled' })

  await page.locator('.item-card h3 a').first().click()
  await checkText(page.getByRole('heading', { name: '항목 지표' }), /항목 지표/)
  const detailUrl = page.url()
  await checkText(page.locator('.detail-layout'), /전국 유효 가격 2,185건/)
  await page.goBack()
  await count(page, 'item-count', '^466건$')
  await page.goForward()
  await checkText(page.getByRole('heading', { name: '항목 지표' }), /항목 지표/)
  assert.equal(page.url(), detailUrl)
  await capture(page, '03-item-detail.png')

  await page.getByRole('link', { name: '이 항목에 글 쓰기' }).click()
  await checkText(page.getByRole('heading', { name: '참조 항목' }), /참조 항목/)
  await page.getByRole('button', { name: '게시글 등록' }).click()
  await checkText(page.getByRole('alert'), /제목/)
  const title = '서울 5성급 호텔의 가격 분포 비교'
  const body = '조건: 5성급 호텔 · 서울\n관찰: 유효 가격 466건의 중앙값은 약 593,705원입니다.\n질문: 예약 건수의 관측 기간을 맞추면 어떤 차이가 보일까요?'
  await page.getByLabel('제목', { exact: true }).fill(title)
  await page.getByLabel('본문', { exact: true }).fill(body)
  await page.getByLabel('보관한 차트').selectOption({ index: 1 })
  await page.locator('.attached-chart img').waitFor({ state: 'visible' })
  await checkText(page.locator('.attached-chart figcaption'), /서울 · 466건/)
  await capture(page, '04-post-write.png')
  await page.getByRole('button', { name: '게시글 등록' }).click()
  await page.waitForURL(/\/posts\/[\w-]+$/)
  await checkText(page.getByRole('heading', { name: title }), /서울 5성급 호텔/)
  const postUrl = page.url()
  await page.getByRole('navigation', { name: '주 메뉴' }).getByRole('link', { name: '게시글' }).click()
  await checkText(page.getByRole('link', { name: new RegExp(title) }), /서울 5성급 호텔/)
  await page.screenshot({ path: join(captureDir, '05-post-list.png'), animations: 'disabled' })
  await page.getByRole('link', { name: new RegExp(title) }).click()
  await page.getByLabel('댓글 내용').fill('같은 유형의 경기 337건도 함께 비교해 보겠습니다.')
  await page.getByRole('button', { name: '댓글 등록' }).click()
  await checkText(page.locator('.comment-list'), /경기 337건/)
  await page.reload()
  await checkText(page.locator('article .preserve-text'), /유효 가격 466건/)
  await checkText(page.locator('.comment-list'), /경기 337건/)
  await checkText(page.locator('.attached-chart figcaption'), /서울 · 466건/)
  assert.ok(await page.locator('.attached-chart img').evaluate((element) => element.complete && element.naturalWidth > 0))
  await capture(page, '06-post-detail.png')
  await open(page, '/posts/' + new URL(detailUrl).pathname.split('/').pop() + '/write')
  await page.getByLabel('제목', { exact: true }).fill(title)
  await page.getByLabel('본문', { exact: true }).fill(body)
  await page.getByRole('button', { name: '게시글 등록' }).click()
  await checkText(page.getByRole('alert'), /이미 있습니다/)
  assert.equal(await page.getByLabel('본문', { exact: true }).inputValue(), body)
  console.log('PASS desktop pagination, sorting, search empty, history, post create/list/read, comment and PNG reload')

  await open(page, '/items/unavailable')
  await checkText(page.locator('h1'), /항목을 찾을 수 없습니다/)
  await open(page, '/posts/unavailable')
  await checkText(page.locator('h1'), /게시글을 찾을 수 없습니다/)
  await open(page, '/unknown-page')
  await checkText(page.locator('h1'), /페이지를 찾을 수 없습니다/)

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR' })
  const small = await mobile.newPage()
  watchErrors(small)
  await open(small, '/insights')
  await checkDashboard(small, 10_000, 346_735.5, -0.476935794)
  await small.getByLabel('서비스 유형', { exact: true }).selectOption('5성급 호텔')
  await small.getByLabel('지역', { exact: true }).selectOption('서울')
  await checkDashboard(small, 466, 593_704.5, -0.020597966)
  await noOverflow(small)
  await small.screenshot({ path: join(captureDir, '13-mobile-insights.png'), animations: 'disabled' })
  await open(small, '/posts/' + new URL(detailUrl).pathname.split('/').pop() + '/write')
  await checkText(small.locator('h1'), /게시글 작성/)
  await small.getByLabel('제목', { exact: true }).fill('모바일 비교 기록')
  await small.getByLabel('본문', { exact: true }).fill('390px에서 폼과 저장을 확인했습니다.')
  await noOverflow(small)
  await small.getByRole('button', { name: '게시글 등록' }).click()
  await checkText(small.locator('h1'), /모바일 비교 기록/)
  await noOverflow(small)
  await mobile.close()

  // Simulate transport and corrupt storage in an isolated browser context.
  const faulty = await browser.newContext()
  const failed = await faulty.newPage()
  const dataset = '**/data/hospitality_service.jsonl'
  const fallback = (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html>fallback</html>' })
  await failed.route(dataset, fallback)
  await open(failed, '/')
  await checkText(failed.getByRole('alert'), /HTML/)
  await failed.unroute(dataset, fallback)
  await failed.getByRole('button', { name: '다시 시도' }).click()
  await checkText(failed.locator('h1'), /같은 유형/)
  await failed.evaluate(() => localStorage.setItem('11-pjt.posts', '{malformed'))
  await open(failed, '/posts/' + new URL(detailUrl).pathname.split('/').pop() + '/write')
  await checkText(failed.getByRole('status'), /저장된 게시글의 형식/)
  await failed.getByLabel('제목', { exact: true }).fill('보존해야 할 제목')
  await failed.getByLabel('본문', { exact: true }).fill('보존해야 할 원문')
  await failed.getByRole('button', { name: '게시글 등록' }).click()
  await checkText(failed.getByRole('alert'), /원본을 보존/)
  assert.equal(await failed.getByLabel('본문', { exact: true }).inputValue(), '보존해야 할 원문')
  assert.equal(await failed.evaluate(() => localStorage.getItem('11-pjt.posts')), '{malformed')
  await failed.evaluate(() => {
    localStorage.removeItem('11-pjt.posts')
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === '11-pjt.posts') throw new DOMException('simulated quota', 'QuotaExceededError')
      return original.call(this, key, value)
    }
  })
  await failed.getByRole('button', { name: '게시글 등록' }).click()
  await checkText(failed.getByRole('alert'), /저장 공간/)
  assert.equal(await failed.getByLabel('본문', { exact: true }).inputValue(), '보존해야 할 원문')
  await faulty.close()
  console.log('PASS mobile at 390px, missing routes, HTML fallback and retry, corrupt storage and quota preserve draft')

  assert.equal(new URL(postUrl).origin, new URL(base).origin)
  if (preview) {
    await open(page, new URL(detailUrl).pathname, preview)
    await checkText(page.getByRole('heading', { name: '항목 지표' }), /항목 지표/)
    await open(page, '/insights', preview)
    await checkDashboard(page, 10_000, 346_735.5, -0.476935794)
    await checkText(page.getByText('서버에 GMS 키가 설정되면', { exact: false }), /설정되면/)
    console.log('PASS preview deep links, full data, charts and keyless server status')
  }
  assert.deepEqual(errors, [], 'unexpected browser console errors or Vue warnings')
  console.log('PASS no unexpected browser errors')
} finally {
  await browser.close()
  await rm(scratch, { recursive: true, force: true })
}
