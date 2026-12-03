# GOLFFELLAS · Cart Path Only: Arizona

A pixel-art arcade golf game for the browser, starring a real Arizona golf crew: Big Jesse, Brandon, Load, Eric, Weezy, Lil Jesse, Max, Matt, Pablo and Jerald.

No build step and no dependencies. It's plain HTML, CSS and JavaScript.

## Modes

- **Cart Dash**: four golfers race their carts around the course and finish each hole on foot. Rank is time plus 30 seconds per stroke. Pick up item boxes along the way. Play a Quick Race or a 3-hole Cup.
- **Tournament**: the Arizona Desert Cup, 1 human + 3 CPU golfers over three holes, with an optional walk through the Back Lot.
- **Golf Adventure**: ring challenges on real shot lines.
- **Practice**: any hole, any golfer.

## Highlights

- **Hole dioramas:** each hole opens as a tilted pixel model on an earth slab before the camera flyover.
- **Green Read:** while you putt, a mini model of the green shows the slope, the downhill direction and your aim line.

Press kit: [golffellas.victorianuestra.com/press](https://golffellas.victorianuestra.com/press/)

## Run it locally

The game loads JSON and images with `fetch`, so it has to be served over HTTP. Opening `index.html` straight from disk won't work.

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Any static server works. You can deploy it as-is to GitHub Pages, Netlify or Vercel.

## Controls

| | Desktop | Touch (portrait, one hand) |
|---|---|---|
| Aim | ← → / A D | ◀ ▶ buttons |
| Club | ↑ ↓ | Club buttons |
| Swing | Space (start, set power, hit the green window) | SWING |
| Cart: drive | Arrows / WASD, Shift = turbo, Space = handbrake, E = park and walk, I = item, R = reset | Drag to steer, GAS / BRAKE / TURBO |

## Music

The soundtrack is `music/bluenote-1996.mp3`, a 71-minute live set that loops and resumes where it left off. The file is **not** in this repository because it's a third-party recording. To hear it, drop your own copy at that path. Without it, the game plays its built-in chiptune loop.

## Layout

```
index.html            markup, styles, overlays
game.js               the whole game (one script)
data/                 golfer roster
sprites/              golfers, carts, cars, items, Back Lot art
ui/ sfx/ vfx/         interface art, sound effects, effect sheets
press/                press kit page, screenshots, fact sheet, zip
vendor/               Aura Clash UI, Sakuga VFX (MIT)
manifest.webmanifest  installable PWA, portrait
```

## Credits

See [CREDITS.txt](CREDITS.txt). Kenney packs are CC0. Aura Clash UI and Sakuga VFX are MIT. The control icons are original art made for this game. The golfer, cart and poster art belongs to the game's owner.
