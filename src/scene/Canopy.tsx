import { useMemo } from 'react'
import * as THREE from 'three'
import { makeRoofTexture, NAVY } from './print'
import { FabricMaterial, ModelDetails } from './materials'
import { useDispose } from './resources'
import { useArtwork, usePrintTexture } from './artwork'
import { TENT_SIZES, type TentSize } from './sizes'
import { canopySides, getWallPanels, STANDARD_CANOPY, WALL_INSET, wallSize, type CanopyProfile, type TentWalls, type WallMode } from './canopyOptions'
import { canopyFrame, wallFittings } from './canopyFrame'
import { panelBinding, panelCloth, roofCloth } from './canopyFabric'

export type { WallMode } from './canopyOptions'

function FabricPanel({ width, height, face, reverseFace }: {
  width: number
  height: number
  face: string
  reverseFace?: string
}) {
  const valance = !reverseFace
  const front = usePrintTexture(face, width / height, { preserveAspect: valance })
  const back = usePrintTexture(reverseFace ?? '', width / height, { branded: !valance, mirror: true })
  const geometry = useMemo(() => panelCloth(width, height, valance), [width, height, valance])
  const binding = useMemo(() => panelBinding(width, height, valance), [width, height, valance])
  useDispose(geometry)
  return (
    <>
      {[front, back].map((texture, index) => (
        <mesh key={index} geometry={geometry} castShadow={index === 0} receiveShadow>
          <FabricMaterial
            key={texture?.uuid ?? 'plain'}
            side={index === 0 ? THREE.FrontSide : THREE.BackSide}
            color={texture ? 'white' : NAVY}
            vertexColors
            map={texture}
          />
        </mesh>
      ))}
      <ModelDetails object={binding} />
    </>
  )
}

function RoofPanel({ bottom, top, depth, branding, face, rise }: {
  bottom: number
  top: number
  depth: number
  branding: THREE.Texture | null
  face: string
  rise: number
}) {
  const artwork = useArtwork(face)
  const print = useMemo(
    () => artwork && makeRoofTexture(artwork, bottom, top, Math.hypot(depth, rise), 'artwork'),
    [artwork, bottom, top, depth, rise],
  )
  const texture = print ?? branding
  const geometry = useMemo(() => roofCloth(bottom, top, depth, rise), [bottom, top, depth, rise])
  useDispose(print)
  useDispose(geometry)
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow>
        <FabricMaterial key={texture?.uuid ?? 'plain'} color={texture ? 'white' : NAVY} map={texture} vertexColors side={THREE.FrontSide} />
      </mesh>
      <mesh geometry={geometry} receiveShadow>
        <FabricMaterial color={NAVY} vertexColors side={THREE.BackSide} />
      </mesh>
    </>
  )
}

function Wall({ width, height, id, half }: { width: number; height: number; id: string; half: boolean }) {
  const fittings = useMemo(() => wallFittings(width, height, half), [width, height, half])
  return (
    <group position={[0, WALL_INSET, -WALL_INSET]}>
      <group position={[0, height / 2, 0]}>
        <FabricPanel width={width} height={height} face={`wall.${id}.outside`} reverseFace={`wall.${id}.inside`} />
      </group>
      <ModelDetails object={fittings} />
    </group>
  )
}

export function Canopy({
  logo,
  size = '10x10',
  walls = 'none',
  wallPanels,
  profile = STANDARD_CANOPY,
  centerLegs,
  roofBranding = false,
}: {
  logo: HTMLImageElement | null
  size?: TentSize
  walls?: WallMode
  wallPanels?: TentWalls
  profile?: CanopyProfile
  centerLegs?: boolean
  roofBranding?: boolean
}) {
  const { eave, valance, rise } = profile
  const panels = wallPanels ?? getWallPanels(walls)
  const { w: width, d: depth } = TENT_SIZES[size]
  const halfDepth = depth / 2
  const hasCenterLegs = centerLegs ?? width > 4
  const frame = useMemo(() => canopyFrame(width, depth, profile, hasCenterLegs), [width, depth, profile, hasCenterLegs])
  // Identical panels share the default logo. Each upload still owns its print.
  const branding = useMemo(() => {
    if (!logo) return null
    const slope = Math.hypot(halfDepth, rise)
    const style = roofBranding ? 'lockup' : 'icon'
    const side = makeRoofTexture(logo, depth, 0, slope, style)
    const front = width === depth ? side : makeRoofTexture(logo, width, width - depth, slope, style)
    return { side, front }
  }, [logo, width, depth, halfDepth, rise, roofBranding])
  useDispose(branding?.side ?? null)
  useDispose(branding && branding.front !== branding.side ? branding.front : null)
  const sides = canopySides(width, depth)
  return (
    <group>
      <ModelDetails object={frame} />
      {sides.map(({ id, rotation, span, distance, top }) => {
        const mode = id === 'front' ? 'none' : panels[id]
        return (
          <group key={id} rotation={[0, rotation, 0]}>
            <group position={[0, eave, distance - halfDepth]}>
              <RoofPanel
                bottom={span}
                top={top}
                depth={halfDepth}
                branding={branding ? (top === 0 ? branding.side : branding.front) : null}
                face={`roof.${id}`}
                rise={rise}
              />
            </group>
            <group position={[0, eave - valance / 2, distance]}>
              <FabricPanel width={span} height={valance} face={`valance.${id}`} />
            </group>
            {mode !== 'none' && (
              <group position={[0, 0, distance]}>
                <Wall {...wallSize(span, eave, mode)} id={id} half={mode === 'half'} />
              </group>
            )}
          </group>
        )
      })}
    </group>
  )
}
