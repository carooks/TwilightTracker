# Asset Placeholders

This document lists all asset placeholders referenced throughout the application. Replace these TODO comments with actual image files as they become available.

## Required Assets

### Logo & Branding
- **`/assets/logo-main.svg`** - Main application logo
  - Used in: `GameSetup.tsx` (header)
  - Recommended size: 60px height
  - Format: SVG (scalable vector)

### Backgrounds
- **`/assets/bg-starfield.png`** - Space-themed starfield background
  - Used in: `index.css` (body background)
  - Recommended size: 1920x1080 or larger
  - Format: PNG with transparency
  - Should be dark/subtle to not interfere with readability

### Phase Icons
- **`/assets/icon-phase-strategy.svg`** - Strategy phase icon
  - Color theme: Violet (#8b5cf6)
  - Recommended size: 16x16px
  
- **`/assets/icon-phase-action.svg`** - Action phase icon
  - Color theme: Teal (#14b8a6)
  - Recommended size: 16x16px
  
- **`/assets/icon-phase-status.svg`** - Status phase icon
  - Color theme: Gold (#fbbf24)
  - Recommended size: 16x16px
  
- **`/assets/icon-phase-agenda.svg`** - Agenda phase icon
  - Color theme: Magenta (#d946ef)
  - Recommended size: 16x16px

### Feature Icons
- **`/assets/icon-player-active.svg`** - Active player indicator icon
  - Used in: `PlayerRow.tsx` (current player marker)
  - Recommended size: 16x16px
  - Format: SVG with gold/bright accent color

- **`/assets/icon-battle.svg`** - Battle/combat icon
  - Used in: Potential future use in battles panel
  - Recommended size: 20x20px
  - Format: SVG

- **`/assets/icon-export.svg`** - Data export icon
  - Used in: Potential future use in data export panel
  - Recommended size: 20x20px
  - Format: SVG

- **`/assets/icon-round-summary.svg`** - Round summary/statistics icon
  - Used in: Potential future use in rounds tab
  - Recommended size: 20x20px
  - Format: SVG

## Implementation Notes

1. All SVG icons should use the dark space theme color palette:
   - Primary: #e5e7eb (light gray)
   - Accents: #fbbf24 (gold), #06b6d4 (cyan), #2563eb (blue)
   - Phase-specific colors as listed above

2. Images should be optimized for web (compressed, appropriate resolution)

3. Background images should complement the dark theme without reducing text readability

4. To implement an asset, simply:
   - Add the file to the `/public/assets/` directory
   - Uncomment the corresponding TODO line in the component
   - Adjust sizing/styling as needed

## File Structure
```
public/
└── assets/
    ├── logo-main.svg
    ├── bg-starfield.png
    ├── icon-phase-strategy.svg
    ├── icon-phase-action.svg
    ├── icon-phase-status.svg
    ├── icon-phase-agenda.svg
    ├── icon-player-active.svg
    ├── icon-battle.svg
    ├── icon-export.svg
    └── icon-round-summary.svg
```

## Current Status

All asset locations are marked with `/* TODO: ... */` comments in the source code. Search for "TODO: Add" or "TODO: Replace" to find implementation points.
