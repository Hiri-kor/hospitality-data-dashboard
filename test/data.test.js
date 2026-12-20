import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { loadHospitality } from '../src/api/hospitality.js'
import { computeDashboard, createDashboardBounds, filterItems, listCategories, pearson, summarize } from '../src/utils/analytics.js'
import { DATASET_VERSION, parseJsonl, preprocess } from '../src/utils/preprocess.js'

function parseAndPreprocess(text) {
  const { rows, diagnostics } = parseJsonl(text)
  return preprocess(rows, { diagnostics })
}

const firstRow = JSON.stringify({
  service_name: ' 5성급   호텔 (항구) ', location: ' 서울   성동구 ', price_krw: 0,
  user_rating: 4.2, booking_count: 0, staff_to_guest_ratio: 1.75,
})

test('BOM/CRLF, 잘못된 행, 결측과 0을 구분하고 물리적 줄 번호를 보존한다', () => {
  const otherRow = '{"service_name":"5성급 다이닝 호텔","location":"경기 고양","price_krw":" ","user_rating":"4.2","booking_count":2.5,"staff_to_guest_ratio":null}'
  const document = `\uFEFF${firstRow}\r\n \r\n{bad\r\n[]\r\nnull\r\n${otherRow}\r\n{}\r\n`
  const { items, quality } = parseAndPreprocess(document)
  assert.deepEqual(items.map((item) => item.id), [`${DATASET_VERSION}-00001`, `${DATASET_VERSION}-00006`])
  assert.equal(parseAndPreprocess(document.replace('{bad', firstRow)).items.at(-1).id, items.at(-1).id)
  assert.deepEqual(quality.jsonErrors, [3])
  assert.deepEqual(quality.nonObjectRows, [4, 5])
  assert.deepEqual(quality.unusableRows, [7])
  assert.equal(quality.blankLines, 1)
  assert.equal(quality.physicalLines, 7)
  assert.equal(quality.fieldCounts.service_name.missing, 1)
  assert.equal(quality.fieldCounts.price_krw.blank, 1)
  assert.equal(quality.fieldCounts.price_krw.excluded, 2)
  assert.equal(quality.fieldCounts.user_rating.invalidType, 1)
  assert.equal(quality.fieldCounts.booking_count.invalidValue, 1)
  assert.equal(quality.fieldCounts.staff_to_guest_ratio.nulls, 1)
  assert.equal(items[0].price_krw, 0)
  assert.equal(items[0].booking_count, 0)
  assert.equal(items[0].staff_to_guest_ratio, 1.75)
  assert.equal(items[0].location, ' 서울   성동구 ')
  assert.equal(items[1].price_krw, null)
  assert.equal(items[1].staff_to_guest_ratio, null)
  assert.equal(items[1].serviceType, '5성급 다이닝 호텔')
  assert.deepEqual(filterItems(items, { serviceType: '5성급 호텔' }), [items[0]])
  assert.deepEqual(filterItems(items, { region: ' 서울 ', search: ' 서울 성동구 ', minPrice: 0, maxPrice: 0 }), [items[0]])
  assert.deepEqual(summarize(items.map((item) => item.price_krw)), { count: 1, min: 0, max: 0, mean: 0, median: 0 })
})

test('값의 범위와 레코드 중복을 신고하고 물리적 행 충돌을 거절한다', () => {
  const reversedRow = JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(firstRow)).reverse()))
  const invalidNumbers = '{"price_krw":-1,"user_rating":5.1,"booking_count":-2,"staff_to_guest_ratio":1e309,"location":"경기"}'
  const { items, quality } = parseAndPreprocess(`${firstRow}\n${reversedRow}\n${invalidNumbers}`)
  assert.deepEqual(quality.duplicateRows, [2])
  assert.notEqual(items[0].id, items[1].id)
  assert.equal(quality.fieldCounts.price_krw.invalidValue, 1)
  assert.equal(quality.fieldCounts.price_krw.repeatedValues, 1)
  assert.equal(quality.fieldCounts.user_rating.invalidValue, 1)
  assert.equal(quality.fieldCounts.booking_count.invalidValue, 1)
  assert.equal(quality.fieldCounts.staff_to_guest_ratio.invalidType, 1)
  assert.equal(items[2].serviceType, '미분류')
  const { rows } = parseJsonl(firstRow)
  assert.throws(() => preprocess([rows[0], rows[0]]), /중복/u)
})

test('가격 최댓값을 마지막 구간에 넣고 상수열과 단일 쌍의 Pearson은 비워둔다', () => {
  const { items } = parseAndPreprocess([0, 100000, 900000, null].map((price) => JSON.stringify({
    service_name: '테스트', price_krw: price, booking_count: 80000, staff_to_guest_ratio: 2.5,
  })).join('\n'))
  const dashboard = computeDashboard(items)
  assert.equal(dashboard.histogram.count, 3)
  assert.deepEqual(dashboard.histogram.bins.map((bin) => bin.count), [1, 1, 0, 0, 0, 0, 0, 0, 1])
  assert.deepEqual(dashboard.histogram.bins.at(-1), { min: 800000, max: 900000, count: 1, inclusiveMax: true })
  assert.deepEqual(dashboard.relationship.cells.map(({ xMax, yMax, count }) => ({ xMax, yMax, count })), [
    { xMax: 2.5, yMax: 80000, count: 4 },
  ])
  assert.equal(dashboard.relationship.r, null)
  assert.equal(pearson([[0.1, 15], [0.1, 20], [0.1, 25]]), null)
  assert.equal(pearson([[2, 1]]), null)
  assert.ok(Math.abs(pearson([[0, 10], [2, 8], [5, 5]]) + 1) < 1e-12)
  assert.equal(computeDashboard([]).histogram.count, 0)
})

test('JSONL 로드는 경로, HTML fallback, 빈 응답, 유효 행 없는 응답, 네트워크를 구분한다', async () => {
  const successfulGet = async (url, options) => {
    assert.equal(url, '/submission/data/hospitality_service.jsonl')
    assert.equal(options.responseType, 'text')
    return { data: firstRow }
  }
  assert.equal((await loadHospitality({ client: { get: successfulGet }, baseUrl: '/submission/' })).items.length, 1)

  const rejected = (error) => ({ get: () => Promise.reject(error) })
  const successful = (data, headers) => ({ get: async () => ({ data, headers }) })
  await assert.rejects(loadHospitality({ client: rejected({ response: { status: 404 } }) }), /파일 경로/u)
  await assert.rejects(loadHospitality({ client: rejected({ code: 'ERR_NETWORK' }) }), /네트워크/u)
  await assert.rejects(loadHospitality({ client: rejected({ code: 'ECONNABORTED' }) }), /시간/u)
  await assert.rejects(loadHospitality({ client: successful('<!DOCTYPE html><html>') }), /HTML/u)
  await assert.rejects(loadHospitality({ client: successful(' \r\n') }), /비어 있습니다/u)
  await assert.rejects(loadHospitality({ client: successful('null\n{bad\n{}') }), /JSON 오류 1건, 객체 아님 1건, 필드 없음 1건/u)
})

test('실제 JSONL 해시, 분류별 집계, 히스토그램·관계 표본 수와 Pearson 기준값이 일치한다', async () => {
  const raw = await readFile(new URL('../public/data/hospitality_service.jsonl', import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'), '51a5890cacac170bc5b4e591c2f5ade59ecba969ec3f3809addbf681b2eec107')
  const { items, quality } = parseAndPreprocess(raw.toString('utf8'))
  assert.equal(quality.validRows, 10000)
  assert.equal(quality.physicalLines, 10000)
  assert.equal(quality.jsonErrors.length, 0)
  assert.equal(quality.nonObjectRows.length, 0)
  assert.equal(quality.duplicateRows.length, 0)
  assert.equal(quality.unusableRows.length, 0)
  assert.ok(Object.values(quality.fieldCounts).every((counts) => counts.excluded === 0))
  assert.deepEqual(Object.values(quality.outliers).map((review) => review.flagged), [0, 46, 660, 289])
  assert.equal(listCategories(items, 'serviceType').length, 23)
  assert.equal(listCategories(items, 'region').length, 14)
  assert.equal(listCategories(items, 'location').length, 37)

  const bounds = createDashboardBounds(items)
  const cases = [
    [{}, 10000, 346735.5, -0.476935794],
    [{ serviceType: '5성급 호텔' }, 2185, 596118, 0.017314311],
    [{ serviceType: '리조트' }, 1242, 614219.5, -0.020023251],
    [{ serviceType: '에어비앤비' }, 1247, 327990, 0.014553997],
    [{ serviceType: '5성급 호텔', region: '서울' }, 466, 593704.5, -0.020597966],
    [{ serviceType: '5성급 호텔', region: '경기' }, 337, 583256, -0.012354996],
  ]
  for (const [filters, count, median, r] of cases) {
    const stats = computeDashboard(filterItems(items, filters), bounds)
    assert.equal(stats.count, count)
    assert.equal(stats.price.median, median)
    assert.equal(stats.histogram.count, count)
    assert.equal(stats.histogram.bins.reduce((total, bin) => total + bin.count, 0), count)
    assert.equal(stats.histogram.bins.at(-1).max, 900000)
    assert.equal(stats.relationship.count, count)
    assert.equal(stats.relationship.cells.reduce((total, cell) => total + cell.count, 0), count)
    assert.equal(stats.relationship.xMax, 2.5)
    assert.equal(stats.relationship.yMax, 80000)
    assert.ok(Math.abs(stats.relationship.r - r) < 1e-6, `${JSON.stringify(filters)}: ${stats.relationship.r}`)
    assert.equal(stats.typeGroups.reduce((total, group) => total + group.count, 0), count)
    assert.equal(stats.regionGroups.reduce((total, group) => total + group.count, 0), count)
  }

  const { price, rating, booking, ratio } = computeDashboard(items, bounds)
  assert.deepEqual([price.min, price.max, price.mean], [31170, 849380, 402609.554])
  assert.deepEqual([rating.min, rating.max], [4.2, 5])
  assert.deepEqual([booking.min, booking.max], [409, 73847])
  assert.deepEqual([ratio.min, ratio.max], [0.1, 2.5])
})
