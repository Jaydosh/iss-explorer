# ISS Explorer

An interactive 3D model of the International Space Station.

- `npm install`: install the tools (once)
- `npm run dev`: run the site on this computer
- `npm run build`: make the version to publish, in `dist/`
- `npm run experiments`: get NASA's latest experiment list (a few seconds)
- `npm run check`: make sure the experiment data is complete before publishing
- `npm run places`: rebuild the place names from the Natural Earth maps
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
top of `src/modules.js` too. If you recheck only some panels, give those a `checked` date of their own instead.
The cooling repair has its own text and date there: `COOLING_TEXT`, `SECOND_WALK_TEXT` and `REPAIR_CHECKED`.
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

## Headline and moving panels

Both work in the visitor's browser, so they stay current without a rebuild.

- **Headline** (`src/headline.js`): the newest post from NASA's space station blog feed. It is hidden if the feed can't be reached.
- **Solar wings and radiators** (`src/panels.js`): NASA's public live feed gives the angle of all 12 joints
  (`src/telemetry.js`). When it is silent, the page estimates them, and it switches back by itself.
  - Solar wings: turned to face the Sun, using the station's orbit (`src/orbit.js`, data from CelesTrak, or
    wheretheiss.at if that fails). The main joints were within 3 degrees of NASA's own readings 90% of
    the time in August 2025 (far off during occasional special manoeuvres). Single wings can be tens of degrees off, because NASA often turns them partly away on purpose.
  - Radiators: the angle last reported, on December 11, 2026. Update `LAST_SEEN` and the two angles if a newer one is known.
  - During the station's normal short gaps in contact, wings and radiators keep their last reading for up to two hours.
- The feed has been down since about December 12, 2026. The switch was tested with a stand-in feed, not yet with NASA's.
- What zero means for each joint comes from [NASA's TFAWS 2015 course](https://tfaws.nasa.gov/wp-content/uploads/TFAWS2015-SC-ISS-Payload-Thermal-Design.pdf)
  (slides 32 to 34), and was checked against recorded readings.
- The light on the model is fixed for a clear view. It does not show where the Sun is.

## Earth behind the station

`src/earth.js` draws Earth at true scale, turned to where the station is now, on its own canvas under the
station's. Position is within about 10 km and height within about 10 km of an independent tracker.

- The picture is NASA's cloud-free Blue Marble (shaded relief and sea floor), from NASA GIBS: `public/earth/earth-8k.jpg`,
  and `earth-4k.jpg` for phones. One pixel is about 5 km, so the ground looks soft when you look straight down.
- The night side is dimmed, not black, so you can still see where the station is.
- `src/places.js` names the country or sea below, using outlines from Natural Earth (public domain). They are coarse,
  so names near borders and coasts can be off by tens of kilometres, and small islands are missing. The names and
  borders are Natural Earth's.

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
