# Cosmos 3D

Cosmos 3D is a browser-based space explorer. Search and visit stars, planets,
galaxies, and other objects; inspect exoplanet data; take guided tours; or land
on Earth and explore a 3D world with a driveable car.

## Features

- Explore a 3D universe with searchable objects, labels, and object details.
- Browse discoveries and a catalogue of exoplanets.
- Follow a guided tour through notable space objects.
- Land on Earth to look around its surface and explore the World mode.
- In World mode, drive different car designs, customize paint, adjust weather
  and time, visit the Lost City, or play the Hill Climb mini-game.
- Choose visual themes and adjust the World rendering quality.

## Run locally

No build step or JavaScript package installation is required. The app loads
Three.js and fonts from CDNs, so an internet connection is needed for those
resources.

From the repository directory, start a local web server:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a modern desktop browser. You can also open
`index.html` directly, but using a local server is recommended for consistent
browser behavior.

## Controls

### Space explorer

- Drag to orbit the view; scroll to zoom.
- Click a space object to visit it.
- Use the search box to find objects.
- Press `+` / `-` to zoom, and `H` or `F` to show or hide the interface.

### World driving

- Select **World**, then choose a car and click **Drive Garage Car**.
- Use the arrow keys to accelerate, brake, and steer. `W`/`A`/`S`/`D` are
  also supported.
- Press `C` to cycle camera views, `H` to honk, and `Esc` to leave the car.
- Use **Find Home Base**, **Find Lost City**, and **Garage** to navigate.

### Hill Climb

- Open **Hill Climb** from World mode.
- Use `W` or `→` to accelerate, `S` or `←` to brake, and `A`/`↑` or `D`/`↓`
  to lean.
- Press `R` to restart and `Esc` to exit.

## Project files

- `index.html` — main application, interface, and space scene.
- `world.js` — Earth World mode, driving, and Hill Climb gameplay.
- `exodata.js` — bundled exoplanet catalogue used by the app.
- `code.py` — optional script to refresh `exodata.js`.

## Refresh exoplanet data

The bundled `exodata.js` works without running the data script. To fetch a new
catalogue, use Python 3:

```bash
python3 code.py
```

The script uses Python's standard library, requests data from the NASA
Exoplanet Archive, and falls back to the Open Exoplanet Catalogue if NASA is
unavailable. It overwrites `exodata.js`, so keep a copy first if you need to
preserve the current snapshot. Internet access is required.
