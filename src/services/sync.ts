import AsyncStorage from "@react-native-async-storage/async-storage"
import * as Linking from "expo-linking"
import * as WebBrowser from "expo-web-browser"
import { create } from "zustand"
import { authParams, fromEntries, merge, stamp, type Entries, type SyncData } from "@/domain/sync"
import { useStore } from "@/state/store"
import { syncAllReminders } from "./reminders"
import { supabase } from "./supabase"

const TABLE = "habit_sync"
const BASE_KEY = "habit-track-sync"

type Account = { email: string | null; syncing: boolean; lastSync: number | null; error: string | null }
export const useAccount = create<Account>()(() => ({ email: null, syncing: false, lastSync: null, error: null }))

const redirectTo = () => Linking.createURL("auth")

const loadBase = async (): Promise<Entries> => JSON.parse((await AsyncStorage.getItem(BASE_KEY)) ?? "{}")
const saveBase = (e: Entries) => AsyncStorage.setItem(BASE_KEY, JSON.stringify(e))

const current = (): SyncData => {
  const { habits, log, chains, aspirations, doneSteps, timers } = useStore.getState()
  return { habits, log, chains, aspirations, doneSteps, timers }
}

const same = (a: Entries, b: Entries) =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, e]) => b[k]?.t === e.t)

let applying = false
let running: Promise<void> | null = null
let again = false

/** Pulls the account's data, merges it with this device's changes, pushes the result and applies it here. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    try {
      do {
        again = false
        await syncOnce()
      } while (again)
    } finally {
      running = null
    }
  })()
  return running
}

async function syncOnce() {
  if (!supabase) return
  const { data: auth } = await supabase.auth.getSession()
  const userId = auth.session?.user.id
  if (!userId) return
  useAccount.setState({ syncing: true, error: null })
  try {
    const local = stamp(await loadBase(), current(), Date.now())
    let merged: Entries | null = null
    for (let attempt = 0; attempt < 3 && !merged; attempt++) {
      const { data: row, error } = await supabase.from(TABLE).select("entries, version").eq("user_id", userId).maybeSingle()
      if (error) throw error
      const remote: Entries = row?.entries ?? {}
      const next = merge(local, remote)
      if (row && same(next, remote)) {
        merged = next
      } else if (!row) {
        const { error: e } = await supabase.from(TABLE).insert({ user_id: userId, entries: next, version: 1 })
        if (!e) merged = next
        else if (e.code !== "23505") throw e // 23505: another device inserted first; try again
      } else {
        // Only write over the version we read, so two devices syncing at once don't drop each other's changes.
        const { data: written, error: e } = await supabase
          .from(TABLE)
          .update({ entries: next, version: row.version + 1, updated_at: new Date().toISOString() })
          .eq("user_id", userId)
          .eq("version", row.version)
          .select("user_id")
        if (e) throw e
        if (written.length) merged = next
      }
    }
    if (!merged) throw new Error("Sync conflict")
    // Edits made while the request was in flight win over what came back.
    const after = merge(merged, stamp(local, current(), Date.now()))
    const data = fromEntries(after)
    if (JSON.stringify(data) !== JSON.stringify(current())) {
      applying = true
      useStore.getState().restore(data)
      applying = false
      syncAllReminders(data.habits, data.log)
    }
    await saveBase(merged)
    useAccount.setState({ lastSync: Date.now() })
  } catch (e) {
    useAccount.setState({ error: e instanceof Error ? e.message : "Sync failed" })
  } finally {
    useAccount.setState({ syncing: false })
  }
}

/** Signs in from a redirect URL (Google, or the email link). */
export async function sessionFromUrl(url: string) {
  if (!supabase) return
  const p = authParams(url)
  if (p.error_description) throw new Error(p.error_description)
  if (p.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(p.code)
    if (error) throw error
  } else if (p.access_token && p.refresh_token) {
    const { error } = await supabase.auth.setSession({ access_token: p.access_token, refresh_token: p.refresh_token })
    if (error) throw error
  }
}

export async function signInWithGoogle() {
  if (!supabase) return
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: redirectTo(), skipBrowserRedirect: true },
  })
  if (error) throw error
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo())
  if (res.type === "success") await sessionFromUrl(res.url)
}

export async function sendEmailLink(email: string) {
  if (!supabase) return
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } })
  if (error) throw error
}

/** Signs out. Data stays on this device; the next sign-in merges it into that account. */
export async function signOut() {
  if (!supabase) return
  await supabase.auth.signOut()
  await AsyncStorage.removeItem(BASE_KEY)
  useAccount.setState({ lastSync: null, error: null })
}

/** Tracks the signed-in user and syncs on sign-in and after every change (debounced). Returns an unsubscribe. */
export function startSync(): () => void {
  if (!supabase) return () => {}
  const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
    useAccount.setState({ email: session?.user.email ?? null })
    if (event === "SIGNED_IN" || event === "INITIAL_SESSION") if (session) setTimeout(syncNow, 0)
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const unsubStore = useStore.subscribe(() => {
    if (applying || !useAccount.getState().email) return
    clearTimeout(timer)
    timer = setTimeout(syncNow, 2000)
  })
  return () => {
    sub.subscription.unsubscribe()
    unsubStore()
    clearTimeout(timer)
  }
}
