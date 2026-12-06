# PORTRAIT EYES

A psychological horror observation browser game built with HTML5 Canvas, CSS3, JavaScript, and the Web Audio API.

## Overview
Observe a gallery of 16 unique oil-painted portraits, look away as darkness falls, and identify which portraits subtly changed before time runs out.

## Project Structure
- `index.html` — Game layout, HUD, menus, modals, and screens
- `style.css` — Gothic horror palette, responsive gallery grid, animations, and overlays
- `portrait-engine.js` — Procedural oil-painting renderer (16 distinct portraits, antique frames, canvas texture, and randomized multi-state change engine)
- `audio.js` — Web Audio API procedural horror soundscape (ambience, wind, creaks, whispers, chimes, warning ticks)
- `game.js` — Centralized state machine, 3 haunted environments, timers, scoring, LocalStorage persistence, and controls
- `assets/` — Custom SVG UI ornaments, thumbnails, cobweb/grain overlays, typography, and synth presets

## Levels
1. **The Forgotten Gallery (Easy)** — 6 portraits, 15s observation, 4s look-away, 2 changes, 25s identification.
2. **The Whispering Hall (Medium)** — 8 portraits, 12s observation, 5s look-away, 3 changes, 22s identification, combo bonuses.
3. **The Last Portrait (Hard)** — 10 portraits, 10s observation, 6s look-away, 4 changes (including multi-detail mutations), 20s identification, plus cinematic ending.

## Running Locally
Open `index.html` directly in any modern browser (Chrome, Edge, Firefox), or serve the `Portrait-Eyes/` directory over any static HTTP server.
