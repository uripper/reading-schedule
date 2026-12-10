import * as Linking from "expo-linking"
import { toast } from "neobrutalism-native"
import { useEffect } from "react"
import { AppState } from "react-native"
import { sessionFromUrl, startSync, syncNow, useAccount } from "@/services/sync"
import { useStore } from "@/state/store"

const signInLink = (url: string | null) => {
  if (url && /[?#&](code|access_token|error_description)=/.test(url)) {
    sessionFromUrl(url).catch((e: Error) => toast.error(e.message))
  }
}

/** Syncs with the signed-in account once saved data has loaded, after changes, and when the app comes back. */
export function useSync() {
  useEffect(() => {
    let stop = () => {}
    const start = () => {
      stop = startSync()
    }
    const unhydrate = useStore.persist.hasHydrated() ? (start(), () => {}) : useStore.persist.onFinishHydration(start)
    const app = AppState.addEventListener("change", (s) => s === "active" && useAccount.getState().email && syncNow())
    Linking.getInitialURL().then(signInLink)
    const link = Linking.addEventListener("url", ({ url }) => signInLink(url))
    return () => {
      unhydrate()
      stop()
      app.remove()
      link.remove()
    }
  }, [])
}
