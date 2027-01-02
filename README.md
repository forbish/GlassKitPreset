<p align="center">
  <img src="assets/social-preview.jpg" alt="" height="320" />
</p>

# GlassKitPreset

A transparent preset for [GlassKit](https://github.com/forbish/GlassKit) with control fixes, softer nested glass and an optional tint.

## Usage

Load this stylesheet once. It includes GlassKit. For the latest published example, see the [release README](https://github.com/forbish/GlassKitPreset/releases/latest) and open the linked tag before copying a development pin.

```html
<link rel="stylesheet"
  href="https://cdn.jsdelivr.net/gh/forbish/GlassKitPreset@v2.0.1/dist/glasskit-preset.css"
  integrity="sha384-cxB8gUBy9WGCD2Z2D259M3JrjKFP0laU8LWQygUUBLv2wTHqkgAU57kQTvJyV29a"
  crossorigin="anonymous">

<section data-glasskit-preset>
  <article class="glass-card glass-card--glow">Hello, glass.</article>
</section>
```

Set `--glasskit-preset-tint` on a card to match your palette. See the [consumer design checklist](DEVELOPERS.md#consumer-design-checklist) for controls and layout.

## Make it yours

[Fork the repo](https://github.com/forbish/GlassKitPreset/fork), tune both themes in the [configurator](https://forbish.github.io/GlassKitPreset/) and choose **Export**. Replace `preset.json` in your fork, then [build your stylesheet](DEVELOPERS.md#compare-with-stock-glasskit).
