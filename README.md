# GlassKitPreset

Alpine Clear is an opt-in preset for GlassKit glow cards. The distribution includes one qualified GlassKit base, the preset and the upstream MIT licence. GlassKit controls retain their standard styles.

## Preview

Use Node 24 and a local GlassKit checkout containing the revisions in [glasskit.json](glasskit.json). The default checkout location is a sibling directory named GlassKit.

```sh
npm run build
npm run preview
```

Open [the local showcase](http://127.0.0.1:4173). The comparison uses standard controls from the qualified build alongside the same controls with Alpine Clear. Both use the same background and theme. The build also emits clean upstream CSS for compatibility comparisons.

## Consume

Use the built `dist/alpine-clear.css` through the package's CSS export or as a single stylesheet on a static site.

```html
<link rel="stylesheet" href="./alpine-clear.css">
<section data-alpine>
  <article class="glass-card glass-card--glow">Alpine Clear</article>
</section>
```

Set `data-theme="light"` or `data-theme="dark"` on the document. Use `data-density="compact"` to opt into compact controls and card blur. Put `data-surface="solid"` on the document or a container for a persistent opaque alternative. The preset defers to GlassKit for reduced transparency and forced colours, and supplies an opaque background when backdrop filtering is unavailable.

The 85% Studio transparency is already reflected in the four glow stops at 0%, 25%, 55% and 100%. Light uses 15/9/4/0% and dark uses 18/12/7/3%. Blur defaults to 10px, 5px compact and 5px on nested desktop cards and 2.5px on nested compact cards. Brightness is 1.2 times the surface baseline and saturation is 150%. The preset replaces the edge-light token and retains other GlassKit shadows. Set `--alpine-tint` on a surface to add colour below its glow. Customise `--alpine-blur`, `--alpine-compact-blur`, `--alpine-nested-blur`, `--alpine-brightness`, `--alpine-saturation` and `--alpine-edge` on the scope.

## Dependency and delivery

The pinned integration includes forced-colour progress, opt-in card overflow, reduced transparency and select-picker fixes. Keep the dependency manifest and build inputs under review. To replace the fork pin, repeat the clean-consumer comparison and control compatibility checks against the official candidate.

For an approved release, install an exact package version or use a versioned CDN asset and verify its digest. Roll back by restoring the previous reviewed package version or asset URL. Keep version assignment, changelog, package and CDN asset tied to the same tested commit. The current build is a local preview.
