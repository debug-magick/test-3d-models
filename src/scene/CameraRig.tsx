import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { FaceFocus } from './faces'
import type { Framing } from './layout'

export type { Framing } from './layout'

const OVERVIEW_FOV_DEGREES = 38
const MAX_FOCUS_FOV_DEGREES = 115
const ROTATION_RESUME_DELAY_MS = 1800
const MAX_FRAME_DELTA_SECONDS = 0.05
const CAMERA_DAMPING = 8
const ORBIT_DAMPING = 10
const ROTATION_DAMPING = 3

function getCameraFitDistance(
  bounds: Pick<Framing, 'width' | 'height' | 'depth'>,
  viewport: { width: number; height: number },
  fovDegrees: number,
  zoom: number,
) {
  const overlayHeight = viewport.width < 600 ? 140 : 250
  const availableHeight = Math.max(100, viewport.height - overlayHeight)
  const halfWidth = Math.hypot(bounds.width, bounds.depth * 0.5) / 2
  const halfHeight = bounds.height / 2 + bounds.depth * 0.12
  const verticalHalfFov = THREE.MathUtils.degToRad(fovDegrees / 2)
  const horizontalHalfFov = Math.atan((Math.tan(verticalHalfFov) * viewport.width) / viewport.height)
  const horizontalFit = halfWidth / Math.tan(horizontalHalfFov)
  const verticalFit = halfHeight / ((Math.tan(verticalHalfFov) * availableHeight) / viewport.height)
  return (Math.max(horizontalFit, verticalFit) * 1.13 + bounds.depth * 0.3) / zoom
}

function getFocusFieldOfView(overviewDistance: number, maxDistance: number) {
  const distanceRatio = Math.max(1, overviewDistance / maxDistance)
  const overviewHalfFov = THREE.MathUtils.degToRad(OVERVIEW_FOV_DEGREES / 2)
  const requiredFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(overviewHalfFov) * distanceRatio))
  return THREE.MathUtils.clamp(requiredFov, OVERVIEW_FOV_DEGREES, MAX_FOCUS_FOV_DEGREES)
}

export function CameraRig({
  framing,
  focus,
  zoom,
  rotate,
  speed,
  reset,
  modelKey,
  reducedMotion,
}: {
  framing: Framing
  zoom: number
  rotate: boolean
  speed: number
  focus: FaceFocus | null
  reset: number
  modelKey: string
  reducedMotion: boolean
}) {
  const { camera, gl, size: viewportSize, invalidate } = useThree()
  const controls = useRef<OrbitControls | null>(null)
  const interacting = useRef(false)
  const resumeRotationAt = useRef(0)
  const needsReframing = useRef(true)
  const cameraDirection = useRef(new THREE.Vector3())
  const targetPosition = useRef(new THREE.Vector3())
  const rotationSpeed = useRef(0)
  const previousModel = useRef(modelKey)
  const overviewDirection = useRef(new THREE.Vector3(0.38, 0.24, 1).normalize())
  const targetShift = useRef(new THREE.Vector3())
  const desiredDirection = useRef(new THREE.Vector3())
  const orbit = useRef(new THREE.Spherical())
  const desiredOrbit = useRef(new THREE.Spherical())

  useEffect(() => {
    const orbitControls = new OrbitControls(camera, gl.domElement)
    orbitControls.enablePan = false
    orbitControls.enableZoom = false
    orbitControls.enableDamping = true
    orbitControls.rotateSpeed = 0.6
    orbitControls.minPolarAngle = 0.001
    orbitControls.maxPolarAngle = Math.PI / 2
    const onInteractionStart = () => {
      interacting.current = true
      needsReframing.current = false
    }
    const onInteractionEnd = () => {
      interacting.current = false
      resumeRotationAt.current = performance.now() + ROTATION_RESUME_DELAY_MS
    }
    orbitControls.addEventListener('change', () => invalidate())
    orbitControls.addEventListener('start', onInteractionStart)
    orbitControls.addEventListener('end', onInteractionEnd)
    controls.current = orbitControls
    return () => {
      orbitControls.dispose()
      controls.current = null
    }
  }, [camera, gl, invalidate])

  useEffect(() => {
    needsReframing.current = true
    invalidate()
  }, [reset, modelKey, focus, invalidate])

  // Demand rendering can finish its resize frame before this hook receives
  // the new viewport. Fit once more after the updated dimensions commit.
  useEffect(() => {
    invalidate()
  }, [viewportSize.width, viewportSize.height, invalidate])

  useFrame(({ camera }, delta) => {
    const orbitControls = controls.current
    if (!orbitControls) {
      return
    }
    // A tab returning from the background must not jump through seconds of motion.
    const deltaSeconds = Math.min(delta, MAX_FRAME_DELTA_SECONDS)
    const transitionAmount = reducedMotion ? 1 : 1 - Math.exp(-deltaSeconds * CAMERA_DAMPING)
    const viewBounds = focus?.face ?? framing
    targetPosition.current.fromArray(viewBounds.target)
    if (focus) {
      desiredDirection.current.set(...focus.face.direction).normalize()
    } else {
      desiredDirection.current.copy(overviewDirection.current)
    }
    const perspectiveCamera = camera as THREE.PerspectiveCamera
    const getFitDistance = (fov: number) => getCameraFitDistance(viewBounds, viewportSize, fov, zoom)
    // An inside wall must be viewed from within the tent, ahead of the opposite
    // wall. Widen the lens when needed to keep the full printable area in view.
    const maxDistance = focus?.face.maxDistance ?? Infinity
    const desiredFov = getFocusFieldOfView(getFitDistance(OVERVIEW_FOV_DEGREES), maxDistance)
    perspectiveCamera.fov = THREE.MathUtils.lerp(perspectiveCamera.fov, desiredFov, transitionAmount)
    perspectiveCamera.updateProjectionMatrix()
    const targetDistance = Math.min(getFitDistance(perspectiveCamera.fov), maxDistance)
    const hasProductChanged = previousModel.current !== modelKey
    if (hasProductChanged) {
      // Product swaps occur behind the short stage fade. Start at a correctly
      // framed position, including when crossing from a tent to a 14 cm pen.
      orbitControls.target.copy(targetPosition.current)
      camera.position.copy(targetPosition.current).addScaledVector(desiredDirection.current, targetDistance * 1.06)
      previousModel.current = modelKey
    }
    targetShift.current.copy(targetPosition.current).sub(orbitControls.target).multiplyScalar(transitionAmount)
    orbitControls.target.add(targetShift.current)
    camera.position.add(targetShift.current)
    cameraDirection.current.copy(camera.position).sub(orbitControls.target)
    const currentDistance = cameraDirection.current.length()
    cameraDirection.current.normalize()
    if (needsReframing.current && !interacting.current) {
      // Spherical interpolation handles a 180° front/back turn without passing
      // through the model or stalling between opposite direction vectors.
      orbit.current.setFromVector3(cameraDirection.current)
      desiredOrbit.current.setFromVector3(desiredDirection.current)
      const angle = desiredOrbit.current.theta - orbit.current.theta
      orbit.current.theta += Math.atan2(Math.sin(angle), Math.cos(angle)) * transitionAmount
      orbit.current.phi = THREE.MathUtils.lerp(orbit.current.phi, Math.max(0.001, desiredOrbit.current.phi), transitionAmount)
      orbit.current.radius = 1
      cameraDirection.current.setFromSpherical(orbit.current)
      if (cameraDirection.current.distanceTo(desiredDirection.current) < 0.0001) {
        needsReframing.current = false
      }
    }
    const easedDistance = Math.exp(
      THREE.MathUtils.lerp(Math.log(Math.max(0.001, currentDistance)), Math.log(targetDistance), transitionAmount),
    )
    camera.position.copy(orbitControls.target).addScaledVector(cameraDirection.current, easedDistance)
    const rotationEnabled = rotate && !reducedMotion
    const canAutoRotate = rotationEnabled && !interacting.current && performance.now() > resumeRotationAt.current && !needsReframing.current
    const targetRotationSpeed = canAutoRotate ? speed : 0
    rotationSpeed.current =
      reducedMotion || needsReframing.current
        ? 0
        : THREE.MathUtils.damp(rotationSpeed.current, targetRotationSpeed, ROTATION_DAMPING, deltaSeconds)
    orbitControls.autoRotate = rotationSpeed.current > 0.001
    orbitControls.autoRotateSpeed = rotationSpeed.current
    orbitControls.dampingFactor = 1 - Math.exp(-deltaSeconds * ORBIT_DAMPING)
    orbitControls.update(deltaSeconds)
    const isFieldOfViewChanging = Math.abs(perspectiveCamera.fov - desiredFov) > 0.001
    const isDistanceChanging = Math.abs(currentDistance - targetDistance) > targetDistance * 0.0001
    const isTargetMoving = targetShift.current.lengthSq() > 0.00000001
    if (rotationEnabled || interacting.current || needsReframing.current || isFieldOfViewChanging || isDistanceChanging || isTargetMoving) {
      invalidate()
    }
  })
  return null
}
