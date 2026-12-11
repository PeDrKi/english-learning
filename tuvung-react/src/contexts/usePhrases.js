import { createContext, useContext } from 'react'

export const PhrasesContext = createContext(null)

export function usePhrases() {
  return useContext(PhrasesContext)
}
