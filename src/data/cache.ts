// 기기 캐시(localStorage) — 앱을 켤 때 서버 응답을 기다리지 않고 직전 기록을 즉시 띄우기 위해 저장한다.
// 같은 도메인(arangpa-cyber.github.io)의 추세 대시보드와 키가 겹치지 않도록 `musal_` 접두사를 쓴다.
// 로그아웃·회원 탈퇴·데이터 초기화·계정 전환·세션 만료 시 반드시 지운다.
import { DEFAULT_SETTINGS, type JournalData, type Settings } from '../core'

const CACHE_PREFIX = 'musal_cache_v1:'

interface CachedEnvelope {
  v: 1
  data: JournalData
}

const cacheKey = (userId: string) => `${CACHE_PREFIX}${userId}`

function isRecordArray(v: unknown): v is unknown[] {
  return Array.isArray(v)
}

/** 이 기기에 저장된 직전 기록(프로필이 있는 정상 계정만). 없거나 손상됐으면 null. */
export function readCachedJournal(userId: string): JournalData | null {
  try {
    const raw = localStorage.getItem(cacheKey(userId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedEnvelope> | null
    const d = parsed?.data
    if (
      parsed?.v !== 1 ||
      !d ||
      !isRecordArray(d.buys) ||
      !isRecordArray(d.sells) ||
      !isRecordArray(d.cash) ||
      !isRecordArray(d.journals) ||
      !d.profile ||
      typeof d.profile.nickname !== 'string'
    ) {
      localStorage.removeItem(cacheKey(userId))
      return null
    }
    const settings: Settings = { ...DEFAULT_SETTINGS, ...((d.settings as Partial<Settings>) ?? {}) }
    return {
      buys: d.buys,
      sells: d.sells,
      cash: d.cash,
      journals: d.journals,
      profile: d.profile,
      settings,
    }
  } catch {
    try {
      localStorage.removeItem(cacheKey(userId))
    } catch {
      // 사생활 보호 모드 등에서 storage 접근 실패 시 무시
    }
    return null
  }
}

/** 현재 계정의 기록을 기기에 저장한다. 다른 계정의 캐시가 남아 있으면 함께 지운다. */
export function writeCachedJournal(userId: string, data: JournalData): void {
  if (!data.profile) {
    clearCachedJournal(userId)
    return
  }
  try {
    const keep = cacheKey(userId)
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key && key.startsWith(CACHE_PREFIX) && key !== keep) localStorage.removeItem(key)
    }
    const payload: CachedEnvelope = { v: 1, data }
    localStorage.setItem(keep, JSON.stringify(payload))
  } catch {
    // 저장 공간 부족·사생활 보호 모드여도 앱 동작엔 영향 없게 무시
  }
}

/** 기기 캐시 삭제 — userId를 생략하면 모든 계정의 캐시를 지운다. */
export function clearCachedJournal(userId?: string): void {
  try {
    if (userId) {
      localStorage.removeItem(cacheKey(userId))
      return
    }
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key && key.startsWith(CACHE_PREFIX)) localStorage.removeItem(key)
    }
  } catch {
    // 무시
  }
}

/** 서버에서 새로 받은 기록이 이미 화면에 띄운 캐시와 같은지 확인(같으면 재계산·재렌더 생략). */
export function sameJournalData(a: JournalData, b: JournalData): boolean {
  if (a === b) return true
  if (
    a.buys.length !== b.buys.length ||
    a.sells.length !== b.sells.length ||
    a.cash.length !== b.cash.length ||
    a.journals.length !== b.journals.length
  ) {
    return false
  }
  return JSON.stringify(a) === JSON.stringify(b)
}
