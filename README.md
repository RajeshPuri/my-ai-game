# Neon Coast

A compact, modular 1980s tropical neon open-world prototype built with Three.js and Vite. All geometry and CanvasTextures are generated locally; no external models, images, fonts, or texture URLs are required.

## Features

- Sunset 4x4 oceanfront city with pastel Art Deco hotels, neon trims, palms, beach, boardwalk, road markings, and textured streets.
- Articulated player and eight pedestrians walking continuous sidewalk loops, with on-foot sprint/jump and smooth enter/exit animations.
- Five drivable 80s-style sports cars, three boulevard traffic cars following road loops, and police cruisers with arcade steering, handbrake drift, clearcoat paint, impact bounce, and AABB building/perimeter collisions.
- Magenta checkpoint beacons award $250; NPC/traffic impacts raise wanted stars and bring police pursuit.
- Mouse-drag chase camera, speed-reactive FOV, retro HUD, and a live radar minimap.

## Controls

| Action | Control |
| --- | --- |
| Move / drive | WASD or arrow keys |
| Sprint | Shift |
| Jump | Space |
| Enter / exit a nearby vehicle | E |
| Reset to the starting area | R |
| Orbit camera | Drag the mouse over the game |
| Handbrake drift while driving | Hold Space |

## Run locally

Requires Node.js and npm.

```sh
npm install
npm run dev -- --host
```

## Production build

```sh
npm run build
npm run preview
```
