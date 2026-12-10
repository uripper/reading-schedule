import { router } from "expo-router"
import { Button, Card, CardContent, Empty, EmptyDescription, EmptyTitle, Heading, Text } from "neobrutalism-native"
import { Pressable } from "react-native"
import { stepLabel } from "@/domain/chain"
import { uid, useStore } from "@/state/store"
import { Fab } from "@/ui/bits"
import { Screen } from "@/ui/screen"

export default function Chains() {
  const { chains, habits, saveChain } = useStore()
  const create = () => {
    const id = uid()
    saveChain({ id, name: "", steps: [] })
    router.push(`/chain/${id}`)
  }

  return (
    <Screen title="Chains" overlay={chains.length > 0 && <Fab onPress={create} label="New chain" />}>
      {chains.length === 0 && (
        <Empty>
          <EmptyTitle>No chains yet</EmptyTitle>
          <EmptyDescription>
            Put habits in order after something you already do. For example: wake up, make coffee, stretch.
          </EmptyDescription>
          <Button onPress={create}>New chain</Button>
        </Empty>
      )}
      {chains.map((c) => (
        <Pressable key={c.id} onPress={() => router.push(`/chain/${c.id}`)}>
          <Card>
            <CardContent style={{ gap: 6 }}>
              <Heading size="xl">{c.name || "Untitled"}</Heading>
              <Text size="sm">{c.steps.map((s) => stepLabel(s, habits)).join("  →  ")}</Text>
            </CardContent>
          </Card>
        </Pressable>
      ))}
    </Screen>
  )
}
