import type { TentBuilderConfiguration } from '../tentBuilder'
import { ArtworkObject } from './ArtworkObject'
import { Canopy } from './Canopy'
import { BUILDER_CANOPY } from './canopyOptions'
import { Flag } from './Flag'
import { getTentBuilderLayout } from './layout'
import { RollUpBanner } from './RollUpBanner'
import { TableCover } from './TableCover'

/** A modular display built from the same printable parts as the fixed kits. */
export function ConstructibleTent({ configuration, logo }: { configuration: TentBuilderConfiguration; logo: HTMLImageElement | null }) {
  const layout = getTentBuilderLayout(configuration)
  return (
    <group name="constructible-tent">
      <ArtworkObject id="builder.canopy">
        <Canopy
          logo={logo}
          size={configuration.size}
          wallPanels={configuration.walls}
          profile={BUILDER_CANOPY}
          centerLegs={configuration.size === '10x20'}
          roofBranding
        />
      </ArtworkObject>
      {layout.flags.map((flag) => (
        <ArtworkObject key={flag.id} id={`builder.${flag.id}`}>
          <Flag position={flag.position} side={flag.side} size={configuration.flagSize} shape={configuration.flagShape} />
        </ArtworkObject>
      ))}
      {layout.tables.map((table) => (
        <ArtworkObject key={table.id} id={`builder.${table.id}`}>
          <group position={table.position}>
            <TableCover size={configuration.tableSize} />
          </group>
        </ArtworkObject>
      ))}
      {layout.banners.map((banner) => (
        <ArtworkObject key={banner.id} id={`builder.${banner.id}`}>
          <RollUpBanner position={banner.position} />
        </ArtworkObject>
      ))}
    </group>
  )
}
