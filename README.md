# Little Leap

A 2D platformer built with Phaser 4 and Vite. Collect stars, bounce on patrol enemies, and reach the flag while using forgiving jump timing to make each leap.

## Features

- **Coyote time:** jump for up to 115 ms after leaving a platform.
- **Jump buffering:** press jump up to 135 ms before landing to jump as soon as you touch down.
- **Enemy patrols:** avoid enemies or stomp them from above for bonus points.
- **Score and lives:** collect stars for 10 points, stomp enemies for 50, and try to finish with your three lives.
- **Responsive controls:** keyboard controls on desktop and on-screen controls on touch devices.
- **Restart and finish states:** restart at any time or replay after winning or running out of lives.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Left/Right arrows or A/D | Left and right buttons |
| Jump | Space, Up arrow, or W | Jump button |
| Restart after game over or win | R | Restart button |

## Run locally

Requires Node.js and npm.

```sh
npm install
npm run dev -- --host
```

Vite prints a local URL when the development server starts.

## Production build

```sh
npm run build
npm run preview
```
