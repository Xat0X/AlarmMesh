# AlarmMesh artwork

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="alarmmesh-logo-dark.png">
  <img src="alarmmesh-logo-light.png" alt="AlarmMesh" width="390">
</picture>

The mint roof and six connections surround a detector. The mark stays the same for fire, water and indoor climate. Use the square icon in compact views and the full name when space allows. The simplified favicon keeps solid nodes at small sizes.

[English tour](../../README.md) · [Nederlandse rondleiding](../../README.nl.md) · [Icon](alarmmesh-icon.svg) · [Light background](alarmmesh-logo-light.svg) · [Dark background](alarmmesh-logo-dark.svg)

## Artwork and exports

| Use | Artwork | PNG sizes |
| --- | --- | --- |
| App, panel, dashboards and incident links | `alarmmesh-icon.svg` | 128, 180, 192, 256, 512 and 1024 px |
| Browser tab | `alarmmesh-favicon.svg` | 16, 32, 48 and 64 px |
| Light background | `alarmmesh-logo-light.svg` | 2064 × 512 px |
| Dark background | `alarmmesh-logo-dark.svg` | 2064 × 512 px |

The six transparent [Home Assistant images](../../custom_components/alarmmesh/brand) ship in the integration. The square files are `icon.png` (256 px) and `icon@2x.png` (512 px). The two wordmarks use `logo.png` and `dark_logo.png` at 1032 × 256 px and their `@2x` variants at 2064 × 512 px. Only the installed files belong in the ZIP.

## Rebuild locally

Edit the vector paths and colours in [branding.cjs](../../dev/frontend/branding.cjs). The outlined letters need no installed font. From the repository root, use Playwright with its Chromium browser installed. If Playwright lives outside the default Node module path, set `ALARMMESH_PLAYWRIGHT` to its local module directory.

```sh
node dev/frontend/branding.cjs
```

This regenerates the four SVGs and every PNG above. Review both colour variants at full and toolbar size. When the icon changes, update the cache key in the panel, dashboard and phone incident view together. [Brand tests](../../tests/test_branding.py) check dimensions, transparency and the files Home Assistant serves.

The project uses the English README for the installer listing. Its public image links in this pre-release use the release tag so the screenshots and help match the installed version. The installed icon comes from the package. External catalog artwork can refresh separately.
