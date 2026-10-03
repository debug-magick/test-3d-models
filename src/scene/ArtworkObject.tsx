import { useContext, type ReactNode } from 'react'
import { ArtworkScope, FocusedObject } from './artwork'

/** Keep other kit pieces from obstructing a surface while it is being edited. */
export function ArtworkObject({ id, children }: { id: string; children: ReactNode }) {
  const focused = useContext(FocusedObject)
  return (
    <ArtworkScope value={id}>
      <group visible={!focused || focused === id}>{children}</group>
    </ArtworkScope>
  )
}
