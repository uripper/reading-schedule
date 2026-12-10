import { format } from "date-fns"
import { Button, Input, Text, toast } from "neobrutalism-native"
import { useState } from "react"
import { sendEmailLink, signInWithGoogle, signOut, syncNow, useAccount } from "@/services/sync"
import { Screen } from "@/ui/screen"

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Sign-in failed")
const hint = { opacity: 0.6 }

/** Sign in, sync status, sign out. The tab is hidden when the app has no Supabase keys. */
export default function Account() {
  const { email, syncing, lastSync, error } = useAccount()
  const [typed, setTyped] = useState("")

  if (email) {
    const status = syncing ? "Syncing…" : error ? `Sync failed: ${error}` : lastSync ? `Synced ${format(lastSync, "p")}` : ""
    return (
      <Screen title="Account">
        <Text>Signed in as {email}</Text>
        {!!status && (
          <Text size="xs" style={hint}>
            {status}
          </Text>
        )}
        <Button variant="neutral" onPress={syncNow} disabled={syncing}>
          Sync now
        </Button>
        <Button variant="neutral" onPress={() => signOut().catch(fail)}>
          Sign out
        </Button>
      </Screen>
    )
  }

  const sendLink = () =>
    sendEmailLink(typed.trim())
      .then(() => toast.success(`Sign-in link sent to ${typed.trim()}`))
      .catch(fail)

  return (
    <Screen title="Account">
      <Text size="xs" style={hint}>
        Sign in to sync your habits across devices.
      </Text>
      <Button onPress={() => signInWithGoogle().catch(fail)}>Sign in with Google</Button>
      <Input
        value={typed}
        onChangeText={setTyped}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <Button variant="neutral" onPress={sendLink} disabled={!typed.includes("@")}>
        Email me a sign-in link
      </Button>
    </Screen>
  )
}
