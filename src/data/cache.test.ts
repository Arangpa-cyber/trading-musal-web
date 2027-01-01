import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type JournalData } from '../core'
import { clearCachedJournal, readCachedJournal, sameJournalData, writeCachedJournal } from './cache'

/** Node 테스트 환경용 간단 localStorage 모의 구현. */
function installMemoryStorage() {
  const store = new Map<string, string>()
  const storage: Storage = {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (k) => store.get(k) ?? null,
    key: (i) => [...store.keys()][i] ?? null,
    removeItem: (k) => {
      store.delete(k)
    },
    setItem: (k, v) => {
      store.set(k, v)
    },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
}

const sample = (nickname = '무살'): JournalData => ({
  buys: [],
  sells: [],
  cash: [],
  journals: [],
  profile: { nickname, tradingRules: '손절 준수', createdAt: 1_700_000_000_000 },
  settings: { ...DEFAULT_SETTINGS },
})

describe('기기 데이터 캐시', () => {
  beforeEach(() => {
    installMemoryStorage()
  })

  it('저장한 기록을 같은 사용자 ID로 바로 읽어온다', () => {
    const data = sample('청운')
    writeCachedJournal('user-1', data)
    expect(readCachedJournal('user-1')).toEqual(data)
    expect(readCachedJournal('user-2')).toBeNull()
  })

  it('다른 계정으로 저장하면 이전 계정의 캐시는 지운다', () => {
    writeCachedJournal('user-1', sample('갑'))
    writeCachedJournal('user-2', sample('을'))
    expect(readCachedJournal('user-1')).toBeNull()
    expect(readCachedJournal('user-2')?.profile?.nickname).toBe('을')
  })

  it('프로필이 없는 빈 계정은 캐시하지 않고 기존 캐시를 지운다', () => {
    writeCachedJournal('user-1', sample('갑'))
    writeCachedJournal('user-1', { ...sample('갑'), profile: null })
    expect(readCachedJournal('user-1')).toBeNull()
  })

  it('clearCachedJournal은 다른 앱 키를 건드리지 않고 무살 캐시만 지운다', () => {
    localStorage.setItem('td2_my', '{"hold":[]}')
    writeCachedJournal('user-1', sample('갑'))
    clearCachedJournal()
    expect(readCachedJournal('user-1')).toBeNull()
    expect(localStorage.getItem('td2_my')).toBe('{"hold":[]}')
  })

  it('깨진 JSON이 들어 있으면 안전하게 지우고 null을 돌려준다', () => {
    localStorage.setItem('musal_cache_v1:user-1', '{broken')
    expect(readCachedJournal('user-1')).toBeNull()
    expect(localStorage.getItem('musal_cache_v1:user-1')).toBeNull()
  })

  it('sameJournalData는 내용이 같으면 true, 다르면 false를 돌려준다', () => {
    const a = sample('갑')
    const b = sample('갑')
    const c = sample('을')
    expect(sameJournalData(a, b)).toBe(true)
    expect(sameJournalData(a, c)).toBe(false)
  })
})
