# Developing GlassKitPreset

The bundled GlassKit fork includes four control fixes:

- Visible progress indicators in forced colours
- Opt-in card overflow for controls that extend outside their card
- Backdrop filter removal in reduced-transparency mode
- Select picker indicator and placeholder handling

The [dependency manifest](glasskit.json) records the exact fork revision. The built package includes the GlassKit MIT licence.

## Compare with stock GlassKit

Use Node.js 24 and a local GlassKit checkout containing the revisions in the dependency manifest. The build looks for a sibling directory named `GlassKit` by default. Pass another checkout path with `npm run build -- <path>`.

```sh
npm run build
npm run preview
```

Open the [local showcase](http://127.0.0.1:4173) to compare the same controls with clean upstream GlassKit and the packaged wrapper. Theme and density apply to both columns. Use the view selector to inspect either column on its own. Fit mode scales a desktop viewport to fit each column. Phone mode caps each viewport at 390px. Actual width uses the available column width without scaling. The compact toggle lets you compare compact controls at any width. Adjust blur at each density, brightness, saturation, edge lighting and the four opacity stops for the active theme. The controls start from the packaged CSS values. Reset tuning returns to those defaults. Export preset.json from the configurator or edit the root manifest, then rebuild to change the consumer defaults.

## Visual settings

Set `data-theme="light"` or `data-theme="dark"` on the document. Use `data-density="compact"` for compact controls and card blur. Cards use a readable fallback under reduced transparency, forced colours or unavailable backdrop filtering.

| Setting | Value |
| --- | --- |
| Light gradient opacity | 15%, 9%, 4%, 0% |
| Dark gradient opacity | 18%, 12%, 7%, 3% |
| Gradient stop positions | 0%, 25%, 55%, 100% |
| Blur | 10px desktop, 5px compact or nested desktop, 2.5px nested compact |
| Brightness and saturation | 1.2 times the surface baseline, 150% saturation |
| Edge light | `inset 0 22px 30px -24px rgb(255 255 255 / 35%)` |

The showcase applies its example tint to both comparison panes. The packaged stylesheet fixes the manifest values and excludes the configurator stylesheet.

## Check the build

Run `npm test` after building to check package contents. Run `npm pack --pack-destination dist` to produce a local tarball. The stylesheet can also be hosted as a single versioned static asset.

## Roll back

Restore the previously verified package version or stylesheet in the consumer. When rebuilding locally, check out the previous GlassKitPreset revision and build with the GlassKit commits recorded in that revision's manifest. Keep the earlier stylesheet available until the updated consumer passes its checks.

For browser smoke tests, run `npm ci` and `node node_modules/playwright-core/cli.js install chromium webkit`. Start the preview, then run `node scripts/check-browser.mjs`. Set `PREVIEW_URL` for an alternate loopback port.

The [CI workflow](.github/workflows/ci.yml) fetches both exact Git objects from the public fork, builds the CSS, checks the package, then runs the browser comparison with the stylesheet extracted from the tarball. The Renovate policy covers npm tooling and GitHub Actions. Update the GlassKit commit, tree, stock commit and version together through review, then rerun the comparison.

The comparison uses [Canyon Flow](https://github.com/forbish/dynamic-backgrounds/tree/7fdfe02e99c2db283dc825c6485a53397ad82d5d/canyon-flow) from Dynamic Backgrounds. Both panes use the same seeded Estuary scene. The local copy includes its MIT licence. The animation respects reduced motion and falls back to its CSS gradient without WebGL. It is used only in the showcase.

## Host the showcase under a subpath

Copy the contents of `showcase/` into the destination directory. Put `stock.css`, `glasskit-preset.css` and `configurator.css` in a `dist/` directory beside its `index.html`. Open the destination URL with its trailing slash. Assets resolve relative to that directory, including those inside the comparison frames.

To rehearse the layout locally, start the preview with `PREVIEW_BASE_PATH=/glasskit-preset/` and point `PREVIEW_URL` at the full matching URL when running the browser checks.

For a fork, enable GitHub Actions as the Pages source and protect its default branch. The workflow publishes the tested configurator from that branch. Fork users can also build and preview without deploying Pages.