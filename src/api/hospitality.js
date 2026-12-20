import axios from 'axios'
import { parseJsonl, preprocess } from '../utils/preprocess.js'

export async function loadHospitality({ client = axios, baseUrl = import.meta.env?.BASE_URL ?? '/' } = {}) {
  const path = `${baseUrl}data/hospitality_service.jsonl`
  let response
  try {
    response = await client.get(path, { responseType: 'text', timeout: 10000 })
  } catch (error) {
    if (error.response?.status === 404) throw new Error('숙박·서비스 JSONL 파일 경로를 확인해 주세요.')
    if (error.response) throw new Error(`데이터를 불러오지 못했습니다 (HTTP ${error.response.status}).`)
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      throw new Error('데이터 다운로드 시간이 초과되었습니다.')
    }
    throw new Error('네트워크 연결을 확인해 주세요.')
  }

  const { data, headers } = response
  if (typeof data !== 'string') throw new Error('데이터 응답이 텍스트 형식이 아닙니다.')
  if (!data.trim()) throw new Error('숙박·서비스 JSONL 응답이 비어 있습니다.')
  const contentType = headers?.['content-type'] ?? ''
  if (contentType.toLowerCase().includes('text/html') || /^\s*(?:<!doctype\s+html\b|<html(?:\s|>))/iu.test(data)) {
    throw new Error('JSONL 파일 대신 HTML 페이지를 받았습니다. 데이터 경로를 확인해 주세요.')
  }

  const { rows, diagnostics } = parseJsonl(data)
  const result = preprocess(rows, { diagnostics })
  if (!result.items.length) {
    const { jsonErrors, nonObjectRows, unusableRows } = result.quality
    throw new Error(`사용할 수 있는 행이 없습니다. JSON 오류 ${jsonErrors.length}건, 객체 아님 ${nonObjectRows.length}건, 필드 없음 ${unusableRows.length}건.`)
  }
  return result
}
