// 로그인 뒤 — 기기 캐시가 있으면 기다림 없이 먼저 띄우고, 뒤에서 서버 최신 데이터와 동기화한다.
import type { Session } from '@supabase/supabase-js'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { JournalData } from '../core'
import { clearCachedJournal, readCachedJournal, sameJournalData, writeCachedJournal } from '../data/cache'
import { fetchUsdKrw, isSameLocalDay } from '../data/fxFetch'
import { loadJournal, persistChanges, removeRecords } from '../data/store'
import { signOut } from '../data/useSession'
import { errorMessage, importBackupFile } from '../state/backupActions'
import { applyChanges, JournalProvider, type Changes, type Removals } from '../state/journal'
import { AppShell } from './AppShell'

const OnboardingScreen = lazy(() => import('./OnboardingScreen').then((m) => ({ default: m.OnboardingScreen })))

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: JournalData }

export function JournalScreen({
  session,
  verified,
  authError,
  onRetryAuth,
}: {
  session: Session
  verified: boolean
  authError?: string | null
  onRetryAuth?: () => void
}) {
  const userId = session.user.id
  const [load, setLoad] = useState<Load>(() => {
    const cached = readCachedJournal(userId)
    return cached ? { state: 'ready', data: cached } : { state: 'loading' }
  })
  const [notice, setNotice] = useState<string | null>(null)
  // 온보딩의 백업 가져오기용 파일 선택(화면에 하나).
  const fileInput = useRef<HTMLInputElement>(null)
  // 백그라운드 동기화가 끝났는지 — 환율 자동 갱신이 다른 기기의 오늘 갱신값과 충돌하지 않게 확인용.
  const [synced, setSynced] = useState(false)
  // 사용자가 저장·삭제를 진행한 뒤 옛 백그라운드 응답이 화면을 덮어쓰지 않도록 순번 추적.
  const mutationSeq = useRef(0)
  // 비동기 환율 갱신 완료 시 최신 settings 위에 덮어쓰기 위한 참조.
  const latestData = useRef<JournalData | null>(load.state === 'ready' ? load.data : null)
  useEffect(() => {
    latestData.current = load.state === 'ready' ? load.data : null
  }, [load])

  const sync = useCallback(
    async (silent: boolean) => {
      const seq = mutationSeq.current
      try {
        const fresh = await loadJournal()
        if (silent && seq !== mutationSeq.current) return
        if (fresh.profile) writeCachedJournal(userId, fresh)
        else clearCachedJournal(userId)
        setSynced(true)
        setLoad((prev) => (prev.state === 'ready' && sameJournalData(prev.data, fresh) ? prev : { state: 'ready', data: fresh }))
      } catch (e) {
        setLoad((prev) => (silent && prev.state === 'ready' ? prev : { state: 'error', message: errorMessage(e) }))
      }
    },
    [userId],
  )

  const reload = useCallback(() => sync(false), [sync])

  useEffect(() => {
    if (!verified) return
    void sync(true)
  }, [verified, sync])

  const applyLocal = useCallback(
    (changes: Changes, removals: Removals = {}) => {
      setLoad((prev) => {
        if (prev.state !== 'ready') return prev
        const next = applyChanges(prev.data, changes, removals)
        if (next.profile) writeCachedJournal(userId, next)
        else clearCachedJournal(userId)
        return { state: 'ready', data: next }
      })
    },
    [userId],
  )

  const persist = useCallback(
    async (changes: Changes) => {
      mutationSeq.current += 1
      await persistChanges(changes)
      applyLocal(changes)
    },
    [applyLocal],
  )
  const remove = useCallback(
    async (removals: Removals) => {
      mutationSeq.current += 1
      await removeRecords(removals)
      applyLocal({}, removals)
    },
    [applyLocal],
  )

  // 환율 자동 갱신 — 서버 동기화가 끝나고 프로필이 있으며 오늘 아직 안 가져왔으면 한 번만(실패하면 조용히 건너뜀).
  const fxTried = useRef(false)
  useEffect(() => {
    if (!synced || load.state !== 'ready' || !load.data.profile || fxTried.current) return
    fxTried.current = true
    if (isSameLocalDay(load.data.settings.manualFxRateDate, Date.now())) return
    void (async () => {
      const rate = await fetchUsdKrw()
      if (rate === null) return
      const currentSettings = latestData.current?.settings
      if (!currentSettings || isSameLocalDay(currentSettings.manualFxRateDate, Date.now())) return
      try {
        await persist({ settings: { ...currentSettings, manualFxRate: rate, manualFxRateDate: Date.now(), fxRateFetched: true } })
      } catch {
        // 저장 실패는 다음 접속에서 다시
      }
    })()
  }, [synced, load, persist])

  if (load.state === 'loading' && authError) {
    return (
      <main className="center">
        <p className="warn">로그인 상태를 확인하지 못했어요: {authError}</p>
        {onRetryAuth && <button type="button" onClick={onRetryAuth}>다시 시도</button>}
        <button type="button" className="link" onClick={() => void signOut()}>로그아웃</button>
      </main>
    )
  }
  if (load.state === 'loading') return <main className="center"><p className="muted">불러오는 중…</p></main>
  if (load.state === 'error') {
    return (
      <main className="center">
        <p className="warn">데이터를 불러오지 못했어요: {load.message}</p>
        <button type="button" onClick={() => void reload()}>다시 시도</button>
        <button type="button" className="link" onClick={() => void signOut()}>로그아웃</button>
      </main>
    )
  }

  if (!load.data.profile) {
    return (
      <>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            const message = await importBackupFile(file, load.data)
            if (message) setNotice(message)
            if (message?.startsWith('가져왔어요')) await reload()
          }}
        />
        <Suspense fallback={<main className="center"><p className="muted">불러오는 중…</p></main>}>
          <OnboardingScreen onDone={() => void reload()} onImport={() => fileInput.current?.click()} />
        </Suspense>
        {notice && <p className="warn center-text">{notice}</p>}
      </>
    )
  }

  return (
    <JournalProvider data={load.data} reload={reload} persist={persist} remove={remove}>
      <AppShell email={session.user.email} />
    </JournalProvider>
  )
}
