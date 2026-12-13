import { useMemo } from 'react'
import * as THREE from 'three'
import { usePrintTexture } from './artwork'
import { FabricMaterial, ModelDetails } from './materials'
import { useDispose } from './resources'
import { bannerCloth, bannerStand, BANNER_WIDTH, BANNER_HEIGHT } from './bannerGeometry'

export function RollUpBanner({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: {
  position?: [number, number, number]
  rotation?: [number, number, number]
}) {
  const front = usePrintTexture('front', BANNER_WIDTH / BANNER_HEIGHT, { vertical: true })
  const back = usePrintTexture('back', BANNER_WIDTH / BANNER_HEIGHT, { vertical: true, mirror: true })
  const geometry = useMemo(() => bannerCloth(), [])
  const stand = useMemo(() => bannerStand(), [])
  useDispose(geometry)
  return (
    <group position={position} rotation={rotation}>
      <ModelDetails object={stand} />
      {[front, back].map((texture, index) => (
        <mesh key={index} geometry={geometry} castShadow={index === 0} receiveShadow>
          <FabricMaterial
            key={texture?.uuid ?? 'plain'}
            map={texture}
            side={index === 0 ? THREE.FrontSide : THREE.BackSide}
            color="white"
            vertexColors
            roughness={0.76}
            sheen={0.1}
          />
        </mesh>
      ))}
    </group>
  )
}
