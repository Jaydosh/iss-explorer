// Facts for docked spacecraft and everything outside the modules. Same rules as modules.js, but only
// `purpose`, `state`, `label`, `status` and `sources` are required; leave out what no source gives.
import { nasa, post, wiki, ELEMENTS, DLR, COOLING, REDOCK, REPAIR_CHECKED, SECOND_WALK, SECOND_WALK_TEXT } from './modules.js';

const science = (page, title) => [`NASA Science: ${title}`, `https://science.nasa.gov/mission/${page}/`];
const gunter = (page, title) => [`Gunter's Space Page: ${title}`, `https://space.skyrocket.de/doc_sdat/${page}.htm`];
const eoportal = (page, title) => [`eoPortal: ${title}`, `https://www.eoportal.org/satellite-missions/${page}`];

const REVIEW = ['NASA, Nov 2026: Review of Earth science missions (PDF)', 'https://assets.science.nasa.gov/content/dam/science/esd/earth-science-division/key-documents/2026%20NASA%20Earth%20Science%20Senior%20Review%20Summary%20Report%20FINAL%20-%2011172026.pdf'];
const OCO_ALERT = ['NASA Earthdata, Dec 2026: OCO-3 enters safe mode', 'https://www.earthdata.nasa.gov/data/alerts-outages/oco-3-enters-safe-mode-following-iss-anomaly'];
const KIBO = wiki('Kibo_(ISS_module)', 'Kibo and its outside experiments');
const COLUMBUS_OUT = wiki('Columbus_External_Payload_Facility', 'Outside experiments on Columbus');
const CARRIERS = wiki('ExPRESS_Logistics_Carrier', 'Logistics carriers');
const PLATFORMS = wiki('External_stowage_platform', 'Stowage platforms');
const TRUSS = wiki('Integrated_Truss_Structure', 'Truss structure');
const POWER = wiki('Electrical_system_of_the_International_Space_Station', 'Electrical system');
const COOLING_PDF = ['NASA: Cooling system overview (PDF)', 'https://www.nasa.gov/wp-content/uploads/2021/02/473486main_iss_atcs_overview.pdf'];
const SPACEWALK = post('12/24/astronauts-complete-first-spacewalk-for-thermal-repairs', 'Dec 24: First repair spacewalk');
const SIX_SHIPS = post('12/01/cygnus-xl-installed-on-station-for-cargo-operations', 'Dec 1: Cygnus XL installed');
const LAST_ARRAY = post('11/05/spacewalkers-install-final-roll-out-solar-array', 'Nov 5: Last roll-out array installed');
const POWER_UP = post('11/06/spacewalk-cleanup-biomedical-science-and-maintenance-wrap-up-week', 'Nov 6: Power upgrade complete');
const NICER_END = post('12/16/x-ray-telescope-ends-operations-crew-works-science-and-spacesuits', 'Dec 16: NICER ends operations');

const SIMPLE_SHIP = 'This ship isn\'t in NASA\'s 3D file, so a simplified shape is shown. Its overall size and port are right. Surface details, and the way it is turned at the port, are approximate.';
const SIMPLE_BOX = 'NASA\'s 3D file doesn\'t include this one, so a plain box marks its place. Its real shape is different.';
const KIBO_OFF = 'NASA says the December 21, 2026 cooling failure affected every experiment on Kibo\'s outside platform. They are expected to stay off at least until the repair spacewalks are finished. As of December 26, no report of them restarting was found.';
const NOT_NAMED = 'NASA\'s daily posts from mid-June to December 26, 2026 don\'t mention it by name.';
const PASSED_REVIEW = 'A NASA review published in November 2026 recommended keeping it running through 2029.';

const kiboExperiment = (facts) => ({
  location: 'Kibo outside platform', state: 'limited', label: 'Off because of the cooling failure', ...facts,
  status: facts.status ? `${KIBO_OFF} ${facts.status}` : KIBO_OFF,
  sources: [...facts.sources, OCO_ALERT],
});

const WING = {
  purpose: 'One of eight large solar wings that power the station. It turns to follow the Sun, and charges batteries for the time spent in Earth\'s shadow.',
  size: '35 by 12 m (115 by 39 ft)', mass: 1088, state: 'ok', label: 'In use, upgraded',
};
const wing = (channel, segment, launched, vehicle, upgraded, extra = []) => ({
  ...WING, launched, vehicle, location: `${segment} segment, power channel ${channel}`, attachedLabel: 'New array added', attached: upgraded,
  status: `A smaller, newer roll-out array now sits in front of the original wing. It adds more than 20 kilowatts. With all eight in place since November 2026, NASA says the station's power rose from 160 to 215 kilowatts.`,
  sources: [ELEMENTS, POWER, wiki('Roll_Out_Solar_Array', 'Roll-out solar arrays'), ...extra, POWER_UP],
});
const COPIED_ARRAY = 'This roll-out array was installed after NASA made its 3D file, so it is copied from a neighbouring wing.';

const progress = (number, name, facts) => ({
  purpose: 'An uncrewed Russian cargo ship. It brings food, water, fuel and equipment, can raise the station\'s orbit, and burns up on return filled with trash.',
  builder: 'Energia, for Roscosmos', length: 7.4, diameter: 2.72, span: 10.7, mass: 7280, note: `${SIMPLE_SHIP} The mass is at launch.`,
  state: 'ok', label: 'Docked', attachedLabel: 'Docked', ...facts,
  sources: [wiki(`Progress_MS-${number}`, name), wiki('Progress_MS', 'Progress MS spacecraft'), ...facts.sources, REDOCK],
});

const TRUSS_NOTE = 'The two joined segments launched together. The mass is for both, from DLR.';

export const OUTSIDE = {
  // ---------- Docked spacecraft ----------
  Ship_Dragon: {
    purpose: 'Brought four crew members to the station and will take them home. It stays docked so they can leave at any time.',
    launched: 'October 1, 2026', vehicle: 'SpaceX Falcon 9',
    attachedLabel: 'Docked', attached: 'October 1, 2026, at Harmony\'s forward port. Moved to the space-facing port on December 21, 2026',
    crew: 'Jessica Watkins and Luke Delaney (NASA), Joshua Kutryk (Canada), Sergey Teteryatnikov (Russia)',
    leaves: 'March 2027, planned', builder: 'SpaceX', length: 8.1, diameter: 4, mass: 12519,
    note: `${SIMPLE_SHIP} The length is with the nose closed. The mass is at launch.`,
    state: 'ok', label: 'Docked',
    status: 'This is the capsule named Grace. The crew moved it on December 21 to free the forward port for Starliner-1.',
    sources: [REDOCK, wiki('SpaceX_Crew-13', 'Crew-13'), wiki('SpaceX_Dragon_2', 'Dragon 2')],
  },
  Ship_Soyuz: {
    purpose: 'Brought three crew members to the station and will take them home. It stays docked so they can leave at any time.',
    launched: 'July 14, 2026', vehicle: 'Russian Soyuz-2.1a rocket',
    attachedLabel: 'Docked', attached: 'July 14, 2026, at Prichal\'s Earth-facing port',
    crew: 'Pyotr Dubrov and Anna Kikina (Russia), Anil Menon (NASA)', leaves: 'April 5, 2027, planned',
    builder: 'Energia, for Roscosmos', length: 7.48, diameter: 2.72, span: 10.7, mass: 7290, note: `${SIMPLE_SHIP} The mass is at launch.`,
    state: 'ok', label: 'Docked', status: 'NASA listed it at the station on December 21, 2026.',
    sources: [wiki('Soyuz_MS-29', 'Soyuz MS-29'), wiki('Soyuz_MS', 'Soyuz MS spacecraft'),
      post('09/04/spacesuits-exercise-and-cargo-ops-wrap-week-aboard-station', 'Sep 4: Soyuz MS-29 at Prichal'), REDOCK],
  },
  Ship_Cygnus: {
    purpose: 'An uncrewed US cargo ship. It brings supplies and experiments, can raise the station\'s orbit, and burns up on return filled with trash.',
    launched: 'November 29, 2026', vehicle: 'SpaceX Falcon 9, mission NG-25',
    attachedLabel: 'Attached', attached: 'December 1, 2026, to Unity\'s Earth-facing port, by the Canadarm2 robotic arm',
    leaves: 'May 2027, planned', builder: 'Northrop Grumman, with a cargo section by Thales Alenia Space',
    length: 7.89, diameter: 3.07, volume: 36, note: SIMPLE_SHIP,
    state: 'ok', label: 'Attached',
    status: 'The ship is named S.S. James "Jim" Lovell. The retired NICER telescope is stowed on its outside and will burn up with it.',
    sources: [SIX_SHIPS, NICER_END, wiki('Cygnus_NG-25', 'NG-25'), wiki('Cygnus_(spacecraft)', 'Cygnus spacecraft')],
  },
  Ship_Progress_95: progress(34, 'Progress MS-34', {
    launched: 'April 25, 2026 (UTC)', vehicle: 'Russian Soyuz-2.1a rocket',
    attached: 'April 28, 2026 (UTC), at Zvezda\'s rear port', leaves: 'Was planned for late 2026',
    status: 'Russia calls it Progress MS-34. NASA listed it at the station on December 21, 2026. The tunnel leading to this port is reported sealed; see Zvezda.',
    sources: [],
  }),
  Ship_Progress_96: progress(35, 'Progress MS-35', {
    launched: 'September 16, 2026', vehicle: 'Russian Soyuz-2.1b rocket',
    attached: 'September 19, 2026, at Poisk\'s space-facing port', leaves: 'February 2027, planned',
    status: 'Russia calls it Progress MS-35. Crew moved water into it on December 4, 2026.',
    sources: [post('09/19/progress-96-cargo-spacecraft-docks-to-station-to-resupply-crew', 'Sep 19: Progress 96 docks'),
      post('12/04/stem-and-muscle-cell-observations-on-station-advancing-human-health', 'Dec 4: Crew work')],
  }),
  Ship_Progress_97: progress(36, 'Progress MS-36', {
    launched: 'November 24, 2026', vehicle: 'Russian Soyuz-2.1b rocket',
    attached: 'November 26, 2026, at Rassvet\'s Earth-facing port', leaves: '2027, planned',
    status: 'Russia calls it Progress MS-36. It brought nearly three tons of food, fuel and supplies. Crew pumped water from its tanks on December 9, 2026.',
    sources: [post('11/26/progress-cargo-craft-docks-to-station-on-thanksgiving-day', 'Nov 26: Progress 97 docks'),
      post('12/09/space-health-cancer-treatments-lunar-construction-top-research-schedule', 'Dec 9: Crew work')],
  }),

  // ---------- Outside science: Kibo ----------
  JEM_EF: {
    purpose: 'An open-air porch where Kibo\'s robotic arm places experiments that need open space. It gives them power, cooling and a data link.',
    launched: 'July 15, 2009', vehicle: 'Space Shuttle Endeavour, STS-127', attached: 'July 18, 2009, to the Kibo laboratory',
    builder: 'Built in Japan for JAXA, the Japanese space agency', size: '5.6 by 5 by 4 m (18 by 16 by 13 ft)', mass: 4100,
    state: 'limited', label: 'Experiments off because of the cooling failure', status: KIBO_OFF,
    sources: [ELEMENTS, KIBO, COOLING, OCO_ALERT],
  },
  JEM_EF_ECOSTRESS: kiboExperiment({
    purpose: 'Measures the temperature of plants from space. Warm plants are often short of water, so the data helps with farming, drought and heat studies.',
    launched: 'June 29, 2018', vehicle: 'SpaceX Falcon 9, cargo mission CRS-15', builder: 'NASA\'s Jet Propulsion Laboratory', mass: 550,
    status: PASSED_REVIEW, sources: [science('ecostress', 'ECOSTRESS'), wiki('ECOSTRESS', 'ECOSTRESS'), REVIEW],
  }),
  JEM_EF_GEDI: kiboExperiment({
    purpose: 'Fires lasers at Earth to measure the height and structure of forests. This shows how much carbon they store.',
    launched: 'December 5, 2018', vehicle: 'SpaceX Falcon 9, cargo mission CRS-16', builder: 'NASA\'s Goddard Space Flight Center, with the University of Maryland',
    status: PASSED_REVIEW, sources: [science('gedi', 'GEDI'), wiki('Global_Ecosystem_Dynamics_Investigation', 'GEDI'), REVIEW],
  }),
  JEM_EF_OCO3: kiboExperiment({
    purpose: 'Measures carbon dioxide in the air below. It can map a whole city or power plant area in one pass.',
    launched: 'May 4, 2019', vehicle: 'SpaceX Falcon 9, cargo mission CRS-17', builder: 'NASA\'s Jet Propulsion Laboratory, from spare parts of the OCO-2 satellite',
    size: '1.85 by 1 by 0.8 m (6.1 by 3.3 by 2.6 ft)', mass: 500, label: 'In safe mode because of the cooling failure',
    status: PASSED_REVIEW, sources: [wiki('Orbiting_Carbon_Observatory_3', 'OCO-3'), ['NASA JPL: OCO-3', 'https://ocov3.jpl.nasa.gov/'], REVIEW],
  }),
  JEM_EF_CALET: kiboExperiment({
    purpose: 'Tracks high-energy electrons, atomic nuclei and gamma rays from space. Scientists use it to look for signs of dark matter and nearby sources of cosmic rays.',
    launched: 'August 19, 2015', vehicle: 'Japanese HTV-5 cargo ship', builder: 'JAXA, with teams in Italy and the United States', mass: 2500,
    sources: [wiki('Calorimetric_Electron_Telescope', 'CALET'), KIBO],
  }),
  JEM_EF_MAXI: kiboExperiment({
    purpose: 'Scans the whole sky in X-rays on every orbit, about once every 96 minutes. It spots sudden changes in more than 1,000 stars, black holes and other sources.',
    launched: 'July 15, 2009', vehicle: 'Space Shuttle Endeavour, STS-127', builder: 'JAXA, the Japanese space agency', mass: 500,
    sources: [['JAXA: MAXI', 'https://iss.jaxa.jp/en/kiboexp/ef/maxi/'], gunter('maxi', 'MAXI'), KIBO],
  }),
  JEM_EF_HISUI: kiboExperiment({
    purpose: 'Photographs Earth in many narrow colour bands, which reveals minerals, crops and other surface materials.',
    launched: 'December 5, 2019', vehicle: 'SpaceX Falcon 9, cargo mission CRS-19', builder: 'Japan\'s Ministry of Economy, Trade and Industry (METI)',
    label: 'Off, and may have finished',
    status: 'One mission catalogue lists HISUI as complete on March 31, 2026. No official statement was found.',
    sources: [eoportal('iss-hisui', 'HISUI'), KIBO],
  }),
  JEM_EF_NREP: {
    purpose: 'A platform that let companies and universities test small experiments, sensors and materials in open space.',
    attached: 'August 2016', launched: 'August 19, 2015', vehicle: 'Japanese HTV-5 cargo ship', location: 'Kibo outside platform', builder: 'Nanoracks (now part of Voyager)',
    state: 'limited', label: 'Retired',
    status: 'It was decommissioned in September 2026 after more than ten years. Whether it has been removed yet wasn\'t reported, so it is still shown. Voyager plans a newer platform called NEL to replace it.',
    sources: [['ISS National Lab: Crew-12 returns', 'https://issnationallab.org/press-releases/spacex-crew-12-returns/'], wiki('Nanoracks', 'Nanoracks'),
      ['Voyager: Pioneering commercial space access', 'https://voyagertechnologies.com/insights/pioneering-commercial-space-access/']],
  },
  'STP-H8_Body': kiboExperiment({
    purpose: 'Two small weather sensors being tested for the US Space Force: COWVR measures wind over the ocean, and TEMPEST measures moisture in the air.',
    launched: 'December 21, 2021', vehicle: 'SpaceX Falcon 9, cargo mission CRS-24', builder: 'NASA\'s Jet Propulsion Laboratory (both sensors)',
    status: 'It traded places with STP-H9 in September 2025, and the model shows the new spot.',
    sources: [eoportal('iss-stp-h8', 'STP-H8'), KIBO],
  }),
  'STP-H9': kiboExperiment({
    purpose: 'A bundle of US defense technology tests. One, called SWELL, was the first to beam power by laser in space. Another, Glowbug, watches for gamma-ray bursts.',
    launched: 'March 15, 2023 (UTC)', vehicle: 'SpaceX Falcon 9, cargo mission CRS-27', builder: 'US Space Force Space Test Program, with the Naval Research Laboratory and others',
    status: 'It traded places with STP-H8 in September 2025, and the model shows the new spot.',
    sources: [gunter('stp-h9', 'STP-H9'), ['Naval Research Laboratory: Laser power test', 'https://www.nrl.navy.mil/Media/News/Article/3457014/first-in-space-laser-power-beaming-experiment-surpasses-100-days-of-successful/'], KIBO],
  }),

  // ---------- Outside science: Columbus ----------
  Columbus_BARTOLOMEO: {
    purpose: 'A platform on the front of Columbus where companies and universities can rent space for outside experiments and cameras.',
    launched: 'March 7, 2020 (UTC)', vehicle: 'SpaceX Falcon 9, cargo mission CRS-20', attached: 'April 2020, to the front of Columbus',
    builder: 'Airbus Defence and Space, for ESA',
    state: 'unknown', label: 'Attached, no recent report',
    status: `Its last cables were connected in March 2022. Recent listings show an instrument that measures electrically charged air and two Airbus carriers holding small experiments. A live 4K camera view of Earth was also reported here in 2025. ${NOT_NAMED}`,
    sources: [COLUMBUS_OUT, gunter('bartolomeo', 'Bartolomeo')],
  },
  Payload_ASIM: {
    purpose: 'Watches thunderstorms from above. Its cameras and detectors record giant flashes that shoot upward from storm clouds and bursts of gamma rays from lightning.',
    launched: 'April 2, 2018', vehicle: 'SpaceX Falcon 9, cargo mission CRS-14', attached: 'April 13, 2018, to Columbus', location: 'Outside Columbus',
    builder: 'Terma in Denmark, for ESA', mass: 314,
    state: 'unknown', label: 'Attached, no recent report',
    status: `It was moved aside in 2022 for another payload and was due back in its first position in April 2024, where the model shows it. ${NOT_NAMED}`,
    sources: [wiki('Atmosphere-Space_Interactions_Monitor', 'ASIM'),
      ['Belgian space institute, 2024: ASIM returns to its first position', 'https://www.aeronomie.be/en/news/2024/asim-reclaims-its-original-position-international-space-station-continue-its-observations'], COLUMBUS_OUT],
  },
  Payload_ACES: {
    purpose: 'Two extremely precise atomic clocks. Comparing them with clocks on the ground tests Einstein\'s prediction that time passes at a different rate in orbit.',
    launched: 'April 21, 2025', vehicle: 'SpaceX Falcon 9, cargo mission CRS-32', attached: 'April 25, 2025, to the Earth-facing side of Columbus', location: 'Outside Columbus',
    builder: 'ESA, with clocks from France (CNES) and Switzerland', note: SIMPLE_BOX,
    state: 'unknown', label: 'Attached, no recent report',
    status: `After six months of setup, ESA planned 30 months of measurements. ${NOT_NAMED}`,
    sources: [wiki('Atomic_Clock_Ensemble_in_Space', 'ACES'), COLUMBUS_OUT],
  },
  Payload_STP_H10: {
    purpose: 'A bundle of US defense experiments, including detectors for radiation, X-rays and gamma rays, and tests of new satellite parts.',
    launched: 'April 21, 2025', vehicle: 'SpaceX Falcon 9, cargo mission CRS-32', attached: 'April 23, 2025, to Columbus', location: 'Outside Columbus',
    builder: 'US Space Force Space Test Program, with Aegis Aerospace', note: SIMPLE_BOX,
    state: 'unknown', label: 'Attached, no recent report', status: `Its X-ray instrument was switched on within hours of installation. ${NOT_NAMED}`,
    sources: [['US Space Force: Launches experiments to the station', 'https://www.spaceforce.mil/News/Article-Display/Article/4169319/ussf-launches-experiments-to-international-space-station/'],
      gunter('stp-h10', 'STP-H10'), ['Montana State University: X-ray instrument', 'https://ssel.montana.edu/projects/eissflaix.html'], COLUMBUS_OUT],
  },
  Payload_STP_H11: {
    purpose: 'A newer bundle of US defense experiments. It includes Glowbug-2, a small gamma-ray telescope, and a NASA instrument called STORIE.',
    launched: 'May 15, 2026', vehicle: 'SpaceX Falcon 9, cargo mission CRS-34', attached: 'May 19, 2026, to Columbus', location: 'Outside Columbus',
    builder: 'US Space Force Space Test Program', mass: 454, note: `${SIMPLE_BOX} The mass is a rounded figure from a news report.`,
    state: 'unknown', label: 'Attached, no recent report', status: NOT_NAMED,
    sources: [COLUMBUS_OUT, ['Starlust, May 2026: STP-H11 instruments', 'https://starlust.org/u-s-space-force-reveals-the-instruments-it-launched-with-space-x-crs-34-to-bolster-national-security/']],
  },

  // ---------- Outside science: backbone ----------
  AMS: {
    purpose: 'A particle detector that sorts cosmic rays with a powerful magnet. It searches for antimatter and signs of dark matter.',
    launched: 'May 16, 2011', vehicle: 'Space Shuttle Endeavour, STS-134', attached: 'May 19, 2011', location: 'Space-facing side of truss S3',
    builder: 'An international team of scientists, with CERN and NASA', mass: 6717,
    state: 'ok', label: 'In use',
    status: 'It has collected data for more than 15 years and had recorded over 264 billion cosmic rays by May 2026. Spacewalkers began preparing for a new radiator on September 1, 2026, and crew studied the tools for it on December 15.',
    sources: [ELEMENTS, wiki('Alpha_Magnetic_Spectrometer', 'AMS-02'),
      post('12/15/cosmic-particle-detector-spacesuits-keep-station-crew-focused', 'Dec 15: AMS-02 tools'),
      post('09/01/esa-nasa-astronauts-complete-navigation-and-science-spacewalk-outside-station', 'Sep 1: Spacewalk')],
  },
  Payload_NICER: {
    purpose: 'An X-ray telescope that studied neutron stars, the crushed cores left behind when large stars explode. It also tested using them for navigation.',
    launched: 'June 3, 2017', vehicle: 'SpaceX Falcon 9, cargo mission CRS-11', location: 'Outside the Cygnus XL cargo ship', builder: 'NASA\'s Goddard Space Flight Center and MIT', mass: 372,
    note: 'NASA hasn\'t said exactly where on Cygnus it sits or how it is folded, so its position here is approximate.',
    state: 'limited', label: 'Retired',
    status: 'Its science has ended. On December 15, 2026, robotic arms moved it from logistics carrier 2 to the outside of Cygnus XL. It will burn up with that ship, which is due to leave in May 2027.',
    sources: [NICER_END, wiki('Neutron_Star_Interior_Composition_Explorer', 'NICER')],
  },
  SAGE_NVP: {
    purpose: 'Measures ozone, fine particles and water vapor by watching sunlight and moonlight pass through the edge of the atmosphere.',
    launched: 'February 19, 2017', vehicle: 'SpaceX Falcon 9, cargo mission CRS-10', location: 'Logistics carrier 4', builder: 'NASA\'s Langley Research Center and Ball Aerospace', mass: 76,
    note: 'The mass is for the main instrument only.',
    state: 'ok', label: 'Active', status: PASSED_REVIEW,
    sources: [['NASA: About SAGE III', 'https://sage.nasa.gov/missions/about-sage-iii-on-iss/'], wiki('SAGE_III_on_ISS', 'SAGE III'), REVIEW],
  },
  Payload_EMIT: {
    purpose: 'Maps the minerals in Earth\'s dusty regions to learn how airborne dust warms or cools the planet. It has also proved good at spotting methane leaks.',
    launched: 'July 14, 2022', vehicle: 'SpaceX Falcon 9, cargo mission CRS-25', location: 'Logistics carrier 1', builder: 'NASA\'s Jet Propulsion Laboratory',
    state: 'ok', label: 'Active', status: PASSED_REVIEW,
    sources: [science('emit', 'EMIT'), ['NASA JPL: EMIT', 'https://earth.jpl.nasa.gov/emit/'], REVIEW],
  },
  Payload_CLARREO: {
    purpose: 'Measures sunlight reflected by Earth and the Moon. NASA expects it to be five to ten times more accurate than existing sensors, so it can help calibrate satellites.',
    launched: 'May 15, 2026', vehicle: 'SpaceX Falcon 9, cargo mission CRS-34', attached: 'May 22, 2026', location: 'Logistics carrier 1, where AWE used to be', note: SIMPLE_BOX,
    state: 'ok', label: 'Installed, first tests reported',
    status: 'NASA said it began its first round of checks after installation. It replaced AWE, an atmosphere camera that was switched off on May 21, 2026 after finishing its mission.',
    sources: [science('clarreo-pathfinder', 'CLARREO Pathfinder'),
      ['NASA Science, May 26: CLARREO Pathfinder installed', 'https://science.nasa.gov/blogs/clarreo-pathfinder/2026/05/26/nasa-calibration-instrument-installed-on-international-space-station/'],
      ['NASA, May 21: AWE completes its mission', 'https://science.nasa.gov/science-research/heliophysics/nasas-awe-completes-mission-to-study-earths-effect-on-space-weather/']],
  },
  Payload_TSIS: {
    purpose: 'Measures how much energy arrives from the Sun, and in which colours. It continues a record kept since 1978.',
    launched: 'December 15, 2017', vehicle: 'SpaceX Falcon 9, cargo mission CRS-13', location: 'Logistics carrier 3',
    state: 'ok', label: 'Active', status: PASSED_REVIEW, sources: [science('tsis-1', 'TSIS-1'), CARRIERS, REVIEW],
  },
  Payload_MUSES: {
    purpose: 'A mount that points up to four instruments at Earth. It carries DESIS, a German camera that photographs the ground in many narrow colour bands.',
    launched: 'June 3, 2017', vehicle: 'SpaceX Falcon 9, cargo mission CRS-11', location: 'Logistics carrier 4', builder: 'Teledyne Brown Engineering, with DESIS from the German space agency DLR',
    state: 'ok', label: 'In use',
    status: 'NASA reported a crew member cleaning internal MUSES parts on September 3, 2026.',
    sources: [eoportal('iss-muses', 'MUSES'), post('09/03/station-crew-works-earth-human-research-and-preps-for-cargo-missions', 'Sep 3: Crew work'), CARRIERS],
  },
  Payload_MISSE_FF: {
    purpose: 'Holds trays of paint, fabric, solar cells and other materials in open space to see how well they last. Samples are swapped by robot and returned to Earth.',
    launched: 'April 2, 2018', vehicle: 'SpaceX Falcon 9, cargo mission CRS-14', attached: 'April 12, 2018', location: 'Logistics carrier 2', builder: 'Alpha Space (now Aegis Aerospace)',
    state: 'ok', label: 'In use', status: 'An experiment called POLARIS was sent up in May 2026 to spend six months here.',
    sources: [wiki('Materials_International_Space_Station_Experiment', 'MISSE'), CARRIERS,
      ['Starlust, May 2026: POLARIS on MISSE', 'https://starlust.org/u-s-space-force-reveals-the-instruments-it-launched-with-space-x-crs-34-to-bolster-national-security/']],
  },

  // ---------- Power and cooling ----------
  P4_Array_2A: { ...wing('2A', 'P4', 'September 9, 2006', 'Space Shuttle Atlantis, STS-115', 'October 29, 2026',
    [post('10/29/spacewalkers-install-roll-out-solar-arrays-for-power-generation', 'Oct 29: Array 2A installed')]), note: COPIED_ARRAY },
  P4_Array_4A: wing('4A', 'P4', 'September 9, 2006', 'Space Shuttle Atlantis, STS-115', 'December 22, 2022'),
  P6_2B_Array: wing('2B', 'P6', 'November 30, 2000', 'Space Shuttle Endeavour, STS-97', 'June 2021'),
  P6_4B_Array: wing('4B', 'P6', 'November 30, 2000', 'Space Shuttle Endeavour, STS-97', 'June 2021'),
  S4_Array_1A: wing('1A', 'S4', 'June 8, 2007', 'Space Shuttle Atlantis, STS-117', 'June 9, 2023'),
  S4_Array_3A: wing('3A', 'S4', 'June 8, 2007', 'Space Shuttle Atlantis, STS-117', 'December 3, 2022'),
  S6_1B_Array: wing('1B', 'S6', 'March 15, 2009', 'Space Shuttle Discovery, STS-119', 'June 15, 2023'),
  S6_3B_Array: { ...wing('3B', 'S6', 'March 15, 2009', 'Space Shuttle Discovery, STS-119', 'November 5, 2026', [LAST_ARRAY]), note: COPIED_ARRAY },
  P1_Radiator: {
    purpose: 'Three folding radiators that cool the station. Ammonia carries heat from the modules out to them, and they can turn edge-on to the Sun.',
    launched: 'November 23, 2002', vehicle: 'Space Shuttle Endeavour, STS-113, with truss P1', location: 'Truss P1',
    size: 'Each 23.3 by 3.4 m (76.4 by 11.2 ft)', mass: 1123, note: 'The mass is for one radiator.',
    state: 'limited', label: 'Cooling loop stopped',
    checked: REPAIR_CHECKED,
    status: `The pump for cooling Loop B, on this side of the station, failed on December 21, 2026. A first repair spacewalk took place on December 24. ${SECOND_WALK_TEXT}`,
    sources: [COOLING_PDF, COOLING, SPACEWALK, SECOND_WALK],
  },
  S1_Radiator: {
    purpose: 'Three folding radiators that cool the station. Ammonia carries heat from the modules out to them, and they can turn edge-on to the Sun.',
    launched: 'October 7, 2002', vehicle: 'Space Shuttle Atlantis, STS-112, with truss S1', location: 'Truss S1',
    size: 'Each 23.3 by 3.4 m (76.4 by 11.2 ft)', mass: 1123, note: 'The mass is for one radiator.',
    state: 'ok', label: 'In use',
    checked: REPAIR_CHECKED,
    status: 'The station has two outside cooling loops. The one that failed on December 21, 2026 is on the port side. NASA said on December 27 that this side, Loop A, was working normally.',
    sources: [COOLING_PDF, COOLING, SECOND_WALK],
  },

  // ---------- Robotics ----------
  SSRMS_Base: {
    purpose: 'The station\'s main robotic arm. It catches cargo ships, moves large parts and carries spacewalkers. It can also travel by gripping the station end over end.',
    launched: 'April 19, 2001', vehicle: 'Space Shuttle Endeavour, STS-100', attached: 'April 21, 2001', builder: 'MDA, for the Canadian Space Agency',
    length: 17.6, mass: 1800, note: 'The arm moves often. The model shows it as NASA\'s file does, not where it is today.',
    state: 'ok', label: 'In use',
    status: 'A wrist joint failed on May 27, 2026, and spacewalkers replaced it on June 30. The arm caught Cygnus XL on December 1 and moved NICER on December 15.',
    sources: [['Canadian Space Agency: Canadarm2', 'https://www.asc-csa.gc.ca/eng/iss/canadarm2/about.asp'], wiki('Mobile_Servicing_System', 'Canadarm2 and mobile base'),
      post('06/30/spacewalkers-continuing-canadarm2-robotic-arm-repairs', 'Jun 30: Wrist repair'), SIX_SHIPS, NICER_END],
  },
  SPDM_LEE_Base: {
    purpose: 'A robot with two arms for finer jobs. Controllers on the ground use it to swap batteries, cameras and experiments, which saves spacewalks.',
    launched: 'March 11, 2008', vehicle: 'Space Shuttle Endeavour, STS-123', attached: 'March 18, 2008', builder: 'MDA, for the Canadian Space Agency',
    length: 3.5, lengthLabel: 'Height', mass: 1662, note: 'Dextre moves often. The model shows it as NASA\'s file does, not where it is today.',
    state: 'ok', label: 'In use', status: 'It worked with Canadarm2 to stow the NICER telescope on December 15, 2026.',
    sources: [['Canadian Space Agency: Dextre', 'https://www.asc-csa.gc.ca/eng/iss/dextre/about.asp'], wiki('Dextre', 'Dextre'), NICER_END],
  },
  MT_Location: {
    purpose: 'A work platform on a rail cart. It carries Canadarm2, Dextre and cargo along the station\'s backbone and plugs in at eight worksites.',
    launched: 'June 5, 2002', vehicle: 'Space Shuttle Endeavour, STS-111', attached: 'June 10, 2002', builder: 'MDA, for the Canadian Space Agency. The rail cart is by Northrop Grumman',
    note: 'The rail cart flew earlier, in April 2002. The model shows the platform as NASA\'s file does, not where it is today.',
    state: 'unknown', label: 'Attached, no recent report', status: `${NOT_NAMED} The arm it carries was in use in December 2026.`,
    sources: [['Canadian Space Agency: Mobile base', 'https://www.asc-csa.gc.ca/eng/iss/mobile-base/'], ELEMENTS, wiki('Mobile_Servicing_System', 'Canadarm2 and mobile base')],
  },
  JEM_SHY: {
    purpose: 'Japan\'s robotic arm. It moves experiments on Kibo\'s outside platform and holds the devices that release small satellites. A smaller arm can be added for fine work.',
    launched: 'May 31, 2008', vehicle: 'Space Shuttle Discovery, STS-124, with the Kibo laboratory', attached: 'June 3, 2008', location: 'Outside the Kibo laboratory',
    builder: 'Built in Japan for JAXA, the Japanese space agency', length: 10, note: 'The length is for the main arm. The small arm is about 2 m long.',
    state: 'unknown', label: 'Attached, no recent report', status: NOT_NAMED,
    sources: [['JAXA: Kibo robotic arm', 'https://iss.jaxa.jp/en/kibo/about/kibo/rms/'], ELEMENTS],
  },

  // ---------- Backbone ----------
  Truss_S0: {
    purpose: 'The middle of the backbone, fixed on top of Destiny. Power, data and cooling lines from both sides meet here and run down into the modules.',
    launched: 'April 8, 2002', vehicle: 'Space Shuttle Atlantis, STS-110', attached: 'April 11, 2002, to Destiny', builder: 'Boeing, for NASA', length: 13.4, diameter: 4.6, mass: 13970,
    state: 'ok', label: 'In use', status: `It is a fixed part of the station. ${NOT_NAMED}`, sources: [ELEMENTS, TRUSS, DLR],
  },
  Truss_S1: {
    purpose: 'Backbone segment that holds the starboard radiators and the pump for one of the two outside cooling loops.',
    launched: 'October 7, 2002', vehicle: 'Space Shuttle Atlantis, STS-112', attached: 'October 10, 2002', builder: 'Boeing, for NASA', length: 13.7, diameter: 3.9, mass: 12598,
    state: 'ok', label: 'In use', status: 'The cooling loop on this side kept working after the other one failed on December 21, 2026. NASA said on December 27 that it was working normally.', checked: REPAIR_CHECKED,
    sources: [ELEMENTS, TRUSS, DLR, COOLING, SECOND_WALK],
  },
  Truss_P1: {
    purpose: 'Backbone segment that holds the port radiators and the pump for one of the two outside cooling loops.',
    launched: 'November 23, 2002', vehicle: 'Space Shuttle Endeavour, STS-113', attached: 'November 26, 2002', builder: 'Boeing, for NASA', length: 13.7, diameter: 3.9, mass: 12598,
    state: 'limited', label: 'Failed cooling pump under repair',
    checked: REPAIR_CHECKED,
    status: `The pump here failed on December 21, 2026. On December 24, spacewalkers disconnected two of its four fluid lines and three of its five electrical connections. ${SECOND_WALK_TEXT}`,
    sources: [ELEMENTS, TRUSS, DLR, COOLING, SPACEWALK, SECOND_WALK],
  },
  Truss_S3: {
    purpose: 'Backbone segment with a large rotating joint that keeps the outer starboard solar wings facing the Sun. It also has mounts for AMS-02 and cargo platforms.',
    launched: 'June 8, 2007', vehicle: 'Space Shuttle Atlantis, STS-117', attached: 'June 11, 2007, joined to S4', builder: 'Boeing, for NASA', mass: 15900, note: TRUSS_NOTE,
    state: 'ok', label: 'In use', status: `It is a fixed part of the station. ${NOT_NAMED}`, sources: [ELEMENTS, TRUSS, DLR],
  },
  Truss_S4: {
    purpose: 'Power segment that holds solar wings 1A and 3A, their batteries and a radiator that cools them.',
    launched: 'June 8, 2007', vehicle: 'Space Shuttle Atlantis, STS-117', attached: 'June 11, 2007, joined to S3', builder: 'Boeing, for NASA', mass: 15900, note: TRUSS_NOTE,
    state: 'ok', label: 'In use', status: 'Both of its wings have had newer roll-out arrays since June 2023.', sources: [ELEMENTS, TRUSS, DLR, COOLING_PDF],
  },
  Truss_S5: {
    purpose: 'A short spacer. It leaves enough room between the S4 and S6 solar wings for both to turn freely.',
    launched: 'August 8, 2007', vehicle: 'Space Shuttle Endeavour, STS-118', attached: 'August 11, 2007', builder: 'Boeing, for NASA', length: 3.37,
    state: 'ok', label: 'In use', status: `It is a fixed part of the station. ${NOT_NAMED}`, sources: [ELEMENTS, TRUSS],
  },
  Truss_S6: {
    purpose: 'The last piece of the backbone to arrive. It holds solar wings 1B and 3B, their batteries and a radiator that cools them.',
    launched: 'March 15, 2009', vehicle: 'Space Shuttle Discovery, STS-119', attached: 'March 19, 2009', builder: 'Boeing, for NASA', mass: 15900,
    state: 'ok', label: 'In use', status: 'The station\'s eighth and last roll-out solar array was installed here on November 5, 2026.', sources: [ELEMENTS, TRUSS, DLR, LAST_ARRAY],
  },
  Truss_P3: {
    purpose: 'Backbone segment with a large rotating joint that keeps the outer port solar wings facing the Sun. It also has mounts for logistics carriers 1 and 3.',
    launched: 'September 9, 2006', vehicle: 'Space Shuttle Atlantis, STS-115', attached: 'September 12, 2006, joined to P4', builder: 'Boeing, for NASA', mass: 15900, note: TRUSS_NOTE,
    state: 'ok', label: 'In use', status: `It is a fixed part of the station. ${NOT_NAMED}`, sources: [ELEMENTS, TRUSS, DLR],
  },
  Truss_P4: {
    purpose: 'Power segment that holds solar wings 2A and 4A, their batteries and a radiator that cools them.',
    launched: 'September 9, 2006', vehicle: 'Space Shuttle Atlantis, STS-115', attached: 'September 12, 2006, joined to P3', builder: 'Boeing, for NASA', mass: 15900, note: TRUSS_NOTE,
    state: 'ok', label: 'In use', status: 'A new roll-out solar array was installed here on October 29, 2026.',
    sources: [ELEMENTS, TRUSS, DLR, post('10/29/spacewalkers-install-roll-out-solar-arrays-for-power-generation', 'Oct 29: Array 2A installed')],
  },
  Truss_P5: {
    purpose: 'A short spacer. It leaves enough room between the P4 and P6 solar wings for both to turn freely.',
    launched: 'December 9, 2006', vehicle: 'Space Shuttle Discovery, STS-116', attached: 'December 12, 2006', builder: 'Boeing, for NASA', length: 3.37,
    state: 'ok', label: 'In use', status: `It is a fixed part of the station. ${NOT_NAMED}`, sources: [ELEMENTS, TRUSS],
  },
  Truss_P6: {
    purpose: 'The first power segment. It holds solar wings 2B and 4B, their batteries and radiators, and powered the early station from a temporary spot above Unity.',
    launched: 'November 30, 2000', vehicle: 'Space Shuttle Endeavour, STS-97', attached: 'December 3, 2000, to truss Z1. Moved to the port end on October 30, 2007', builder: 'Boeing, for NASA', mass: 15900,
    state: 'ok', label: 'In use', status: 'Both of its wings have had newer roll-out arrays since June 2021.', sources: [ELEMENTS, TRUSS, DLR],
  },
  Z1: {
    purpose: 'Holds the four spinning gyroscopes that steer the station without fuel, plus a main antenna and gear that prevents static charge.',
    launched: 'October 11, 2000', vehicle: 'Space Shuttle Discovery, STS-92', attached: 'October 14, 2000, to the top of Unity', builder: 'Boeing, for NASA', length: 4.9, diameter: 4.2, mass: 8755,
    state: 'ok', label: 'In use', status: 'Spacewalkers removed a failed antenna from it on August 18, 2026 and installed a spare on August 25.',
    sources: [ELEMENTS, TRUSS, DLR, post('09/02/station-crew-cleans-up-relaxes-after-busy-month-of-spacewalks', 'Sep 2: Antenna replaced')],
  },
  ...Object.fromEntries([
    ['ELC_1', 6278, 'November 16, 2009', 'Space Shuttle Atlantis, STS-129', 'November 18, 2009', 'Earth-facing side of truss P3',
      'It holds the EMIT and CLARREO Pathfinder experiments. Spares listed here include a gyroscope, a cooling pump, and tanks of nitrogen and ammonia.'],
    ['ELC_2', 6078, 'November 16, 2009', 'Space Shuttle Atlantis, STS-129', 'November 21, 2009', 'Space-facing side of truss S3',
      'It holds the MISSE-FF materials facility and spares such as electrical switching units. NICER left it on December 15, 2026.', [NICER_END]],
    ['ELC_3', 6361, 'May 16, 2011', 'Space Shuttle Endeavour, STS-134', 'May 18, 2011', 'Space-facing side of truss P3',
      'It holds TSIS-1 and spares including an arm for Dextre, antennas and ammonia. CODEX, a solar telescope whose work ended in September 2025, is also listed here but isn\'t in the model.', [science('codex', 'CODEX')]],
    ['ELC_4', 3735, 'February 24, 2011', 'Space Shuttle Discovery, STS-133', 'February 26, 2011', 'Earth-facing side of truss S3',
      'It holds SAGE III and MUSES, plus a large spare radiator and other spares.'],
  ].map(([id, mass, launched, vehicle, attached, location, contents, more = []]) => [id, {
    purpose: 'An outside shelf for experiments and large spare parts. It gives them power and data, and robotic arms can swap most items without a spacewalk.',
    launched, vehicle, attached, location, builder: 'NASA\'s Goddard Space Flight Center', size: 'About 4.3 by 4.9 m (14 by 16 ft)', mass,
    note: 'The list of contents comes mainly from Wikipedia. Parts are swapped now and then, so the spares shown may not all match.',
    state: 'ok', label: 'In use', status: contents, sources: [ELEMENTS, CARRIERS, ...more],
  }])),
  ESP1: {
    purpose: 'A small outside shelf for spare parts, the first of three.',
    launched: 'March 8, 2001', vehicle: 'Space Shuttle Discovery, STS-102', attached: 'March 13, 2001', location: 'Port side of Destiny',
    state: 'ok', label: 'In use', status: `It holds two spares: a pump unit for cooling and an electrical switching unit. ${NOT_NAMED}`, sources: [ELEMENTS, PLATFORMS],
  },
  ESP2: {
    purpose: 'An outside shelf with places for eight large spare parts, kept warm by electric heaters.',
    launched: 'July 26, 2005', vehicle: 'Space Shuttle Discovery, STS-114', attached: 'July 30, 2005', location: 'Quest airlock', size: 'About 4.3 by 2.6 m (14 by 8.5 ft)',
    state: 'ok', label: 'In use', status: `Spares listed here include a cooling pump, joints for Canadarm2 and power switching units. ${NOT_NAMED}`, sources: [ELEMENTS, PLATFORMS],
  },
  ESP3: {
    purpose: 'An outside shelf for large spare parts, kept warm by electric heaters.',
    launched: 'August 8, 2007', vehicle: 'Space Shuttle Endeavour, STS-118', attached: 'August 14, 2007', location: 'Truss S3', size: 'About 4.3 by 2.6 m (14 by 8.5 ft)',
    state: 'ok', label: 'In use', status: `It sits beside logistics carrier 4 on the Earth-facing side of the backbone. ${NOT_NAMED}`, sources: [ELEMENTS, PLATFORMS],
  },
};
