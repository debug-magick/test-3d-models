import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { ContactShadows, PerformanceMonitor } from '@react-three/drei'
import { ACESFilmicToneMapping, PCFShadowMap } from 'three'
import { PRODUCTS, ROTATION_SPEEDS, getProductDimension, isKit, type ProductConfiguration, type RotationSpeed } from '../products'
import type { usePreviewZoom } from '../hooks/usePreviewZoom'
import { ArtworkContext, FocusedObject, type Artworks } from '../scene/artwork'
import { CameraRig } from '../scene/CameraRig'
import { isHandheldScene, sceneHasFlag } from '../scene/composition'
import type { FaceFocus } from '../scene/faces'
import { GrassGround, WorldGround, type EnvironmentMode } from '../scene/Ground'
import { Lighting } from '../scene/Lighting'
import { getProductFraming, getGrassRadius, getGrassClearance } from '../scene/layout'
import { ProductModel } from '../scene/ProductModel'
import { ScalePerson } from '../scene/ScalePerson'
import { getScaleReferenceLayout, PERSON_HEIGHT } from '../scene/scaleReference'
import { Wind } from '../scene/Wind'
import { Icon } from './Icon'
import { PreviewBoundary } from './PreviewBoundary'
import { PreviewToolbar } from './PreviewToolbar'

type PreviewStageProps = {
  configuration: ProductConfiguration
  isTransitioning: boolean
  artworks: Artworks
  logo: HTMLImageElement | null
  focus: FaceFocus | null
  focusedObject: string | null
  reducedMotion: boolean
  autoRotate: boolean
  rotationSpeed: RotationSpeed
  breeze: boolean
  showPerson: boolean
  environment: EnvironmentMode
  reset: number
  zoomControls: ReturnType<typeof usePreviewZoom>
  onToggleRotation: () => void
  onRotationSpeedChange: (speed: RotationSpeed) => void
  onBreezeChange: (enabled: boolean) => void
  onTogglePerson: () => void
  onEnvironmentChange: (environment: EnvironmentMode) => void
  onReset: () => void
}

export function PreviewStage({
  configuration,
  isTransitioning,
  artworks,
  logo,
  focus,
  focusedObject,
  reducedMotion,
  autoRotate,
  rotationSpeed,
  breeze,
  showPerson,
  environment,
  reset,
  zoomControls,
  onToggleRotation,
  onRotationSpeedChange,
  onBreezeChange,
  onTogglePerson,
  onEnvironmentChange,
  onReset,
}: PreviewStageProps) {
  const { viewport: viewportRef, zoom, setZoom, onTouchStart, onTouchMove, onTouchEnd } = zoomControls
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, 1.5))
  const productFraming = useMemo(() => getProductFraming(configuration), [configuration])
  const reference = useMemo(() => getScaleReferenceLayout(productFraming), [productFraming])
  const framing = showPerson ? reference.framing : productFraming
  const grassClearance = useMemo(() => {
    const clearance = getGrassClearance(configuration)
    return showPerson ? [...(clearance ?? []), reference.clearance] : clearance
  }, [configuration, showPerson, reference])
  const description = PRODUCTS[configuration.model]
  const isScene = configuration.model === 'scene'
  const small = !showPerson && (configuration.model === 'pen' || (isScene && isHandheldScene(configuration.scene)))
  const hasFlag = configuration.model === 'flag' || (
    isKit(configuration.model) &&
    (configuration.model !== 'builder' || configuration.builder.flags > 0) &&
    (!isScene || sceneHasFlag(configuration.scene)) &&
    (!focusedObject || focusedObject.includes('.flag-'))
  )
  const groundRadius = Math.max(getGrassRadius(configuration), showPerson ? Math.hypot(reference.position[0], reference.position[2]) + 0.6 : 0)
  const dimension = getProductDimension(configuration)
  const { model, tentSize, walls, flagSize, flagShape, yardSize } = configuration
  const shadowKey = [
    model,
    tentSize,
    walls,
    flagSize,
    flagShape,
    yardSize,
    environment,
    focusedObject,
    showPerson,
    model === 'builder' ? JSON.stringify(configuration.builder) : '',
    isScene ? JSON.stringify(configuration.scene) : '',
  ].join('-')

  return (
    <main
      className={`stage ${environment}`}
      ref={viewportRef}
      aria-label="Interactive 3D product preview"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div className="stage-heading">
        <span className="eyebrow">
          THE {description.label.toUpperCase()} / {description.number}
        </span>
        <h2>{description.title}</h2>
        <p>{description.detail}</p>
      </div>
      <div className="environment-switch" aria-label="Environment">
        <button
          className={environment === 'studio' ? 'active' : ''}
          aria-pressed={environment === 'studio'}
          onClick={() => onEnvironmentChange('studio')}
        >
          <Icon name="studio" size={16} />
          Studio
        </button>
        <button
          className={environment === 'outdoor' ? 'active' : ''}
          aria-pressed={environment === 'outdoor'}
          onClick={() => onEnvironmentChange('outdoor')}
        >
          <Icon name="sun" size={17} />
          Outdoor
        </button>
      </div>
      <button
        className={`scale-person-toggle ${showPerson ? 'active' : ''}`}
        aria-pressed={showPerson}
        aria-label={`Person for scale: ${PERSON_HEIGHT} m`}
        title={`${showPerson ? 'Hide' : 'Show'} a ${PERSON_HEIGHT} m (5 ft 9 in) person beside the product`}
        onClick={onTogglePerson}
      >
        <Icon name="person" size={17} />
        <span>Person · {PERSON_HEIGHT} m</span>
      </button>
      <div className="canvas-wrap">
        <PreviewBoundary>
          <Canvas
            frameloop="demand"
            scene={{ environmentIntensity: 0.3 }}
            shadows={{ type: PCFShadowMap }}
            dpr={dpr}
            camera={{ fov: 38, position: [5, 4, 12], near: 0.002, far: 250 }}
            gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1 }}
          >
            <PerformanceMonitor onDecline={() => setDpr(1)} flipflops={2} onFallback={() => setDpr(1)} />
            <Lighting mode={environment} extent={framing.radius * 1.4} small={small} />
            <WorldGround mode={environment} small={small} />
            {environment === 'outdoor' && !small && <GrassGround radius={groundRadius} clear={grassClearance} />}
            <ArtworkContext value={artworks}>
              <FocusedObject value={focusedObject}>
                <Wind enabled={hasFlag && breeze && !reducedMotion} reducedMotion={reducedMotion}>
                  <ProductModel configuration={configuration} logo={logo} />
                </Wind>
              </FocusedObject>
            </ArtworkContext>
            {showPerson && <ScalePerson position={reference.position} />}
            <ContactShadows
              key={shadowKey}
              frames={1}
              position={[0, 0.0001, 0]}
              opacity={environment === 'studio' ? 0.3 : 0.2}
              scale={framing.radius * 3.5}
              resolution={512}
              blur={2.5}
              far={small ? 0.08 : 4}
              color="#49453e"
            />
            <CameraRig
              focus={focus}
              framing={framing}
              zoom={zoom}
              rotate={autoRotate}
              speed={ROTATION_SPEEDS[rotationSpeed]}
              reset={reset}
              modelKey={configuration.model}
              reducedMotion={reducedMotion}
            />
          </Canvas>
        </PreviewBoundary>
        <div className={`scene-veil ${isTransitioning ? 'visible' : ''}`} />
      </div>
      <div className="product-caption">
        <span className="caption-line" />
        <span>{focus ? focus.face.group : description.label}</span>
        <span className="dimension">{focus ? focus.face.label : dimension}</span>
      </div>
      <PreviewToolbar
        autoRotate={autoRotate}
        reducedMotion={reducedMotion}
        speed={rotationSpeed}
        zoom={zoom}
        onToggleRotation={onToggleRotation}
        onSpeedChange={onRotationSpeedChange}
        onZoomChange={setZoom}
        onReset={onReset}
      />
      <div className="stage-footer">
        <span>
          {reducedMotion ? 'Reduced motion enabled' : 'Drag to explore'}
          <span className="footer-dot">·</span>Scroll or pinch to zoom
        </span>
        {hasFlag && (
          <label className="breeze-control">
            <input
              type="checkbox"
              checked={breeze && !reducedMotion}
              disabled={reducedMotion}
              onChange={(event) => onBreezeChange(event.target.checked)}
            />
            Gentle breeze
          </label>
        )}
      </div>
    </main>
  )
}
