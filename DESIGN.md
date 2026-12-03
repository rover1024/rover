# DESIGN.md — Rover Personal Homepage

## Design Philosophy
Original synthesis of **Obsidian Linear × Bento** (Dark Mode) and **Monolith Ivory Bento** (Light Mode), engineered as a single-page flagship showcase for a Software Engineer (`Rover`, `@rover1024`).

- **Zero AI Slop**: No cliché rainbow gradients, no emoji placeholders, no floating decorative orbs, no manufactured stats.
- **Single-Page Cohesion**: Identity, 5 social brand icons, interactive 3D XPENG Next P7 showcase, free live Guangzhou Leaflet map, expandable project index, and engineering stack live on one unified 12-column Bento canvas.

## Color Tokens
### Dark Mode (Obsidian Linear)
- `--surface-bg`: `#050608`
- `--surface-card`: `#0b0d11`
- `--surface-elevated`: `#12151d`
- `--ink-primary`: `#f4f5f7`
- `--ink-secondary`: `#9097a5`
- `--border-subtle`: `rgba(255, 255, 255, 0.08)`
- `--accent-primary`: `#7c8cff`

### Light Mode (Monolith Ivory — Default)
- `--surface-bg`: `#f2f2f5`
- `--surface-card`: `#ffffff`
- `--surface-elevated`: `#f8f9fb`
- `--ink-primary`: `#111114`
- `--ink-secondary`: `#5a5c66`
- `--border-subtle`: `rgba(17, 17, 20, 0.08)`
- `--accent-primary`: `#4f5bff`

## Typography
- Primary UI: `Inter` (-0.035em display tracking, crisp hierarchy)
- Metadata & Telemetry: `JetBrains Mono` (coordinates, UTC+8 clock, HUD badges)

## Interactive Signatures
1. **Pointer-Tracking Optical Spotlight** (`--mx` / `--my` radial specular sheen on every Bento card).
2. **True 3D XPENG Next P7** (Three.js / R3F parametric fastback, liquid silver clearcoat, **4-spoke X-shaped cleaver aero wheels**, 360° drag `OrbitControls`, live DRL & active rear spoiler controls).
3. **Interactive Guangzhou Map** centers on Swasey Hall at Sun Yat-sen University's Guangzhou South Campus. Leaflet displays Amap satellite imagery and Chinese or English street tiles.
4. **Instant In-Place Bilingual Toggle** (`中文 / EN`) and **Dark / Light Theme Switch**.
