import type { ReactNode } from 'react'
import {
  PRODUCTS,
  PRODUCT_OPTIONS,
  TENT_SIZE_OPTIONS,
  WALL_OPTIONS,
  FLAG_SHAPE_OPTIONS,
  FLAG_SIZE_OPTIONS,
  YARD_SIGN_SIZE_OPTIONS,
  PRINT_SIDE_OPTIONS,
  type ProductConfiguration,
} from '../products'
import { Choices } from './Choices'
import { Icon } from './Icon'
import { SceneComposerControls } from './SceneComposerControls'
import { TentBuilderControls } from './TentBuilderControls'

type ProductPanelProps = {
  configuration: ProductConfiguration
  onChange: (changes: Partial<ProductConfiguration>) => void
  children: ReactNode
}

export function ProductPanel({ configuration, onChange, children }: ProductPanelProps) {
  const { model, tentSize, walls, flagShape, flagSize, yardSize, yardDoubleSided } = configuration
  const tent = ['kit', 'premium', 'canopy'].includes(model)
  return (
    <aside className="panel" aria-label="Product configuration">
      <div className="panel-heading">
        <span className="eyebrow">MAKE IT YOURS</span>
        <h1>Build your display</h1>
        <p>A closer look at your next big idea.</p>
      </div>
      <section className="field">
        <h2>
          <span className="step">01</span> Choose your product
        </h2>
        <Choices value={model} options={PRODUCT_OPTIONS} onChange={(model) => onChange({ model })} />
      </section>
      <section className="field">
        <h2>
          <span className="step">02</span> The details
        </h2>
        {model === 'builder' && <TentBuilderControls configuration={configuration.builder} onChange={(builder) => onChange({ builder })} />}
        {model === 'scene' && <SceneComposerControls scene={configuration.scene} onChange={(scene) => onChange({ scene })} />}
        {tent && (
          <>
            {model !== 'premium' && (
              <div className="subfield">
                <span className="field-label">Footprint</span>
                <Choices value={tentSize} options={TENT_SIZE_OPTIONS} onChange={(tentSize) => onChange({ tentSize })} columns={3} />
              </div>
            )}
            <div className="subfield">
              <span className="field-label">Wall configuration</span>
              <Choices value={walls} options={WALL_OPTIONS} onChange={(walls) => onChange({ walls })} />
            </div>
          </>
        )}
        {model === 'flag' && (
          <>
            <div className="subfield">
              <span className="field-label">Shape</span>
              <Choices value={flagShape} options={FLAG_SHAPE_OPTIONS} onChange={(flagShape) => onChange({ flagShape })} columns={3} />
            </div>
            <div className="subfield">
              <span className="field-label">Height</span>
              <Choices value={flagSize} options={FLAG_SIZE_OPTIONS} onChange={(flagSize) => onChange({ flagSize })} columns={3} />
            </div>
          </>
        )}
        {model === 'yard' && (
          <>
            <div className="subfield">
              <span className="field-label">Sign size</span>
              <Choices value={yardSize} options={YARD_SIGN_SIZE_OPTIONS} onChange={(yardSize) => onChange({ yardSize })} />
            </div>
            <div className="subfield">
              <span className="field-label">Print sides</span>
              <Choices
                value={yardDoubleSided ? 'double' : 'single'}
                options={PRINT_SIDE_OPTIONS}
                onChange={(value) => onChange({ yardDoubleSided: value === 'double' })}
              />
            </div>
          </>
        )}
        {(model === 'table' || model === 'pen' || model === 'premium') && <p className="detail-note">{PRODUCTS[model].detail}.</p>}
      </section>
      {children}
      <div className="panel-note">
        <Icon name="check" size={16} />
        <span>Your artwork stays in this browser.</span>
      </div>
    </aside>
  )
}
