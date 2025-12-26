#!/bin/bash
# Generate app icons from SVG for Tauri

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ICONS_DIR="$PROJECT_DIR/src-tauri/icons"
SVG_FILE="$PROJECT_DIR/public/silmaril-icon.svg"

echo "Generating icons from $SVG_FILE..."

mkdir -p "$ICONS_DIR"

# Check if rsvg-convert is available (from librsvg)
if command -v rsvg-convert &> /dev/null; then
    CONVERTER="rsvg-convert"
elif command -v convert &> /dev/null; then
    CONVERTER="imagemagick"
else
    echo "Error: Neither rsvg-convert nor ImageMagick found."
    echo "Install with: brew install librsvg"
    exit 1
fi

if [ "$CONVERTER" = "rsvg-convert" ]; then
    # PNG icons
    rsvg-convert -w 32 -h 32 "$SVG_FILE" > "$ICONS_DIR/32x32.png"
    rsvg-convert -w 128 -h 128 "$SVG_FILE" > "$ICONS_DIR/128x128.png"
    rsvg-convert -w 256 -h 256 "$SVG_FILE" > "$ICONS_DIR/128x128@2x.png"
    rsvg-convert -w 512 -h 512 "$SVG_FILE" > "$ICONS_DIR/icon.png"

    # For ICO (Windows), we need multiple sizes
    rsvg-convert -w 16 -h 16 "$SVG_FILE" > "$ICONS_DIR/icon-16.png"
    rsvg-convert -w 24 -h 24 "$SVG_FILE" > "$ICONS_DIR/icon-24.png"
    rsvg-convert -w 48 -h 48 "$SVG_FILE" > "$ICONS_DIR/icon-48.png"

elif [ "$CONVERTER" = "imagemagick" ]; then
    convert -background none -resize 32x32 "$SVG_FILE" "$ICONS_DIR/32x32.png"
    convert -background none -resize 128x128 "$SVG_FILE" "$ICONS_DIR/128x128.png"
    convert -background none -resize 256x256 "$SVG_FILE" "$ICONS_DIR/128x128@2x.png"
    convert -background none -resize 512x512 "$SVG_FILE" "$ICONS_DIR/icon.png"
fi

# Generate ICNS for macOS using iconutil
if command -v iconutil &> /dev/null; then
    ICONSET_DIR="$ICONS_DIR/icon.iconset"
    mkdir -p "$ICONSET_DIR"

    if [ "$CONVERTER" = "rsvg-convert" ]; then
        rsvg-convert -w 16 -h 16 "$SVG_FILE" > "$ICONSET_DIR/icon_16x16.png"
        rsvg-convert -w 32 -h 32 "$SVG_FILE" > "$ICONSET_DIR/icon_16x16@2x.png"
        rsvg-convert -w 32 -h 32 "$SVG_FILE" > "$ICONSET_DIR/icon_32x32.png"
        rsvg-convert -w 64 -h 64 "$SVG_FILE" > "$ICONSET_DIR/icon_32x32@2x.png"
        rsvg-convert -w 128 -h 128 "$SVG_FILE" > "$ICONSET_DIR/icon_128x128.png"
        rsvg-convert -w 256 -h 256 "$SVG_FILE" > "$ICONSET_DIR/icon_128x128@2x.png"
        rsvg-convert -w 256 -h 256 "$SVG_FILE" > "$ICONSET_DIR/icon_256x256.png"
        rsvg-convert -w 512 -h 512 "$SVG_FILE" > "$ICONSET_DIR/icon_256x256@2x.png"
        rsvg-convert -w 512 -h 512 "$SVG_FILE" > "$ICONSET_DIR/icon_512x512.png"
        rsvg-convert -w 1024 -h 1024 "$SVG_FILE" > "$ICONSET_DIR/icon_512x512@2x.png"
    elif [ "$CONVERTER" = "imagemagick" ]; then
        convert -background none -resize 16x16 "$SVG_FILE" "$ICONSET_DIR/icon_16x16.png"
        convert -background none -resize 32x32 "$SVG_FILE" "$ICONSET_DIR/icon_16x16@2x.png"
        convert -background none -resize 32x32 "$SVG_FILE" "$ICONSET_DIR/icon_32x32.png"
        convert -background none -resize 64x64 "$SVG_FILE" "$ICONSET_DIR/icon_32x32@2x.png"
        convert -background none -resize 128x128 "$SVG_FILE" "$ICONSET_DIR/icon_128x128.png"
        convert -background none -resize 256x256 "$SVG_FILE" "$ICONSET_DIR/icon_128x128@2x.png"
        convert -background none -resize 256x256 "$SVG_FILE" "$ICONSET_DIR/icon_256x256.png"
        convert -background none -resize 512x512 "$SVG_FILE" "$ICONSET_DIR/icon_256x256@2x.png"
        convert -background none -resize 512x512 "$SVG_FILE" "$ICONSET_DIR/icon_512x512.png"
        convert -background none -resize 1024x1024 "$SVG_FILE" "$ICONSET_DIR/icon_512x512@2x.png"
    fi

    iconutil -c icns -o "$ICONS_DIR/icon.icns" "$ICONSET_DIR"
    rm -rf "$ICONSET_DIR"
    echo "Generated icon.icns"
fi

# Generate ICO for Windows
if command -v convert &> /dev/null; then
    convert "$ICONS_DIR/icon-16.png" "$ICONS_DIR/icon-24.png" "$ICONS_DIR/32x32.png" "$ICONS_DIR/icon-48.png" "$ICONS_DIR/icon.ico" 2>/dev/null || \
    convert "$ICONS_DIR/32x32.png" "$ICONS_DIR/icon.ico"
    echo "Generated icon.ico"
fi

echo "Icons generated successfully in $ICONS_DIR"
ls -la "$ICONS_DIR"
