import type { ProductConfiguration } from '../products'
import { ArtworkScope } from './artwork'
import { Canopy } from './Canopy'
import { CompositeScene } from './CompositeScene'
import { ConstructibleTent } from './ConstructibleTent'
import { EventDisplay } from './EventDisplay'
import { Flag } from './Flag'
import { Pen } from './Pen'
import { PremiumKit } from './PremiumKit'
import { TableCover } from './TableCover'
import { YardSign } from './YardSign'

type ProductModelProps = { configuration: ProductConfiguration; logo: HTMLImageElement | null }

export function ProductModel({ configuration, logo }: ProductModelProps) {
  const { model, tentSize, walls, flagShape, flagSize, yardSize, yardDoubleSided } = configuration

  switch (model) {
    case 'builder':
      return <ConstructibleTent configuration={configuration.builder} logo={logo} />
    case 'scene':
      return <CompositeScene scene={configuration.scene} logo={logo} />
    case 'kit':
      return <EventDisplay logo={logo} tentSize={tentSize} walls={walls} />
    case 'premium':
      return <PremiumKit logo={logo} walls={walls} />
    case 'canopy':
      return (
        <ArtworkScope value="canopy.canopy">
          <Canopy logo={logo} size={tentSize} walls={walls} />
        </ArtworkScope>
      )
    case 'flag':
      return (
        <ArtworkScope value="flag.flag">
          <Flag position={[0, 0, 0]} shape={flagShape} size={flagSize} />
        </ArtworkScope>
      )
    case 'table':
      return (
        <ArtworkScope value="table.table">
          <TableCover />
        </ArtworkScope>
      )
    case 'yard':
      return (
        <ArtworkScope value="yard.yard">
          <YardSign logo={logo} size={yardSize} doubleSided={yardDoubleSided} />
        </ArtworkScope>
      )
    case 'pen':
      return (
        <ArtworkScope value="pen.pen">
          <Pen />
        </ArtworkScope>
      )
  }
}
