import { Heading, Text } from "neobrutalism-native"
import { useFocusEffect } from "expo-router"
import { useCallback, useState, type ReactNode } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import { useStore } from "@/state/store"
import { Icon } from "./bits"

type Props = {
  id: string
  title: string
  progress: { done: number; due: number }
  /** Everything in it is finished: folded unless the user opens it. */
  finished: boolean
  children: ReactNode
}

/**
 * A titled block on Today (a chain, a plan, or habits with no plan) that the user can fold away. Folding is
 * remembered. A group whose habits are all finished starts folded.
 */
export function Group({ id, title, progress, finished, children }: Props) {
  const folded = useStore((s) => s.collapsed.includes(id))
  const collapse = useStore((s) => s.collapse)
  const [peek, setPeek] = useState(false)
  // Finishing the last habit doesn't fold the group under your finger (so a mis-tap is one tap to undo).
  // It folds when you leave Today and come back.
  const [wasFinished, setWasFinished] = useState(finished)
  if (finished !== wasFinished) {
    setWasFinished(finished)
    if (finished) setPeek(true)
  }
  useFocusEffect(useCallback(() => () => setPeek(false), []))
  if (!title) return <View style={styles.body}>{children}</View>

  const open = peek || (!folded && !finished)
  const toggle = () => {
    if (open) {
      setPeek(false)
      if (!finished) collapse(id, true)
    } else {
      if (folded) collapse(id, false)
      if (finished) setPeek(true)
    }
  }

  return (
    <View style={styles.body}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${open ? "Collapse" : "Expand"} ${title}`}
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        hitSlop={6}
        style={styles.head}
      >
        <Heading size="xl" style={{ flexShrink: 1 }}>
          {title}
        </Heading>
        <View style={styles.right}>
          {progress.due > 0 && (
            <Text size="sm" weight="heading">
              {`${progress.done}/${progress.due}`}
            </Text>
          )}
          <Icon name={open ? "chevron-up" : "chevron-down"} size={22} />
        </View>
      </Pressable>
      {open && children}
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: 10 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 36 },
  right: { flexDirection: "row", alignItems: "center", gap: 8 },
})
