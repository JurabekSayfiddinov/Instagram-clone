"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { api } from "@/lib/api"
import { defaultPreferences, languages, messages, type Locale, type MessageKey, type Preferences } from "@/lib/interface-messages"
import { useAuth } from "./AuthProvider"

interface PreferencesContext {
  preferences: Preferences
  saving: boolean
  error: boolean
  save: (changes: Partial<Preferences>) => Promise<void>
  t: (key: MessageKey) => string
}

const Context = createContext<PreferencesContext | null>(null)

function readPreferences(): Preferences {
  const cookie = Object.fromEntries(document.cookie.split("; ").map((value) => value.split("=")))
  const locale = Object.hasOwn(languages, cookie.moments_locale) ? cookie.moments_locale as Locale : defaultPreferences.locale
  return { locale, theme: cookie.moments_theme === "light" ? "light" : "dark" }
}

function applyPreferences({ locale, theme }: Preferences) {
  document.documentElement.lang = locale
  document.documentElement.dataset.theme = theme
  document.cookie = `moments_locale=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`
  document.cookie = `moments_theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth()
  const userId = user?.id
  const [preferences, setPreferences] = useState(defaultPreferences)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const operation = useRef(0)
  const pending = useRef(false)
  const session = useRef<AbortController | null>(null)

  useEffect(() => {
    const request = new AbortController()
    session.current = request
    const version = ++operation.current
    pending.current = false
    const timer = window.setTimeout(() => {
      if (request.signal.aborted || version !== operation.current) return
      const local = readPreferences()
      applyPreferences(local)
      setPreferences(local)
      setSaving(false)
      setError(false)
    }, 0)
    if (userId && status === "authenticated") {
      void api.get<{ data: Preferences }>("/preferences", { signal: request.signal }).then(({ data }) => {
        if (request.signal.aborted || version !== operation.current) return
        applyPreferences(data.data)
        setPreferences(data.data)
      }).catch(() => {})
    }
    return () => {
      window.clearTimeout(timer)
      request.abort()
    }
  }, [userId, status])

  const save = async (changes: Partial<Preferences>) => {
    const request = session.current
    if (!userId || pending.current || !request || request.signal.aborted) return
    const version = ++operation.current
    pending.current = true
    setSaving(true)
    setError(false)
    try {
      const { data } = await api.put<{ data: Preferences }>("/preferences", { ...preferences, ...changes }, { signal: request.signal })
      if (request.signal.aborted || version !== operation.current) return
      applyPreferences(data.data)
      setPreferences(data.data)
    } catch {
      if (!request.signal.aborted && version === operation.current) setError(true)
    } finally {
      if (!request.signal.aborted && version === operation.current) {
        pending.current = false
        setSaving(false)
      }
    }
  }

  const t = useCallback((key: MessageKey) => messages[key][preferences.locale], [preferences.locale])

  return <Context.Provider value={{ preferences, saving, error, save, t }}>{children}</Context.Provider>
}

export function usePreferences() {
  const context = useContext(Context)
  if (!context) throw new Error("PreferencesProvider is missing")
  return context
}
