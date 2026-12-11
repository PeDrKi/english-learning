import { createContext, useContext } from 'react'

export const CollocationsContext = createContext(null)

export function useCollocations() {
  return useContext(CollocationsContext)
}
