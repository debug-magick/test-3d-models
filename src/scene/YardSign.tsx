import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeAlphaTexture } from './print'
import { FrameBar } from './materials'
import { useDispose } from './resources'
import { usePrintTexture } from './artwork'
import { YARD_SIGN_SIZES, type YardSignSize } from './sizes'

const THICKNESS = 0.004
const SKIN_THICKNESS = 0.0005
const PANEL_GROUND_CLEARANCE = 0.3

export function YardSign({
  logo = null,
  size = '18x24',
  doubleSided = true,
}: {
  logo?: HTMLImageElement | null
  size?: YardSignSize
  doubleSided?: boolean
}) {
  const { w: width, h: height } = YARD_SIGN_SIZES[size]
  const front = usePrintTexture('front', width / height, { branded: false, background: '#ffffff' })
  const back = usePrintTexture('back', width / height, { branded: false, background: '#ffffff' })
  const logoTexture = useMemo(() => (logo ? makeAlphaTexture(logo) : null), [logo])
  const ribEnds = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    const count = Math.ceil(width / 0.005)
    // Only the flute ends are exposed. Full-height ribs can bleed through
    // the closely spaced skins at the preview camera's depth precision.
    for (let i = 0; i <= count; i++) {
      for (const side of [-1, 1]) {
        const ribGeometry = new THREE.PlaneGeometry(0.0005, THICKNESS - 2 * SKIN_THICKNESS)
        ribGeometry.rotateX((-side * Math.PI) / 2)
        ribGeometry.translate(-width / 2 + (i * width) / count, PANEL_GROUND_CLEARANCE + ((side + 1) * height) / 2, 0)
        parts.push(ribGeometry)
      }
    }
    const geometry = mergeGeometries(parts)
    parts.forEach((ribGeometry) => ribGeometry.dispose())
    return geometry
  }, [width, height])
  useDispose(logoTexture)
  useDispose(ribEnds)
  const stakeXs = width > 0.75 ? [-width * 0.24, width * 0.24] : [0]
  const logoSize = Math.min(width, height) * 0.48
  return (
    <group>
      {stakeXs.map((x) => (
        <group key={x}>
          {[-0.127, 0.127].map((offset) => (
            <FrameBar
              key={offset}
              start={[x + offset, -0.03, 0]}
              // The inserted wire is concealed by the opaque blank. Omitting it
              // prevents depth/shadow artifacts through the thin panel skins.
              end={[x + offset, PANEL_GROUND_CLEARANCE, 0]}
              radius={0.0019}
              color="#aeb7bf"
            />
          ))}
          {[0.11, 0.24].map((y) => (
            <FrameBar key={y} start={[x - 0.127, y, 0]} end={[x + 0.127, y, 0]} radius={0.0019} color="#aeb7bf" />
          ))}
        </group>
      ))}
      <mesh geometry={ribEnds} castShadow>
        <meshStandardMaterial color="#d1d4d3" roughness={0.65} />
      </mesh>
      {[1, -1].map((side) => {
        const texture = side === 1 ? front : doubleSided ? back : null
        return (
          <group
            key={side}
            position={[0, PANEL_GROUND_CLEARANCE + height / 2, (side * (THICKNESS - SKIN_THICKNESS)) / 2]}
            rotation={[0, side === 1 ? 0 : Math.PI, 0]}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[width, height, SKIN_THICKNESS]} />
              <meshStandardMaterial
                key={`${texture?.uuid}-${doubleSided}`}
                map={side === 1 || doubleSided ? texture : null}
                color="#f7f7f5"
                side={THREE.FrontSide}
                roughness={0.6}
              />
            </mesh>
            {!texture && logoTexture && (side === 1 || doubleSided) && (
              <mesh position={[0, 0, SKIN_THICKNESS / 2 + 0.0002]}>
                <planeGeometry args={[logoSize, logoSize]} />
                <meshStandardMaterial map={logoTexture} transparent alphaTest={0.05} roughness={0.6} depthWrite={false} />
              </mesh>
            )}
          </group>
        )
      })}
    </group>
  )
}
