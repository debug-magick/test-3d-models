import { useMemo } from 'react'
import { useDispose } from './resources'
import { personGeometry } from './personGeometry'

export function ScalePerson({ position }: { position: [number, number, number] }) {
  const surfaces = useMemo(() => personGeometry(), [])
  const geometries = useMemo(() => surfaces.map(({ geometry }) => geometry), [surfaces])
  useDispose(geometries)
  return (
    <group name="scale-person" position={position}>
      {surfaces.map(({ name, geometry, color, roughness }) => (
        <mesh key={name} name={`person-${name}`} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={roughness} metalness={0} vertexColors />
        </mesh>
      ))}
    </group>
  )
}
