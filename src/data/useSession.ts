import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { clearCachedJournal } from './cache'
import { authStorageKey, supabase } from './supabase'

export interface SessionState {
  /** 로그인 세션 — undefined = OAuth 복귀 등 확인 중, null = 로그아웃 상태. */
  session: Session | null | undefined
  /** Supabase Auth의 실제 세션 검증(만료 시 토큰 갱신 포함)이 끝났는지. */
  verified: boolean
  /** 네트워크 장애로 토큰 확인이 실패했을 때의 오류 문구(캐시가 없는 첫 로딩에서 무한 대기 방지). */
  authError: string | null
  /** 네트워크 복구 뒤 세션 확인 다시 시도. */
  retry: () => void
}

function isAuthCallback(): boolean {
  const hash = window.location.hash
  const search = window.location.search
  return hash.includes('access_token=') || hash.includes('refresh_token=') || search.includes('code=')
}

/**
 * 브라우저 localStorage에 남아 있는 Supabase 세션을 동기적으로 읽는다.
 * access_token이 만료됐더라도 refresh_token과 사용자 ID가 있으면 직전 캐시 화면을 기다림 없이 먼저 띄우고,
 * 뒤에서 getSession()이 실제 토큰 갱신·검증을 마친다.
 */
function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(authStorageKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Session> | null
    if (parsed && typeof parsed.refresh_token === 'string' && typeof parsed.user?.id === 'string') {
      return parsed as Session
    }
  } catch {
    // 손상된 값은 getSession에 맡긴다
  }
  return null
}

/** 로그인 세션 — 로컬 세션을 즉시 읽어 첫 화면 딜레이를 없애고, 백그라운드에서 실제 세션을 검증한다. */
export function useSession(): SessionState {
  const [state, setState] = useState<{ session: Session | null | undefined; verified: boolean; authError: string | null }>(() => {
    if (isAuthCallback()) return { session: undefined, verified: false, authError: null }
    const stored = readStoredSession()
    return { session: stored, verified: false, authError: null }
  })

  const verifySession = useCallback(() => {
    void supabase.auth.getSession().then(({ data, error }) => {
      if (data.session) {
        setState({ session: data.session, verified: true, authError: null })
        return
      }
      if (error && error.name === 'AuthRetryableFetchError' && readStoredSession()) {
        // 오프라인·일시 네트워크 장애 — 기기 세션이 남아 있으므로 캐시 화면을 유지하고 강제 로그아웃하지 않는다.
        setState((prev) => ({ ...prev, verified: false, authError: error.message }))
        return
      }
      clearCachedJournal()
      setState({ session: null, verified: true, authError: null })
    })
  }, [])

  const retry = useCallback(() => {
    setState((prev) => (prev.authError ? { ...prev, authError: null } : prev))
    verifySession()
  }, [verifySession])

  useEffect(() => {
    verifySession()
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') {
        clearCachedJournal()
        setState({ session: null, verified: true, authError: null })
      } else if (next) {
        setState({ session: next, verified: true, authError: null })
      } else if (event !== 'INITIAL_SESSION') {
        clearCachedJournal()
        setState({ session: null, verified: true, authError: null })
      }
    })
    const onOnline = () => verifySession()
    window.addEventListener('online', onOnline)
    return () => {
      data.subscription.unsubscribe()
      window.removeEventListener('online', onOnline)
    }
  }, [verifySession])

  return { ...state, retry }
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
  })
  if (error) throw error
}

export async function signOut(): Promise<void> {
  clearCachedJournal()
  await supabase.auth.signOut()
}
