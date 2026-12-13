import * as THREE from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { clothGrid, Details, type Point } from './details.ts'

export const BANNER_WIDTH = 0.85
export const BANNER_HEIGHT = 2
const SLOT = 0.1
const TOP = SLOT + BANNER_HEIGHT

export function bannerCloth() {
  return clothGrid(32, 48, (u, v) => {
    const edge = Math.min(u, 1 - u)
    const curl = 0.018 * Math.exp(-edge * 23)
    const ripple = 0.003 * Math.sin(17 * u + 6 * v)
    const bow = Math.sin(Math.PI * v) * (0.012 + ripple - curl)
    const shade = 0.82 + 0.18 * THREE.MathUtils.smoothstep(edge, 0, 0.025)
    return { point: [(u - 0.5) * BANNER_WIDTH, SLOT + v * BANNER_HEIGHT, bow], shade }
  })
}

// Extrude the curved roll housing across the print. The two lips leave a
// recessed channel for the sheet and the rubber wiper below its bottom edge.
function cassette(length: number, x: number, cap: boolean) {
  const section = new THREE.Shape()
  section.moveTo(-0.09, 0.023)
  section.quadraticCurveTo(-0.102, 0.023, -0.102, 0.037)
  section.bezierCurveTo(-0.102, 0.072, -0.05, 0.108, -0.006, 0.108)
  if (!cap) {
    section.lineTo(-0.006, 0.095)
    section.lineTo(0.006, 0.095)
  }
  section.lineTo(0.006, 0.108)
  section.bezierCurveTo(0.056, 0.108, 0.099, 0.074, 0.099, 0.04)
  section.quadraticCurveTo(0.099, 0.023, 0.087, 0.023)
  section.closePath()
  const geometry = new THREE.ExtrudeGeometry(section, {
    depth: length - 0.002, curveSegments: 8, bevelSegments: 1, bevelSize: 0.001, bevelThickness: 0.001,
  })
  // Smooth the brushed aluminum across the arch and keep the slot and end faces crisp.
  return toCreasedNormals(geometry, Math.PI / 6).rotateY(Math.PI / 2).translate(x - length / 2 + 0.001, 0, 0)
}

export function bannerStand() {
  const parts = new Details()
  const end = BANNER_WIDTH / 2 + 0.028
  parts.add('aluminum', cassette(end * 2, 0, false))
  parts.box('rubber', [2 * end, 0.005, 0.012], [0, SLOT - 0.002, 0])
  parts.box('steel', [2 * end, 0.004, 0.005], [0, 0.039, 0.101], 0.001)
  for (const sign of [-1, 1]) {
    parts.add('graphite', cassette(0.015, sign * (end + 0.0075), true))
    for (const z of [-0.059, 0.059]) {
      parts.rod('steel', [sign * (end + 0.014), 0.049, z], [sign * (end + 0.016), 0.049, z], 0.005, 6)
    }
    parts.rod('rubber', [sign * (end + 0.014), 0.066, 0], [sign * (end + 0.017), 0.066, 0], 0.014)

    const x = sign * 0.282
    parts.rod('graphite', [x, 0.017, 0], [x, 0.028, 0], 0.034)
    parts.box('aluminum', [0.052, 0.014, 0.415], [x, 0.013, 0], 0.006)
    for (const foot of [-1, 1]) {
      parts.box('rubber', [0.053, 0.019, 0.028], [x, 0.0095, foot * 0.201], 0.004)
      parts.rod('steel', [x, 0.019, foot * 0.171], [x, 0.021, foot * 0.171], 0.005)
    }
  }

  // The three pole sections slot into the back of the cassette and clip
  // beneath the top rail. Leave a gap behind the print for its natural curl.
  const rear = (y: number): Point => [0, y, -0.067]
  parts.rod('graphite', rear(0.061), rear(0.115), 0.024)
  const section = BANNER_HEIGHT / 3
  for (let i = 0; i < 3; i++) {
    const y = SLOT + i * section
    parts.rod('aluminum', rear(y), rear(y + section), 0.011)
    parts.rod('steel', rear(y), rear(y + 0.042), 0.013)
    parts.rod('rubber', rear(y + 0.037), rear(y + 0.045), 0.014)
  }
  parts.box('graphite', [0.036, 0.048, 0.032], rear(TOP - 0.016), 0.006)
  parts.box('graphite', [0.045, 0.019, 0.066], [0, TOP, -0.036], 0.005)
  parts.box('aluminum', [BANNER_WIDTH + 0.01, 0.029, 0.026], [0, TOP, 0], 0.006)
  parts.rod('steel', [-0.43, TOP - 0.007, 0.013], [0.43, TOP - 0.007, 0.013], 0.002, 8)
  for (const sign of [-1, 1]) {
    parts.box('graphite', [0.012, 0.031, 0.028], [sign * 0.435, TOP, 0], 0.003)
  }
  return parts.build('Roll-up cassette, mast and snap rail')
}
