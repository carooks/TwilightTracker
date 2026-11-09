"""
Background removal script for TI4 ship sprites
Removes white/light backgrounds and makes them transparent

Usage:
    python remove_backgrounds.py

This will process all PNG files in the public/ directory and save
transparent versions with '_transparent' suffix (or overwrite originals).
"""

from PIL import Image
import os
from pathlib import Path

def remove_white_background(image_path, output_path=None, threshold=200):
    """
    Remove white background from an image and save as transparent PNG
    
    Args:
        image_path: Path to input image
        output_path: Path to save output (if None, overwrites original)
        threshold: RGB value threshold (0-255). Pixels above this become transparent
    """
    # Open image
    img = Image.open(image_path)
    
    # Convert to RGBA if not already
    img = img.convert("RGBA")
    
    # Get pixel data
    data = img.getdata()
    
    # Create new pixel data with transparency
    new_data = []
    for item in data:
        # If pixel is close to white (all RGB values above threshold), make it transparent
        if item[0] > threshold and item[1] > threshold and item[2] > threshold:
            new_data.append((255, 255, 255, 0))  # Transparent
        else:
            new_data.append(item)  # Keep original
    
    # Update image data
    img.putdata(new_data)
    
    # Save result
    output = output_path if output_path else image_path
    img.save(output, "PNG")
    print(f"✓ Processed: {os.path.basename(image_path)}")

def remove_background_smart(image_path, output_path=None):
    """
    Smarter background removal that detects the most common edge color
    and removes it (usually the background)
    """
    img = Image.open(image_path)
    img = img.convert("RGBA")
    
    # Sample corner pixels to determine background color
    width, height = img.size
    corners = [
        img.getpixel((0, 0)),
        img.getpixel((width-1, 0)),
        img.getpixel((0, height-1)),
        img.getpixel((width-1, height-1))
    ]
    
    # Use most common corner color as background (assume uniform background)
    bg_color = max(set(corners), key=corners.count)[:3]  # Get RGB only
    
    # Remove background color with some tolerance
    data = img.getdata()
    new_data = []
    tolerance = 30  # Color tolerance
    
    for item in data:
        # Check if pixel is close to background color
        if all(abs(item[i] - bg_color[i]) < tolerance for i in range(3)):
            new_data.append((255, 255, 255, 0))  # Transparent
        else:
            new_data.append(item)  # Keep original
    
    img.putdata(new_data)
    
    output = output_path if output_path else image_path
    img.save(output, "PNG")
    print(f"✓ Smart processed: {os.path.basename(image_path)} (removed {bg_color})")

def process_all_sprites():
    """Process all PNG files in public/ directory"""
    public_dir = Path(__file__).resolve().parent.parent / "public"
    
    if not public_dir.exists():
        print("❌ public/ directory not found!")
        return
    
    # Find all PNG files
    png_files = list(public_dir.glob("*.png"))
    
    if not png_files:
        print("❌ No PNG files found in public/")
        return
    
    print(f"\n🎨 Found {len(png_files)} PNG files to process\n")
    
    # Ask user for processing method
    print("Choose background removal method:")
    print("  1. White background removal (threshold-based)")
    print("  2. Smart background detection (corner-based)")
    print("  3. Both methods (save separate files)")
    
    choice = input("\nEnter choice (1/2/3): ").strip()
    
    # Ask about overwriting
    overwrite = input("Overwrite original files? (y/n): ").strip().lower() == 'y'
    
    print("\n🚀 Processing...\n")
    
    for png_file in png_files:
        # Skip background.png
        if png_file.name == "background.png":
            continue
        
        try:
            if choice == "1":
                # White background removal
                if overwrite:
                    remove_white_background(str(png_file))
                else:
                    output = png_file.parent / f"{png_file.stem}_transparent.png"
                    remove_white_background(str(png_file), str(output))
                    
            elif choice == "2":
                # Smart background detection
                if overwrite:
                    remove_background_smart(str(png_file))
                else:
                    output = png_file.parent / f"{png_file.stem}_transparent.png"
                    remove_background_smart(str(png_file), str(output))
                    
            elif choice == "3":
                # Both methods
                output1 = png_file.parent / f"{png_file.stem}_white_removed.png"
                output2 = png_file.parent / f"{png_file.stem}_smart_removed.png"
                remove_white_background(str(png_file), str(output1))
                remove_background_smart(str(png_file), str(output2))
                
        except Exception as e:
            print(f"❌ Error processing {png_file.name}: {e}")
    
    print("\n✅ Done! Check your public/ folder for results\n")

if __name__ == "__main__":
    print("=" * 60)
    print("  TI4 Sprite Background Remover")
    print("=" * 60)
    
    try:
        process_all_sprites()
    except KeyboardInterrupt:
        print("\n\n⚠️  Cancelled by user")
    except Exception as e:
        print(f"\n❌ Error: {e}")
