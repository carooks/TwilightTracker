# Battle Visual Improvements

## What's New 🎨

### Enhanced Visual Effects
1. **Animated Starfield Background**
   - 3 layers of stars with different speeds
   - Twinkling effect on nearby stars
   - Depth perception with parallax movement

2. **Laser Beam Combat**
   - Dynamic laser beams during dice rolls
   - Color gradient from attacker to defender
   - Glowing impact flashes
   - Realistic pulsing animation

3. **Improved Explosions**
   - 30 explosion particles (orange, gold, red)
   - 15 yellow sparks with motion trails
   - Glowing particle effects
   - Gravity simulation for debris

4. **Better Sprite Rendering**
   - Larger sprites (3.5x scale vs 2.5x)
   - Team color glow effects
   - Color tint overlay (25% team color)
   - Smooth alpha blending

5. **Enhanced Ship Effects**
   - Engine glow trails
   - Shadow effects around ships
   - Smooth retreat animations
   - Fade-out during destruction

## Sprite Background Removal

### Option 1: Python Script (Automatic) ⭐
```bash
# Install Pillow if needed
pip install Pillow

# Run the script
python scripts/remove_backgrounds.py
```

The script offers 3 methods:
- **White threshold** - Removes pixels above RGB threshold (good for white/light backgrounds)
- **Smart detection** - Detects corner color and removes it (good for uniform backgrounds)
- **Both** - Saves two versions to compare

### Option 2: Online Tools (No Installation)
- **remove.bg** - https://www.remove.bg/ (best quality, AI-powered)
- **PhotoScissors** - https://photoscissors.com/
- **Clipping Magic** - https://clippingmagic.com/

### Option 3: Manual Editing
**GIMP (Free)**
1. Open image
2. Layer → Transparency → Add Alpha Channel
3. Select → By Color (click background)
4. Edit → Clear
5. Export as PNG

**Photoshop**
1. Open image
2. Magic Wand tool (W)
3. Click background
4. Delete
5. Save as PNG-24 with transparency

### Option 4: Don't Remove! (Works Anyway)
The battle canvas now applies team colors even with backgrounds:
- Colored glows hide backgrounds
- Multiply blend mode adds tint
- Shadow effects create depth

**Note:** Transparent PNGs will look better, but white backgrounds work OK!

## Performance Notes

The canvas now renders:
- 100+ animated stars
- 30-50 particles per explosion
- Real-time laser beams
- Glowing effects

Runs smoothly at 60 FPS on modern browsers.

## Customization

### Adjust Sprite Size
In `BattleCanvas.tsx` line ~292:
```typescript
const spriteSize = size * 3.5; // Change multiplier
```

### Adjust Team Color Tint
In `BattleCanvas.tsx` line ~306:
```typescript
ctx.globalAlpha = 0.25 * newShip.alpha; // Change 0.25 to 0-1
```

### More Explosions
In `BattleCanvas.tsx` line ~163:
```typescript
for (let j = 0; j < 30; j++) { // Increase for more particles
```

### Laser Frequency
In `BattleCanvas.tsx` line ~485:
```typescript
if (Math.sin(time + i * 1.5 + j * 2.3) > 0.7) { // Lower threshold = more lasers
```

## Future Improvements

Potential additions:
- Shield bubble effects when sustaining damage
- Warp-in effects for new ships
- Camera shake on explosions
- Slow-motion for critical hits
- Victory celebration effects
- Debris persistence
- Faction-specific ship sprites
- 3D-style ship rotation during combat
- Nebula/asteroid backgrounds
- Sound-reactive visuals

Enjoy the enhanced battle experience! 🚀
