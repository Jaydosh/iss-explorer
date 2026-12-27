# ISS Explorer

An interactive 3D model of the International Space Station.

- `npm install`: install the tools (once)
- `npm run dev`: run the site on this computer
- `npm run build`: make the version to publish, in `dist/`
- `npm run experiments`: get NASA's latest experiment list (a few seconds)
- `npm run check`: make sure the experiment data is complete before publishing
- `npm run model`: rebuild the web model from NASA's original (about 2 minutes)

`npm run model` needs NASA's original at `source/nasa-model/iss-igoal.glb`. It is too big for GitHub,
so download "International Space Station (ISS) (D) (IGOAL)" from https://github.com/nasa/NASA-3D-Resources.
The finished web model, `public/models/iss.glb`, is part of this project.

## Publishing and the weekly refresh

The site is at https://jaydosh.github.io/iss-explorer/. `.github/workflows/site.yml` rebuilds it on GitHub
after every change to `main`, and every Monday it also gets NASA's latest experiment list first.
If NASA's service can't be reached (it tries several times, and again six hours later) or `npm run check` finds a problem, nothing is published and the old site stays up.

The refresh covers experiment names, topics, agencies and record dates. It saves its changes to GitHub, so
run `git pull` before working on another copy. Everything else (plain names, places, latest news, docked
spacecraft, module status) is updated by hand.

## Module facts

The info panels read from `src/modules.js` (modules and docking ports) and `src/outside.js` (docked
spacecraft, experiments, solar wings, robots and the backbone): purpose, launch, size, builder,
status and source links. Status goes out of date, so when you update one, change `CHECKED` at the
top of `src/modules.js` too.
A status is marked as a report, not a fact, when neither NASA nor Roscosmos has confirmed it.

## Experiments

The list combines two files:

- `src/nasa-list.json` is NASA's own list for the current crew: names, topics, agencies and the date each
  record was updated. `npm run experiments` replaces it, for whichever crew is aboard, and prints
  what is new or gone.
- `src/experiments.js` holds the plain names, descriptions, places and sources, written by hand. NASA's
  list never says where anything is, so a new entry shows "Location unknown" until you add it here.

What the location labels mean:

- **Confirmed**: a source says it is in, or attached to, that part. Some sources are older; each shows its date.
- **Likely**: worked out from something else, such as the equipment it uses.
- **Unknown**: no source found names a place, or it is worn, carried or measured on the ground.

Limits: being on NASA's list means planned for this crew, not running today. The list has no Russian
experiments, so only the few that NASA's posts describe are here.

## Accuracy notes

- NASA's web file is mirrored left to right. `scripts/build-model.mjs` corrects it.
- Hulls and logos are within about 0.2 mm of NASA's file; small hardware is within about 1.5 cm in most places.
- NASA's file is a snapshot. `scripts/corrections.mjs` brings it up to December 26, 2026: solar arrays
  7 and 8 added, NICER moved to Cygnus XL, ASIM moved, STP-H8 and STP-H9 swapped, AWE and STP-H7 removed.
- `src/additions.js` draws what NASA's file lacks: the six docked spacecraft, and four newer
  experiments as plain boxes. Overall size and place are right; surface detail is approximate, and so
  is how each ship is turned at its port. When a ship leaves or arrives, edit `PLACES` there, plus its
  entries in `src/parts.js` and `src/outside.js`.
- Not known, so approximate or left as NASA had it: where on Cygnus NICER sits, whether NREP has been
  removed, which spare parts are on which carrier, and where the robotic arms are today.
