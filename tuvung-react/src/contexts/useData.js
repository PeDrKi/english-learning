import { createContext, useContext } from 'react'

export const DataContext = createContext(null)
export const UNDO_WINDOW_MS = 5000

export function useData() {
  return useContext(DataContext)
}
