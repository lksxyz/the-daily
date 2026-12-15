import { createContext, useContext, useState, type ReactNode } from "react"

type DaySelection = {
  date: string | null
  setDate: (date: string | null) => void
}

const DaySelectionContext = createContext<DaySelection | null>(null)

export function DaySelectionProvider({ children }: { children: ReactNode }) {
  const [date, setDate] = useState<string | null>(null)

  return (
    <DaySelectionContext.Provider value={{ date, setDate }}>
      {children}
    </DaySelectionContext.Provider>
  )
}

export function useDaySelection(): DaySelection {
  const selection = useContext(DaySelectionContext)

  if (!selection) {
    throw new Error("useDaySelection must be used inside DaySelectionProvider")
  }

  return selection
}
