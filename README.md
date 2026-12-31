<p align="center">
  <img src="assets/social-preview.jpg" alt="" height="320" />
</p>

# GlassKitPreset

GlassKitPreset bundles [my GlassKit fork](https://github.com/forbish/GlassKit), including its control fixes, with the translucency, blur and edge lighting I use across my web projects.

## Usage

Use the CSS export from `@forbish/glasskit-preset` in your bundler or serve the built stylesheet from `dist/glasskit-preset.css`. It already includes GlassKit. Add `data-glasskit-preset` to a container to apply the preset to its glow cards.

```html
<link rel="stylesheet" href="./glasskit-preset.css">
<section data-glasskit-preset>
  <article class="glass-card glass-card--glow">Example card</article>
</section>
```

## Customize a fork

Open the [configurator](https://forbish.github.io/GlassKitPreset/), adjust the controls, and choose **Export** to download `preset.json`. Fork this repository and replace its root [preset.json](preset.json) with the export. Build the fork and use its generated stylesheet. The build fixes those values in the CSS. The editor and its tuning controls are only part of the showcase.

[Build and showcase instructions](DEVELOPERS.md)

[MIT licence](LICENSE)
