# 3D Product Studio

An interactive React / Three.js preview for event displays and promotional products. Includes a full event kit, a 10×20 ft premium kit, configurable canopy tents, three flag shapes, a fitted table cover, yard signs, and a stylus pen.

The **Tent builder** adds a modular display based on the supplied product references: 10×10, 10×15, and 10×20 ft footprints at 10 ft overall height; independently open, half, or full back/side walls; up to two flags, tables, and roll-up banners. Tables use the reference 4/6/8 ft dimensions. Flags offer feather, teardrop, or rectangle shapes at 7/10/14 ft. Open tent, Event booth, and Full display presets are starting points; each component remains configurable.

The **Scene composer** goes a step further: the stage renders whatever list of pieces it is given. Canopies, flags, table covers, roll-up banners, yard signs, and pens can be combined freely, each with its own position and turn, and arranged by hand, from a preset, or at random.

## Run locally

```sh
pnpm install
pnpm dev
```

Open the URL printed by Vite. To check and build:

```sh
pnpm lint
pnpm build
pnpm preview
```

## Using the preview

- Drag to orbit; scroll or pinch to zoom. The zoom slider and reset button control the same camera. Scrolling the configuration panel does not zoom the scene.
- Choose a product, footprint, walls, flag shape/height, or sign size and print sides.
- In **Tent builder**, expand the accessory sections to change counts, flag shape/height, and table size. The front remains open. Wider table arrangements move in front of the tent when needed to avoid intersecting the frame. Changing the construction returns to the complete display; removed pieces retain their artwork for when they are added again.
- In **Scene composer**, add pieces, pick a preset, or shuffle a random arrangement. Each piece has its own options, left/right and back/front position, and turn; new pieces take the nearest free spot. Printable faces, camera framing, and grass clearance follow the pieces wherever they stand, and each piece keeps its artwork by ID while it remains in the scene.
- Choose a **Printable face** in the artwork controls. The camera turns smoothly to face it and pauses automatic rotation. The adjacent view button returns to that face after dragging; Reset view restores the product overview.
- Upload a PNG, JPG, or WebP up to 20 MB, try the included sample artwork, or remove it to restore that face's default finish. Each face has an independent image and filename, including separate flags, banners, and tables in the kits. Artwork remains assigned when switching products or changing sizes, shapes, walls, and print sides. Hidden faces retain their artwork when enabled again.
- In a kit, selecting a face shows its item on its own so other pieces cannot obscure the print. **Show full kit** or Reset view restores the assembled display.
- Artwork is decoded locally and never uploaded. It lasts for the current browser session; reloading clears it.
- Compare Studio and Outdoor lighting. Rotation speed and the gentle breeze have independent controls.
- Toggle **Person · 1.75 m** to place a neutral adult figure beside any product for scale. The camera includes both objects and keeps their real dimensions, including the small pen. The setting carries between products. Artwork detail views temporarily hide the figure; Reset view restores it.
- The system's reduced-motion preference disables rotation, wind, and scene fades. On mobile, the preview stays above the scrollable controls.

## Scene implementation

All models are procedural and use meters. The canopy has telescoping hexagonal legs, drilled footplates, latches, scissor pivots, lifting hubs and roof supports. Piping follows the draped fabric. The roof print is projected onto the slope to preserve its proportions near the peak. Table skirts meet along rounded seams and stretch around the feet. Roll-up banners have a slotted cassette, folding feet and a three-section mast. Signs have thin corrugated construction and H-wire supports. The pen has chrome reflections, grip rings, and a resting pose.

`details.ts` batches fixed fittings by material. The live preview and GLB exporter share the same frame and fabric geometry. The four default roof prints share textures where the slope dimensions match. Each uploaded design has its own texture.

`ScalePerson.tsx` displays a 1.75 m adult gesturing toward the product. `personHead.ts` fits the eyes, glasses and hair to the sculpted head. `personGeometry.ts` poses the arms, shapes the clothing and shoes, and groups the geometry by material. Height is measured from the soles to the top of the hair. The [CC0 MakeHuman anatomy](src/assets/scale-person/README.md) is bundled locally. `scaleReference.ts` keeps the open hand clear of the product and expands the camera framing, shadows and outdoor grass clearance.

`CameraRig.tsx` keeps one camera and uses elapsed-time damping for orbit, zoom, reset, and fitting. Switching products fades the stage while reframing, including across the size difference between a tent and a pen. Manual dragging pauses automatic rotation before a gradual restart.

`faces.ts` describes the available surfaces and their camera targets: four roof panels, four valances, both sides of each enabled canopy wall, five table-cover faces, front/back flags and banners, enabled yard-sign sides, and the pen barrel. Stable product/object/face IDs connect these descriptors to the artwork contexts in `artwork.ts`. Front and back cloth surfaces use independently owned textures with corrected reverse-side UVs. Upload requests capture their destination face and reject stale completions after replacement or removal.

`ConstructibleTent.tsx` composes the reusable canopy, flag, table, and banner models. `getTentBuilderLayout` in `layout.ts` supplies the same positions to the scene, printable-face targets, camera bounds, and grass clearances. The builder uses four legs on 10×10/10×15 ft frames and six on 10×20 ft frames; its canopy profile is separate from the existing kits.

`sceneComposer.ts` defines a composed scene as data: a list of typed pieces, each with an ID and a placement. `CompositeScene.tsx` maps that list onto the existing product models, wrapping each in a group that carries its position and rotation. `composition.ts` derives everything else from the same list: each piece's local bounding box is turned and shifted into stage coordinates, and the union gives the camera framing, grass clearance, and footprint caption; the same boxes keep randomly placed and newly added pieces from intersecting. `placeFaces` in `faces.ts` applies the same transform to printable-face targets and view directions, so the fixed kits, the builder, and the composer share one set of face builders.

`flagGeometry.ts` builds the sail and pole sleeve from one outline. The cross base has a swivel and a tension cord. The wind shader in `motion.ts` deforms the fabric on the GPU and applies the same motion to its shadow. The sail keeps a gentle curl in still air.

`Lighting.tsx` generates a local studio reflection map. Fabric weave and ground textures are generated locally too; the preview does not fetch environment assets or models. Outdoor grass is merged into one mesh. Contact shadows are baked when geometry changes; directional shadows update on each rendered frame so new artwork and materials appear immediately. Idle scenes render on demand, and sustained low frame rates lower pixel density. Imperative textures and geometry are disposed when replaced.

Artwork fitting in `print.ts` preserves the proportions of uploaded designs on roof panels and valances. Other rectangular panels retain the existing horizontal expansion. The models approximate the products for visual previews.

## Export the event display

Use Node 24 and Chrome for the local exporter. Set `CHROME_BIN` if Chrome is installed under a different executable name from `google-chrome-stable`.

```sh
node scripts/export-scene-models.mjs
```

This writes 32 static GLB files with default branding and a placement manifest to `dist/scene-models`. Run the exporter after the app build because Vite clears `dist`. Use `--out <directory>` to keep the files elsewhere or `--only tent-canopy-10x10,retractable-banner` to regenerate specific models. The X-banners, sandbags, wheeled cases and rope kit are available in the GLB library only. Wind and the procedural fabric bump map are specific to the interactive preview.

## Verification
Run `node --test scripts/scene-geometry.test.mjs` with Node 24 to check roof print coordinates, flag orientation and height, banner fit and leg clearance on all three table sizes.

Browser verification covers product switching, printable-face visibility, independent artwork and removal, configuration changes, camera turns, mobile layout, and reduced motion. `pnpm lint` and `pnpm build` are the repository checks. The browser requires WebGL 2; renderer startup errors show a reload action.
