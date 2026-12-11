import { createContext, useContext } from 'react'

export const GroupsContext = createContext(null)

export function useGroups() {
  return useContext(GroupsContext)
}
