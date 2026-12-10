import * as DocumentPicker from "expo-document-picker"
import { File, Paths } from "expo-file-system"
import * as Sharing from "expo-sharing"
import { fromBackup, toBackup, type Backup } from "@/domain/backup"
import { today } from "@/domain/dates"

/** Writes everything to a JSON file and opens the share sheet (save to Drive, send to yourself…). */
export async function shareBackup(data: Backup) {
  const file = new File(Paths.cache, `habits-${today()}.json`)
  file.create({ overwrite: true })
  await file.write(toBackup(data))
  await Sharing.shareAsync(file.uri, { mimeType: "application/json", dialogTitle: "Back up habits" })
}

/** Lets the user pick a backup file. Null if they cancel; throws if it isn't a backup. */
export async function pickBackup(): Promise<Backup | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: "application/json", copyToCacheDirectory: true })
  if (r.canceled) return null
  return fromBackup(await new File(r.assets[0].uri).text())
}
