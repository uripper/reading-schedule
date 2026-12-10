/* Test doubles for native-only modules so whole screens can render in jest. */
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
)
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  scheduleNotificationAsync: jest.fn(async () => "id"),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  SchedulableTriggerInputTypes: { DAILY: "daily", WEEKLY: "weekly", DATE: "date" },
}))
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: null })) }))
jest.mock("expo-file-system", () => ({ File: jest.fn(), Paths: { cache: "cache" } }))
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn(async () => {}) }))
jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(),
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  NotificationFeedbackType: { Success: "success" },
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
}))
jest.mock("expo-keep-awake", () => ({
  useKeepAwake: jest.fn(),
  activateKeepAwakeAsync: jest.fn(async () => {}),
  deactivateKeepAwake: jest.fn(async () => {}),
}))
jest.mock("react-native-confetti-cannon", () => () => null)
jest.mock("@expo-google-fonts/dm-sans", () => ({ useFonts: () => [true], DMSans_500Medium: 1, DMSans_700Bold: 1 }))
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }))

// Every persona test happens on Wednesday 18 March 2026.
jest.mock("@/domain/dates", () => ({ ...jest.requireActual("@/domain/dates"), today: jest.fn(() => "2026-03-18") }))

// Drag-to-reorder needs native Reanimated; tests only need the list to render.
jest.mock("react-native-draggable-flatlist", () => {
  const { FlatList } = jest.requireActual("react-native")
  const List = ({ renderItem, ...p }: { renderItem: (a: object) => unknown }) => (
    <FlatList {...p} renderItem={({ item }: { item: unknown }) => renderItem({ item, drag: () => {}, isActive: false })} />
  )
  return { __esModule: true, default: List, ScaleDecorator: ({ children }: { children: unknown }) => children }
})
