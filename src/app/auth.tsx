import { Redirect } from "expo-router"
import * as WebBrowser from "expo-web-browser"

// Sign-in redirects land here. On web this closes the sign-in popup; the session itself is read by useSync.
WebBrowser.maybeCompleteAuthSession()

export default function Auth() {
  return <Redirect href="/account" />
}
