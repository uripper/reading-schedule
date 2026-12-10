import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "neobrutalism-native"
import type { ReactElement } from "react"

type Props = {
  title: string
  action?: string
  onConfirm: () => void
  cancel?: string
  onCancel?: () => void
  /** The button that opens it. Leave out and pass open/onOpenChange to open it from code. */
  children?: ReactElement
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/** Wraps a button so pressing it asks before doing something that can't be undone. */
export function Confirm({ title, action = "Delete", cancel = "Cancel", onConfirm, onCancel, children, open, onOpenChange }: Props) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {children && <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onPress={onCancel}>{cancel}</AlertDialogCancel>
          <AlertDialogAction onPress={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
