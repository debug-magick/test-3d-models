import { useMemo } from 'react'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { NAVY } from './print'
import { usePrintTexture } from './artwork'
import { FabricMaterial, ModelDetails } from './materials'
import { skirtCloth, tableDetails } from './tableGeometry'
import { useDispose } from './resources'
import { TABLE_SIZES, type TableSize } from './sizes'

const TABLE_WIDTH = 1.8288
const TABLE_DEPTH = 0.762
const TABLE_HEIGHT = 0.74

function Skirt({ width, depth, height, rotation, face }: { width: number; depth: number; height: number; rotation: number; face: string }) {
  const texture = usePrintTexture(face, width / height, { branded: face === 'front' })
  const geometry = useMemo(() => skirtCloth(width, depth, height), [width, depth, height])
  useDispose(geometry)
  return (
    <mesh geometry={geometry} rotation={[0, rotation, 0]} castShadow receiveShadow>
      <FabricMaterial vertexColors key={texture?.uuid ?? 'plain'} color={texture ? 'white' : NAVY} map={texture} />
    </mesh>
  )
}

export function TableCover({ size }: { size?: TableSize }) {
  const { w: width, d: depth, h: height } = size ? TABLE_SIZES[size] : { w: TABLE_WIDTH, d: TABLE_DEPTH, h: TABLE_HEIGHT }
  const texture = usePrintTexture('top', width / depth, { branded: false })
  const tabletopGeometry = useMemo(() => new RoundedBoxGeometry(width, 0.026, depth, 3, 0.012), [width, depth])
  const details = useMemo(() => tableDetails(width, depth, height), [width, depth, height])
  useDispose(tabletopGeometry)
  return (
    <group>
      <ModelDetails object={details} />
      <mesh geometry={tabletopGeometry} position={[0, height - 0.013, 0]} castShadow receiveShadow>
        {[0, 1, 2, 3, 4, 5].map((side) => (
          <FabricMaterial
            key={side === 2 ? texture?.uuid ?? 'top' : side}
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
