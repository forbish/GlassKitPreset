# Developing GlassKitPreset

The bundled GlassKit fork includes four control fixes:

- Visible progress indicators in forced colours
- Opt-in card overflow for controls that extend outside their card
- Backdrop filter removal in reduced-transparency mode
- Select picker indicator and placeholder handling

The [dependency pin](glasskit-pin.json) records the exact fork revision. The built package includes the GlassKit MIT licence.

## Compare with stock GlassKit

Use Node.js 24 and a local GlassKit checkout containing the revisions in the packaged `glasskit.json` manifest. In a source checkout, `glasskit-pin.json` and `qualified-glasskit.json` identify those revisions. The build looks for a sibling directory named `GlassKit` by default. Pass another checkout path with `npm run build -- <path>`.

```sh
npm run build
npm run preview
```

Open the [local configurator](http://127.0.0.1:4173/) to tune the glass on the controls themselves over [Gradient Ribbons](https://github.com/forbish/dynamic-backgrounds/tree/574e9f0f2269a261d31d1e73290588801926957a/gradient-ribbons). Drag a slider or enter a number beside it. Reset restores the manifest defaults. Export `preset.json` or edit the root manifest, then rebuild to change the consumer defaults.

Use the [comparison page](http://127.0.0.1:4173/compare.html) to verify the same fixtures with clean upstream GlassKit and the preset. Compare both themes and densities, and use Phone or Actual width to check the responsive layout.

## Version bubble

Show the application's own semantic version as `@forbish - vMAJOR.MINOR.PATCH`. Use the version of the interface being served. Never substitute a Git hash, build number, fourth numeric component or library version. For an unversioned app, establish its own version before displaying the bubble.

The configurator ships with GlassKitPreset. The build renders the footer in `dist/index.html` from the version in `package.json`. The browser check verifies the rendered text.

Keep the bubble centred about 16px above the page bottom, clear of the safe area. On tall screens, let empty space grow above it. On long pages, place it after the content without covering controls.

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

Set `--glasskit-preset-tint` on a glow card to add a consumer-chosen colour under the gradient, for example `--glasskit-preset-tint: rgb(56 138 122 / 14%);`. The tint defaults to transparent and is independent of `preset.json`. The showcase uses the same example tint in both comparison panes. The packaged stylesheet fixes the manifest values and excludes the configurator stylesheet.

## Check the build

Run `npm test` after building to check package contents. Run `npm pack --pack-destination dist` to produce a local tarball. The stylesheet can also be hosted as a single versioned static asset.

## Roll back

Restore the previously verified package version or stylesheet in the consumer. When rebuilding locally, check out the previous GlassKitPreset revision and build with the GlassKit commits recorded in that revision's manifest. Keep the earlier stylesheet available until the updated consumer passes its checks.

For browser smoke tests, run `npm ci` and `node node_modules/playwright-core/cli.js install chromium webkit`. Start the preview, then run `node scripts/check-browser.mjs`. Set `PREVIEW_URL` for an alternate loopback port.

The [CI workflow](.github/workflows/ci.yml) fetches both exact Git objects from the public fork, builds the CSS, checks the package, then runs the browser comparison with the stylesheet extracted from the tarball. Renovate can propose a GlassKit integration SHA. The build derives the full package manifest from the approved tuple.

The comparison uses [Canyon Flow](https://github.com/forbish/dynamic-backgrounds/tree/7fdfe02e99c2db283dc825c6485a53397ad82d5d/canyon-flow) from Dynamic Backgrounds. Both panes use the same seeded Estuary scene. The local copy includes its MIT licence. The animation respects reduced motion and falls back to its CSS gradient without WebGL. It is used only in the showcase.

## Host the showcase under a subpath

Copy the contents of `showcase/` into the destination directory. Replace the template `index.html` with the generated `dist/index.html`. Put `stock.css`, `glasskit-preset.css` and `configurator.css` in a `dist/` directory beside its `index.html`. Open the destination URL with its trailing slash. Assets resolve relative to that directory, including those inside the comparison frames.

To rehearse the layout locally, start the preview with `PREVIEW_BASE_PATH=/glasskit-preset/` and point `PREVIEW_URL` at the full matching URL when running the browser checks.

For a fork, enable GitHub Actions as the Pages source and protect its default branch. The workflow publishes the tested configurator from that branch. Fork users can also build and preview without deploying Pages.

## Update the GlassKit pin

The qualification record lists exact revisions that have passed integration qualification. Review and land any additions to that record separately, ahead of a pin change. A branch tip alone cannot qualify a revision. CI checks proposed pins against the qualification record on the PR base.

Run `node scripts/glasskit-pin.mjs <full-commit>` to inspect the complete package manifest for an approved revision. An already-current commit prints nothing. Build and test both revisions from fresh package installs, record each distribution digest, and review the visual and accessibility comparison before accepting an update. The former approved commit remains available for rollback through the same command.

Renovate tracks the integration branch as a reviewed digest update in glasskit-pin.json. Qualification controls the version, integration tree and stock commit together. Unqualified tips can appear in proposed PRs and fail the build before CSS generation.

## Publish a CDN version

1. Set the release version with `npm version <version> --no-git-tag-version`. For a fork, set the GitHub repository URL in `package.json`.
2. Run `npm run prepare:release` to rebuild the stylesheet and update the README's jsDelivr URL and SHA-384 integrity value. Pass `-- <path>` for a different GlassKit checkout. Running the command again with unchanged inputs leaves the files unchanged.
3. Review and commit the version files, `dist/glasskit-preset.css` and `README.md` together. Both MIT notices are embedded. Keep dependency updates in separate pin-only PRs.
4. Run `npm test`, `npm pack --pack-destination dist` and `npm run check:release` before tagging. Verify the jsDelivr response against the archive after publication.
5. After publishing an immutable release, run `node scripts/record-cdn.mjs <version>` with the plain version number. Submit the resulting `cdn.json` change through review. The command checks the release and CDN bytes before adding a version and refuses to change an existing entry.

Both wallpaper scripts include a local `wallpaper:pause` handler for the showcase. Preserve it when refreshing those assets.

## Verify a CDN link

Renovate can discover published versions and SRI digests from [cdn.json](https://raw.githubusercontent.com/forbish/GlassKitPreset/main/cdn.json). Verify the proposed link independently before merging.

Run `node scripts/update-subscriber.mjs release 1.0.1` with Node 24.2+ from a separately pinned, trusted checkout. The command verifies the immutable GitHub asset digest, package identity and both embedded licences. It prints the expected jsDelivr `href` and SHA-384 `integrity` as JSON without writing files. Compare both fields to the proposed HTML and verify the CDN response against that integrity value.

## Verify a self-hosted subscriber

Use Node 24.2+ and a separate checkout of this repository pinned to a reviewed full commit. Run the following from that checkout with the physical path of a clean subscriber checkout.

```sh
node scripts/update-subscriber.mjs check ../subscriber
node scripts/update-subscriber.mjs write ../subscriber 1.0.1
node scripts/update-subscriber.mjs check ../subscriber 1.0.1
```

The checker reads the version from the canonical release URL unless you specify one. It verifies the immutable GitHub asset digest before reading the package, then checks the package identity, both embedded MIT notices and the self-hosted stylesheet. Success prints the pin as JSON. Keep `glasskit-preset.json` in two-space JSON with a final newline and fields `url`, `sha256`, `cssSha256` in that order.

Run only `check` in required CI, independently of proposed code. Require a successful receipt before merging. If the stylesheet changes, use `write` on a separate reviewed branch from the clean base and commit the pin and `dist/glasskit-preset.css` together. Leave Renovate branches to Renovate. Review major upgrades manually. To roll back, repeat with the previous version.
