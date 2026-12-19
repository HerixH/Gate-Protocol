# Gate Protocol logos

Official mark: a white gate inside scanner corners, with a cyan presence dot.

## Colors

| Token | Hex | Use |
| --- | --- | --- |
| Ink | `#000000` | Dark backgrounds |
| Paper | `#FFFFFF` | Light backgrounds, gate, corners |
| Signal | `#22D3EE` | Presence dot on dark |
| Signal deep | `#0891B2` | Presence dot on light |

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
| [`svg/lockup-dark.svg`](svg/lockup-dark.svg) | Title card |

### Raster

| File | Size | Use |
| --- | --- | --- |
| [`png/mark-1024.jpg`](png/mark-1024.jpg) | 1024 | Master raster mark |
| [`png/mark-512.png`](png/mark-512.png) | 512 | PWA, stores, docs |
| [`png/mark-192.png`](png/mark-192.png) | 192 | PWA |
| [`png/share-1200x630.png`](png/share-1200x630.png) | 1200×630 | Open Graph and social share |
| [`web/favicon.ico`](web/favicon.ico) | multi | Browser tab |
| [`web/favicon-32.png`](web/favicon-32.png) | 32 | Browser tab |
| [`web/apple-icon.png`](web/apple-icon.png) | 180 | iOS home screen |
| [`app/icon.png`](app/icon.png) | 1024 | Expo app icon |
| [`app/splash-icon.png`](app/splash-icon.png) | 1024 | Expo splash |
| [`app/android-icon-foreground.png`](app/android-icon-foreground.png) | adaptive | Android foreground |
| [`app/android-icon-background.png`](app/android-icon-background.png) | adaptive | Android background |
| [`app/android-icon-monochrome.png`](app/android-icon-monochrome.png) | adaptive | Current Expo file; replace with the monochrome mark before a store build |

Live copies used by the product:

- Website: `public/` and `src/app/`
- Mobile app: `mobile/assets/`

## Clear space

Keep padding equal to the height of one scanner corner around the mark. Do not crop the corners or recolor the cyan dot.

## Do not

- Stretch the mark
- Swap the cyan dot for another accent
- Place the dark mark on a busy photo without a solid black field
- Use the old GATEFY shield as the current product logo
