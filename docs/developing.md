# For developers

You need [Bun](https://bun.sh).

```
bun install
bun start
bun run check
bun run build
```

`check` looks for type errors, and `build` makes the public version in `dist`. Every push to `main` publishes the game to GitHub Pages.

## Where things are

| File | What it does |
| --- | --- |
| `src/sim.ts` | All the rules. It knows nothing about pictures or buttons, and runs 20 steps a second |
| `src/path.ts` | Finds the way around water, trees and walls |
| `src/constants.ts` | Every number, cost and species |
| `src/land.ts` | Makes the land, rivers, nests and tribes |
| `src/view.ts` | Draws the world |
| `src/models.ts`, `src/rig.ts` | The 3D models and how they move |
| `src/main.ts` | Mouse, touch, keys, buttons, goals and menus |
| `src/walls.ts` | Planning walls |
| `src/bag.ts`, `src/family.ts` | The bag and the family tree |
| `src/icons.ts` | Pictures for the buttons |
| `src/sound.ts` | All sounds and music, made in code |
| `src/save.ts`, `src/settings.ts` | Saving the world and the settings |
| `src/debug/` | The debug window and the asset viewer |

The buttons only change the world through `sim.cmd`. Every order goes through that one place.

## Before every commit

- Run `bun run check`.
- Update this guide in the same commit when something changes for the player.
- Keep it to one feature per commit.

## Debug window

Press the key above Tab, or the Debug button. You can change every number while you play, add things, and see live stats. Add `?assets` to the address for the asset viewer. Neither is part of the public version.
