import * as THREE from 'three'
import { Details, type Point } from './details.ts'
import type { CanopyProfile } from './canopyOptions.ts'

export const LEG_INSET = 0.055
const TOP_JOINT = 0.053
const SLIDER = 0.425

function addLeg(parts: Details, x: number, z: number, eave: number) {
  // Put the latch on the inward flat so that a back wall can pass behind it.
  const inward = -Math.sign(z)
  const foot = new THREE.Shape()
  const corners = [
    [-0.052, -0.035], [-0.035, -0.052], [0.035, -0.052], [0.052, -0.035],
    [0.052, 0.035], [0.035, 0.052], [-0.035, 0.052], [-0.052, 0.035],
  ]
  foot.setFromPoints(corners.map(([u, v]) => new THREE.Vector2(u, v)))
  for (const sign of [-1, 1]) {
    const hole = new THREE.Path()
    hole.absarc(0.032 * sign, 0.032 * sign, 0.007, 0, Math.PI * 2)
    foot.holes.push(hole)
  }
  const plate = new THREE.ExtrudeGeometry(foot, { depth: 0.007, bevelEnabled: false, curveSegments: 6 })
  parts.add('steel', plate.rotateX(-Math.PI / 2).translate(x, 0, z))
  parts.rod('graphite', [x, 0.007, z], [x, 0.044, z], 0.034, 6, 0.024)
  parts.rod('aluminum', [x, 0.04, z], [x, 1.07, z], 0.018, 6)
  parts.rod('aluminum', [x, 1.07, z], [x, eave - 0.02, z], 0.023, 6)
  for (const y of [0.77, 0.85, 0.93, 1.01]) {
    parts.rod('rubber', [x, y, z + inward * 0.016], [x, y, z + inward * 0.0185], 0.0045)
  }
  for (const y of [1.07, eave - SLIDER, eave - TOP_JOINT]) {
    parts.rod('graphite', [x, y - 0.035, z], [x, y + 0.035, z], 0.032, 6)
    parts.rod('rubber', [x, y - 0.034, z], [x, y - 0.025, z], 0.033, 6)
    parts.box('graphite', [0.04, 0.055, 0.024], [x, y, z + inward * 0.032], 0.004)
    parts.rod('aluminum', [x - 0.022, y + 0.013, z + inward * 0.035], [x + 0.022, y + 0.013, z + inward * 0.035], 0.005)
    if (y < eave - TOP_JOINT) {
      parts.box('lime', [0.022, 0.032, 0.012], [x, y - 0.006, z + inward * 0.045], 0.004)
    }
  }
}

/** Parallel planes for the two scissor links, joined at their crossings and ends. */
function addTruss(parts: Details, width: number, depth: number, eave: number, yaw: number) {
  const horizontal = Math.cos(yaw)
  const vertical = Math.sin(yaw)
  const point = (x: number, drop: number, inset: number): Point => [
    horizontal * x + vertical * (depth / 2 - inset), eave - drop, -vertical * x + horizontal * (depth / 2 - inset),
  ]
  const bays = 2 * Math.round(width / 1.52)
  const span = (width - 2 * LEG_INSET) / bays
  const hinge = (x: number, drop: number) => {
    parts.rod('graphite', point(x, drop, 0.047), point(x, drop, 0.094), 0.021)
    parts.rod('steel', point(x, drop, 0.044), point(x, drop, 0.097), 0.009, 6)
  }
  for (let i = 0; i <= bays; i++) {
    const left = -width / 2 + LEG_INSET + i * span
    hinge(left, TOP_JOINT)
    hinge(left, SLIDER)
    if (i === bays) break
    const right = left + span
    parts.beam('aluminum', point(left, TOP_JOINT, 0.06), point(right, SLIDER, 0.06), 0.023, 0.013)
    parts.beam('aluminum', point(left, SLIDER, 0.082), point(right, TOP_JOINT, 0.082), 0.023, 0.013)
    hinge(left + span / 2, (TOP_JOINT + SLIDER) / 2)
  }
}

export function canopyFrame(width: number, depth: number, profile: CanopyProfile, centerLegs: boolean) {
  const parts = new Details()
  const { eave, rise } = profile
  const legX = width / 2 - LEG_INSET
  const legZ = depth / 2 - LEG_INSET
  const ridge = (width - depth) / 2
  const peak = eave + rise
  for (const sign of [-1, 1]) {
    for (const x of centerLegs ? [-legX, 0, legX] : [-legX, legX]) addLeg(parts, x, sign * legZ, eave)
    addTruss(parts, depth, width, eave, sign * Math.PI / 2)
    addTruss(parts, width, depth, eave, sign < 0 ? Math.PI : 0)
    for (const end of [-1, 1]) {
      const start: Point = [sign * legX, eave - TOP_JOINT, end * legZ]
      const high: Point = [sign * ridge, peak - 0.044, 0]
      parts.rod('aluminum', start, high, 0.015, 8)
      parts.rod('binding', [sign * width / 2, eave, end * depth / 2], [sign * ridge, peak, 0], 0.009, 8)
      parts.rod('binding', [sign * width / 2, eave, end * depth / 2], [sign * width / 2, eave - profile.valance, end * depth / 2], 0.009, 8)
    }
  }
  if (ridge > 0) {
    parts.rod('aluminum', [-ridge, peak - 0.05, 0], [ridge, peak - 0.05, 0], 0.015)
    parts.rod('binding', [-ridge, peak, 0], [ridge, peak, 0], 0.009)
  }
  // The lifting hubs and transverse scissors are visible from below the valances.
  for (const x of ridge > 0 ? [-ridge, ridge] : [0]) {
    parts.rod('aluminum', [x, eave - 0.17, 0], [x, peak - 0.04, 0], 0.017)
    parts.rod('graphite', [x, peak - 0.092, 0], [x, peak - 0.037, 0], 0.047, 12, 0.03)
    parts.rod('graphite', [x, eave - 0.2, 0], [x, eave - 0.11, 0], 0.045)
    for (const sign of [-1, 1]) {
      const anchor = sign * (legZ - 0.02)
      parts.beam('steel', [x, eave - TOP_JOINT, anchor], [x, eave - 0.17, 0], 0.018, 0.018)
      parts.beam('aluminum', [x, eave - SLIDER, anchor], [x, peak - 0.18, 0], 0.018, 0.018)
    }
  }
  return parts.build('Folding canopy frame')
}

export function wallFittings(width: number, height: number, half: boolean) {
  const parts = new Details()
  const span = width / 2 - 0.02
  if (half) {
    parts.rod('aluminum', [-span, height, -0.001], [span, height, -0.001], 0.014)
    parts.rod('graphite', [-0.035, height, -0.001], [0.035, height, -0.001], 0.017)
  }
  for (const sign of [-1, 1]) {
    const x = sign * span
    if (half) parts.box('graphite', [0.068, 0.045, 0.059], [x, height, -0.02], 0.005)
    for (const fraction of half ? [0.09, 0.48, 0.9] : [0.04, 0.3, 0.58, 0.84]) {
      const y = height * fraction
      parts.box('binding', [0.061, 0.043, 0.056], [x, y, -0.018], 0.005)
      parts.box('rubber', [0.036, 0.033, 0.007], [x, y, -0.048], 0.002)
    }
  }
  return parts.build('Wall straps and rail')
}
