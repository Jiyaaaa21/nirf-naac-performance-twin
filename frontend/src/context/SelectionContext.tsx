import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../api/client'

interface SelectionContextValue {
  universities: string[]
  university: string
  setUniversity: (u: string) => void
  years: number[]
  year: number
  setYear: (y: number) => void
  loading: boolean
}

const SelectionContext = createContext<SelectionContextValue | null>(null)

const DEFAULT_UNIVERSITY = 'Indian Institute of Technology Bombay'

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [universities, setUniversities] = useState<string[]>([])
  const [university, setUniversity] = useState(DEFAULT_UNIVERSITY)
  const [years, setYears] = useState<number[]>([])
  const [year, setYear] = useState(2025)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.listUniversities().then((list) => {
      setUniversities(list)
      if (!list.includes(DEFAULT_UNIVERSITY) && list.length > 0) {
        setUniversity(list[0])
      }
    })
  }, [])

  useEffect(() => {
    if (!university) return
    setLoading(true)
    api.listYears(university).then((list) => {
      setYears(list)
      if (list.length > 0 && !list.includes(year)) {
        setYear(list[list.length - 1])
      }
      setLoading(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [university])

  return (
    <SelectionContext.Provider value={{ universities, university, setUniversity, years, year, setYear, loading }}>
      {children}
    </SelectionContext.Provider>
  )
}

export function useSelection() {
  const ctx = useContext(SelectionContext)
  if (!ctx) throw new Error('useSelection must be used within SelectionProvider')
  return ctx
}
