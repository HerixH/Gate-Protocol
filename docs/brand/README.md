# Gate Protocol logos

Official mark: a white gate inside scanner corners, with a cyan presence dot.

<p align="center">
  <img src="png/banner.png" alt="Gate Protocol" width="720" />
</p>

## Colors

| Token | Hex | Use |
| --- | --- | --- |
| Ink | `#000000` | Dark backgrounds |
| Paper | `#FFFFFF` | Light backgrounds, gate, corners |
| Signal | `#22D3EE` | Presence dot on dark |
| Signal deep | `#0891B2` | Presence dot on light |

## Preview

<p>
  <img src="png/mark-512.png" alt="Dark mark" width="128" height="128" />
  <img src="png/mark-light-512.png" alt="Light mark" width="128" height="128" />
</p>

<p>
  <img src="png/wordmark-dark.png" alt="Dark wordmark" width="420" />
</p>
<p>
  <img src="png/wordmark-light.png" alt="Light wordmark" width="420" />
</p>

<p>
  <img src="png/share-1200x630.png" alt="Share card" width="640" />
</p>
<p>
  <img src="png/banner-light.png" alt="Light share card" width="640" />
</p>

## Files

### Vector

| File | Use |
| --- | --- |
| [`svg/mark-dark.svg`](svg/mark-dark.svg) | App icon, favicon source, dark UI |
| [`svg/mark-light.svg`](svg/mark-light.svg) | Print and light UI |
| [`svg/mark-transparent.svg`](svg/mark-transparent.svg) | Overlay on photos or dark art |
| [`svg/mark-monochrome.svg`](svg/mark-monochrome.svg) | Single-color print and themed icons |
| [`svg/wordmark-dark.svg`](svg/wordmark-dark.svg) | Header lockup on dark |
| [`svg/wordmark-light.svg`](svg/wordmark-light.svg) | Header lockup on light |
| [`svg/lockup-dark.svg`](svg/lockup-dark.svg) | Title card on dark |
| [`svg/lockup-light.svg`](svg/lockup-light.svg) | Title card on light |

### Raster

| File | Size | Use |
| --- | --- | --- |
| [`png/banner.png`](png/banner.png) | 1200×630 | README and dark title card |
| [`png/banner-light.png`](png/banner-light.png) | 1200×630 | Light title card |
| [`png/mark-1024.png`](png/mark-1024.png) | 1024 | Master raster mark |
| [`png/mark-1024.jpg`](png/mark-1024.jpg) | 1024 | Master raster mark, JPEG |
| [`png/mark-512.png`](png/mark-512.png) | 512 | PWA, stores, docs |
| [`png/mark-light-512.png`](png/mark-light-512.png) | 512 | Light mark |
| [`png/mark-192.png`](png/mark-192.png) | 192 | PWA |
| [`png/wordmark-dark.png`](png/wordmark-dark.png) | 920×180 | Dark wordmark |
| [`png/wordmark-light.png`](png/wordmark-light.png) | 920×180 | Light wordmark |
| [`png/share-1200x630.png`](png/share-1200x630.png) | 1200×630 | Open Graph and social share |
| [`web/favicon.ico`](web/favicon.ico) | multi | Browser tab |
| [`web/favicon.svg`](web/favicon.svg) | vector | Browser tab |
| [`web/favicon-32.png`](web/favicon-32.png) | 32 | Browser tab |
| [`web/apple-icon.png`](web/apple-icon.png) | 180 | iOS home screen |
| [`app/icon.png`](app/icon.png) | 1024 | Expo app icon |
| [`app/splash-icon.png`](app/splash-icon.png) | 1024 | Expo splash |
| [`app/android-icon-foreground.png`](app/android-icon-foreground.png) | adaptive | Android foreground |
| [`app/android-icon-background.png`](app/android-icon-background.png) | adaptive | Android background |
| [`app/android-icon-monochrome.png`](app/android-icon-monochrome.png) | adaptive | Android themed icon |

Live copies used by the product:

- Website: `public/` and `src/app/`
- Mobile app: `mobile/assets/`

Regenerate the raster files from the SVGs with `node scripts/export-brand-logos.js`.

## Clear space

Keep padding equal to the height of one scanner corner around the mark. Do not crop the corners or recolor the cyan dot.

## Do not

- Stretch the mark
- Swap the cyan dot for another accent
- Place the dark mark on a busy photo without a solid black field
- Use the old GATEFY shield as the current product logo
