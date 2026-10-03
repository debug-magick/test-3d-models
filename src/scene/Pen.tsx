import { useMemo } from 'react'
import * as THREE from 'three'
import { useDispose } from './resources'
import { useArtwork } from './artwork'

const BARREL_COLOR = '#1b1c1e' // satin-black barrel

// Real-world dimensions in metres, bottom (nib) to top (stylus).
const BARREL_RADIUS = 0.0045 // barrel radius
const TIP_HEIGHT = 0.014 // tapered metal nib
const GRIP_HEIGHT = 0.054 // lower barrel
const RING_HEIGHT = 0.008 // chrome band at the mid junction
const BARREL_HEIGHT = 0.05 // upper barrel — carries the print
const COLLAR_HEIGHT = 0.007 // chrome collar under the stylus
export const PEN_L = TIP_HEIGHT + GRIP_HEIGHT + RING_HEIGHT + BARREL_HEIGHT + COLLAR_HEIGHT + 0.011

/**
 * Wrap the print around the upper barrel: canvas u runs around the
 * circumference, v along the pen, and the artwork is drawn rotated 90° so it
 * reads along the pen's length (like a real barrel imprint).
 */
function makeBarrelTexture(image: HTMLImageElement, circumference: number, barrelLength: number) {
  const canvasHeight = 1024 // along the pen
  const canvasWidth = Math.max(2, Math.round((canvasHeight * circumference) / barrelLength)) // around
  const canvas = document.createElement('canvas')
  canvas.width = canvasWidth
  canvas.height = canvasHeight
  const context = canvas.getContext('2d')!
  context.fillStyle = BARREL_COLOR
  context.fillRect(0, 0, canvasWidth, canvasHeight)

  context.translate(canvasWidth / 2, canvasHeight / 2)
  context.rotate(-Math.PI / 2)
  const imageWidth = image.naturalWidth
  const imageHeight = image.naturalHeight
  // Fit within 80% of the length and 55% of the circumference.
  const scale = Math.min((canvasHeight * 0.8) / imageWidth, (canvasWidth * 0.55) / imageHeight)
  context.drawImage(image, (-imageWidth * scale) / 2, (-imageHeight * scale) / 2, imageWidth * scale, imageHeight * scale)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

const chrome = { color: '#cfd4da', metalness: 1, roughness: 0.15 }
const GRIP_COLOR = '#2f5aa8' // coloured grip on the writing end (easier to read than black)
const LIME = '#bcd63e' // accent ring by the nib

// Resting pose: nib points toward the camera, the back lifts off the desk.
const RESTING_YAW = Math.PI - 0.6
const RESTING_TILT = 0.025 // raises the stylus (back) end
const GROUND_CLEARANCE = BARREL_RADIUS + 0.0009

/** A stylus ballpoint pen resting on the surface, print on the upper barrel. */
export function Pen() {
  const artwork = useArtwork('barrel')
  const texture = useMemo(() => (artwork ? makeBarrelTexture(artwork, 2 * Math.PI * BARREL_RADIUS, BARREL_HEIGHT) : null), [artwork])

  useDispose(texture)

  // Segment centres, stacking bottom-up from y=0.
  const grip = TIP_HEIGHT + GRIP_HEIGHT / 2
  const ring = TIP_HEIGHT + GRIP_HEIGHT + RING_HEIGHT / 2
  const body = TIP_HEIGHT + GRIP_HEIGHT + RING_HEIGHT + BARREL_HEIGHT / 2
  const collar = TIP_HEIGHT + GRIP_HEIGHT + RING_HEIGHT + BARREL_HEIGHT + COLLAR_HEIGHT / 2
  const stylus = collar + COLLAR_HEIGHT / 2 + 0.005

  return (
    // Built along +Y (nib→stylus); centred, tilted so the back lifts, then
    // laid on its side (clip up) and yawed so the nib faces the camera.
    <group position={[0, GROUND_CLEARANCE, 0]} rotation={[0, RESTING_YAW, 0]}>
      <group rotation={[0, 0, -Math.PI / 2 + RESTING_TILT]}>
        <group position={[0, -PEN_L / 2, 0]}>
          {/* Tapered nib — barrel radius at the top, narrowing to the tip */}
          <mesh position={[0, TIP_HEIGHT / 2, 0]} castShadow>
            <cylinderGeometry args={[BARREL_RADIUS * 0.92, 0.0006, TIP_HEIGHT, 32]} />
            <meshStandardMaterial {...chrome} roughness={0.3} />
          </mesh>
          {/* Ball point */}
          <mesh position={[0, 0.0006, 0]}>
            <sphereGeometry args={[0.00065, 12, 8]} />
            <meshStandardMaterial color="#3a3d42" metalness={0.8} roughness={0.3} />
          </mesh>

          {/* Lime accent ring at the nib */}
          <mesh position={[0, TIP_HEIGHT + 0.003, 0]}>
            <cylinderGeometry args={[BARREL_RADIUS * 1.05, BARREL_RADIUS * 1.05, 0.008, 32]} />
            <meshStandardMaterial color={LIME} roughness={0.4} />
          </mesh>

          {/* Lower barrel — coloured grip */}
          <mesh position={[0, grip, 0]} castShadow>
            <cylinderGeometry args={[BARREL_RADIUS, BARREL_RADIUS, GRIP_HEIGHT, 32]} />
            <meshStandardMaterial color={GRIP_COLOR} metalness={0.15} roughness={0.62} />
          </mesh>

          {/* Fine recessed grip rings catch highlights at close range. */}
          {Array.from({ length: 8 }, (_, i) => (
            <mesh key={i} position={[0, TIP_HEIGHT + 0.012 + i * 0.004, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[BARREL_RADIUS, 0.00012, 6, 32]} />
              <meshStandardMaterial color="#1c3868" roughness={0.72} />
            </mesh>
          ))}
          {/* Chrome mid band */}
          <mesh position={[0, ring, 0]}>
            <cylinderGeometry args={[BARREL_RADIUS * 1.03, BARREL_RADIUS * 1.03, RING_HEIGHT, 32]} />
            <meshStandardMaterial {...chrome} />
          </mesh>

          {/* Upper barrel with the wrapped print */}
          <mesh position={[0, body, 0]} castShadow>
            <cylinderGeometry args={[BARREL_RADIUS, BARREL_RADIUS, BARREL_HEIGHT, 32]} />
            <meshStandardMaterial
              key={texture ? 'textured' : 'plain'}
              color={texture ? '#ffffff' : BARREL_COLOR}
              map={texture}
              metalness={0.25}
              roughness={0.45}
            />
          </mesh>

          {/* Chrome collar */}
          <mesh position={[0, collar, 0]}>
            <cylinderGeometry args={[BARREL_RADIUS * 1.02, BARREL_RADIUS * 1.02, COLLAR_HEIGHT, 32]} />
            <meshStandardMaterial {...chrome} />
          </mesh>

          {/* Rubber stylus tip */}
          <mesh position={[0, stylus, 0]} scale={[1, 1.25, 1]} castShadow>
            <sphereGeometry args={[BARREL_RADIUS * 1.05, 24, 16]} />
            <meshStandardMaterial color="#101113" roughness={0.9} />
          </mesh>

          {/* Clip — local -X maps to world "up" once the pen lies down */}
          <mesh position={[-(BARREL_RADIUS + 0.0011), body + 0.006, 0]}>
            <boxGeometry args={[0.0014, 0.04, 0.0028]} />
            <meshStandardMaterial {...chrome} roughness={0.25} />
          </mesh>
          <mesh position={[-(BARREL_RADIUS * 0.6), body + 0.0255, 0]}>
            <boxGeometry args={[BARREL_RADIUS + 0.0016, 0.003, 0.0028]} />
            <meshStandardMaterial {...chrome} roughness={0.25} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
