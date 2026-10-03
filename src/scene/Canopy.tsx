import { useMemo } from 'react'
import * as THREE from 'three'
import { LIME, makeAlphaTexture, makeTentLogoTexture, NAVY } from './print'
import { FabricMaterial, FrameBar } from './materials'
import { useDispose } from './resources'
import { usePrintTexture } from './artwork'
import { TENT_SIZES, type TentSize } from './sizes'
import { getWallPanels, STANDARD_CANOPY, type CanopyProfile, type TentWalls, type WallMode } from './canopyOptions'

export type { WallMode } from './canopyOptions'

function FabricPanel({
  width,
  height,
  face,
  reverseFace,
  position,
  rotation = 0,
}: {
  width: number
  height: number
  face: string
  reverseFace?: string
  position: [number, number, number]
  rotation?: number
}) {
  const front = usePrintTexture(face, width / height)
  const back = usePrintTexture(reverseFace ?? '', width / height, { branded: !!reverseFace, mirror: true })
  const geometry = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(width, height, 40, 16)
    const positions = geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      const u = positions.getX(i) / width + 0.5
      const v = positions.getY(i) / height + 0.5
      positions.setZ(i, Math.sin(u * Math.PI) * (Math.sin(u * 38 + v * 5) * 0.007 + Math.sin(v * Math.PI) * 0.018))
      if (height < 0.5) {
        positions.setY(i, positions.getY(i) - Math.sin(u * Math.PI) * (1 - v) * 0.012)
      }
    }
    geometry.computeVertexNormals()
    return geometry
  }, [width, height])
  useDispose(geometry)
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {[front, back].map((texture, index) => (
        <mesh key={index} geometry={geometry} castShadow={index === 0} receiveShadow>
          <FabricMaterial
            key={texture?.uuid ?? 'plain'}
            side={index === 0 ? THREE.FrontSide : THREE.BackSide}
            color={texture ? 'white' : NAVY}
            map={texture}
          />
        </mesh>
      ))}
    </group>
  )
}

function RoofPanel({
  bottom,
  top,
  depth,
  rotation,
  offset,
  logo,
  face,
  rise,
  roofBranding,
}: {
  bottom: number
  top: number
  depth: number
  rotation: number
  offset: [number, number, number]
  logo: THREE.Texture | null
  face: string
  rise: number
  roofBranding: boolean
}) {
  const texture = usePrintTexture(face, bottom / Math.hypot(depth, rise), { branded: false })
  const geometry = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(1, 1, 32, 24)
    const positions = geometry.attributes.position
    const textureCoordinates = geometry.attributes.uv
    for (let i = 0; i < positions.count; i++) {
      const u = textureCoordinates.getX(i)
      const v = textureCoordinates.getY(i)
      const sag = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * 0.035
      positions.setXYZ(i, (u - 0.5) * THREE.MathUtils.lerp(bottom, top, v), rise * v - sag, depth * (1 - v))
    }
    geometry.computeVertexNormals()
    return geometry
  }, [bottom, top, depth, rise])
  useDispose(geometry)
  return (
    <group position={offset} rotation={[0, rotation, 0]}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <FabricMaterial key={texture?.uuid ?? 'plain'} color={texture ? 'white' : NAVY} map={texture} side={THREE.FrontSide} />
      </mesh>
      <mesh geometry={geometry}>
        <FabricMaterial color={NAVY} side={THREE.BackSide} />
      </mesh>
      {!texture && logo && (
        <mesh position={[0, rise * 0.43 - 0.025, depth * 0.57 + 0.004]} rotation={[-Math.atan2(depth, rise), 0, 0]}>
          <planeGeometry args={roofBranding ? [1.1, 0.6875] : [0.48, 0.48]} />
          <FabricMaterial map={logo} transparent alphaTest={0.05} polygonOffset polygonOffsetFactor={-2} depthWrite={false} />
        </mesh>
      )}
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
  const { eave: EAVE_HEIGHT, valance: VALANCE_HEIGHT, rise: ROOF_RISE } = profile
  const panels = wallPanels ?? getWallPanels(walls)
  const { w: width, d: depth } = TENT_SIZES[size]
  const halfWidth = width / 2
  const halfDepth = depth / 2
  const ridge = Math.max(0, halfWidth - halfDepth)
  const legOffsetX = halfWidth - 0.055
  const legOffsetZ = halfDepth - 0.055
  const logoTexture = useMemo(() => (logo ? (roofBranding ? makeTentLogoTexture(logo) : makeAlphaTexture(logo)) : null), [logo, roofBranding])
  useDispose(logoTexture)
  const hasCenterLegs = centerLegs ?? width > 4
  const legs = (hasCenterLegs ? [-legOffsetX, 0, legOffsetX] : [-legOffsetX, legOffsetX]).flatMap((x) => [
    [x, -legOffsetZ],
    [x, legOffsetZ],
  ])
  const sides = [
    { pos: [0, EAVE_HEIGHT, halfDepth] as [number, number, number], rotation: 0, width, face: 'valance.front' },
    { pos: [0, EAVE_HEIGHT, -halfDepth] as [number, number, number], rotation: Math.PI, width, face: 'valance.back' },
    { pos: [halfWidth, EAVE_HEIGHT, 0] as [number, number, number], rotation: Math.PI / 2, width: depth, face: 'valance.right' },
    { pos: [-halfWidth, EAVE_HEIGHT, 0] as [number, number, number], rotation: -Math.PI / 2, width: depth, face: 'valance.left' },
  ]
  return (
    <group>
      {legs.map(([x, z]) => (
        <group key={`${x},${z}`}>
          <mesh position={[x, 0.59, z]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 1.16, 6]} />
            <meshStandardMaterial color="#c7cdd1" metalness={0.85} roughness={0.27} />
          </mesh>
          <mesh position={[x, (EAVE_HEIGHT + 1.05) / 2, z]} castShadow>
            <cylinderGeometry args={[0.023, 0.023, EAVE_HEIGHT - 1.05, 6]} />
            <meshStandardMaterial color="#d4d9dd" metalness={0.82} roughness={0.31} />
          </mesh>
          {[1.07, EAVE_HEIGHT - 0.31, EAVE_HEIGHT - 0.05].map((y) => (
            <mesh key={y} position={[x, y, z]}>
              <boxGeometry args={[0.062, 0.075, 0.062]} />
              <meshStandardMaterial color="#252b31" roughness={0.6} />
            </mesh>
          ))}
          <mesh position={[x, 1.07, z + 0.035]}>
            <sphereGeometry args={[0.013, 10, 8]} />
            <meshStandardMaterial color={LIME} roughness={0.5} />
          </mesh>
          <mesh position={[x, 0.014, z]} castShadow receiveShadow>
            <boxGeometry args={[0.12, 0.028, 0.12]} />
            <meshStandardMaterial color="#555d62" metalness={0.7} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {sides.map((side, i) => (
        <group key={i} position={side.pos} rotation={[0, side.rotation, 0]}>
          {Array.from({ length: Math.ceil(side.width / 0.85) }, (_, j) => {
            const span = (side.width - 0.12) / Math.ceil(side.width / 0.85)
            const x = -side.width / 2 + 0.06 + j * span
            return (
              <group key={j}>
                <FrameBar start={[x, -0.04, -0.055]} end={[x + span, -0.36, -0.055]} radius={0.009} />
                <FrameBar start={[x, -0.36, -0.045]} end={[x + span, -0.04, -0.045]} radius={0.009} />
              </group>
            )
          })}
          <FabricPanel width={side.width} height={VALANCE_HEIGHT} face={side.face} position={[0, -VALANCE_HEIGHT / 2, 0]} />
          {[-0.012, -VALANCE_HEIGHT + 0.014].map((y) => (
            <mesh key={y} position={[0, y, 0.007]}>
              <boxGeometry args={[side.width, 0.012, 0.008]} />
              <FabricMaterial color={y > -0.1 ? '#36567d' : LIME} />
            </mesh>
          ))}
        </group>
      ))}

      <RoofPanel
        bottom={width}
        top={ridge * 2}
        depth={halfDepth}
        rotation={0}
        offset={[0, EAVE_HEIGHT, 0]}
        logo={logoTexture}
        face="roof.front"
        rise={ROOF_RISE}
        roofBranding={roofBranding}
      />
      <RoofPanel
        bottom={width}
        top={ridge * 2}
        depth={halfDepth}
        rotation={Math.PI}
        offset={[0, EAVE_HEIGHT, 0]}
        logo={logoTexture}
        face="roof.back"
        rise={ROOF_RISE}
        roofBranding={roofBranding}
      />
      <RoofPanel
        bottom={depth}
        top={0}
        depth={halfDepth}
        rotation={Math.PI / 2}
        offset={[ridge, EAVE_HEIGHT, 0]}
        logo={logoTexture}
        face="roof.right"
        rise={ROOF_RISE}
        roofBranding={roofBranding}
      />
      <RoofPanel
        bottom={depth}
        top={0}
        depth={halfDepth}
        rotation={-Math.PI / 2}
        offset={[-ridge, EAVE_HEIGHT, 0]}
        logo={logoTexture}
        face="roof.left"
        rise={ROOF_RISE}
        roofBranding={roofBranding}
      />
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <FrameBar
            key={`${x},${z}`}
            start={[x * legOffsetX, EAVE_HEIGHT - 0.035, z * legOffsetZ]}
            end={[x * ridge, EAVE_HEIGHT + ROOF_RISE - 0.035, 0]}
            radius={0.013}
          />
        )),
      )}
      {ridge > 0 && <FrameBar start={[-ridge, EAVE_HEIGHT + ROOF_RISE - 0.03, 0]} end={[ridge, EAVE_HEIGHT + ROOF_RISE - 0.03, 0]} />}
      {([
        { id: 'back', width, position: [0, 0, -halfDepth + 0.035], rotation: Math.PI },
        { id: 'left', width: depth, position: [-halfWidth + 0.035, 0, 0], rotation: -Math.PI / 2 },
        { id: 'right', width: depth, position: [halfWidth - 0.035, 0, 0], rotation: Math.PI / 2 },
      ] as const).map((panel) => {
        const mode = panels[panel.id]
        if (mode === 'none') return null
        const wallHeight = mode === 'half' ? 0.95 : EAVE_HEIGHT - 0.07
        return (
          <group key={panel.id} position={[...panel.position]} rotation={[0, panel.rotation, 0]}>
            <FabricPanel
              width={panel.width - 0.07}
              height={wallHeight}
              face={`wall.${panel.id}.outside`}
              reverseFace={`wall.${panel.id}.inside`}
              position={[0, wallHeight / 2 + 0.035, 0]}
            />
            {mode === 'half' && (
              <FrameBar
                start={[-panel.width / 2 + 0.055, wallHeight + 0.04, -0.02]}
                end={[panel.width / 2 - 0.055, wallHeight + 0.04, -0.02]}
              />
            )}
          </group>
        )
      })}
    </group>
  )
}
