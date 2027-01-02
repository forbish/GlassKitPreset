# Developing GlassKitPreset

The bundled GlassKit fork includes six control changes.

- Visible progress indicators in forced colours
- Opt-in card overflow for controls that extend outside their card
- Backdrop filter removal in reduced-transparency mode
- Select picker indicator and placeholder handling
- Opt-in single-select popups
- Pointer events pass through decorative glow highlights

The [dependency pin](glasskit-pin.json) records the exact fork revision. The built package includes the GlassKit MIT licence.

## Consumer design checklist

Use the [configurator](https://forbish.github.io/GlassKitPreset/) as the visual reference. Compare against `showcase/index.html` and `showcase/showcase.css` at the release you use. The configurator has an editable stylesheet for previews. Applications load the [fixed stylesheet](README.md#usage) once. Keep the version, integrity hash and any exact stylesheet CSP exception in sync.

Set `data-theme="light"` or `data-theme="dark"` on the document. Put `data-glasskit-preset` on an ancestor of the surfaces, such as `body`. The application owns the wallpaper, palette, layout and behaviour. Let the preset supply the glass, corners, highlights and focus treatment.

| Element | Expected implementation |
| --- | --- |
| App header and groups | Group the icon, title and theme control on a glow card. Use separate glow cards for related controls. Apply **both** `glass-card glass-card--glow`. The first class establishes nesting for descendants. The second paints the surface. |
| Theme switch | Use the configurator's `glass-pill glasskit-theme-switch` button with both inline SVGs, an accessible name and synchronised pressed state. Keep the black sun on translucent amber and white moon on translucent violet. |
| Common actions | Use `glass-btn glass-btn--auto glass-btn--sm glass-card--glow` inside the group. Give primary and reset actions their own translucent tints. Preserve readable icons and labels. Avoid opaque gradients, element opacity and custom corner radii. |
| Text and numbers | Use labelled `glass-input` fields. Pair adjustable values with numeric entry where useful. Keep units visible outside the editable number. Use a consistent width and align numbers to the right. |
| Sliders and switches | Put `glasskit-sliders` on the containing panel and `glass-range` on each slider. The ancestor selects the small light thumb. For switches use the configurator's `glass-toggle` label, native checkbox, track and thumb. Keep a keyboard path to every value. |
| Menus and uploads | Use `glass-select glass-select--popup` on ordinary single selects and `glass-input` on visible file inputs. Preserve native fallback and avoid duplicate arrows. |
| Page furniture | Use [shared scrollbars](#shared-scrollbars) where supported and the [version bubble](#version-bubble) at the page bottom. Put all three bubble classes on the same wrapper. Keep the entire link clickable. Never expose a private repository name or URL. |

For example, the action below inherits the nested treatment from its parent. Set the primary colour with the palette rules below.

```html
<main class="app" data-glasskit-preset>
  <section class="glass-card glass-card--glow glasskit-sliders" aria-labelledby="settings">
    <h2 id="settings">Settings</h2>
    <label class="glass-label" for="volume">Volume</label>
    <input class="glass-range" id="volume" type="range" min="0" max="100">
    <button type="button" class="primary glass-btn glass-btn--auto glass-btn--sm glass-card--glow">
      Apply
    </button>
  </section>
</main>
```

### Keep shared controls consistent

**Do not override preset definitions.** Choose the supplied variant and use `--glasskit-preset-tint` for your palette. Leave the preset’s dimensions, corner radii, gradients, transparency, blur, edges, shadows, focus and interaction states intact. This includes the theme switch and neutral button tints. Avoid replacing them through local selectors, custom property assignments, inline styles, scripts or overlays.

For a new control or behaviour, compose existing parts first. Scope any additional rules to the new feature. Keep layout constraints on the surrounding container where possible. Preserve accessibility and offline fallbacks and test that they do not change normal rendering. Report reusable fixes here so every subscriber benefits.

On each upgrade, compare the rendered control with the pinned example. Inspect the winning declarations in developer tools, including hover, pressed and keyboard focus states. Remove superseded workarounds and test the affected behaviour. Link this checklist from the consumer’s agent instructions.

Use `currentColor` for action icons so they stay as legible as their labels. Where custom layout requires a panel radius, reference `var(--gl-radius-card)` instead of copying its pixel value.

Keep specialised behaviour such as a dual range, diagram or print layout local. Reuse the surrounding component styles. If a shared control clips on a short screen, constrain its available height and test the last option without replacing its styling.

### Before sign-off

1. Compare both themes on phone and desktop in Chromium and WebKit. Include the header, an open control, primary and secondary actions, a nested surface and the footer. Use the same wallpaper position when comparing revisions.
2. Inspect computed styles on the rendered elements. Compare the outer and nested blur to `blur` and `nested-blur` in the pinned [manifest](./preset.json). Check that wallpaper detail shows through the surface and buttons. A local background, filter, pseudo-element or opaque tint can hide the shared treatment even when the classes are correct.
3. Check keyboard focus, contrast over light and dark wallpaper, tab order, final menu option and whole footer hit area. Verify reduced motion, reduced transparency, forced colours and a blocked stylesheet. Keep solid fallbacks readable. Confirm any offline or print output separately.
4. Record screenshots, the app version, the preset pin and any deliberate exceptions in the consumer review. Require visual sign-off before removing a working fallback.

## Choose an application palette

Use a light and a dark shade from the application palette for the surface tint. Let secondary actions inherit it. Give the primary action a deeper accent and reserve a distinct warning colour for destructive actions. Keep labels and focus indicators legible over both the lightest and darkest parts of the wallpaper. Test solid and reduced-transparency modes as well.

The configurator uses these colours on its glass surfaces and on buttons with `glass-btn glass-btn--auto glass-card--glow`. Replace the colours to suit your application. Tint applies to the surface only. Leave opacity, backdrop filters and the shared theme icons alone.

```css
.app { --glasskit-preset-tint: rgb(174 247 255 / 18%); }
.app .primary { --glasskit-preset-tint: rgb(0 97 140 / 30%); }
.app .reset { --glasskit-preset-tint: rgb(255 85 70 / 34%); }

[data-theme="dark"] .app { --glasskit-preset-tint: rgb(0 97 140 / 18%); }
[data-theme="dark"] .app .primary { --glasskit-preset-tint: rgb(0 49 70 / 36%); }
[data-theme="dark"] .app .reset { --glasskit-preset-tint: rgb(176 20 30 / 38%); }
```

## Shared scrollbars

Add `class="glasskit-scrollbar"` to the scrolling element or to `html` for the page. The thumb follows the text colour. Set `--glasskit-scrollbar-thumb` to a contrasting palette colour to tint it. Tab strips use the same styling automatically. Forced colours and platforms with overlay scrollbars retain native behaviour.

## Native file uploads

Use `<input class="glass-input" type="file">` inside a preset surface. The browser supplies the localised button, filename and chooser. Associate a label as usual. Keep hidden file inputs unstyled when using a custom import button.

## Optional controls

The stylesheet works alone. Import the controls only where needed. They use the existing preset CSS and native buttons, with no automatic mounting or other dependencies. Serve the module from the same package version as the stylesheet. For static sites, the module file is `showcase/controls.mjs` in the archive. Serve it locally as JavaScript or bundle it with the app.

```html
<section id="appearance" data-glasskit-preset class="glass-card glass-card--glow">
  <section id="colours">
    <button type="button" value="#00618c" id="accent">Choose accent</button>
  </section>
  <section id="details" tabindex="0">Choose an accent for this project.</section>
</section>
```

```js
import { mountTabs, mountColourPicker } from '@forbish/glasskit-preset/controls';

const group = document.querySelector('#appearance');
const { addTab, select } = mountTabs(group, 'Appearance');
const first = addTab('Colours', group.querySelector('#colours'));
addTab('Details', group.querySelector('#details'));
select(first);

const accent = group.querySelector('#accent');
mountColourPicker(accent, 'Project accent');
function tint(value) {
  group.style.setProperty('--glasskit-preset-tint',
    'color-mix(in srgb, ' + value + ' 18%, transparent)');
}
accent.addEventListener('glasskit-preview', event => tint(event.detail.value));
accent.addEventListener('change', () => tint(accent.value));
```

Mount each group once with a unique id. Register the panels and select the initial tab explicitly. Left and Right wrap among visible enabled tabs. Home and End go to the first and last. Give text-only panels a tab stop. Without the module the sections remain readable.

For live feedback, listen for the bubbling `glasskit-preview` event. Valid edits supply `detail.value` without changing the button value. Cancelling a preview sends the committed colour with `detail.cancelled` set to true. Only persist changes on `change`. The native fallback supports commit only.

Start the button with a six-digit hex colour including the leading hash. Done updates its value and emits bubbling input and change events. Cancel and Escape discard edits. Browsers without modal dialog support use the native colour chooser. After setting the value programmatically, call `paintColour(button)` to refresh its label and swatch.

## Compare with stock GlassKit

Use Node.js 24 and a local GlassKit checkout containing the revisions in the packaged `glasskit.json` manifest. In a source checkout, `glasskit-pin.json` and `qualified-glasskit.json` identify those revisions. The build looks for a sibling directory named `GlassKit` by default. Pass another checkout path with `npm run build -- <path>`.

```sh
npm run build
npm run preview
```

Open the [local configurator](http://127.0.0.1:4173/) to tune the glass on the controls themselves over [Gradient Ribbons](https://github.com/forbish/dynamic-backgrounds/tree/574e9f0f2269a261d31d1e73290588801926957a/gradient-ribbons). Drag a slider or enter a number beside it. Reset restores the manifest defaults. Export `preset.json` or edit the root manifest, then rebuild to change the consumer defaults.

Use the [comparison page](http://127.0.0.1:4173/compare.html) to verify the same fixtures with clean upstream GlassKit and the preset. Compare both themes and densities, and use Phone or Actual width to check the responsive layout.

## Version bubble

Use a `glass-card glass-card--glow glasskit-signature` footer with one direct link containing the decorative inline GitHub SVG and a text span. The [configurator markup](https://github.com/forbish/GlassKitPreset/blob/main/showcase/index.html) shows both the signature and theme switch. The preset supplies the shape, focus ring and motion. The page owns positioning and tint.

Link the bubble to the repository and show the application's own semantic version as `owner/repository - vMAJOR.MINOR.PATCH`. Use the version of the interface being served. Never substitute a Git hash, build number, fourth numeric component or library version. For an unversioned app, establish its own version before displaying the bubble.

The configurator ships with GlassKitPreset. The build renders the footer in `dist/index.html` from the version in `package.json`. The browser check verifies the rendered text.

Keep the bubble centred about 16px above the page bottom, clear of the safe area. On tall screens, let empty space grow above it. On long pages, place it after the content without covering controls.

## Visual settings

Set `data-theme="light"` or `data-theme="dark"` on the document. The preset styles the configurator's `glass-pill glasskit-theme-switch` button with inline SVG shapes named `sun` and `moon`. The nearest theme selects a black sun on amber or a white moon on violet. Standalone switches and neutral actions share the first panel’s four reflection stops and backdrop filter. The switch uses `--glasskit-switch-tint` (amber #FFB020 or violet #6B3DBE). Use `<button class="glass-pill glasskit-neutral" aria-label="Print">…</button>` for a grey #808080 icon action. In Advanced → Controls, Button tint alpha (`btn-tint-alpha`) sets both the theme switch and neutral pill tint to 25% by default. The star previews the neutral tint. This leaves other action colours and reflection stops independent. Keep the foreground opaque and omit local backgrounds, filters and extra glow classes. Use `--glasskit-preset-tint` for the project palette on cards.

Inside a glass card, the switch follows the preset's nested blur. Applications handle theme selection and persistence.

Keep the toggle's accessible name stable and set `aria-pressed` to match dark mode. Mark decorative SVGs with `aria-hidden="true"`. Both shared controls respect reduced motion.

For a glass dropdown, use `<select class="glass-select glass-select--popup">` inside the preset scope with a native label and options. The browser handles opening, selection and dismissal. The popup uses the nested blur, brightness, saturation, reflection and inherited tint. Solid surfaces and reduced transparency keep an opaque menu. Unsupported browsers keep their native picker. Leave off the modifier for lists with `size` or `multiple`.

Import reads a complete preset locally. Reset shows the project's defaults. Restore brings back the previous settings until you edit, import again or reload. The comparison page also supports import alongside stock GlassKit.

Advanced groups optional GlassKit overrides by appearance, control sizing, typography, spacing, motion and focus. Check a setting to include it in the export. Hiding the panel keeps checked settings active. Uncheck a setting to inherit the component default. Disabled values are starting points and can differ from theme or density defaults. Tab selects the next numeric value directly.

The manifest uses numbers in the displayed units, a six-digit hex focus colour and a named CSS easing. [Field definitions](https://github.com/forbish/GlassKitPreset/blob/main/showcase/fields.mjs) list the accepted keys, ranges and steps. Component motion is separate from the configurator's theme fade.

The selected gradient tab previews its theme. Other tabs return to your saved or system theme. The Focus tab uses a glass colour dialog adapted from the [Dynamic Backgrounds gallery](https://github.com/forbish/dynamic-backgrounds).

Blur applies at every screen width and density. Nested blur applies inside cards. Import older presets into the configurator and export them again before building. Import keeps Blur and discards the retired compact, light, soft and heavy blur overrides. Cards use a solid fallback under reduced transparency, forced colours or unavailable backdrop filtering.

See [preset.json](./preset.json) for the shipped settings. The four gradient values apply at 0%, 25%, 55% and 100% of the surface height.

Set `--glasskit-preset-tint` on a glow card to add a consumer-chosen colour under the gradient, for example `--glasskit-preset-tint: rgb(56 138 122 / 14%);`. The tint defaults to transparent and is independent of `preset.json`. The showcase uses the same example tint in both comparison panes.

The build compiles the manifest into CSS. Consumers do not load the manifest or the configurator at runtime. In the packaged stylesheet, preset values take precedence over ordinary custom property assignments, including inline ones. Uncheck an Advanced setting and rebuild to return that setting to GlassKit. Tint remains configurable. The interactive stylesheet stays editable. Direct CSS rules and higher-priority declarations can still change the appearance.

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
3. Review and commit the version files, `dist/glasskit-preset.css` and `README.md` together. Both MIT notices are embedded. For a dependency update, run `npm run prepare:release` on the reviewed pin. Include only the pin and the regenerated CSS and README in that PR.
4. Run `npm test`, `npm pack --pack-destination dist` and `npm run check:release` before tagging. From 2.0.0, attach both the tested archive and its exact standalone dist/glasskit-preset.css as glasskit-preset.css to the draft release. Verify the uploaded digests and both embedded licences before publication.
5. After publishing an immutable release, run `node scripts/record-cdn.mjs <version>` with the plain version number. Submit the resulting `cdn.json` change through review. The command checks the release and CDN bytes before adding a version and refuses to change an existing entry.

Both wallpaper scripts include a local `wallpaper:pause` handler for the showcase. Preserve it when refreshing those assets.

## Verify a CDN link

Renovate can discover published versions and SRI digests from [cdn.json](https://raw.githubusercontent.com/forbish/GlassKitPreset/main/cdn.json). Verify the proposed link independently before merging.

Run `node scripts/update-subscriber.mjs release 1.0.1` with Node 24.2+ from a separately pinned, trusted checkout. For releases from 2.0.0, the command checks the CDN stylesheet against the immutable CSS asset size and SHA-256 in GitHub metadata. It rejects redirects and never fetches the archive. Earlier releases have only an archive and retain the original verification. The publisher checks the archive, embedded licences and exact CDN bytes before updating the feed. It prints the expected jsDelivr `href` and SHA-384 `integrity` as JSON without writing files. Compare both fields to the proposed HTML and verify the CDN response against that integrity value.

## Verify a self-hosted subscriber

Use Node 24.2+ and a separate checkout of this repository pinned to a reviewed full commit. Run the following from that checkout with the physical path of a clean subscriber checkout.

```sh
node scripts/update-subscriber.mjs check ../subscriber
node scripts/update-subscriber.mjs write ../subscriber 1.0.1
node scripts/update-subscriber.mjs check ../subscriber 1.0.1
```

The checker reads the version from the canonical release URL unless you specify one. It verifies the immutable GitHub asset digest before reading the package, then checks the package identity, both embedded MIT notices and the self-hosted stylesheet. Success prints the pin as JSON. Keep `glasskit-preset.json` in two-space JSON with a final newline and fields `url`, `sha256`, `cssSha256` in that order.

Run only `check` in required CI, independently of proposed code. Require a successful receipt before merging. If the stylesheet changes, use `write` on a separate reviewed branch from the clean base and commit the pin and `dist/glasskit-preset.css` together. Leave Renovate branches to Renovate. Review major upgrades manually. To roll back, repeat with the previous version.
