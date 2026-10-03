import { useCallback, useMemo } from 'react'
import * as THREE from 'three'
import { usePrintTexture } from './artwork'
import { FabricMaterial } from './materials'
import { useDispose } from './resources'
import { useWind, windShader } from './motion'
import { FLAG_SIZES, type FlagSize } from './sizes'

export type FlagShape = 'feather' | 'teardrop' | 'rectangle'

// Canonical geometry (scaled to the chosen size at render time).
const SAIL_HEIGHT = 3.05 // sail height
const SAIL_GROUND_CLEARANCE = 0.42 // sail bottom above the ground
const BASE_FLAG_HEIGHT = SAIL_GROUND_CLEARANCE + SAIL_HEIGHT // nominal total height at scale 1
const POLE_COLOR = '#171717' // slim black fibreglass pole & bracket
const POLE_RADIUS = 0.014

const v3 = (x: number, y: number) => new THREE.Vector3(x, y, 0)

/* ---------------------------------------------------------------- feather
   Tall blade: straight leading edge, the top corner rounds over to the
   trailing edge; the pole runs up the leading edge and hooks over that same
   top-corner curve (candy-cane), hugging the fabric. */

const FEATHER_WIDTH = 0.72
// Top corner curve shared by sail and pole: (0,H) → (0.45W, 0.96H).
const FEATHER_TOP_CURVE = { c: [0.05 * FEATHER_WIDTH, 1.04 * SAIL_HEIGHT], p: [0.45 * FEATHER_WIDTH, 0.96 * SAIL_HEIGHT] }

function featherShape(x: (u: number) => number): THREE.Shape {
  const orientation = new THREE.Shape()
  orientation.moveTo(x(0), 0.04 * SAIL_HEIGHT)
  orientation.lineTo(x(0), SAIL_HEIGHT) // leading (pole) edge — straight
  orientation.quadraticCurveTo(x(FEATHER_TOP_CURVE.c[0]), FEATHER_TOP_CURVE.c[1], x(FEATHER_TOP_CURVE.p[0]), FEATHER_TOP_CURVE.p[1])
  orientation.quadraticCurveTo(x(0.92 * FEATHER_WIDTH), 0.86 * SAIL_HEIGHT, x(FEATHER_WIDTH), 0.68 * SAIL_HEIGHT) // shoulder
  orientation.quadraticCurveTo(x(0.94 * FEATHER_WIDTH), 0.3 * SAIL_HEIGHT, x(0.72 * FEATHER_WIDTH), 0.05 * SAIL_HEIGHT) // trailing
  orientation.quadraticCurveTo(x(0.3 * FEATHER_WIDTH), -0.02 * SAIL_HEIGHT, x(0), 0.04 * SAIL_HEIGHT) // bottom swoosh
  orientation.closePath()
  return orientation
}

function featherPole(orientation: 1 | -1): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>()
  path.add(new THREE.LineCurve3(v3(0, 0), v3(0, SAIL_GROUND_CLEARANCE + SAIL_HEIGHT)))
  path.add(
    new THREE.QuadraticBezierCurve3(
      v3(0, SAIL_GROUND_CLEARANCE + SAIL_HEIGHT),
      v3(orientation * FEATHER_TOP_CURVE.c[0], SAIL_GROUND_CLEARANCE + FEATHER_TOP_CURVE.c[1]),
      v3(orientation * FEATHER_TOP_CURVE.p[0], SAIL_GROUND_CLEARANCE + FEATHER_TOP_CURVE.p[1]),
    ),
  )
  return path
}

/* --------------------------------------------------------------- teardrop
   Shark-fin drop: the pole arcs from the leading edge over the dome and down
   the trailing edge; the fabric fills the arc and tapers to a bottom point.
   The pole reuses the sail's dome curves exactly. */

const TEARDROP_WIDTH = 0.95
const TEARDROP_LEADING_EDGE_HEIGHT = 0.68 * SAIL_HEIGHT // where the leading edge ends and the dome starts
const TEARDROP_UPPER_CURVE = { c: [0.03 * TEARDROP_WIDTH, 1.03 * SAIL_HEIGHT], p: [0.52 * TEARDROP_WIDTH, 0.97 * SAIL_HEIGHT] }
const TEARDROP_LOWER_CURVE = { c: [1.04 * TEARDROP_WIDTH, 0.85 * SAIL_HEIGHT], p: [0.98 * TEARDROP_WIDTH, 0.48 * SAIL_HEIGHT] }

function teardropShape(x: (u: number) => number): THREE.Shape {
  const orientation = new THREE.Shape()
  orientation.moveTo(x(0), 0.02 * SAIL_HEIGHT)
  orientation.lineTo(x(0), TEARDROP_LEADING_EDGE_HEIGHT) // leading edge — straight
  orientation.quadraticCurveTo(
    x(TEARDROP_UPPER_CURVE.c[0]),
    TEARDROP_UPPER_CURVE.c[1],
    x(TEARDROP_UPPER_CURVE.p[0]),
    TEARDROP_UPPER_CURVE.p[1],
  )
  orientation.quadraticCurveTo(
    x(TEARDROP_LOWER_CURVE.c[0]),
    TEARDROP_LOWER_CURVE.c[1],
    x(TEARDROP_LOWER_CURVE.p[0]),
    TEARDROP_LOWER_CURVE.p[1],
  )
  orientation.quadraticCurveTo(x(0.78 * TEARDROP_WIDTH), 0.08 * SAIL_HEIGHT, x(0.14 * TEARDROP_WIDTH), 0) // taper to tip
  orientation.quadraticCurveTo(x(0.03 * TEARDROP_WIDTH), 0, x(0), 0.02 * SAIL_HEIGHT)
  orientation.closePath()
  return orientation
}

function teardropPole(orientation: 1 | -1): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>()
  path.add(new THREE.LineCurve3(v3(0, 0), v3(0, SAIL_GROUND_CLEARANCE + TEARDROP_LEADING_EDGE_HEIGHT)))
  path.add(
    new THREE.QuadraticBezierCurve3(
      v3(0, SAIL_GROUND_CLEARANCE + TEARDROP_LEADING_EDGE_HEIGHT),
      v3(orientation * TEARDROP_UPPER_CURVE.c[0], SAIL_GROUND_CLEARANCE + TEARDROP_UPPER_CURVE.c[1]),
      v3(orientation * TEARDROP_UPPER_CURVE.p[0], SAIL_GROUND_CLEARANCE + TEARDROP_UPPER_CURVE.p[1]),
    ),
  )
  path.add(
    new THREE.QuadraticBezierCurve3(
      v3(orientation * TEARDROP_UPPER_CURVE.p[0], SAIL_GROUND_CLEARANCE + TEARDROP_UPPER_CURVE.p[1]),
      v3(orientation * TEARDROP_LOWER_CURVE.c[0], SAIL_GROUND_CLEARANCE + TEARDROP_LOWER_CURVE.c[1]),
      v3(orientation * TEARDROP_LOWER_CURVE.p[0], SAIL_GROUND_CLEARANCE + TEARDROP_LOWER_CURVE.p[1]),
    ),
  )
  return path
}

/* -------------------------------------------------------------- rectangle */

const RECTANGLE_WIDTH = 0.78

function rectangleShape(x: (u: number) => number): THREE.Shape {
  const orientation = new THREE.Shape()
  orientation.moveTo(x(0), 0)
  orientation.lineTo(x(0), SAIL_HEIGHT)
  orientation.lineTo(x(RECTANGLE_WIDTH), SAIL_HEIGHT)
  orientation.lineTo(x(RECTANGLE_WIDTH), 0)
  orientation.closePath()
  return orientation
}

function rectanglePole(): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>()
  path.add(new THREE.LineCurve3(v3(0, 0), v3(0, SAIL_GROUND_CLEARANCE + SAIL_HEIGHT + 0.06)))
  return path
}

/* ------------------------------------------------------------------ table */

const SHAPES: Record<
  FlagShape,
  {
    w: number
    logoPos: [number, number]
    shape: (x: (u: number) => number) => THREE.Shape
    pole: (orientation: 1 | -1) => THREE.CurvePath<THREE.Vector3>
    topArm?: boolean
  }
> = {
  feather: {
    w: FEATHER_WIDTH,
    logoPos: [0.24, SAIL_GROUND_CLEARANCE + 0.84 * SAIL_HEIGHT],
    shape: featherShape,
    pole: featherPole,
  },
  teardrop: {
    w: TEARDROP_WIDTH,
    logoPos: [0.45, SAIL_GROUND_CLEARANCE + 0.78 * SAIL_HEIGHT],
    shape: teardropShape,
    pole: teardropPole,
  },
  rectangle: {
    w: RECTANGLE_WIDTH,
    logoPos: [RECTANGLE_WIDTH / 2, SAIL_GROUND_CLEARANCE + 0.9 * SAIL_HEIGHT],
    shape: rectangleShape,
    pole: rectanglePole,
    topArm: true,
  },
}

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
  const orientation: 1 | -1 = mirror ? -1 : 1
  const shapeDefinition = SHAPES[shape]
  const scale = FLAG_SIZES[size].h / BASE_FLAG_HEIGHT

  // Scan the silhouette into evenly spaced rows: unlike ShapeGeometry this
  // has interior vertices, so wind bends the whole sail, not just its outline.
  const fabricGeometry = useMemo(() => {
    const outline = shapeDefinition.shape((u) => u).getPoints(100)
    const ys = outline.map((p) => p.y)
    const bottom = Math.min(...ys)
    const top = Math.max(...ys)
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const anchors: number[] = []
    const columns = 20
    const rows = 80
    for (let row = 0; row <= rows; row++) {
      const y = bottom + (top - bottom) * (0.00001 + (row / rows) * 0.99998)
      const hits: number[] = []
      for (let j = 0; j < outline.length - 1; j++) {
        const a = outline[j]
        const b = outline[j + 1]
        if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
          hits.push(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y))
        }
      }
      const left = hits.length ? Math.min(...hits) : 0
      const right = hits.length ? Math.max(...hits) : 0
      for (let col = 0; col <= columns; col++) {
        const x = THREE.MathUtils.lerp(left, right, col / columns)
        positions.push(orientation * x, y, 0)
        // Pin the teardrop to its curved trailing pole as well as its mast.
        const curvedPole = shapeDefinition === SHAPES.teardrop ? THREE.MathUtils.smoothstep(y, SAIL_HEIGHT * 0.4, SAIL_HEIGHT * 0.55) : 0
        anchors.push(1 - curvedPole * (1 - Math.sin((Math.PI * col) / columns)))
        uvs.push(x / shapeDefinition.w, (y - bottom) / (top - bottom))
        if (row < rows && col < columns) {
          const i = row * (columns + 1) + col
          if (orientation > 0) {
            indices.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1)
          } else {
            indices.push(i, i + columns + 1, i + 1, i + 1, i + columns + 1, i + columns + 2)
          }
        }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setAttribute('windAnchor', new THREE.Float32BufferAttribute(anchors, 1))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    geometry.boundingSphere!.radius += 0.15
    return geometry
  }, [shapeDefinition, orientation])

  const poleGeometry = useMemo(
    () => new THREE.TubeGeometry(shapeDefinition.pole(orientation), 64, POLE_RADIUS, 8, false),
    [shapeDefinition, orientation],
  )

  const front = usePrintTexture('front', shapeDefinition.w / SAIL_HEIGHT, { vertical: true, mirror })
  const back = usePrintTexture('back', shapeDefinition.w / SAIL_HEIGHT, { vertical: true, mirror: !mirror })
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
      objectNormal = normalize(vec3(-dx, -dy, 1.0));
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
  useDispose(poleGeometry)
  useDispose(shadowMaterial)

  return (
    <group position={position} scale={scale}>
      {[0, Math.PI / 2].map((angle) => (
        <mesh key={angle} position={[0, 0.015, 0]} rotation={[0, angle, 0]} castShadow>
          <boxGeometry args={[0.6, 0.03, 0.055]} />
          <meshStandardMaterial color="#30363b" metalness={0.7} roughness={0.38} />
        </mesh>
      ))}
      {/* Black ground bracket / clamp */}
      <mesh position={[0, 0.28, 0]}>
        <boxGeometry args={[0.05, 0.56, 0.05]} />
        <meshStandardMaterial color={POLE_COLOR} roughness={0.6} metalness={0.3} />
      </mesh>
      {[0.16, 0.34].map((y) => (
        <mesh key={y} position={[orientation * 0.045, y, 0]}>
          <boxGeometry args={[0.12, 0.05, 0.07]} />
          <meshStandardMaterial color={POLE_COLOR} roughness={0.6} metalness={0.3} />
        </mesh>
      ))}

      {/* Pole — follows the sail's own edge curves */}
      <mesh geometry={poleGeometry} castShadow>
        <meshStandardMaterial color={POLE_COLOR} roughness={0.5} metalness={0.2} />
      </mesh>

      {/* Rectangle flags hang from a horizontal top arm */}
      {shapeDefinition.topArm && (
        <mesh position={[(orientation * shapeDefinition.w) / 2, SAIL_GROUND_CLEARANCE + SAIL_HEIGHT + 0.03, 0]}>
          <boxGeometry args={[shapeDefinition.w + 0.05, 0.026, 0.026]} />
          <meshStandardMaterial color={POLE_COLOR} roughness={0.5} metalness={0.2} />
        </mesh>
      )}

      {[front, back].map((texture, index) => (
        <mesh
          key={index}
          geometry={fabricGeometry}
          position={[0, SAIL_GROUND_CLEARANCE, 0.008]}
          castShadow={index === 0}
          receiveShadow
          customDepthMaterial={shadowMaterial}
        >
          <FabricMaterial
            key={texture?.uuid ?? 'plain'}
            side={index === 0 ? THREE.FrontSide : THREE.BackSide}
            color="white"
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
