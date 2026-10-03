import { useMemo } from 'react'
import * as THREE from 'three'
import { useDispose } from './resources'

export type ClearRect = { x: number; z: number; hw: number; hd: number }
export type EnvironmentMode = 'studio' | 'outdoor'

function makeRng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function groundTexture(outdoor: boolean, small: boolean) {
  const textureSize = 256
  const pixels = new Uint8Array(textureSize * textureSize * 4)
  const random = makeRng(42)
  for (let y = 0; y < textureSize; y++) {
    for (let x = 0; x < textureSize; x++) {
      const noise = random() * 16 - 8
      const patch = outdoor ? Math.sin(x / 7 + y / 13) * Math.cos(x / 9 - y / 5) * 4 : 0
      const index = (y * textureSize + x) * 4
      pixels[index] = (outdoor ? 76 : 224) + noise + patch
      pixels[index + 1] = (outdoor ? 91 : 222) + noise + patch
      pixels[index + 2] = (outdoor ? 46 : 216) + noise + patch
      pixels[index + 3] = 255
    }
  }
  const texture = new THREE.DataTexture(pixels, textureSize, textureSize)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.setScalar(small ? 1500 : 60)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/** Thousands of slender, bent blades share one geometry and one draw call. */
export function GrassGround({ radius, clear = [] }: { radius: number; clear?: ClearRect[] }) {
  const geometry = useMemo(() => {
    const random = makeRng(1337)
    const positions: number[] = []
    const colors: number[] = []
    const count = Math.min(26000, Math.round(Math.PI * radius * radius * 180))
    for (let index = 0; index < count; index++) {
      const angleAroundCenter = random() * Math.PI * 2
      const distanceFromCenter = Math.sqrt(random()) * radius
      const x = Math.cos(angleAroundCenter) * distanceFromCenter
      const z = Math.sin(angleAroundCenter) * distanceFromCenter
      if (clear.some((rectangle) => Math.abs(x - rectangle.x) < rectangle.hw && Math.abs(z - rectangle.z) < rectangle.hd)) {
        continue
      }
      const height = 0.018 + random() * 0.05
      const angle = random() * Math.PI * 2
      const halfBladeWidthX = Math.cos(angle) * 0.006
      const halfBladeWidthZ = Math.sin(angle) * 0.006
      const bend = 0.01 + random() * 0.016
      const green = new THREE.Color('#4e602d').multiplyScalar(0.65 + random() * 0.65)
      positions.push(
        x - halfBladeWidthX,
        0.001,
        z - halfBladeWidthZ,
        x + halfBladeWidthX,
        0.001,
        z + halfBladeWidthZ,
        x + bend,
        height,
        z + bend * 0.5,
      )
      for (let j = 0; j < 3; j++) {
        const light = j === 2 ? 1.35 : 0.8
        colors.push(green.r * light, green.g * light, green.b * light)
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    return geometry
  }, [radius, clear])
  useDispose(geometry)
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={1} />
    </mesh>
  )
}

/** The ground stays in world space while the camera zooms around the product. */
export function WorldGround({ mode, small = false }: { mode: EnvironmentMode; small?: boolean }) {
  const outdoor = mode === 'outdoor'
  const texture = useMemo(() => groundTexture(outdoor, small), [outdoor, small])
  useDispose(texture)
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
      <planeGeometry args={[200, 200]} />
      <meshStandardMaterial map={texture} roughness={outdoor ? 1 : 0.84} metalness={0} />
    </mesh>
  )
}
