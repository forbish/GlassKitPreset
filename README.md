<p align="center">
  <img src="assets/social-preview.jpg" alt="" height="320" />
</p>

# GlassKitPreset

GlassKitPreset bundles [my GlassKit fork](https://github.com/forbish/GlassKit), including its control fixes, with the translucency, blur and edge lighting I use across my web projects.

## Usage

Use the CSS export from `@forbish/glasskit-preset` in your bundler or serve the built stylesheet directly. It already includes GlassKit. Add `data-alpine` to a container to apply the preset to its glow cards.

```html
<link rel="stylesheet" href="./alpine-clear.css">
<section data-alpine>
  <article class="glass-card glass-card--glow">Example card</article>
</section>
```

[Build and showcase instructions](DEVELOPERS.md)
