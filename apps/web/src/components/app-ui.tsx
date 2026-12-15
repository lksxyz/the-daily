import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "cn"

export const entityTone = {
  todo: {
    icon: "text-blue-600 dark:text-blue-400",
    dot: "bg-blue-600 dark:bg-blue-400",
    solid:
      "border-blue-600 bg-blue-600 text-white hover:bg-blue-600/90 dark:border-blue-500 dark:bg-blue-500",
  },
  habit: {
    icon: "text-red-600 dark:text-red-400",
    dot: "bg-red-600 dark:bg-red-400",
    solid:
      "border-red-600 bg-red-600 text-white hover:bg-red-600/90 dark:border-red-500 dark:bg-red-500",
  },
  event: {
    icon: "text-green-600 dark:text-green-400",
    dot: "bg-green-600 dark:bg-green-400",
    solid:
      "border-green-600 bg-green-600 text-white hover:bg-green-600/90 dark:border-green-500 dark:bg-green-500",
  },
} as const

export function PageHeader({
  title,
  description,
  actions,
  icon: Icon,
  iconClassName,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  icon?: LucideIcon
  iconClassName?: string
}) {
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2">
          {Icon ? (
            <Icon aria-hidden="true" className={cn("size-5 shrink-0", iconClassName)} />
          ) : null}
          <h1 className="font-heading text-xl font-semibold tracking-tight">{title}</h1>
        </div>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export function MetaSeparator() {
  return <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-muted-foreground/40" />
}
