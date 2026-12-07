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

## Live sky

The course follows the player's own local time and weather: day, golden hour, night, clouds, fog, rain, snow and thunderstorms, plus the real wind speed (capped at 25 mph) for each new round. The game asks for location after the first tap on Start. If the player says no, it uses Scottsdale, AZ weather. Readings come from Open-Meteo (free, no key) and refresh every 15 minutes. At night, light towers along each hole switch on: their beams light pools on the tee, down the fairway and around the green, and the rest of the course stays dark. Turn it all off under Menu → Live sky.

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

The soundtrack is `music/bluenote-1996.mp3`, Alex Rose live at the Bluenote, Hoxton Square, London 1996 (71 minutes, mono 48 kbps). It loops and resumes where it left off. If the file is missing, the game plays its built-in chiptune loop.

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
