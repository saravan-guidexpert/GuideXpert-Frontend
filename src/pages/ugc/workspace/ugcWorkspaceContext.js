import { createContext, useContext } from 'react';

export const WorkspaceContext = createContext(null);

export function useUgcWorkspace() {
  return useContext(WorkspaceContext);
}
