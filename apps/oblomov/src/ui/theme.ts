import { createTheme, mainColors } from "neobrutalism-native"

/** neobrutalism.dev tokens, cream background + yellow accent (Gumroad-style). */
export const theme = createTheme({
  colors: { background: "#FFF4E0", main: mainColors.yellow },
  fonts: { base: "DMSans_500Medium", heading: "DMSans_700Bold" },
  radius: 6,
  shadow: { x: 4, y: 4 },
})

export const habitColors = [
  mainColors.yellow,
  mainColors.pink,
  mainColors.cyan,
  mainColors.green,
  mainColors.violet,
  mainColors.orange,
  mainColors.blue,
  mainColors.red,
]

export const ink = "#000000"
export const paper = "#FFFFFF"
