import { useCallback, useMemo } from 'react'
import * as THREE from 'three'
import { usePrintTexture } from './artwork'
import { FabricMaterial, ModelDetails } from './materials'
import { flagCloth, flagStand } from './flagGeometry'
import { useDispose } from './resources'
import { useWind, windShader } from './motion'
import { FLAG_REFERENCE_HEIGHT, FLAG_SAIL_WIDTHS, FLAG_SIZES, SAIL_HEIGHT, SAIL_GROUND_CLEARANCE, type FlagShape, type FlagSize } from './sizes'

export type { FlagShape } from './sizes'

/**
 * An advertising flag on a black pole, in feather / teardrop / rectangle
 * shapes and 6–14 ft heights. `side: 1` billows right, `side: -1` mirrors it
 * so a matched pair frames a display; UVs are mirrored back so the print
 * stays readable on both.
 */
export function Flag({
  position,
  side = 1,
  shape = 'feather',
  size = '10ft',
}: {
  position: [number, number, number]
  side?: 1 | -1
  shape?: FlagShape
  size?: FlagSize
}) {
  const mirror = side < 0
  const scale = FLAG_SIZES[size].h / FLAG_REFERENCE_HEIGHT
  const aspect = FLAG_SAIL_WIDTHS[shape] / SAIL_HEIGHT
  const fabricGeometry = useMemo(() => flagCloth(shape, side), [shape, side])
  const stand = useMemo(() => flagStand(shape, side), [shape, side])
  const front = usePrintTexture('front', aspect, { vertical: true, mirror })
  const back = usePrintTexture('back', aspect, { vertical: true, mirror: !mirror })
  const wind = useWind()
  const applyWindShader = useCallback<THREE.Material['onBeforeCompile']>(
    (shader) => {
      shader.uniforms.windTime = wind.time
      shader.uniforms.windStrength = wind.strength
      shader.vertexShader = windShader + shader.vertexShader
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.z += clothOffset(position);',
      )
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `
      #include <beginnormal_vertex>
      float dx = (clothOffset(position + vec3(0.005, 0.0, 0.0)) - clothOffset(position - vec3(0.005, 0.0, 0.0))) / 0.01;
      float dy = (clothOffset(position + vec3(0.0, 0.005, 0.0)) - clothOffset(position - vec3(0.0, 0.005, 0.0))) / 0.01;
      objectNormal = normalize(objectNormal + vec3(-dx, -dy, 0.0) * objectNormal.z);
    `,
      )
    },
    [wind],
  )
  const shadowMaterial = useMemo(() => {
    const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
    material.onBeforeCompile = applyWindShader
    material.customProgramCacheKey = () => 'flag-wind-depth-v1'
    return material
  }, [applyWindShader])
  useDispose(fabricGeometry)
  useDispose(shadowMaterial)

  return (
    <group position={position} scale={scale}>
      <ModelDetails object={stand} />
      {[front, back].map((texture, index) => (
        <mesh
          key={index}
          geometry={fabricGeometry}
          position={[0, SAIL_GROUND_CLEARANCE, 0]}
          castShadow={index === 0}
          receiveShadow
          customDepthMaterial={shadowMaterial}
        >
          <FabricMaterial
            key={texture?.uuid ?? 'plain'}
            side={index === 0 ? THREE.FrontSide : THREE.BackSide}
            color="white"
            vertexColors
            map={texture}
            onBeforeCompile={applyWindShader}
            customProgramCacheKey={() => 'flag-wind-v1'}
            roughness={0.88}
            sheen={0.45}
          />
        </mesh>
      ))}
    </group>
  )
}
