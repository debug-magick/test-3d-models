import { useMemo } from 'react'
import * as THREE from 'three'
import { usePrintTexture } from './artwork'
import { FabricMaterial, FrameBar } from './materials'
import { useDispose } from './resources'

const BANNER_WIDTH = 0.85
const BANNER_HEIGHT = 2

export function RollUpBanner({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: {
  position?: [number, number, number]
  rotation?: [number, number, number]
}) {
  const front = usePrintTexture('front', BANNER_WIDTH / BANNER_HEIGHT, { vertical: true })
  const back = usePrintTexture('back', BANNER_WIDTH / BANNER_HEIGHT, { vertical: true, mirror: true })
  const geometry = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(BANNER_WIDTH, BANNER_HEIGHT, 16, 48)
    const positions = geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      positions.setZ(i, Math.sin((positions.getY(i) / BANNER_HEIGHT + 0.5) * Math.PI) * 0.018)
    }
    geometry.computeVertexNormals()
    return geometry
  }, [])
  useDispose(geometry)
  return (
    <group position={position} rotation={rotation}>
      {[-0.28, 0.28].map((x) => (
        <mesh key={x} position={[x, 0.013, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.055, 0.026, 0.42]} />
          <meshStandardMaterial color="#b3bbc1" metalness={0.9} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.065, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 2.1]} castShadow receiveShadow>
        <cylinderGeometry args={[0.05, 0.05, BANNER_WIDTH + 0.07, 24]} />
        <meshStandardMaterial color="#bec5ca" metalness={0.85} roughness={0.32} />
      </mesh>
      {[-1, 1].map((sideSign) => (
        <mesh key={sideSign} position={[sideSign * (BANNER_WIDTH / 2 + 0.04), 0.065, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 2.1]}>
          <cylinderGeometry args={[0.05, 0.05, 0.02, 24]} />
          <meshStandardMaterial color="#353a40" roughness={0.7} />
        </mesh>
      ))}
      <FrameBar start={[0, 0.07, -0.07]} end={[0, BANNER_HEIGHT + 0.1, -0.07]} radius={0.011} />
      {[front, back].map((texture, index) => (
        <mesh key={index} geometry={geometry} position={[0, BANNER_HEIGHT / 2 + 0.1, 0]} castShadow={index === 0} receiveShadow>
          <FabricMaterial
            key={texture?.uuid ?? 'plain'}
            map={texture}
            side={index === 0 ? THREE.FrontSide : THREE.BackSide}
            color="white"
            roughness={0.76}
            sheen={0.1}
          />
        </mesh>
      ))}
      <mesh position={[0, BANNER_HEIGHT + 0.1, 0]} castShadow>
        <boxGeometry args={[BANNER_WIDTH + 0.015, 0.022, 0.027]} />
        <meshStandardMaterial color="#c9cfd4" metalness={0.9} roughness={0.26} />
      </mesh>
    </group>
  )
}
