import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { NAVY } from './print'
import { usePrintTexture } from './artwork'
import { FabricMaterial, FrameBar } from './materials'
import { useDispose } from './resources'
import { TABLE_SIZES, type TableSize } from './sizes'

const TABLE_WIDTH = 1.8288
const TABLE_DEPTH = 0.762
const TABLE_HEIGHT = 0.74
const FOOT_INSET = 0.06

function Skirt({ width, depth, height, rotation, face }: { width: number; depth: number; height: number; rotation: number; face: string }) {
  const texture = usePrintTexture(face, width / height, { branded: face === 'front' })
  const geometry = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(width, height, 64, 32)
    const positions = geometry.attributes.position
    const textureCoordinates = geometry.attributes.uv
    for (let i = 0; i < positions.count; i++) {
      const u = textureCoordinates.getX(i)
      const v = textureCoordinates.getY(i)
      const arch = Math.pow(Math.sin(Math.PI * u), 0.8)
      const bottom = 0.008 + arch * 0.15
      const y = THREE.MathUtils.lerp(bottom, height - 0.009, v)
      const tuck = Math.sin(Math.PI * v) * 0.055 * arch
      const folds = Math.sin(u * 42 + v * 6) * 0.005 * Math.pow(1 - v, 2) * Math.sin(Math.PI * u) * (1 - arch * 0.6)
      positions.setXYZ(i, (u - 0.5) * (width - Math.sin(v * Math.PI) * 0.06), y, depth / 2 - Math.sin(v * Math.PI) * 0.03 - tuck + folds)
    }
    geometry.computeVertexNormals()
    return geometry
  }, [width, depth, height])
  useDispose(geometry)
  return (
    <mesh geometry={geometry} rotation={[0, rotation, 0]} castShadow receiveShadow>
      <FabricMaterial key={texture?.uuid ?? 'plain'} color={texture ? 'white' : NAVY} map={texture} />
    </mesh>
  )
}

export function TableCover({ size }: { size?: TableSize }) {
  const { w: width, d: depth, h: height } = size ? TABLE_SIZES[size] : { w: TABLE_WIDTH, d: TABLE_DEPTH, h: TABLE_HEIGHT }
  const texture = usePrintTexture('top', width / depth, { branded: false })
  const tabletopGeometry = useMemo(() => new RoundedBoxGeometry(width, 0.026, depth, 3, 0.012), [width, depth])
  useDispose(tabletopGeometry)
  return (
    <group>
      {/* Allow clearance for the skirt's inward curve and the full tube radius. */}
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <FrameBar
            key={`${x},${z}`}
            start={[x * (width / 2 - FOOT_INSET), 0.025, z * (depth / 2 - FOOT_INSET)]}
            end={[x * width * 0.32, height - 0.035, z * depth * 0.28]}
            radius={0.014}
            color="#40464c"
          />
        )),
      )}
      <mesh geometry={tabletopGeometry} position={[0, height - 0.013, 0]} castShadow receiveShadow>
        {[0, 1, 2, 3, 4, 5].map((side) => (
          <FabricMaterial
            key={`${side}-${texture?.uuid ?? 'plain'}`}
            attach={`material-${side}`}
            color={side === 2 && texture ? 'white' : NAVY}
            map={side === 2 ? texture : null}
          />
        ))}
      </mesh>
      <Skirt width={width} depth={depth} height={height} rotation={0} face="front" />
      <Skirt width={width} depth={depth} height={height} rotation={Math.PI} face="back" />
      <Skirt width={depth} depth={width} height={height} rotation={Math.PI / 2} face="right" />
      <Skirt width={depth} depth={width} height={height} rotation={-Math.PI / 2} face="left" />
    </group>
  )
}
