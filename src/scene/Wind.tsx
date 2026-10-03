import { useMemo, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { WindContext, WindState } from './motion'

export function Wind({ enabled, reducedMotion, children }: { enabled: boolean; reducedMotion: boolean; children: ReactNode }) {
  const wind = useMemo(() => new WindState(), [])
  const invalidate = useThree((state) => state.invalidate)
  useFrame((_, delta) => {
    const deltaSeconds = Math.min(delta, 0.05)
    wind.update(deltaSeconds, enabled, reducedMotion)
    if (enabled || wind.strength.value > 0.001) {
      invalidate()
    }
  })
  return <WindContext.Provider value={wind}>{children}</WindContext.Provider>
}
