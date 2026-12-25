/* Stage 1 World mode: isolated scene and rendering branch for the existing app. */
(function () {
  const world = new THREE.Scene();
  const worldCameraTarget = new THREE.Vector3(0, 0, 0);
  const worldCameraPosition = new THREE.Vector3(0, 14, 38);
  const presets = {
    Low: { distance: 1800, treeCount: 1100, shadowMapSize: 512, shadows: false, pixelRatio: 1, waterDetail: 4, rainParticles: 300 },
    Medium: { distance: 3000, treeCount: 2200, shadowMapSize: 1024, shadows: true, pixelRatio: 1, waterDetail: 8, rainParticles: 800 },
    High: { distance: 5000, treeCount: 4400, shadowMapSize: 2048, shadows: true, pixelRatio: 2, waterDetail: 16, rainParticles: 1600 }
  };
  const location = { latitude: -3.5, longitude: -62 };
  const lostCitySite = { x: 260, z: -1000, clearance: 320 };
  const homeBaseSite = { x: -530, z: 420, clearance: 340, runwayZ: 270 };
  let active = false;
  let transitioning = false;
  let snapshot = null;
  let drag = null;
  let lastFrameTime = 0;
  let averageFrameMs = 16.7;
  let currentPreset = presets.Medium;
  let weatherMode = 'clear';
  let worldTime = 9.5;
  let timeCycle = true;
  let plantShader = null;
  let riverMesh = null;
  let riverBaseHeights = null;
  let rainGeometry = null;
  let rainPosition = null;
  let rainDropCount = 0;
  let rainWind = 0;
  let lightningTimer = 4;
  let lightningFlash = 0;
  let vegetationBuilt = false;
  let lostCityBuilt = false;
  let homeBaseBuilt = false;
  let worldRoadBuilt = false;
  let homeBaseApron = null;
  let drivingVehicle = null;
  let driveSpeed = 0;
  let driveYaw = 0;
  let driveDistance = 0;
  let driveFuel = 100;
  let driveGear = 'P';
  let drivePitch = 0;
  let driveCameraMode = 0;
  let driveOver = '';
  let driveCollisionUntil = 0;
  let driveCoins = 0;
  let driveRoadCurve = null;
  const driveRoadSamples = [];
  const treeCollisionCells = new Map();
  const treeCollisionCellSize = 48;
  let drivePickupGroup = null;
  const driveCoinField = [];
  const driveFuelField = [];
  const drivableVehicles = [];
  const driveKeys = new Set();
  const defaultCameraFov = camera.fov;
  let vehicleAudio = null;
  let vehicleAudioEnabled = true;
  let racingActive = false;
  let raceCanvas = null;
  let raceContext = null;
  let raceCarType = 'Jeep';
  let raceCar = null;
  let raceFuel = 100;
  let raceCoinsCollected = 0;
  let raceBestDistance = 0;
  let raceOver = '';
  let raceCameraY = 0;
  let raceLastTime = 0;
  let raceFpsAverage = 16.7;
  const raceKeys = new Set();
  const raceTouchControls = new Set();
  const raceCoinField = [];
  const raceCarPaint = { Jeep: '#667c47', Pickup: '#b55c42', 'Sports car': '#347fb0' };
  const raceKeyActions = {
    KeyW: 'accelerate', ArrowRight: 'accelerate', Space: 'accelerate',
    KeyS: 'brake', ArrowLeft: 'brake',
    KeyA: 'leanBack', ArrowUp: 'leanBack',
    KeyD: 'leanForward', ArrowDown: 'leanForward'
  };
  let vegetationPools = [];
  let fernPool = null;
  let shrubPool = null;
  let theta = 0;
  let phi = Math.atan2(worldCameraPosition.x, Math.hypot(worldCameraPosition.y, worldCameraPosition.z));

  const style = document.createElement('style');
  style.textContent = `
    body.world-active #bar>:not(#bw),body.world-active #hud,body.world-active #dock,
    body.world-active #labels,body.world-active #hint,body.world-active #info,
    body.world-active #land,body.world-active #sv,body.world-active #svp { display:none!important }
    body.world-active #bw { color:var(--acc);border-color:var(--acc) }
    #world-panel { position:fixed;left:12px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:8;
      display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:calc(100vw - 24px);box-sizing:border-box;
      padding:9px 12px;border:1px solid var(--line);
      border-radius:12px;background:var(--glass);color:var(--ink);font:12px var(--fb);
      backdrop-filter:blur(10px);box-shadow:0 6px 24px rgba(0,0,0,.2) }
    #world-panel button,#world-panel select { border:1px solid var(--line);border-radius:7px;
      padding:6px 9px;background:var(--field);color:var(--ink);font:inherit }
    #world-panel input[type="color"] { width:34px;height:30px;padding:2px;border:1px solid var(--line);
      border-radius:7px;background:var(--field);cursor:pointer }
    #world-panel button { cursor:pointer }
    #world-panel button:disabled { opacity:.45;cursor:not-allowed }
    #world-panel button:hover { border-color:var(--acc);color:var(--acc) }
    #world-location { color:var(--mut);white-space:nowrap }
    #world-time { width:82px;accent-color:var(--acc) }
    #world-cycle { display:flex;align-items:center;gap:4px;white-space:nowrap }
    #world-clock { min-width:36px;font-variant-numeric:tabular-nums }
    #world-city-note { position:fixed;right:14px;top:14px;z-index:8;max-width:290px;padding:12px 14px;
      border:1px solid rgba(226,184,86,.5);border-radius:10px;background:rgba(14,20,16,.82);
      color:#eee4ca;font:12px/1.5 var(--fb);backdrop-filter:blur(8px);box-shadow:0 6px 24px rgba(0,0,0,.24) }
    #world-city-note strong { display:block;margin-bottom:4px;color:#edc76c;font-size:11px;letter-spacing:.08em;text-transform:uppercase }
    #world-drive-hud { position:fixed;left:50%;top:12px;z-index:9;transform:translateX(-50%);
      max-width:calc(100vw - 24px);padding:8px 12px;border:1px solid rgba(160,220,255,.35);
      border-radius:8px;background:rgba(3,10,18,.82);color:#e4f2dc;font:12px/1.5 var(--fb);
      text-align:center;pointer-events:none }
    #world-drive-meter { display:grid;grid-template-columns:auto minmax(110px,220px);gap:8px;
      align-items:center;justify-content:center;margin-bottom:4px }
    #world-drive-speed { min-width:78px;font-size:18px;font-variant-numeric:tabular-nums }
    #world-drive-speed-track { height:7px;overflow:hidden;border-radius:5px;background:rgba(255,255,255,.2) }
    #world-drive-speed-fill { display:block;width:0;height:100%;border-radius:inherit;
      background:linear-gradient(90deg,#78d6a0,#f4d35e,#f28a54);transition:width .12s linear }
    #world-drive-details { display:block }
    body.hideui #world-drive-hud { visibility:hidden }
    #world-race { position:fixed;inset:0;z-index:10;overflow:hidden;background:#82b5c8;color:#f5f2e7;
      font:13px/1.4 var(--fb);touch-action:none }
    #world-race-canvas { position:absolute;inset:0;width:100%;height:100%;touch-action:none }
    #world-race-top { position:absolute;left:12px;right:12px;top:12px;display:flex;align-items:center;
      gap:10px;flex-wrap:wrap;padding:9px 12px;border:1px solid rgba(255,255,255,.25);
      border-radius:10px;background:rgba(8,18,23,.78);backdrop-filter:blur(8px) }
    #world-race-top strong { font:600 16px var(--fd);color:#ffe29a }
    #world-race-top select,#world-race-top button { border:1px solid rgba(255,255,255,.3);border-radius:7px;
      padding:6px 9px;background:#17262c;color:#f5f2e7;font:inherit }
    #world-race-top button,#world-race-controls button,#world-race-over button { cursor:pointer }
    #world-race-metrics { display:flex;gap:12px;align-items:center;margin-left:auto;font-variant-numeric:tabular-nums }
    #world-race-fuel { display:inline-block;vertical-align:middle;width:92px;height:8px;
      overflow:hidden;border-radius:6px;background:rgba(255,255,255,.25) }
    #world-race-fuel-fill { display:block;width:100%;height:100%;background:#a6d66b;transition:width .12s linear }
    #world-race-help { position:absolute;left:50%;bottom:16px;transform:translateX(-50%);
      max-width:calc(100vw - 24px);padding:7px 11px;border-radius:8px;background:rgba(8,18,23,.72);
      color:#f5f2e7;text-align:center;pointer-events:none }
    #world-race-controls { position:absolute;left:14px;right:14px;bottom:14px;display:none;
      justify-content:space-between;pointer-events:none }
    #world-race-controls button { min-width:64px;min-height:56px;border:1px solid rgba(255,255,255,.32);
      border-radius:12px;background:rgba(8,18,23,.7);color:white;font:600 14px var(--fb);
      pointer-events:auto;touch-action:none }
    #world-race-over { position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
      display:grid;gap:10px;min-width:220px;padding:20px;border:1px solid rgba(255,255,255,.3);
      border-radius:12px;background:rgba(8,18,23,.88);text-align:center }
    #world-race-over strong { color:#ffe29a;font:600 22px var(--fd) }
    #world-race-over button { border:1px solid rgba(255,255,255,.3);border-radius:7px;
      padding:7px 10px;background:#17262c;color:#f5f2e7;font:inherit }
    #world-race[hidden],#world-race-over[hidden] { display:none!important }
    #world-stats { position:fixed;right:12px;bottom:12px;z-index:12;padding:9px 11px;
      border:1px solid rgba(160,220,255,.35);border-radius:8px;background:rgba(3,10,18,.82);
      color:#d9f0ff;font:12px/1.5 var(--fm);pointer-events:none;white-space:pre }
    body.hideui #world-panel { visibility:hidden }
    body.hideui #world-city-note { visibility:hidden }
    @media(max-width:620px) {
      #world-panel { left:8px;right:8px;bottom:8px;justify-content:space-between;flex-wrap:wrap;gap:5px;padding:7px }
      #world-location { white-space:normal;max-width:32vw }
      #world-time { width:66px }
      #world-city-note { left:8px;right:8px;top:8px;max-width:none;padding:8px 10px }
      #world-drive-hud { left:8px;right:8px;transform:none }
      #world-drive-meter { grid-template-columns:auto minmax(90px,1fr) }
      #world-race-top { left:6px;right:6px;top:6px;gap:6px;padding:7px }
      #world-race-metrics { width:100%;margin-left:0;justify-content:space-between;gap:6px }
      #world-race-help { display:none }
      #world-race-controls { display:flex }
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = 'world-panel';
  panel.className = 'p';
  panel.hidden = true;
  panel.innerHTML = '<button id="world-exit" type="button">Return to Space</button>' +
    '<button id="world-base-focus" type="button">Find Home Base</button>' +
    '<button id="world-city-focus" type="button">Find Lost City</button>' +
    '<button id="world-garage-focus" type="button">Garage</button>' +
    '<label for="world-car-model">Car</label><select id="world-car-model" aria-label="Car design">' +
    '<option value="Jeep">Jeep</option><option value="Pickup">Pickup</option>' +
    '<option value="Sports car">Sports car</option></select>' +
    '<label for="world-car-paint">Paint</label><input id="world-car-paint" type="color" value="#536846" aria-label="Car paint color">' +
    '<button id="world-drive-button" type="button">Drive Garage Car</button>' +
    '<button id="world-sound-button" type="button">Sound: On</button>' +
    '<button id="world-race-button" type="button">Hill Climb</button>' +
    '<label for="world-quality">Quality</label><select id="world-quality" aria-label="World quality">' +
    '<option>Low</option><option selected>Medium</option><option>High</option></select>' +
    '<label for="world-weather">Weather</label><select id="world-weather" aria-label="Weather">' +
    '<option value="clear">Clear</option><option value="overcast">Overcast</option>' +
    '<option value="rain">Rain</option><option value="storm">Thunderstorm</option></select>' +
    '<label for="world-time">Time</label><input id="world-time" type="range" min="0" max="24" step="0.1" value="9.5" aria-label="Time of day">' +
    '<span id="world-clock">09:30</span><label id="world-cycle">Cycle <input id="world-cycle-toggle" type="checkbox" checked></label>' +
    '<span id="world-location">Amazon Basin - 3.5 S, 62 W</span>';
  document.body.appendChild(panel);

  const driveHud = document.createElement('div');
  driveHud.id = 'world-drive-hud';
  driveHud.hidden = true;
  driveHud.setAttribute('role', 'status');
  const driveMeter = document.createElement('div');
  driveMeter.id = 'world-drive-meter';
  driveMeter.setAttribute('role', 'meter');
  driveMeter.setAttribute('aria-label', 'Vehicle speed');
  driveMeter.setAttribute('aria-valuemin', '0');
  driveMeter.setAttribute('aria-valuenow', '0');
  const driveSpeedReadout = document.createElement('strong');
  driveSpeedReadout.id = 'world-drive-speed';
  driveSpeedReadout.textContent = '0 km/h';
  const driveSpeedTrack = document.createElement('div');
  driveSpeedTrack.id = 'world-drive-speed-track';
  const driveSpeedFill = document.createElement('span');
  driveSpeedFill.id = 'world-drive-speed-fill';
  driveSpeedTrack.appendChild(driveSpeedFill);
  driveMeter.append(driveSpeedReadout, driveSpeedTrack);
  const driveDetails = document.createElement('span');
  driveDetails.id = 'world-drive-details';
  driveHud.append(driveMeter, driveDetails);
  document.body.appendChild(driveHud);
  const carModelSelect = document.getElementById('world-car-model');
  const carPaintInput = document.getElementById('world-car-paint');

  const raceOverlay = document.createElement('section');
  raceOverlay.id = 'world-race';
  raceOverlay.hidden = true;
  raceOverlay.innerHTML = '<div id="world-race-top"><strong>Hill Climb Run</strong>' +
    '<label>Car <select id="world-race-car" aria-label="Racing car">' +
    '<option>Jeep</option><option>Pickup</option><option>Sports car</option></select></label>' +
    '<button id="world-race-restart" type="button">Restart run</button>' +
    '<button id="world-race-exit" type="button">Return to World</button>' +
    '<div id="world-race-metrics"><span>Distance <b id="world-race-distance">0 m</b></span>' +
    '<span>Coins <b id="world-race-coins">0</b></span><span>Fuel <b id="world-race-fuel">' +
    '<i id="world-race-fuel-fill"></i></b><span id="world-race-fuel-text">100%</span></span></div></div>' +
    '<div id="world-race-help">W / → accelerate · S / ← brake · A / D lean · collect coins · avoid flipping</div>' +
    '<div id="world-race-controls">' +
    '<button type="button" data-race-control="brake">Brake</button>' +
    '<button type="button" data-race-control="leanBack">Lean ◀</button>' +
    '<button type="button" data-race-control="leanForward">Lean ▶</button>' +
    '<button type="button" data-race-control="accelerate">Gas</button></div>' +
    '<div id="world-race-over" hidden><strong id="world-race-over-title">Run over</strong>' +
    '<span id="world-race-over-score"></span><button id="world-race-over-restart" type="button">Try again</button></div>';
  raceCanvas = document.createElement('canvas');
  raceCanvas.id = 'world-race-canvas';
  raceCanvas.setAttribute('aria-label', 'Side-view hill-climb racing game');
  raceOverlay.prepend(raceCanvas);
  raceContext = raceCanvas.getContext('2d');
  if (!raceContext) throw new Error('Could not create the racing canvas 2D context.');
  document.body.appendChild(raceOverlay);

  const cityNote = document.createElement('aside');
  cityNote.id = 'world-city-note';
  cityNote.hidden = true;
  cityNote.innerHTML = '<strong>Fictional field note</strong>' +
    'Aural is a fictional river city said to have grown around a spring temple. Its gold roofs were offerings to the dawn; after the river shifted, the plazas were reclaimed by the forest.';
  document.body.appendChild(cityNote);

  const stats = document.createElement('div');
  stats.id = 'world-stats';
  stats.hidden = true;
  stats.setAttribute('aria-live', 'polite');
  document.body.appendChild(stats);

  const skyGeometry = new THREE.SphereGeometry(1, 24, 16);
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uHorizon: { value: new THREE.Color(0x9ccbd4) },
      uZenith: { value: new THREE.Color(0x307bb3) },
      uNightMix: { value: 0 },
      uFlash: { value: 0 }
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 vPosition; void main(){vPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 uHorizon;uniform vec3 uZenith;uniform float uNightMix;uniform float uFlash;varying vec3 vPosition;void main(){float h=normalize(vPosition).y;float t=smoothstep(-0.15,0.85,h);vec3 day=mix(uHorizon,uZenith,t);vec3 night=mix(vec3(0.035,0.065,0.105),vec3(0.008,0.018,0.045),t);vec3 color=mix(day,night,uNightMix)+vec3(0.52,0.68,0.82)*uFlash;gl_FragColor=vec4(color,1.0);}'
  });
  const sky = new THREE.Mesh(skyGeometry, skyMaterial);
  sky.frustumCulled = false;
  world.add(sky);

  const sun = new THREE.DirectionalLight(0xffedc4, 1.1);
  sun.position.set(-500, 900, 350);
  sun.castShadow = true;
  sun.shadow.camera.left = -1200;
  sun.shadow.camera.right = 1200;
  sun.shadow.camera.top = 1200;
  sun.shadow.camera.bottom = -1200;
  world.add(sun);
  const hemisphere = new THREE.HemisphereLight(0xc8e7ff, 0x52613a, 0.35);
  world.add(hemisphere);

  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'Amazon terrain chunks';
  world.add(terrainGroup);
  const lostCityGroup = new THREE.Group();
  lostCityGroup.name = 'Aural - fictional Lost City of Gold';
  world.add(lostCityGroup);
  const homeBaseGroup = new THREE.Group();
  homeBaseGroup.name = 'Amazon Field Base';
  world.add(homeBaseGroup);
  world.fog = new THREE.Fog(0x9abdbb, 500, currentPreset.distance);
  const nightFog = new THREE.Color(0x17212a);
  const nightHorizon = new THREE.Color(0x18232c);
  const nightZenith = new THREE.Color(0x050a16);
  const weatherSettings = {
    clear: { sun: 1.1, ambient: 0.4, fog: 1, wet: 0, wind: 1.2, horizon: 0x9ccbd4, zenith: 0x307bb3, fogColor: 0x9abdbb },
    overcast: { sun: 0.52, ambient: 0.58, fog: 0.82, wet: 0.18, wind: 2.4, horizon: 0x9ca9aa, zenith: 0x75888d, fogColor: 0x9caaa8 },
    rain: { sun: 0.36, ambient: 0.45, fog: 0.66, wet: 0.62, wind: 5.5, horizon: 0x73858a, zenith: 0x4d626b, fogColor: 0x829593 },
    storm: { sun: 0.22, ambient: 0.34, fog: 0.5, wet: 0.82, wind: 10, horizon: 0x4b5962, zenith: 0x283641, fogColor: 0x687a80 }
  };
  const rainRandom = seededRandom(202406);
  const rainCapacity = presets.High.rainParticles;
  const rainDrops = [];
  rainPosition = new Float32Array(rainCapacity * 6);
  for (let i = 0; i < rainCapacity; i++) {
    const drop = {
      x: (rainRandom() - 0.5) * 150,
      y: rainRandom() * 100,
      z: (rainRandom() - 0.5) * 150,
      speed: 20 + rainRandom() * 18
    };
    rainDrops.push(drop);
    const offset = i * 6;
    rainPosition[offset] = drop.x;
    rainPosition[offset + 1] = drop.y;
    rainPosition[offset + 2] = drop.z;
    rainPosition[offset + 3] = drop.x - 0.1;
    rainPosition[offset + 4] = drop.y - 2.4;
    rainPosition[offset + 5] = drop.z;
  }
  rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPosition, 3).setUsage(THREE.DynamicDrawUsage));
  rainGeometry.setDrawRange(0, 0);
  const rain = new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({
    color: 0xc3e1e4,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  }));
  rain.frustumCulled = false;
  rain.visible = false;
  world.add(rain);

  function smoothstep(edge0, edge1, value) {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hashGrid(x, z) {
    let value = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263);
    value = Math.imul(value ^ (value >>> 13), 1274126177);
    return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
  }

  function valueNoise(x, z) {
    const x0 = Math.floor(x);
    const z0 = Math.floor(z);
    const fx = x - x0;
    const fz = z - z0;
    const u = fx * fx * (3 - 2 * fx);
    const v = fz * fz * (3 - 2 * fz);
    const a = hashGrid(x0, z0);
    const b = hashGrid(x0 + 1, z0);
    const c = hashGrid(x0, z0 + 1);
    const d = hashGrid(x0 + 1, z0 + 1);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }

  function fractalNoise(x, z, octaves) {
    let sum = 0;
    let amplitude = 0.5;
    let frequency = 1;
    let weight = 0;
    for (let octave = 0; octave < octaves; octave++) {
      sum += amplitude * valueNoise(x * frequency, z * frequency);
      weight += amplitude;
      amplitude *= 0.5;
      frequency *= 2;
    }
    return sum / weight;
  }

  function riverCenterZ(x) {
    return 118 * Math.sin(x * 0.00082) +
      42 * Math.sin(x * 0.00235 + 0.8) +
      18 * Math.sin(x * 0.00037 - 0.9);
  }

  function naturalTerrainHeight(x, z) {
    const hills = (fractalNoise(x * 0.00072, z * 0.00072, 5) - 0.5) * 100;
    const rolls = (valueNoise(x * 0.0031 + 8, z * 0.0031 - 4) - 0.5) * 24;
    const detail = (valueNoise(x * 0.0105 - 17, z * 0.0105 + 13) - 0.5) * 5;
    const distance = Math.abs(z - riverCenterZ(x));
    const channel = 1 - smoothstep(50, 130, distance);
    const floodplain = 1 - smoothstep(115, 270, distance);
    const levee = Math.exp(-Math.pow((distance - 160) / 32, 2)) * 1.15;
    return hills + rolls + detail - channel * 11 - floodplain * 2 + levee;
  }

  const lostCityFloorHeight = naturalTerrainHeight(lostCitySite.x, lostCitySite.z) - 42;
  const homeBaseFloorHeight = naturalTerrainHeight(homeBaseSite.x, homeBaseSite.z) - 10;
  function terrainHeight(x, z) {
    const naturalHeight = naturalTerrainHeight(x, z);
    const distance = Math.hypot(x - lostCitySite.x, z - lostCitySite.z);
    const basinBlend = 1 - smoothstep(250, 560, distance);
    const valleyRim = Math.exp(-Math.pow((distance - 620) / 92, 2)) * 52;
    const cityHeight = naturalHeight + (lostCityFloorHeight - naturalHeight) * basinBlend + valleyRim;
    const baseDistance = Math.hypot(x - homeBaseSite.x, z - homeBaseSite.z);
    const baseBlend = 1 - smoothstep(620, 1080, baseDistance);
    return cityHeight + (homeBaseFloorHeight - cityHeight) * baseBlend;
  }

  function roadSurfaceHeight(x, z, offset) {
    const riverDistance = Math.abs(z - riverCenterZ(x));
    const bridgeLift = 5 * (1 - smoothstep(55, 150, riverDistance));
    return terrainHeight(x, z) + offset + bridgeLift;
  }

  function makeTerrainTexture() {
    const canvasTextureSource = document.createElement('canvas');
    canvasTextureSource.width = 128;
    canvasTextureSource.height = 128;
    const context = canvasTextureSource.getContext('2d');
    const image = context.createImageData(128, 128);
    const periodicNoise = (x, y, cellSize) => {
      const period = 128 / cellSize;
      const gx = x / cellSize;
      const gy = y / cellSize;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const fx = gx - x0;
      const fy = gy - y0;
      const u = fx * fx * (3 - 2 * fx);
      const v = fy * fy * (3 - 2 * fy);
      const wrap = value => (value % period + period) % period;
      const a = hashGrid(wrap(x0), wrap(y0));
      const b = hashGrid(wrap(x0 + 1), wrap(y0));
      const c = hashGrid(wrap(x0), wrap(y0 + 1));
      const d = hashGrid(wrap(x0 + 1), wrap(y0 + 1));
      return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
    };
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const index = (y * 128 + x) * 4;
        const broad = periodicNoise(x, y, 32) - 0.5;
        const middle = periodicNoise(x, y, 8) - 0.5;
        const fine = periodicNoise(x, y, 2) - 0.5;
        const grain = hashGrid(x, y) - 0.5;
        const value = Math.round(178 + broad * 48 + middle * 30 + fine * 18 + grain * 8);
        image.data[index] = value;
        image.data[index + 1] = value;
        image.data[index + 2] = value;
        image.data[index + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvasTextureSource);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    return texture;
  }

  const terrainMaterial = new THREE.MeshStandardMaterial({
    map: makeTerrainTexture(),
    vertexColors: true,
    roughness: 1
  });
  const vegetationMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1
  });
  const farVegetationMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  vegetationMaterial.onBeforeCompile = shader => {
    shader.uniforms.uPlantTime = { value: 0 };
    shader.vertexShader = 'uniform float uPlantTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n' +
      'float sway = sin(uPlantTime * 0.9 + instanceMatrix[3].x * 0.006 + ' +
      'instanceMatrix[3].z * 0.007);\n' +
      'float swayWeight = clamp(transformed.y / 18.0, 0.0, 1.0);\n' +
      'transformed.x += sway * swayWeight * 0.3;\n' +
      'transformed.z += sway * swayWeight * 0.07;'
    );
    plantShader = shader;
  };
  vegetationMaterial.customProgramCacheKey = () => 'cosmos-world-vegetation-sway-v1';
  const vegetationGroup = new THREE.Group();
  vegetationGroup.name = 'Amazon instanced vegetation';
  world.add(vegetationGroup);
  const terrainChunkSize = 1024;
  const terrainSegments = 32;
  let terrainBuilt = false;

  function makeTerrainChunk(chunkX, chunkZ) {
    const side = terrainSegments + 1;
    const vertexCount = side * side;
    const positions = new Float32Array(vertexCount * 3);
    const normals = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);
    const indices = new Uint16Array(terrainSegments * terrainSegments * 6);
    const startX = chunkX * terrainChunkSize - terrainChunkSize / 2;
    const startZ = chunkZ * terrainChunkSize - terrainChunkSize / 2;
    const step = terrainChunkSize / terrainSegments;
    let vertex = 0;

    for (let row = 0; row < side; row++) {
      const z = startZ + row * step;
      for (let column = 0; column < side; column++) {
        const x = startX + column * step;
        const height = terrainHeight(x, z);
        const offset = vertex * 3;
        positions[offset] = x;
        positions[offset + 1] = height;
        positions[offset + 2] = z;

        const slopeX = (terrainHeight(x + 3, z) - terrainHeight(x - 3, z)) / 6;
        const slopeZ = (terrainHeight(x, z + 3) - terrainHeight(x, z - 3)) / 6;
        const normalLength = Math.sqrt(slopeX * slopeX + 1 + slopeZ * slopeZ);
        normals[offset] = -slopeX / normalLength;
        normals[offset + 1] = 1 / normalLength;
        normals[offset + 2] = -slopeZ / normalLength;

        const distance = Math.abs(z - riverCenterZ(x));
        const wetBank = 1 - smoothstep(22, 145, distance);
        const patch = valueNoise(x * 0.012 + 31, z * 0.012 - 19);
        const mud = clamp(wetBank * (0.7 + patch * 0.3), 0, 1);
        const grassVariation = valueNoise(x * 0.004 + 7, z * 0.004 + 11);
        const grassR = 0.17 + grassVariation * 0.055;
        const grassG = 0.31 + grassVariation * 0.075;
        const grassB = 0.095 + grassVariation * 0.035;
        const mudR = 0.32 + patch * 0.035;
        const mudG = 0.23 + patch * 0.025;
        const mudB = 0.13 + patch * 0.018;
        colors[offset] = grassR + (mudR - grassR) * mud;
        colors[offset + 1] = grassG + (mudG - grassG) * mud;
        colors[offset + 2] = grassB + (mudB - grassB) * mud;
        uvs[vertex * 2] = x * 0.014;
        uvs[vertex * 2 + 1] = z * 0.014;
        vertex++;
      }
    }

    let index = 0;
    for (let row = 0; row < terrainSegments; row++) {
      for (let column = 0; column < terrainSegments; column++) {
        const a = row * side + column;
        const b = a + side;
        indices[index++] = a;
        indices[index++] = b;
        indices[index++] = a + 1;
        indices[index++] = a + 1;
        indices[index++] = b;
        indices[index++] = b + 1;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, terrainMaterial);
    mesh.receiveShadow = true;
    terrainGroup.add(mesh);
  }

  function makeRiver() {
    const segments = 1536;
    const crossSegments = 12;
    const halfWidth = 70;
    const startX = -terrainChunkSize * 5.5;
    const length = terrainChunkSize * 11;
    const rowLength = crossSegments + 1;
    const vertexCount = (segments + 1) * rowLength;
    const positions = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);
    const indices = new Uint16Array(segments * crossSegments * 6);
    riverBaseHeights = new Float32Array(vertexCount);

    for (let i = 0; i <= segments; i++) {
      const x = startX + length * i / segments;
      const centerZ = riverCenterZ(x);
      const slope = (riverCenterZ(x + 1) - riverCenterZ(x - 1)) * 0.5;
      const inverseLength = 1 / Math.sqrt(1 + slope * slope);
      const y = terrainHeight(x, centerZ) + 1.05;
      for (let cross = 0; cross <= crossSegments; cross++) {
        const lateral = (cross / crossSegments * 2 - 1) * halfWidth;
        const vertex = i * rowLength + cross;
        riverBaseHeights[vertex] = y;
        positions[vertex * 3] = x + slope * inverseLength * lateral;
        positions[vertex * 3 + 1] = y;
        positions[vertex * 3 + 2] = centerZ - inverseLength * lateral;
        uvs[vertex * 2] = i / 32;
        uvs[vertex * 2 + 1] = cross / crossSegments;
        if (i < segments && cross < crossSegments) {
          const nextRow = vertex + rowLength;
          const offset = (i * crossSegments + cross) * 6;
          indices[offset] = vertex;
          indices[offset + 1] = nextRow;
          indices[offset + 2] = vertex + 1;
          indices[offset + 3] = nextRow;
          indices[offset + 4] = nextRow + 1;
          indices[offset + 5] = vertex + 1;
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    const waterCanvas = document.createElement('canvas');
    waterCanvas.width = 512;
    waterCanvas.height = 64;
    const waterContext = waterCanvas.getContext('2d');
    const waterGradient = waterContext.createLinearGradient(0, 0, 0, 64);
    waterGradient.addColorStop(0, '#b8c5a5');
    waterGradient.addColorStop(0.06, '#54827a');
    waterGradient.addColorStop(0.25, '#286b70');
    waterGradient.addColorStop(0.52, '#174b58');
    waterGradient.addColorStop(0.78, '#286b70');
    waterGradient.addColorStop(0.94, '#54827a');
    waterGradient.addColorStop(1, '#b8c5a5');
    waterContext.fillStyle = waterGradient;
    waterContext.fillRect(0, 0, 512, 64);
    waterContext.lineWidth = 1.2;
    for (let x = 0; x < 512; x += 7) {
      if (hashGrid(x, 2) > 0.38) {
        const length = 4 + hashGrid(x, 7) * 20;
        waterContext.strokeStyle = 'rgba(204,231,211,' + (0.18 + hashGrid(x, 11) * 0.36) + ')';
        waterContext.beginPath();
        const y = 8 + hashGrid(x, 13) * 48;
        waterContext.moveTo(x, y);
        waterContext.lineTo(x + length, y + hashGrid(x + 2, 13) * 2 - 1);
        waterContext.stroke();
      }
    }
    const waterTexture = new THREE.CanvasTexture(waterCanvas);
    waterTexture.wrapS = THREE.RepeatWrapping;
    waterTexture.wrapT = THREE.ClampToEdgeWrapping;
    waterTexture.encoding = THREE.sRGBEncoding;

    const reflectionCanvas = document.createElement('canvas');
    reflectionCanvas.width = 256;
    reflectionCanvas.height = 128;
    const reflectionContext = reflectionCanvas.getContext('2d');
    const reflectionGradient = reflectionContext.createLinearGradient(0, 0, 0, 128);
    reflectionGradient.addColorStop(0, '#77adbe');
    reflectionGradient.addColorStop(0.45, '#a2c6bd');
    reflectionGradient.addColorStop(0.53, '#536d59');
    reflectionGradient.addColorStop(1, '#163b2a');
    reflectionContext.fillStyle = reflectionGradient;
    reflectionContext.fillRect(0, 0, 256, 128);
    for (let x = 0; x < 256; x += 7) {
      const canopyHeight = 8 + hashGrid(x, 23) * 24;
      reflectionContext.fillStyle = hashGrid(x, 29) > 0.5 ? '#294d36' : '#385c3b';
      reflectionContext.fillRect(x, 64 - canopyHeight, 4 + hashGrid(x, 31) * 8, canopyHeight);
    }
    const reflectionTexture = new THREE.CanvasTexture(reflectionCanvas);
    reflectionTexture.mapping = THREE.EquirectangularReflectionMapping;
    reflectionTexture.encoding = THREE.sRGBEncoding;

    const material = new THREE.MeshPhysicalMaterial({
      map: waterTexture,
      envMap: reflectionTexture,
      envMapIntensity: 0.62,
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide
    });
    const river = new THREE.Mesh(geometry, material);
    river.name = 'Carved Amazon river channel';
    river.receiveShadow = true;
    riverMesh = river;
    terrainGroup.add(river);
  }

  function updateRiver(time) {
    if (!riverMesh) return;
    const attribute = riverMesh.geometry.attributes.position;
    const positions = attribute.array;
    for (let vertex = 0; vertex < riverBaseHeights.length; vertex++) {
      const offset = vertex * 3;
      const x = positions[offset];
      const z = positions[offset + 2];
      positions[offset + 1] = riverBaseHeights[vertex] +
        Math.sin(x * 0.018 + z * 0.035 - time * 1.8) * 0.18 +
        Math.sin(x * 0.038 - z * 0.021 - time * 2.4) * 0.075 +
        Math.sin(z * 0.11 - time * 2.9) * 0.025;
    }
    attribute.needsUpdate = true;
    riverMesh.geometry.computeVertexNormals();
    riverMesh.material.map.offset.x = (time * 0.012) % 1;
  }

  const weatherHorizon = new THREE.Color();
  const weatherZenith = new THREE.Color();
  const weatherFog = new THREE.Color();
  function updateVehicleHeadlights(daylight) {
    const nightStrength = smoothstep(0.35, 0.82, 1 - daylight);
    for (const vehicle of drivableVehicles) {
      for (const headlight of vehicle.userData.headlights) {
        headlight.intensity = nightStrength * 60;
      }
      for (const bulb of vehicle.userData.headlightBulbs) {
        bulb.emissiveIntensity = 0.04 + nightStrength * 3;
      }
    }
  }

  function updateWorldLighting(dt) {
    if (timeCycle && dt > 0) worldTime = (worldTime + dt * 24 / 420) % 24;
    const settings = weatherSettings[weatherMode];
    const elevation = Math.sin((worldTime - 6) * Math.PI / 12);
    const daylight = clamp((elevation + 0.08) / 0.48, 0, 1);
    const sunAngle = worldTime / 24 * Math.PI * 2;
    sun.position.set(Math.cos(sunAngle) * 620, elevation * 850, Math.sin(sunAngle) * 620);

    if (weatherMode === 'storm') {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningTimer = 4 + rainRandom() * 9;
        lightningFlash = 1;
      }
    } else {
      lightningFlash = 0;
    }
    lightningFlash = Math.max(0, lightningFlash - dt * 3.8);

    sun.intensity = settings.sun * (0.025 + daylight * 0.975) + lightningFlash * 1.5;
    hemisphere.intensity = settings.ambient * (0.2 + daylight * 0.8) + lightningFlash * 0.7;
    updateVehicleHeadlights(daylight);
    weatherHorizon.setHex(settings.horizon).lerp(nightHorizon, 1 - daylight);
    weatherZenith.setHex(settings.zenith).lerp(nightZenith, 1 - daylight);
    weatherFog.setHex(settings.fogColor).lerp(nightFog, 1 - daylight);
    skyMaterial.uniforms.uHorizon.value.copy(weatherHorizon);
    skyMaterial.uniforms.uZenith.value.copy(weatherZenith);
    skyMaterial.uniforms.uNightMix.value = 1 - daylight;
    skyMaterial.uniforms.uFlash.value = lightningFlash * 0.75;
    world.fog.color.copy(weatherFog);
    world.fog.far = currentPreset.distance * settings.fog;
    world.fog.near = Math.min(world.fog.far * 0.7, currentPreset.distance * 0.16);

    const wetness = settings.wet;
    terrainMaterial.roughness = 1 - wetness * 0.58;
    terrainMaterial.metalness = wetness * 0.09;
    terrainMaterial.color.setRGB(1 - wetness * 0.22, 1 - wetness * 0.24, 1 - wetness * 0.2);
    if (riverMesh) {
      riverMesh.material.roughness = 0.16 + wetness * 0.14;
      riverMesh.material.clearcoatRoughness = 0.12 + wetness * 0.16;
    }

    const hour = Math.floor(worldTime) % 24;
    const minute = Math.floor((worldTime - Math.floor(worldTime)) * 60);
    document.getElementById('world-clock').textContent =
      String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
    const timeInput = document.getElementById('world-time');
    if (Math.abs(Number(timeInput.value) - worldTime) > 0.08) timeInput.value = worldTime.toFixed(1);
  }

  function updateRain(dt) {
    const raining = weatherMode === 'rain' || weatherMode === 'storm';
    rain.visible = raining;
    rainDropCount = raining ? currentPreset.rainParticles : 0;
    rainGeometry.setDrawRange(0, rainDropCount * 2);
    if (!raining) return;

    rainWind = weatherSettings[weatherMode].wind;
    rain.position.copy(camera.position);
    for (let i = 0; i < rainDropCount; i++) {
      const drop = rainDrops[i];
      drop.y -= drop.speed * dt;
      drop.x += rainWind * dt * 0.18;
      if (drop.y < -8) {
        drop.y = 68 + rainRandom() * 42;
        drop.x = (rainRandom() - 0.5) * 150;
        drop.z = (rainRandom() - 0.5) * 150;
      }
      const offset = i * 6;
      rainPosition[offset] = drop.x;
      rainPosition[offset + 1] = drop.y;
      rainPosition[offset + 2] = drop.z;
      rainPosition[offset + 3] = drop.x - 0.12;
      rainPosition[offset + 4] = drop.y - 2.4;
      rainPosition[offset + 5] = drop.z;
    }
    rainGeometry.attributes.position.needsUpdate = true;
  }

  function addPlantPart(parts, geometry, color, position, scale, rotation) {
    const partPosition = new THREE.Vector3(position[0], position[1], position[2]);
    const partScale = new THREE.Vector3(scale[0], scale[1], scale[2]);
    const partRotation = rotation || new THREE.Quaternion();
    geometry.applyMatrix4(new THREE.Matrix4().compose(partPosition, partRotation, partScale));
    const expanded = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!expanded.attributes.normal) expanded.computeVertexNormals();
    const coordinates = expanded.attributes.position.array;
    const part = { coordinates, normals: expanded.attributes.normal.array, color, count: coordinates.length };
    parts.push(part);
    geometry.dispose();
    if (expanded !== geometry) expanded.dispose();
  }

  function mergePlantParts(parts) {
    const vertexCount = parts.reduce((total, part) => total + part.count / 3, 0);
    const positions = new Float32Array(vertexCount * 3);
    const normals = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    let offset = 0;
    for (const part of parts) {
      positions.set(part.coordinates, offset);
      normals.set(part.normals, offset);
      for (let i = 0; i < part.count; i += 3) {
        colors[offset + i] = part.color[0];
        colors[offset + i + 1] = part.color[1];
        colors[offset + i + 2] = part.color[2];
      }
      offset += part.count;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }

  function makeTreeGeometry(type, lowDetail) {
    const parts = [];
    const trunkHeight = [14, 17, 11, 16][type];
    const trunkColor = [0.20, 0.12, 0.065];
    const leafColors = [
      [0.16, 0.34, 0.085],
      [0.22, 0.39, 0.11],
      [0.13, 0.29, 0.075],
      [0.25, 0.37, 0.12]
    ];
    addPlantPart(parts, new THREE.CylinderGeometry(
      type === 3 ? 0.12 : 0.25, type === 3 ? 0.24 : 0.62,
      trunkHeight, lowDetail ? 6 : 10
    ),
      trunkColor, [0, trunkHeight / 2, 0], [1, 1, 1]);

    if (type === 3) {
      const fronds = lowDetail ? 5 : 9;
      for (let i = 0; i < fronds; i++) {
        const angle = i * Math.PI * 2 / fronds;
        const direction = new THREE.Vector3(Math.cos(angle) * 0.86, -0.42, Math.sin(angle) * 0.86).normalize();
        const length = lowDetail ? 5.8 : 8.4;
        const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
        addPlantPart(parts, new THREE.CylinderGeometry(0.018, 0.14, length, lowDetail ? 4 : 7),
          leafColors[3], [direction.x * length * 0.48, trunkHeight + direction.y * length * 0.48,
            direction.z * length * 0.48], [1, 1, 1], rotation);
        if (!lowDetail) {
          for (let leaflet = 1; leaflet <= 5; leaflet++) {
            const distance = length * leaflet / 6;
            const leafLength = 1.4 - leaflet * 0.13;
            for (const side of [-1, 1]) {
              const leafletDirection = new THREE.Vector3(
                Math.cos(angle + side * 0.55) * 0.7,
                -0.68,
                Math.sin(angle + side * 0.55) * 0.7
              ).normalize();
              const leafletRotation = new THREE.Quaternion().setFromUnitVectors(
                new THREE.Vector3(0, 1, 0), leafletDirection
              );
              addPlantPart(parts,
                new THREE.ConeGeometry(0.12, leafLength, 4, 1),
                leafColors[3],
                [direction.x * distance + leafletDirection.x * leafLength * 0.36,
                  trunkHeight + direction.y * distance + leafletDirection.y * leafLength * 0.36,
                  direction.z * distance + leafletDirection.z * leafLength * 0.36],
                [0.6, 1, 0.32], leafletRotation);
            }
          }
        }
      }
      return mergePlantParts(parts);
    }

    for (let root = 0; root < 5; root++) {
      const angle = root * Math.PI * 2 / 5 + 0.2;
      const direction = new THREE.Vector3(Math.cos(angle), 0.18, Math.sin(angle)).normalize();
      const length = 1.6 + (root % 2) * 0.35;
      const rotation = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0), direction
      );
      addPlantPart(parts,
        new THREE.CylinderGeometry(0.035, 0.28, length, lowDetail ? 4 : 6),
        [0.16, 0.095, 0.05],
        [direction.x * length * 0.44, 0.28 + direction.y * length * 0.44,
          direction.z * length * 0.44],
        [1, 1, 1], rotation);
    }

    for (let branch = 0; branch < 3; branch++) {
      const angle = branch * Math.PI * 2 / 3 + 0.45;
      const start = new THREE.Vector3(0, trunkHeight * 0.68, 0);
      const end = new THREE.Vector3(Math.cos(angle) * 4.2, trunkHeight * 0.88,
        Math.sin(angle) * 4.2);
      const direction = end.clone().sub(start);
      const length = direction.length();
      const rotation = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0), direction.normalize()
      );
      addPlantPart(parts,
        new THREE.CylinderGeometry(0.035, 0.2, length, lowDetail ? 4 : 6),
        [0.17, 0.105, 0.055],
        start.add(end).multiplyScalar(0.5).toArray(),
        [1, 1, 1], rotation);
    }

    const leafSphere = detail => new THREE.SphereGeometry(
      1, detail ? 9 : 5, detail ? 6 : 4
    );
    if (type === 0) {
      const clumps = lowDetail ? [[0, trunkHeight + 1, 0, 5.2, 4.1, 5.2]] : [
        [0, trunkHeight + 1, 0, 4.5, 4.2, 4.4],
        [-2.7, trunkHeight - 0.5, 0.5, 3.7, 3.5, 3.8],
        [2.6, trunkHeight - 0.4, -0.8, 3.8, 3.6, 3.9],
        [0.8, trunkHeight - 1.1, 2.6, 3.2, 3.1, 3.4]
      ];
      for (let i = 0; i < clumps.length; i++) {
        const [x, y, z, sx, sy, sz] = clumps[i];
        addPlantPart(parts, leafSphere(lowDetail), leafColors[i % 3],
          [x, y, z], [sx * 1.7, sy * 1.3, sz * 1.7]);
      }
    } else if (type === 1) {
      const crown = lowDetail ? [[0, trunkHeight, 0, 4.6, 7.0, 4.6]] : [
        [0, trunkHeight, 0, 4.2, 6.4, 4.2],
        [-2.1, trunkHeight - 1.3, 0.7, 3.2, 4.5, 3.2],
        [2.2, trunkHeight - 1.1, -0.6, 3.2, 4.6, 3.1]
      ];
      for (let i = 0; i < crown.length; i++) {
        const [x, y, z, sx, sy, sz] = crown[i];
        addPlantPart(parts, leafSphere(lowDetail),
          leafColors[(i + 1) % 3], [x, y, z], [sx * 1.7, sy * 1.25, sz * 1.7]);
      }
    } else {
      const crown = lowDetail ? [[0, trunkHeight + 2, 0, 6.5, 5.0, 6.5]] : [
        [0, trunkHeight + 2, 0, 5.4, 4.4, 5.4],
        [-2.1, trunkHeight + 1.2, 1.2, 3.4, 3.0, 3.5],
        [2.4, trunkHeight + 1.1, -1.0, 3.3, 3.1, 3.4]
      ];
      for (let i = 0; i < crown.length; i++) {
        const [x, y, z, sx, sy, sz] = crown[i];
        addPlantPart(parts, leafSphere(lowDetail), leafColors[(i + 2) % 3],
          [x, y, z], [sx * 1.7, sy * 1.3, sz * 1.7]);
      }
    }
    return mergePlantParts(parts);
  }

  function makeFernGeometry(shrub) {
    const parts = [];
    const leafColor = shrub ? [0.19, 0.34, 0.075] : [0.16, 0.36, 0.09];
    if (shrub) {
      const clumps = [[0, 1.1, 0, 1.5], [-0.8, 0.8, 0.5, 1.1], [0.7, 0.75, -0.5, 1.2]];
      for (const [x, y, z, size] of clumps) {
        addPlantPart(parts, new THREE.IcosahedronGeometry(1, 0), leafColor,
          [x, y, z], [size, size * 0.85, size]);
      }
    } else {
      const leaves = 7;
      for (let i = 0; i < leaves; i++) {
        const angle = i * Math.PI * 2 / leaves;
        const direction = new THREE.Vector3(Math.cos(angle) * 0.72, 0.55, Math.sin(angle) * 0.72).normalize();
        const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
        addPlantPart(parts, new THREE.ConeGeometry(0.36, 2.7, 3, 1), leafColor,
          [direction.x * 0.7, 0.8 + direction.y * 0.55, direction.z * 0.7],
          [1, 1, 1], rotation);
      }
    }
    return mergePlantParts(parts);
  }

  function seededRandom(seed) {
    return function () {
      seed |= 0;
      seed = seed + 0x6d2b79f5 | 0;
      let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
      value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }

  function makeInstances(geometry, instances, name, material) {
    if (!instances.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material || vegetationMaterial, instances.length);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 5800);
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < instances.length; i++) {
      const instance = instances[i];
      position.set(instance.x, instance.y, instance.z);
      scale.set(instance.scale, instance.scale * instance.height, instance.scale);
      rotation.setFromAxisAngle(up, instance.angle);
      matrix.compose(position, rotation, scale);
      mesh.setMatrixAt(i, matrix);
      const brightness = instance.brightness;
      tint.setRGB(brightness * 0.94, brightness, brightness * 0.9);
      mesh.setColorAt(i, tint);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    vegetationGroup.add(mesh);
    return mesh;
  }

  const treeWeights = [0.32, 0.27, 0.23, 0.18];
  const vegetationNames = ['Emergent broadleaf', 'Canopy broadleaf', 'Umbrella tree', 'Amazon palm'];
  const vegetationRadius = presets.High.distance * 0.5;
  const vegetationLodRadius = 1050;

  function distanceToDriveRoadSquared(x, z) {
    let closest = Infinity;
    for (let i = 0; i < driveRoadSamples.length - 1; i++) {
      const start = driveRoadSamples[i];
      const end = driveRoadSamples[i + 1];
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      const lengthSquared = dx * dx + dz * dz;
      const projection = lengthSquared === 0 ? 0 : clamp(
        ((x - start.x) * dx + (z - start.z) * dz) / lengthSquared, 0, 1
      );
      const nearestX = start.x + dx * projection;
      const nearestZ = start.z + dz * projection;
      const offsetX = x - nearestX;
      const offsetZ = z - nearestZ;
      closest = Math.min(closest, offsetX * offsetX + offsetZ * offsetZ);
    }
    return closest;
  }

  function driveRoadHeightAt(x, z) {
    let closestDistanceSquared = 25;
    let roadHeight = terrainHeight(x, z);
    const lastSample = driveRoadSamples.length - 1;
    for (let i = 0; i < lastSample; i++) {
      const start = driveRoadSamples[i];
      const end = driveRoadSamples[i + 1];
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      const lengthSquared = dx * dx + dz * dz;
      const projection = lengthSquared === 0 ? 0 : clamp(
        ((x - start.x) * dx + (z - start.z) * dz) / lengthSquared, 0, 1
      );
      const nearestX = start.x + dx * projection;
      const nearestZ = start.z + dz * projection;
      const offsetX = x - nearestX;
      const offsetZ = z - nearestZ;
      const distanceSquared = offsetX * offsetX + offsetZ * offsetZ;
      if (distanceSquared < closestDistanceSquared) {
        closestDistanceSquared = distanceSquared;
        roadHeight = driveRoadCurve.getPoint((i + projection) / lastSample).y;
      }
    }
    return roadHeight;
  }

  function vehicleGroundHeight() {
    const wheels = drivingVehicle.userData.wheels;
    if (!wheels || wheels.length === 0) {
      throw new Error('Driving vehicle has no wheel ground-contact data.');
    }
    const scale = drivingVehicle.scale;
    const wheelRadius = drivingVehicle.userData.wheelRadius * scale.x;
    let requiredHeight =
      driveRoadHeightAt(drivingVehicle.position.x, drivingVehicle.position.z) + 0.08;
    for (const wheel of wheels) {
      const offset = wheel.position.clone().multiply(scale)
        .applyQuaternion(drivingVehicle.quaternion);
      const ground = driveRoadHeightAt(
        drivingVehicle.position.x + offset.x,
        drivingVehicle.position.z + offset.z
      );
      requiredHeight = Math.max(requiredHeight, ground + 0.08 + wheelRadius - offset.y);
    }
    return requiredHeight;
  }

  function registerTreeColliders(instances, type) {
    return instances.map(instance => {
      const collider = {
        x: instance.x,
        z: instance.z,
        radius: (type === 3 ? 0.2 : 0.72) * instance.scale,
        active: false
      };
      const cellX = Math.floor(collider.x / treeCollisionCellSize);
      const cellZ = Math.floor(collider.z / treeCollisionCellSize);
      const key = cellX + ',' + cellZ;
      let cell = treeCollisionCells.get(key);
      if (!cell) {
        cell = [];
        treeCollisionCells.set(key, cell);
      }
      cell.push(collider);
      return collider;
    });
  }

  function registerDriveObstacle(x, z, radius) {
    const obstacle = { x, z, radius, active: true };
    const cellX = Math.floor(x / treeCollisionCellSize);
    const cellZ = Math.floor(z / treeCollisionCellSize);
    const key = cellX + ',' + cellZ;
    let cell = treeCollisionCells.get(key);
    if (!cell) {
      cell = [];
      treeCollisionCells.set(key, cell);
    }
    cell.push(obstacle);
  }

  function makePopulation(count, random, riverClearance, radius, roadClearance) {
    const instances = [];
    while (instances.length < count) {
      const angle = random() * Math.PI * 2;
      const distance = radius * Math.sqrt(random());
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      if (Math.abs(z - riverCenterZ(x)) < riverClearance) continue;
      if (roadClearance && distanceToDriveRoadSquared(x, z) < roadClearance * roadClearance) continue;
      if (Math.hypot(x - lostCitySite.x, z - lostCitySite.z) < lostCitySite.clearance) continue;
      const baseX = x - homeBaseSite.x;
      const baseZ = z - homeBaseSite.z;
      if (Math.hypot(baseX, baseZ) < homeBaseSite.clearance ||
          (Math.abs(baseX) < 530 && Math.abs(baseZ - homeBaseSite.runwayZ) < 78)) continue;
      instances.push({
        x,
        z,
        y: terrainHeight(x, z),
        distance,
        scale: 1.05 + random() * 0.6,
        height: 0.78 + random() * 0.56,
        angle: random() * Math.PI * 2,
        brightness: 0.82 + random() * 0.32
      });
    }
    instances.sort((a, b) => a.distance - b.distance);
    return instances;
  }

  function createVegetation() {
    if (vegetationBuilt) return;
    const random = seededRandom(9471203);
    const maximumTreeCount = presets.High.treeCount;
    const maximumTypeCounts = treeWeights.map(weight => Math.floor(maximumTreeCount * weight));
    maximumTypeCounts[maximumTypeCounts.length - 1] +=
      maximumTreeCount - maximumTypeCounts.reduce((sum, count) => sum + count, 0);

    for (let type = 0; type < treeWeights.length; type++) {
      const instances = makePopulation(maximumTypeCounts[type], random, 88, vegetationRadius, 13);
      const nearInstances = instances.filter(instance => instance.distance <= vegetationLodRadius);
      const farInstances = instances.filter(instance => instance.distance > vegetationLodRadius);
      const nearMesh = makeInstances(makeTreeGeometry(type, false), nearInstances, vegetationNames[type] + ' near LOD');
      const farMesh = makeInstances(makeTreeGeometry(type, true), farInstances,
        vegetationNames[type] + ' far LOD', farVegetationMaterial);
      if (nearMesh) {
        nearMesh.castShadow = true;
        nearMesh.receiveShadow = true;
      }
      vegetationPools.push({
        weight: treeWeights[type],
        nearMesh,
        farMesh,
        nearColliders: registerTreeColliders(nearInstances, type),
        farColliders: registerTreeColliders(farInstances, type),
        nearCapacity: nearInstances.length,
        farCapacity: farInstances.length
      });
    }

    const fernGeometry = makeFernGeometry(false);
    const shrubGeometry = makeFernGeometry(true);
    const maximumFerns = Math.round(presets.High.treeCount * 0.25);
    const maximumShrubs = Math.round(presets.High.treeCount * 0.12);
    const fernInstances = makePopulation(maximumFerns, random, 50, vegetationRadius * 0.82, 4);
    const shrubInstances = makePopulation(maximumShrubs, random, 70, vegetationRadius * 0.78, 8);
    fernPool = {
      mesh: makeInstances(fernGeometry, fernInstances, 'Instanced rainforest ferns'),
      capacity: fernInstances.length
    };
    shrubPool = {
      mesh: makeInstances(shrubGeometry, shrubInstances, 'Instanced rainforest undergrowth'),
      capacity: shrubInstances.length
    };
    vegetationBuilt = true;
    updateVegetationCounts();
  }

  function updateVegetationCounts() {
    if (!vegetationBuilt) return;
    const total = currentPreset.treeCount;
    const counts = treeWeights.map(weight => Math.floor(total * weight));
    counts[counts.length - 1] += total - counts.reduce((sum, count) => sum + count, 0);
    for (let i = 0; i < vegetationPools.length; i++) {
      const pool = vegetationPools[i];
      const nearCount = Math.min(pool.nearCapacity, counts[i]);
      const farCount = Math.min(pool.farCapacity, counts[i] - nearCount);
      pool.nearMesh.count = nearCount;
      pool.farMesh.count = farCount;
      for (let tree = 0; tree < pool.nearColliders.length; tree++) {
        pool.nearColliders[tree].active = tree < nearCount;
      }
      for (let tree = 0; tree < pool.farColliders.length; tree++) {
        pool.farColliders[tree].active = tree < farCount;
      }
    }
    fernPool.mesh.count = Math.min(fernPool.capacity, Math.round(currentPreset.treeCount * 0.25));
    shrubPool.mesh.count = Math.min(shrubPool.capacity, Math.round(currentPreset.treeCount * 0.12));
  }

  function ensureVegetation() {
    if (!vegetationBuilt) createVegetation();
  }

  function ensureTerrain() {
    if (terrainBuilt) return;
    for (let z = -5; z <= 5; z++) {
      for (let x = -5; x <= 5; x++) makeTerrainChunk(x, z);
    }
    makeRiver();
    terrainBuilt = true;
  }

  function makeGoldEnvironmentTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, 0, 128);
    gradient.addColorStop(0, '#28465a');
    gradient.addColorStop(0.34, '#9bb9a8');
    gradient.addColorStop(0.5, '#d7c58c');
    gradient.addColorStop(0.64, '#3c6744');
    gradient.addColorStop(1, '#13291d');
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 44; y < 128; y += 7) {
      context.fillStyle = y < 65 ? 'rgba(255,230,158,.28)' : 'rgba(20,54,30,.32)';
      context.fillRect(0, y, canvas.width, 2 + (y % 3));
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  function createCityInstances(geometry, material, name, placements) {
    if (!placements.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 620);
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < placements.length; i++) {
      const item = placements[i];
      position.set(item.position[0], item.position[1], item.position[2]);
      scale.set(item.scale[0], item.scale[1], item.scale[2]);
      rotation.setFromAxisAngle(up, item.rotation || 0);
      matrix.compose(position, rotation, scale);
      mesh.setMatrixAt(i, matrix);
      if (item.color) tint.setRGB(item.color[0], item.color[1], item.color[2]);
      else tint.setRGB(1, 1, 1);
      mesh.setColorAt(i, tint);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    lostCityGroup.add(mesh);
    return mesh;
  }

  function makeGoldenStatueGeometry() {
    const parts = [];
    const gold = [0.78, 0.48, 0.09];
    addPlantPart(parts, new THREE.CylinderGeometry(0.75, 0.95, 0.45, 7), gold,
      [0, 0.25, 0], [1, 1, 1]);
    addPlantPart(parts, new THREE.ConeGeometry(0.72, 2.5, 6), gold,
      [0, 1.75, 0], [1, 1, 1]);
    addPlantPart(parts, new THREE.CylinderGeometry(0.45, 0.58, 1.25, 6), gold,
      [0, 3.45, 0], [1, 1, 1]);
    addPlantPart(parts, new THREE.IcosahedronGeometry(0.47, 1), gold,
      [0, 4.45, 0], [1, 1.12, 0.95]);
    addPlantPart(parts, new THREE.ConeGeometry(0.62, 0.75, 6), gold,
      [0, 5.08, 0], [1, 1, 1]);

    const arms = [
      [new THREE.Vector3(-0.4, 3.9, 0), new THREE.Vector3(-1.25, 4.65, 0)],
      [new THREE.Vector3(0.4, 3.9, 0), new THREE.Vector3(1.05, 3.0, 0)]
    ];
    for (const [start, end] of arms) {
      const direction = end.clone().sub(start);
      const length = direction.length();
      const rotation = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0), direction.normalize()
      );
      addPlantPart(parts, new THREE.CylinderGeometry(0.16, 0.22, length, 5), gold,
        start.add(end).multiplyScalar(0.5).toArray(), [1, 1, 1], rotation);
    }
    return mergePlantParts(parts);
  }

  function ensureLostCity() {
    if (lostCityBuilt) return;
    const baseY = terrainHeight(lostCitySite.x, lostCitySite.z);
    lostCityGroup.position.set(lostCitySite.x, baseY, lostCitySite.z);
    const stone = new THREE.MeshStandardMaterial({ color: 0x665a40, roughness: 1 });
    const goldEnvironment = makeGoldEnvironmentTexture();
    const gold = new THREE.MeshStandardMaterial({
      color: 0x9b6b12,
      metalness: 0.82,
      roughness: 0.34,
      envMap: goldEnvironment,
      envMapIntensity: 0.48
    });
    const statueGold = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      metalness: 0.84,
      roughness: 0.3,
      envMap: goldEnvironment,
      envMapIntensity: 0.5
    });
    const floorTiles = [];
    const cityRandom = seededRandom(481203);

    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 4; z++) {
        if (Math.abs(x) < 2 && Math.abs(z) < 2) continue;
        floorTiles.push({
          position: [x * 45 + (cityRandom() - 0.5) * 2, 0.3, z * 45 + (cityRandom() - 0.5) * 2],
          scale: [41 + cityRandom() * 2, 0.65, 41 + cityRandom() * 2],
          rotation: (cityRandom() - 0.5) * 0.045,
          color: [0.48 + cityRandom() * 0.12, 0.47 + cityRandom() * 0.12, 0.39 + cityRandom() * 0.1]
        });
      }
    }
    createCityInstances(new THREE.BoxGeometry(1, 1, 1), stone, 'Weathered plaza paving', floorTiles);

    const templeSteps = [];
    for (let step = 0; step < 7; step++) {
      const size = 150 - step * 18;
      templeSteps.push({
        position: [0, step * 8 + 4, 0],
        scale: [size, 8, size],
        color: [0.64 + cityRandom() * 0.12, 0.59 + cityRandom() * 0.12, 0.47 + cityRandom() * 0.1]
      });
    }
    createCityInstances(new THREE.BoxGeometry(1, 1, 1), stone, 'Seven stepped temple terraces', templeSteps);

    const stairTreads = [];
    for (let step = 0; step < 7; step++) {
      stairTreads.push({
        position: [0, step * 8 + 4, 140 - step * 20],
        scale: [34, 8, 22],
        color: [0.64 + cityRandom() * 0.12, 0.59 + cityRandom() * 0.12, 0.47 + cityRandom() * 0.1]
      });
    }
    createCityInstances(new THREE.BoxGeometry(1, 1, 1), stone, 'Temple approach stairs', stairTreads);

    const shrineBody = new THREE.Mesh(new THREE.BoxGeometry(34, 18, 34), stone);
    shrineBody.name = 'Summit sanctuary';
    shrineBody.position.set(0, 65, 0);
    lostCityGroup.add(shrineBody);
    const summitRoof = new THREE.Mesh(new THREE.ConeGeometry(27, 18, 4), gold);
    summitRoof.name = 'Gilded summit roof';
    summitRoof.rotation.y = Math.PI / 4;
    summitRoof.position.set(0, 83, 0);
    lostCityGroup.add(summitRoof);
    const summitFinial = new THREE.Mesh(new THREE.ConeGeometry(2.4, 7, 6), gold);
    summitFinial.position.set(0, 95, 0);
    lostCityGroup.add(summitFinial);

    const shrineBodies = [];
    const shrineRoofs = [];
    const statues = [];
    const columns = [];
    for (let i = 0; i < 4; i++) {
      const angle = Math.PI * 0.25 + i * Math.PI * 0.5;
      const x = Math.cos(angle) * 195;
      const z = Math.sin(angle) * 195;
      shrineBodies.push({
        position: [x, 7, z],
        scale: [20, 14, 20],
        rotation: angle
      });
      shrineRoofs.push({
        position: [x, 17, z],
        scale: [17, 12, 17],
        rotation: Math.PI / 4 + angle
      });
    }
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const statueRadius = 120;
      statues.push({
        position: [Math.cos(angle) * statueRadius, 0, Math.sin(angle) * statueRadius],
        scale: [2.2, 2.2, 2.2],
        rotation: angle,
        color: [0.9 + cityRandom() * 0.12, 0.9 + cityRandom() * 0.1, 0.82 + cityRandom() * 0.12]
      });
      const columnAngle = angle + Math.PI / 8;
      const columnRadius = 238;
      columns.push({
        position: [Math.cos(columnAngle) * columnRadius, 6, Math.sin(columnAngle) * columnRadius],
        scale: [1.4, 18, 1.4]
      });
    }
    createCityInstances(new THREE.BoxGeometry(1, 1, 1), stone, 'Outer shrine walls', shrineBodies);
    createCityInstances(new THREE.ConeGeometry(1, 1, 4), gold, 'Gilded plaza shrine roofs', shrineRoofs);
    createCityInstances(makeGoldenStatueGeometry(), statueGold, 'Instanced golden guardians', statues);
    createCityInstances(new THREE.CylinderGeometry(0.8, 1.2, 1, 6), stone, 'Plaza columns', columns);

    const ruinFoundations = [];
    const brokenWalls = [];
    const ruinCenters = [[-215, 0], [215, 0], [0, -215], [0, 215]];
    for (const [centerX, centerZ] of ruinCenters) {
      ruinFoundations.push({
        position: [centerX, 0.5, centerZ],
        scale: [56, 1.1, 42],
        color: [0.62, 0.57, 0.45]
      });
      for (let side = 0; side < 4; side++) {
        for (let section = 0; section < 3; section++) {
          if (cityRandom() < 0.28) continue;
          const offset = (section - 1) * 18;
          const height = 2.5 + cityRandom() * 4.5;
          const length = 15 + cityRandom() * 7;
          let x = centerX;
          let z = centerZ;
          let rotation = 0;
          if (side < 2) {
            x += offset;
            z += side === 0 ? -21 : 21;
          } else {
            x += side === 2 ? -28 : 28;
            z += offset;
            rotation = Math.PI / 2;
          }
          const ground = terrainHeight(lostCitySite.x + x, lostCitySite.z + z) - baseY;
          brokenWalls.push({
            position: [x, ground + height / 2, z],
            scale: [length, height, 2.8],
            rotation,
            color: [0.52 + cityRandom() * 0.16, 0.48 + cityRandom() * 0.15, 0.37 + cityRandom() * 0.12]
          });
        }
      }
    }
    createCityInstances(new THREE.BoxGeometry(1, 1, 1), stone, 'Ruined building foundations', ruinFoundations);
    createCityInstances(new THREE.BoxGeometry(1, 1, 1), stone, 'Broken residential walls', brokenWalls);

    const wallSegments = [];
    for (let i = -4; i <= 4; i++) {
      const offset = i * 65;
      const wallPlacement = (x, z, rotation, scale) => {
        const height = terrainHeight(lostCitySite.x + x, lostCitySite.z + z) - baseY;
        const wallHeight = 7 + cityRandom() * 6;
        wallSegments.push({
          position: [x + (cityRandom() - 0.5) * 3, height + wallHeight / 2, z + (cityRandom() - 0.5) * 3],
          scale: [scale[0], wallHeight, scale[2]],
          rotation,
          color: [0.58 + cityRandom() * 0.14, 0.53 + cityRandom() * 0.14, 0.42 + cityRandom() * 0.13]
        });
      };
      wallPlacement(offset, -300, 0, [62, 13, 5]);
      if (i !== 0) wallPlacement(offset, 300, 0, [62, 13, 5]);
      wallPlacement(-300, offset, Math.PI / 2, [62, 13, 5]);
      if (i !== 0) wallPlacement(300, offset, Math.PI / 2, [62, 13, 5]);
    }
    createCityInstances(new THREE.BoxGeometry(1, 1, 1), stone, 'Perimeter walls with open gates', wallSegments);

    const towerPositions = [];
    const towerCaps = [];
    for (const x of [-300, 300]) {
      for (const z of [-300, 300]) {
        const y = terrainHeight(lostCitySite.x + x, lostCitySite.z + z) - baseY;
        towerPositions.push({ position: [x, y + 11, z], scale: [1, 22, 1] });
        towerCaps.push({ position: [x, y + 24, z], scale: [11, 8, 11] });
      }
    }
    createCityInstances(new THREE.CylinderGeometry(8, 10, 1, 7), stone, 'Perimeter watch towers', towerPositions);
    createCityInstances(new THREE.ConeGeometry(1, 1, 7), gold, 'Gilded tower caps', towerCaps);

    const vineParts = [];
    const vineColor = [0.14, 0.31, 0.075];
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const points = [];
      for (let step = 0; step <= 7; step++) {
        const radius = 88 - step * 8;
        points.push(new THREE.Vector3(
          Math.cos(angle) * radius,
          step * 8 + 0.5 + Math.sin(step * 1.7 + i) * 1.2,
          Math.sin(angle) * radius
        ));
      }
      const vine = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, 0.62, 4, false);
      addPlantPart(vineParts, vine, vineColor, [0, 0, 0], [1, 1, 1]);
    }
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < 5; i++) {
        const along = -250 + i * 125;
        const x = side === 0 ? along : side === 1 ? 300 : -along;
        const z = side === 0 ? 300 : side === 1 ? along : side === 2 ? -300 : -along;
        const ground = terrainHeight(lostCitySite.x + x, lostCitySite.z + z) - baseY;
        const points = [
          new THREE.Vector3(x, ground + 8, z),
          new THREE.Vector3(x + (side % 2 ? -3 : 3), ground + 4, z + (side % 2 ? 3 : -3)),
          new THREE.Vector3(x + (side % 2 ? -5 : 5), ground - 1, z + (side % 2 ? 6 : -6))
        ];
        addPlantPart(vineParts,
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.5, 4, false),
          vineColor, [0, 0, 0], [1, 1, 1]);
      }
    }
    const vines = new THREE.Mesh(mergePlantParts(vineParts),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    vines.name = 'Overgrown temple and wall vines';
    vines.frustumCulled = false;
    lostCityGroup.add(vines);
    registerDriveObstacle(lostCitySite.x, lostCitySite.z, 82);
    for (let i = 0; i < 4; i++) {
      const angle = Math.PI * 0.25 + i * Math.PI * 0.5;
      registerDriveObstacle(
        lostCitySite.x + Math.cos(angle) * 195,
        lostCitySite.z + Math.sin(angle) * 195,
        15
      );
    }
    lostCityBuilt = true;
  }

  function addBaseBox(parent, dimensions, material, position, rotation) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(dimensions[0], dimensions[1], dimensions[2]), material);
    mesh.position.set(position[0], position[1], position[2]);
    if (rotation) mesh.rotation.set(rotation[0] || 0, rotation[1] || 0, rotation[2] || 0);
    parent.add(mesh);
    return mesh;
  }

  function makeBaseSign(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    context.fillStyle = '#172831';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#d1ae65';
    context.lineWidth = 8;
    context.strokeRect(8, 8, 496, 112);
    context.fillStyle = '#f2e7ca';
    context.font = 'bold 34px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 256, 64);
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  function makeCar(type, paint, materials) {
    const vehicle = new THREE.Group();
    vehicle.name = type;
    const body = new THREE.MeshPhysicalMaterial({ color: paint, roughness: 0.28, metalness: 0.42,
      clearcoat: 0.8, clearcoatRoughness: 0.18 });
    vehicle.userData.paintMaterial = body;
    const darkGlass = new THREE.MeshStandardMaterial({ color: 0x14272d, roughness: 0.12, metalness: 0.38 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xb6bfba, roughness: 0.22, metalness: 0.78 });
    const tire = new THREE.MeshStandardMaterial({ color: 0x101313, roughness: 0.94 });
    const tireTread = new THREE.MeshStandardMaterial({ color: 0x303630, roughness: 0.98 });
    const wheelRim = new THREE.MeshStandardMaterial({ color: 0x626963, roughness: 0.42, metalness: 0.72 });
    const brake = new THREE.MeshStandardMaterial({ color: 0x8c2d20, roughness: 0.48, metalness: 0.32 });
    const headlightLens = new THREE.MeshStandardMaterial({
      color: 0xfff0cc, emissive: 0xffd77a, emissiveIntensity: 0.04, roughness: 0.2
    });
    const add = (size, material, position, rotation) => addBaseBox(vehicle, size, material, position, rotation);
    const isJeep = type === 'Jeep';
    vehicle.userData.collisionRadius = isJeep ? 3.45 : 3.0;
    vehicle.userData.headlights = [];
    vehicle.userData.headlightBulbs = [];
    const wheelRadius = isJeep ? 0.8 : 0.64;
    const wheelWidth = isJeep ? 0.64 : 0.42;
    const wheelSide = isJeep ? 1.47 : 1.18;
    const wheelHeight = isJeep ? 0.82 : 0.65;
    const rimRadius = isJeep ? 0.34 : 0.27;
    vehicle.userData.wheelRadius = wheelRadius;
    const tireGeometry = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, isJeep ? 20 : 10, 1);
    tireGeometry.rotateZ(Math.PI / 2);
    const hubGeometry = new THREE.CylinderGeometry(rimRadius, rimRadius, wheelWidth + 0.06, 12);
    hubGeometry.rotateZ(Math.PI / 2);
    const treadGeometry = new THREE.BoxGeometry(wheelWidth - 0.02, 0.15, 0.22);
    const rimRingGeometry = new THREE.TorusGeometry(rimRadius * 0.84, 0.035, 8, 20);
    const sidewallRingGeometry = new THREE.TorusGeometry(wheelRadius * 0.86, 0.018, 6, 24);
    const wheelCapGeometry = new THREE.CylinderGeometry(0.105, 0.105, 0.08, 10);
    wheelCapGeometry.rotateZ(Math.PI / 2);
    const wheelSpokeGeometry = new THREE.BoxGeometry(0.07, 0.11, 0.21);
    const lugGeometry = new THREE.SphereGeometry(0.035, 8, 6);
    const brakeGeometry = new THREE.CylinderGeometry(0.2, 0.2, 0.5, 16);
    brakeGeometry.rotateZ(Math.PI / 2);

    add([2.35, 0.7, 5.6], body, [0, 1.02, 0]);
    add([2.25, 0.45, 1.65], body, [0, 1.37, 1.8]);
    add([2.18, 0.34, 1.1], body, [0, 1.33, -2.05]);

    if (!vehicle.userData.wheels) vehicle.userData.wheels = [];
    for (const x of [-wheelSide, wheelSide]) {
      for (const z of [-1.88, 1.88]) {
        const wheel = new THREE.Group();
        wheel.position.set(x, wheelHeight, z);
        wheel.userData.steering = z > 0;
        vehicle.userData.wheels.push(wheel);
        vehicle.add(wheel);

        const tireMesh = new THREE.Mesh(tireGeometry, tire);
        tireMesh.castShadow = true;
        wheel.add(tireMesh);
        if (isJeep) {
          for (let tread = 0; tread < 20; tread++) {
            const angle = tread / 20 * Math.PI * 2;
            const lug = new THREE.Mesh(treadGeometry, tireTread);
            lug.position.set(0, Math.cos(angle) * 0.78, Math.sin(angle) * 0.78);
            lug.rotation.x = angle;
            lug.castShadow = true;
            wheel.add(lug);
          }
        }
        const rim = new THREE.Mesh(hubGeometry, wheelRim);
        rim.castShadow = true;
        wheel.add(rim);
        for (const side of [-1, 1]) {
          if (isJeep) {
            const sidewallRing = new THREE.Mesh(sidewallRingGeometry, tireTread);
            sidewallRing.rotation.y = Math.PI / 2;
            sidewallRing.position.x = side * (wheelWidth / 2 + 0.008);
            wheel.add(sidewallRing);
          }
          const ring = new THREE.Mesh(rimRingGeometry, chrome);
          ring.rotation.y = Math.PI / 2;
          ring.position.x = side * (wheelWidth / 2 + 0.015);
          wheel.add(ring);
          const cap = new THREE.Mesh(wheelCapGeometry, chrome);
          cap.position.x = side * (wheelWidth / 2 + 0.025);
          wheel.add(cap);
          if (isJeep) {
            for (let spoke = 0; spoke < 5; spoke++) {
              const angle = spoke / 5 * Math.PI * 2;
              const spokeMesh = new THREE.Mesh(wheelSpokeGeometry, chrome);
              spokeMesh.position.set(side * (wheelWidth / 2 + 0.025),
                Math.cos(angle) * 0.2, Math.sin(angle) * 0.2);
              spokeMesh.rotation.x = angle;
              wheel.add(spokeMesh);
              const lug = new THREE.Mesh(lugGeometry, chrome);
              lug.position.set(side * (wheelWidth / 2 + 0.055),
                Math.cos(angle + Math.PI / 5) * 0.27,
                Math.sin(angle + Math.PI / 5) * 0.27);
              wheel.add(lug);
            }
          }
        }
        const brakeDisc = new THREE.Mesh(brakeGeometry, brake);
        wheel.add(brakeDisc);
      }
    }

    add([2.0, 1.08, 2.15], body, [0, 2.05, -0.25]);
    add([1.7, 0.62, 0.08], darkGlass, [0, 2.14, 0.88], [-0.28, 0, 0]);
    add([1.68, 0.56, 0.08], darkGlass, [0, 2.1, -1.35], [0.24, 0, 0]);
    for (const x of [-1.02, 1.02]) {
      add([0.07, 0.64, 1.15], darkGlass, [x, 2.08, -0.23]);
    }
    add([2.0, 0.18, 2.2], body, [0, 2.68, -0.25]);
    add([0.08, 0.18, 1.1], chrome, [-1.12, 1.48, -0.25]);
    add([0.08, 0.18, 1.1], chrome, [1.12, 1.48, -0.25]);
    add([0.34, 0.12, 0.12], body, [-1.3, 1.82, 0.18]);
    add([0.34, 0.12, 0.12], body, [1.3, 1.82, 0.18]);

    if (type === 'Jeep') {
      add([2.48, 0.32, 0.24], chrome, [0, 0.72, 3.02]);
      add([2.48, 0.32, 0.24], chrome, [0, 0.72, -2.98]);
      add([1.78, 0.58, 0.09], darkGlass, [0, 2.22, 0.94], [-0.24, 0, 0]);
      add([1.82, 0.18, 0.18], materials.trim, [0, 2.82, -0.25]);
      add([1.88, 0.1, 0.5], body, [0, 1.82, 1.72]);
      for (const x of [-0.58, 0.58]) {
        add([0.035, 0.025, 0.36], chrome, [x, 2.23, 0.87], [-0.28, 0, 0]);
      }
      for (const x of [-1.32, 1.32]) {
        add([0.12, 0.12, 1.25], materials.trim, [x, 0.82, 0.02]);
        add([0.32, 0.08, 0.16], chrome, [x, 1.02, 0.72]);
      }
      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 1.15, 7),
        chrome
      );
      antenna.position.set(-1.08, 3.22, -0.82);
      antenna.rotation.z = -0.12;
      antenna.castShadow = true;
      vehicle.add(antenna);

      add([1.62, 0.64, 0.12], materials.grille, [0, 1.18, 2.88]);
      for (let x = -0.58; x <= 0.58; x += 0.29) {
        add([0.055, 0.5, 0.025], chrome, [x, 1.18, 2.95]);
      }
      for (const x of [-0.82, 0.82]) {
        add([0.46, 0.38, 0.14], headlightLens, [x, 1.44, 2.92]);
        vehicle.userData.headlightBulbs.push(headlightLens);
        const headlight = new THREE.SpotLight(0xffedc4, 0, 55, Math.PI / 16, 0.4, 1.4);
        headlight.position.set(x, 1.44, 3.02);
        headlight.target.position.set(x * 0.8, 0.72, 35);
        vehicle.add(headlight, headlight.target);
        vehicle.userData.headlights.push(headlight);
      }

      add([1.96, 0.07, 0.06], materials.trim, [0, 1.62, 2.92]);
      add([0.08, 0.82, 0.08], materials.trim, [-1.04, 2.18, 0.98]);
      add([0.08, 0.82, 0.08], materials.trim, [1.04, 2.18, 0.98]);
      add([1.96, 0.08, 0.08], materials.trim, [0, 2.58, 0.98]);
      add([0.9, 0.08, 0.08], darkGlass, [-0.51, 2.18, 1.02], [0, 0, -0.18]);
      add([0.9, 0.08, 0.08], darkGlass, [0.51, 2.18, 1.02], [0, 0, 0.18]);

      for (const x of [-1.12, 1.12]) {
        add([0.05, 0.5, 0.06], body, [x, 1.98, 0.15]);
        add([0.05, 0.5, 0.06], body, [x, 1.98, -0.95]);
        add([0.18, 0.12, 0.32], darkGlass, [x * 1.12, 2.25, 0.72]);
        add([0.16, 0.16, 0.08], chrome, [x * 1.22, 2.3, 0.72]);
        add([0.12, 0.12, 0.7], materials.trim, [x * 1.2, 1.2, -0.25]);
      }
      add([0.07, 0.07, 0.72], materials.trim, [-0.7, 1.45, 0.15]);
      add([0.07, 0.07, 0.72], materials.trim, [0.7, 1.45, 0.15]);
      add([0.18, 0.18, 0.08], chrome, [-0.72, 1.62, 0.9]);
      add([0.18, 0.18, 0.08], chrome, [0.72, 1.62, 0.9]);

      for (const x of [-1.47, 1.47]) {
        for (const z of [-1.88, 1.88]) {
          const fender = new THREE.Mesh(
            new THREE.TorusGeometry(0.98, 0.105, 8, 24, Math.PI),
            body
          );
          fender.position.set(x, 0.82, z);
          fender.rotation.set(0, Math.PI / 2, 0);
          fender.castShadow = true;
          vehicle.add(fender);
        }
      }

      for (const x of [-1.45, 1.45]) {
        const towHook = new THREE.Mesh(
          new THREE.TorusGeometry(0.12, 0.035, 6, 12),
          chrome
        );
        towHook.position.set(x * 0.78, 0.74, 3.16);
        towHook.rotation.x = Math.PI / 2;
        towHook.castShadow = true;
        vehicle.add(towHook);
      }

      const rollBarMaterial = materials.trim;
      for (const x of [-0.98, 0.98]) {
        for (const z of [-1.05, 0.75]) {
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.055, 1.48, 8),
            rollBarMaterial
          );
          pillar.position.set(x, 2.18, z);
          pillar.castShadow = true;
          vehicle.add(pillar);
        }
      }
      for (const z of [-1.05, 0.75]) {
        const crossBar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 2.08, 8),
          rollBarMaterial
        );
        crossBar.position.set(0, 2.92, z);
        crossBar.rotation.z = Math.PI / 2;
        crossBar.castShadow = true;
        vehicle.add(crossBar);
      }
      add([2.0, 0.12, 1.95], body, [0, 3.0, -0.14]);

      const spareGeometry = new THREE.CylinderGeometry(0.8, 0.8, 0.64, 20);
      spareGeometry.rotateX(Math.PI / 2);
      const spare = new THREE.Mesh(spareGeometry, tire);
      spare.position.set(0, 1.52, -3.14);
      spare.castShadow = true;
      vehicle.add(spare);
      const spareHub = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.68, 12), wheelRim);
      spareHub.geometry.rotateX(Math.PI / 2);
      spareHub.position.set(0, 1.52, -3.37);
      spareHub.castShadow = true;
      vehicle.add(spareHub);
      add([0.46, 0.32, 0.12], brake, [-0.78, 1.1, -3.12]);
      add([0.46, 0.32, 0.12], brake, [0.78, 1.1, -3.12]);
    } else if (type === 'Pickup') {
      add([2.14, 0.22, 1.7], materials.grille, [0, 1.26, -2.0]);
      add([0.14, 0.72, 1.8], body, [-1.08, 1.7, -2.0]);
      add([0.14, 0.72, 1.8], body, [1.08, 1.7, -2.0]);
      add([2.2, 0.72, 0.14], body, [0, 1.7, -2.82]);
      add([2.4, 0.26, 0.2], materials.trim, [0, 0.74, 2.92]);
      add([2.0, 0.14, 0.12], body, [0, 2.77, -0.25]);
    } else {
      add([2.2, 0.24, 0.25], materials.trim, [0, 0.68, 3.0]);
      add([1.45, 0.55, 1.45], body, [0, 1.68, -0.2]);
      add([1.55, 0.62, 0.08], darkGlass, [0, 1.92, 0.72], [-0.38, 0, 0]);
      add([1.55, 0.5, 0.08], darkGlass, [0, 1.88, -1.1], [0.3, 0, 0]);
      add([2.05, 0.14, 0.18], materials.trim, [0, 2.16, -2.45]);
      add([0.16, 0.42, 0.18], materials.trim, [-0.82, 1.36, 2.45]);
      add([0.16, 0.42, 0.18], materials.trim, [0.82, 1.36, 2.45]);
    }

    add([2.28, 0.24, 0.18], materials.trim, [0, 0.76, -2.9]);
    for (const x of [-0.8, 0.8]) {
      add([0.42, 0.3, 0.1], materials.lamp, [x, 1.22, -2.83]);
    }
    return vehicle;
  }

  function createAirfoil(points) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: false, steps: 1 });
    geometry.translate(0, 0, -0.35);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }

  function makePrivateJet(materials) {
    const jet = new THREE.Group();
    jet.name = 'Private jet';

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 1.3, 42, 10, 1), materials.jet);
    fuselage.rotation.z = -Math.PI / 2;
    fuselage.position.set(-2, 1.6, 0);
    jet.add(fuselage);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.25, 8, 10), materials.jet);
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(19, 1.6, 0);
    jet.add(nose);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 8, 10), materials.jet);
    tail.rotation.z = -Math.PI / 2;
    tail.position.set(-22, 1.6, 0);
    jet.add(tail);

    const mainWing = new THREE.Mesh(createAirfoil([
      [-9, -2], [-3, -4], [4, -18], [8, -20], [9, -5], [15, -2],
      [15, 2], [9, 5], [8, 20], [4, 18], [-3, 4], [-9, 2]
    ]), materials.jet);
    mainWing.position.y = 1.35;
    jet.add(mainWing);
    const tailWing = new THREE.Mesh(createAirfoil([
      [-8, -1], [-4, -2.5], [-1, -8], [2, -8], [4, -2],
      [8, -1], [8, 1], [4, 2], [2, 8], [-1, 8], [-4, 2.5], [-8, 1]
    ]), materials.jet);
    tailWing.position.set(-18, 1.7, 0);
    jet.add(tailWing);

    const finShape = new THREE.Shape();
    finShape.moveTo(-23, 1);
    finShape.lineTo(-18, 10);
    finShape.lineTo(-12, 2);
    finShape.lineTo(-10, 1);
    finShape.closePath();
    const finGeometry = new THREE.ExtrudeGeometry(finShape, { depth: 0.65, bevelEnabled: false, steps: 1 });
    finGeometry.translate(0, 0, -0.325);
    const fin = new THREE.Mesh(finGeometry, materials.jet);
    fin.position.y = 1.65;
    jet.add(fin);

    const engineGeometry = new THREE.CylinderGeometry(0.72, 0.9, 12, 8, 1);
    engineGeometry.rotateZ(-Math.PI / 2);
    const intakeGeometry = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 8, 1);
    intakeGeometry.rotateZ(-Math.PI / 2);
    for (const side of [-1, 1]) {
      const engine = new THREE.Mesh(engineGeometry, materials.engine);
      engine.position.set(-13, 0.75, side * 4.7);
      jet.add(engine);
      const intake = new THREE.Mesh(intakeGeometry, materials.grille);
      intake.position.set(-19.1, 0.75, side * 4.7);
      jet.add(intake);
      for (const x of [-6, 0, 6, 12]) {
        addBaseBox(jet, [2.2, 0.42, 0.08], materials.jetGlass, [x, 2.15, side * 1.0]);
      }
      const stripe = addBaseBox(jet, [24, 0.18, 0.06], materials.jetStripe, [-3, 1.65, side * 1.12]);
      stripe.rotation.x = side * 0.04;
    }

    const gearGeometry = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 8);
    gearGeometry.rotateZ(Math.PI / 2);
    for (const [x, z] of [[15, 0], [-9, -3.5], [-9, 3.5]]) {
      addBaseBox(jet, [0.22, 1.35, 0.22], materials.engine, [x, 0.45, z]);
      const wheel = new THREE.Mesh(gearGeometry, materials.rubber);
      wheel.position.set(x, 0.15, z);
      jet.add(wheel);
    }
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7), materials.jetGlass);
    cockpit.scale.set(3.2, 0.66, 0.95);
    cockpit.position.set(14.5, 2.35, 0);
    jet.add(cockpit);
    return jet;
  }

  function makeGableGeometry(width, depth, peakHeight) {
    const halfWidth = width / 2;
    const halfDepth = depth / 2;
    const front = [
      [-halfWidth, 0, halfDepth], [halfWidth, 0, halfDepth], [0, peakHeight, halfDepth]
    ];
    const back = [
      [halfWidth, 0, -halfDepth], [-halfWidth, 0, -halfDepth], [0, peakHeight, -halfDepth]
    ];
    const triangles = [
      [front[0], front[1], front[2]], [back[0], back[1], back[2]],
      [[-halfWidth, 0, -halfDepth], [-halfWidth, 0, halfDepth], [0, peakHeight, halfDepth]],
      [[-halfWidth, 0, -halfDepth], [0, peakHeight, halfDepth], [0, peakHeight, -halfDepth]],
      [[halfWidth, 0, halfDepth], [halfWidth, 0, -halfDepth], [0, peakHeight, -halfDepth]],
      [[halfWidth, 0, halfDepth], [0, peakHeight, -halfDepth], [0, peakHeight, halfDepth]]
    ];
    const positions = new Float32Array(triangles.flat(2));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }

  function createBaseInstances(geometry, material, name, placements) {
    if (!placements.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 900);
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const matrix = new THREE.Matrix4();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < placements.length; i++) {
      const item = placements[i];
      position.set(item.position[0], item.position[1], item.position[2]);
      scale.set(item.scale[0], item.scale[1], item.scale[2]);
      rotation.setFromAxisAngle(up, item.rotation || 0);
      matrix.compose(position, rotation, scale);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    homeBaseGroup.add(mesh);
    return mesh;
  }

  function ensureHomeBase() {
    if (homeBaseBuilt) return;
    const baseY = terrainHeight(homeBaseSite.x, homeBaseSite.z);
    homeBaseGroup.position.set(homeBaseSite.x, baseY, homeBaseSite.z);

    const asphalt = new THREE.MeshStandardMaterial({ color: 0x343b3c, roughness: 0.96 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0x777a72, roughness: 0.92 });
    const shoulder = new THREE.MeshStandardMaterial({ color: 0x777566, roughness: 1 });
    const wall = new THREE.MeshStandardMaterial({ color: 0x9da8a7, roughness: 0.76 });
    const roof = new THREE.MeshStandardMaterial({ color: 0x3e5057, roughness: 0.72, metalness: 0.24 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b2529, roughness: 0.98 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x69787b, roughness: 0.58, metalness: 0.35 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x41616a, roughness: 0.26, metalness: 0.28 });
    const runwayLights = new THREE.MeshBasicMaterial({ color: 0xe7d59b });
    const runwayPaint = new THREE.MeshBasicMaterial({ color: 0xe3e1cf });
    const materials = {
      rubber: new THREE.MeshStandardMaterial({ color: 0x15191a, roughness: 0.97 }),
      hub: new THREE.MeshStandardMaterial({ color: 0x89928d, metalness: 0.56, roughness: 0.44 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x29424c, metalness: 0.25, roughness: 0.22 }),
      trim: new THREE.MeshStandardMaterial({ color: 0x252c2d, roughness: 0.78 }),
      grille: new THREE.MeshStandardMaterial({ color: 0x202728, roughness: 0.9 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xe1d7ad, emissive: 0x403419, roughness: 0.3 }),
      jet: new THREE.MeshStandardMaterial({ color: 0xc6ceca, roughness: 0.42, metalness: 0.28 }),
      jetGlass: new THREE.MeshStandardMaterial({ color: 0x31596b, roughness: 0.2, metalness: 0.3 }),
      jetStripe: new THREE.MeshStandardMaterial({ color: 0x9b3f32, roughness: 0.48 }),
      engine: new THREE.MeshStandardMaterial({ color: 0x39464a, roughness: 0.7, metalness: 0.36 })
    };

    homeBaseApron = addBaseBox(homeBaseGroup, [370, 0.4, 190], concrete, [-35, 0.1, 45]);
    addBaseBox(homeBaseGroup, [1000, 0.45, 58], asphalt, [0, 0.18, homeBaseSite.runwayZ]);
    addBaseBox(homeBaseGroup, [1015, 0.28, 8], shoulder, [0, 0.07, homeBaseSite.runwayZ - 34]);
    addBaseBox(homeBaseGroup, [1015, 0.28, 8], shoulder, [0, 0.07, homeBaseSite.runwayZ + 34]);
    addBaseBox(homeBaseGroup, [32, 0.38, 175], asphalt, [-35, 0.16, 177]);

    const centerMarks = [];
    for (let x = -440; x <= 440; x += 46) {
      centerMarks.push({ position: [x, 0.43, homeBaseSite.runwayZ], scale: [17, 0.08, 1.1] });
    }
    createBaseInstances(new THREE.BoxGeometry(1, 1, 1), runwayPaint, 'Runway center markings', centerMarks);

    const thresholdMarks = [];
    for (const x of [-465, 465]) {
      for (let z = -22; z <= 22; z += 8) {
        thresholdMarks.push({ position: [x, 0.43, homeBaseSite.runwayZ + z], scale: [3, 0.08, 5] });
      }
    }
    createBaseInstances(new THREE.BoxGeometry(1, 1, 1), runwayPaint, 'Runway threshold bars', thresholdMarks);

    const lightPositions = [];
    for (let x = -480; x <= 480; x += 40) {
      lightPositions.push({ position: [x, 0.62, homeBaseSite.runwayZ - 34], scale: [1, 1, 1] });
      lightPositions.push({ position: [x, 0.62, homeBaseSite.runwayZ + 34], scale: [1, 1, 1] });
    }
    createBaseInstances(new THREE.SphereGeometry(0.75, 6, 5), runwayLights, 'Runway edge lights', lightPositions);

    const hangar = new THREE.Group();
    hangar.name = 'Field hangar';
    hangar.position.set(-145, 0, -75);
    homeBaseGroup.add(hangar);
    addBaseBox(hangar, [116, 24, 4], wall, [0, 12, -38]);
    addBaseBox(hangar, [4, 24, 74], wall, [-56, 12, 0]);
    addBaseBox(hangar, [4, 24, 74], wall, [56, 12, 0]);
    addBaseBox(hangar, [116, 2, 74], dark, [0, 0, 0]);
    addBaseBox(hangar, [72, 23, 1], dark, [0, 11.5, 36]);
    addBaseBox(hangar, [22, 24, 4], wall, [-47, 12, 37]);
    addBaseBox(hangar, [22, 24, 4], wall, [47, 12, 37]);
    addBaseBox(hangar, [72, 4, 4], steel, [0, 24, 37]);
    const gable = new THREE.Mesh(makeGableGeometry(116, 76, 14), wall);
    gable.position.y = 24;
    hangar.add(gable);
    addBaseBox(hangar, [120, 1.8, 44], roof, [0, 31, -19], [-0.29, 0, 0]);
    addBaseBox(hangar, [120, 1.8, 44], roof, [0, 31, 19], [0.29, 0, 0]);
    for (const x of [-42, -21, 0, 21, 42]) {
      addBaseBox(hangar, [1.2, 19, 1.2], steel, [x, 12, 33]);
    }
    addBaseBox(hangar, [2, 21, 1.6], steel, [-38, 12, 39]);
    addBaseBox(hangar, [2, 21, 1.6], steel, [38, 12, 39]);

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(55, 10),
      new THREE.MeshBasicMaterial({ map: makeBaseSign('AMAZON FIELD BASE  /  62W') }));
    sign.position.set(0, 29, 39.2);
    hangar.add(sign);

    const garage = new THREE.Group();
    garage.name = 'Three-bay vehicle garage';
    garage.position.set(125, 0, -78);
    homeBaseGroup.add(garage);
    addBaseBox(garage, [36, 1.6, 22], roof, [0, 8.2, 0]);
    addBaseBox(garage, [2.4, 7, 18], wall, [-16.8, 3.5, 0]);
    addBaseBox(garage, [2.4, 7, 18], wall, [16.8, 3.5, 0]);
    addBaseBox(garage, [34, 7, 2.4], wall, [0, 3.5, -7.8]);
    addBaseBox(garage, [34, 1.2, 18], dark, [0, 0, 0]);
    for (const x of [-16, -5.3, 5.3, 16]) {
      addBaseBox(garage, [1.2, 6.8, 2.4], steel, [x, 3.4, 7.8]);
    }
    addBaseBox(garage, [34, 1.6, 2.4], steel, [0, 7.2, 7.8]);
    const garageSign = new THREE.Mesh(new THREE.PlaneGeometry(38, 6),
      new THREE.MeshBasicMaterial({ map: makeBaseSign('VEHICLE GARAGE') }));
    garageSign.scale.set(0.7, 0.7, 1);
    garageSign.position.set(0, 8.2, 9.1);
    garage.add(garageSign);

    const carSlots = [
      { type: 'Jeep', paint: 0x536846, x: -10.5 },
      { type: 'Pickup', paint: 0x934a35, x: 0 },
      { type: 'Sports car', paint: 0x286a98, x: 10.5 }
    ];
    for (const slot of carSlots) {
      const vehicle = makeCar(slot.type, slot.paint, materials);
      vehicle.scale.setScalar(1.4);
      vehicle.position.set(slot.x, 0, 0);
      vehicle.userData.driveable = true;
      vehicle.userData.driveGearSpeed =
        slot.type === 'Sports car' ? 70 : (slot.type === 'Pickup' ? 48 : 60);
      vehicle.userData.garage = garage;
      vehicle.userData.garagePosition = new THREE.Vector3(slot.x, 0, 0);
      garage.add(vehicle);
      drivableVehicles.push(vehicle);
    }

    const jet = makePrivateJet(materials);
    jet.position.set(-18, 0.45, homeBaseSite.runwayZ);
    homeBaseGroup.add(jet);
    registerDriveObstacle(homeBaseSite.x - 145, homeBaseSite.z - 75, 70);
    registerDriveObstacle(homeBaseSite.x + 125, homeBaseSite.z - 78, 23);
    registerDriveObstacle(homeBaseSite.x - 18, homeBaseSite.z + homeBaseSite.runwayZ, 24);
    homeBaseBuilt = true;
  }

  function ensureWorldRoad() {
    if (worldRoadBuilt) return;
    const points = [
      new THREE.Vector2(-405, 382),
      new THREE.Vector2(-380, 425),
      new THREE.Vector2(-320, 480),
      new THREE.Vector2(-205, 535),
      new THREE.Vector2(-70, 590),
      new THREE.Vector2(120, 620),
      new THREE.Vector2(300, 570),
      new THREE.Vector2(440, 495),
      new THREE.Vector2(535, 380),
      new THREE.Vector2(590, 240),
      new THREE.Vector2(570, 110),
      new THREE.Vector2(505, -70),
      new THREE.Vector2(420, -270),
      new THREE.Vector2(340, -470),
      new THREE.Vector2(285, -620),
      new THREE.Vector2(lostCitySite.x, lostCitySite.z + 300)
    ];
    const roadCurve = new THREE.CatmullRomCurve3(
      points.map(point => new THREE.Vector3(
        point.x, roadSurfaceHeight(point.x, point.y, 0.48), point.y
      )),
      false,
      'catmullrom',
      0.28
    );
    driveRoadCurve = roadCurve;
    driveRoadSamples.length = 0;
    for (let i = 0; i <= 120; i++) {
      const point = roadCurve.getPoint(i / 120);
      driveRoadSamples.push({ x: point.x, z: point.z });
    }

    const makeRoadStrip = (width, material, name, surfaceHeight) => {
      const positions = [];
      const indices = [];
      const segments = 120;
      const point = new THREE.Vector3();
      const tangent = new THREE.Vector3();
      const side = new THREE.Vector3();
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        roadCurve.getPoint(t, point);
        roadCurve.getTangent(t, tangent).normalize();
        side.set(-tangent.z, 0, tangent.x).normalize();
        for (const offset of [-width / 2, width / 2]) {
          const vertex = point.clone().addScaledVector(side, offset);
          vertex.y = roadSurfaceHeight(vertex.x, vertex.z, surfaceHeight);
          positions.push(vertex.x, vertex.y, vertex.z);
        }
        if (i < segments) {
          const base = i * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.receiveShadow = true;
      world.add(mesh);
      return mesh;
    };

    makeRoadStrip(11.5, new THREE.MeshStandardMaterial({
      color: 0x77766b, roughness: 0.96
    }), 'Hill road shoulder', 0.36);
    makeRoadStrip(9, new THREE.MeshStandardMaterial({
      color: 0x303737, roughness: 0.78, metalness: 0.08
    }), 'Hill road asphalt', 0.48);

    const dashMaterial = new THREE.MeshBasicMaterial({ color: 0xe4d69a });
    for (let i = 4; i < 116; i += 7) {
      const t = i / 120;
      const point = roadCurve.getPoint(t);
      const tangent = roadCurve.getTangent(t).normalize();
      const yaw = Math.atan2(tangent.x, tangent.z);
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 3.2), dashMaterial);
      dash.position.set(point.x, roadSurfaceHeight(point.x, point.z, 0.6), point.z);
      dash.rotation.y = yaw;
      world.add(dash);
    }

    drivePickupGroup = new THREE.Group();
    drivePickupGroup.name = 'Hill road pickups';
    driveCoinField.length = 0;
    driveFuelField.length = 0;
    const coinMaterial = new THREE.MeshStandardMaterial({
      color: 0xffd54f, emissive: 0x553800, metalness: 0.55, roughness: 0.25
    });
    const fuelMaterial = new THREE.MeshStandardMaterial({
      color: 0xe36d52, emissive: 0x3d1008, roughness: 0.38, metalness: 0.2
    });
    for (let i = 5; i < 118; i += 8) {
      const t = i / 120;
      const point = roadCurve.getPoint(t);
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16), coinMaterial);
      coin.rotation.z = Math.PI / 2;
      coin.position.set(point.x, point.y + 1.8, point.z);
      coin.name = 'Hill road coin';
      drivePickupGroup.add(coin);
      driveCoinField.push({ mesh: coin, collected: false });
    }
    for (let i = 25; i < 118; i += 30) {
      const t = i / 120;
      const point = roadCurve.getPoint(t);
      const fuel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.8), fuelMaterial);
      fuel.position.set(point.x, point.y + 1.5, point.z);
      fuel.name = 'Hill road fuel';
      drivePickupGroup.add(fuel);
      driveFuelField.push({ mesh: fuel, collected: false });
    }
    drivePickupGroup.visible = false;
    world.add(drivePickupGroup);
    worldRoadBuilt = true;
  }

  function focusHomeBase() {
    if (!active) return;
    cityNote.hidden = true;
    const target = new THREE.Vector3(
      homeBaseSite.x + 125,
      terrainHeight(homeBaseSite.x, homeBaseSite.z) + 10,
      homeBaseSite.z - 78
    );
    controls.target.copy(target);
    camera.position.set(target.x + 15, target.y + 50, target.z + 120);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    theta = 0;
    phi = Math.acos((camera.position.y - target.y) / camera.position.distanceTo(target));
  }

  function focusLostCity() {
    if (!active) return;
    cityNote.hidden = false;
    const target = new THREE.Vector3(
      lostCitySite.x,
      terrainHeight(lostCitySite.x, lostCitySite.z) + 35,
      lostCitySite.z
    );
    controls.target.copy(target);
    camera.position.set(target.x, target.y + 270, target.z + 650);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    theta = 0;
    phi = Math.acos((camera.position.y - target.y) / camera.position.distanceTo(target));
  }

  function focusGarage() {
    if (!active) return;
    cityNote.hidden = true;
    const target = new THREE.Vector3(
      homeBaseSite.x + 125,
      terrainHeight(homeBaseSite.x, homeBaseSite.z) + 12,
      homeBaseSite.z - 78
    );
    controls.target.copy(target);
    camera.position.set(target.x + 38, target.y + 24, target.z + 55);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    theta = 0;
    phi = Math.acos((camera.position.y - target.y) / camera.position.distanceTo(target));
  }

  function startVehicleAudio() {
    if (!vehicleAudioEnabled || vehicleAudio) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    if (context.state === 'suspended') context.resume().catch(() => {});
    const master = context.createGain();
    master.gain.value = 0.0;
    master.connect(context.destination);

    const engine = context.createOscillator();
    engine.type = 'sawtooth';
    const engineGain = context.createGain();
    engineGain.gain.value = 0.16;
    engine.connect(engineGain).connect(master);

    const low = context.createOscillator();
    low.type = 'triangle';
    const lowGain = context.createGain();
    lowGain.gain.value = 0.22;
    low.connect(lowGain).connect(master);

    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain.disconnect();
    engineGain.connect(filter).connect(master);
    lowGain.disconnect();
    lowGain.connect(filter);

    engine.start();
    low.start();
    vehicleAudio = { context, master, engine, low, filter };
  }

  function stopVehicleAudio() {
    if (!vehicleAudio) return;
    const audio = vehicleAudio;
    vehicleAudio = null;
    const now = audio.context.currentTime;
    audio.master.gain.cancelScheduledValues(now);
    audio.master.gain.setTargetAtTime(0, now, 0.08);
    window.setTimeout(() => {
      audio.engine.stop();
      audio.low.stop();
      audio.context.close();
    }, 180);
  }

  function updateRaceVehicleAudio(throttle, braking) {
    if (!vehicleAudio || !vehicleAudioEnabled || !raceCar) return;
    const audio = vehicleAudio;
    const speed = Math.abs(raceCar.vx);
    const rpm = 38 + speed * 6.5 + throttle * 18;
    audio.engine.frequency.setTargetAtTime(rpm, audio.context.currentTime, 0.07);
    audio.low.frequency.setTargetAtTime(rpm * 0.46, audio.context.currentTime, 0.09);
    audio.filter.frequency.setTargetAtTime(390 + speed * 34 + throttle * 240, audio.context.currentTime, 0.07);
    const volume = 0.026 + Math.min(0.075, speed * 0.006) + throttle * 0.018;
    audio.master.gain.setTargetAtTime(braking ? volume * 0.65 : volume, audio.context.currentTime, 0.06);
  }

  function updateVehicleAudio(throttle, braking) {
    if (!vehicleAudio || !vehicleAudioEnabled) return;
    const audio = vehicleAudio;
    const rpm = 34 + Math.abs(driveSpeed) * 4.1 + throttle * 18;
    audio.engine.frequency.setTargetAtTime(rpm, audio.context.currentTime, 0.08);
    audio.low.frequency.setTargetAtTime(rpm * 0.48, audio.context.currentTime, 0.1);
    audio.filter.frequency.setTargetAtTime(360 + Math.abs(driveSpeed) * 18 + throttle * 220, audio.context.currentTime, 0.08);
    const volume = vehicleAudioEnabled && drivingVehicle ? 0.028 + Math.min(0.075, Math.abs(driveSpeed) * 0.0022) + throttle * 0.018 : 0;
    audio.master.gain.setTargetAtTime(braking ? volume * 0.7 : volume, audio.context.currentTime, 0.06);
  }

  function playVehicleHorn() {
    if (!vehicleAudioEnabled || !vehicleAudio) return;
    const context = vehicleAudio.context;
    const now = context.currentTime;
    const horn = context.createOscillator();
    const gain = context.createGain();
    horn.type = 'square';
    horn.frequency.setValueAtTime(220, now);
    horn.frequency.setValueAtTime(196, now + 0.12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    horn.connect(gain).connect(context.destination);
    horn.start(now);
    horn.stop(now + 0.4);
  }

  function setVehicleSoundEnabled(enabled) {
    vehicleAudioEnabled = enabled;
    const button = document.getElementById('world-sound-button');
    if (button) button.textContent = 'Sound: ' + (enabled ? 'On' : 'Off');
    if (enabled && (drivingVehicle || racingActive)) startVehicleAudio();
    if (!enabled) stopVehicleAudio();
  }

  function setDriveHud() {
    const speedKmh = Math.round(Math.abs(driveSpeed) * 3.6);
    const maxSpeedKmh = Math.round(drivingVehicle.userData.driveGearSpeed * 3.6);
    driveSpeedReadout.textContent = speedKmh + ' km/h';
    driveMeter.setAttribute('aria-valuemax', String(maxSpeedKmh));
    driveMeter.setAttribute('aria-valuenow', String(speedKmh));
    driveSpeedFill.style.width = Math.min(1, speedKmh / maxSpeedKmh) * 100 + '%';
    driveDetails.textContent =
      'Gear ' + driveGear + ' · Fuel ' +
      Math.ceil(driveFuel) + '% · Distance ' + Math.floor(driveDistance) + ' m · ' +
      driveCoins + ' coins' + (driveOver ? ' · ' + driveOver : '') +
      (driveCollisionUntil > performance.now() ? ' · Obstacle hit — stopped' : '') +
      ' · ↑ accelerate · ↓ brake · ←/→ steer · C camera ' +
      (driveCameraMode + 1) + '/4 · H horn · Esc exit';
  }

  function syncSelectedCarPaint() {
    const vehicle = drivableVehicles.find(car => car.name === carModelSelect.value);
    if (vehicle) {
      carPaintInput.value = '#' + vehicle.userData.paintMaterial.color.getHexString();
    }
  }

  function updateSelectedCarPaint() {
    const vehicle = drivableVehicles.find(car => car.name === carModelSelect.value);
    if (vehicle) vehicle.userData.paintMaterial.color.set(carPaintInput.value);
  }

  function enterDriving() {
    if (!active || drivingVehicle) return;
    ensureWorldRoad();
    const vehicle = drivableVehicles.find(car => car.name === carModelSelect.value);
    if (!vehicle) throw new Error('Selected garage vehicle is unavailable.');
    const spawn = driveRoadCurve.getPoint(0.01);
    const roadDirection = driveRoadCurve.getTangent(0.01).normalize();
    spawn.y += 0.05;
    vehicle.updateMatrixWorld(true);
    vehicle.userData.garage.remove(vehicle);
    world.add(vehicle);
    vehicle.position.copy(spawn);
    vehicle.rotation.set(0, Math.atan2(roadDirection.x, roadDirection.z), 0);
    driveYaw = vehicle.rotation.y;
    driveSpeed = 0;
    driveDistance = 0;
    driveFuel = 100;
    driveGear = 'D';
    drivePitch = 0;
    driveOver = '';
    driveCollisionUntil = 0;
    driveCoins = 0;
    driveCameraMode = 0;
    for (const coin of driveCoinField) {
      coin.collected = false;
      coin.mesh.visible = true;
    }
    for (const fuel of driveFuelField) {
      fuel.collected = false;
      fuel.mesh.visible = true;
    }
    if (drivePickupGroup) drivePickupGroup.visible = true;
    if (homeBaseApron) homeBaseApron.visible = false;
    drivingVehicle = vehicle;
    carModelSelect.disabled = true;
    carPaintInput.disabled = true;
    driveHud.hidden = false;
    startVehicleAudio();
    document.getElementById('world-drive-button').textContent = 'Exit Garage Car';
    document.getElementById('world-race-button').disabled = true;
    updateDriveCamera();
    setDriveHud();
  }

  function exitDriving() {
    if (!drivingVehicle) return;
    const vehicle = drivingVehicle;
    world.remove(vehicle);
    vehicle.userData.garage.add(vehicle);
    vehicle.position.copy(vehicle.userData.garagePosition);
    vehicle.rotation.set(0, 0, 0);
    vehicle.scale.setScalar(1.4);
    drivingVehicle = null;
    driveSpeed = 0;
    carModelSelect.disabled = false;
    carPaintInput.disabled = false;
    if (drivePickupGroup) drivePickupGroup.visible = false;
    if (homeBaseApron) homeBaseApron.visible = true;
    driveHud.hidden = true;
    stopVehicleAudio();
    camera.fov = defaultCameraFov;
    camera.updateProjectionMatrix();
    document.getElementById('world-drive-button').textContent = 'Drive Garage Car';
    document.getElementById('world-race-button').disabled = false;
  }

  function toggleDriving() {
    if (drivingVehicle) exitDriving();
    else enterDriving();
  }

  function updateDriveCamera() {
    if (!drivingVehicle) return;
    const cameraViews = [
      { distance: 32, height: 12, targetHeight: 2.5, side: 0.3, front: true },
      { distance: 24, height: 11, targetHeight: 2.5, side: 0.36 },
      { distance: 17, height: 8, targetHeight: 2.2, side: 0.36 },
      { distance: 32, height: 16, targetHeight: 3.1, side: 0.36 }
    ];
    const view = cameraViews[driveCameraMode];
    if (camera.fov !== 66) {
      camera.fov = 66;
      camera.updateProjectionMatrix();
    }
    const focus = drivingVehicle.position.clone();
    focus.y += view.targetHeight;
    const direction = view.front ? 1 : -1;
    const cameraOffset = new THREE.Vector3(
      (Math.sin(driveYaw) * direction + Math.cos(driveYaw) * view.side) * view.distance,
      view.height,
      (Math.cos(driveYaw) * direction - Math.sin(driveYaw) * view.side) * view.distance
    );
    camera.position.copy(focus).add(cameraOffset);
    const ground = terrainHeight(camera.position.x, camera.position.z);
    camera.position.y = Math.max(camera.position.y, ground + 3);
    camera.lookAt(focus);
    controls.target.copy(focus);
  }

  function findWorldObstacleCollision(startX, startZ, endX, endZ, vehicleRadius) {
    const clearance = vehicleRadius + 1.5;
    const minCellX = Math.floor((Math.min(startX, endX) - clearance) / treeCollisionCellSize);
    const maxCellX = Math.floor((Math.max(startX, endX) + clearance) / treeCollisionCellSize);
    const minCellZ = Math.floor((Math.min(startZ, endZ) - clearance) / treeCollisionCellSize);
    const maxCellZ = Math.floor((Math.max(startZ, endZ) + clearance) / treeCollisionCellSize);
    const moveX = endX - startX;
    const moveZ = endZ - startZ;
    const moveLengthSquared = moveX * moveX + moveZ * moveZ;

    for (let cellX = minCellX; cellX <= maxCellX; cellX++) {
      for (let cellZ = minCellZ; cellZ <= maxCellZ; cellZ++) {
        const cell = treeCollisionCells.get(cellX + ',' + cellZ);
        if (!cell) continue;
        for (const tree of cell) {
          if (!tree.active) continue;
          const projection = moveLengthSquared === 0 ? 0 : clamp(
            ((tree.x - startX) * moveX + (tree.z - startZ) * moveZ) / moveLengthSquared,
            0, 1
          );
          const nearestX = startX + moveX * projection;
          const nearestZ = startZ + moveZ * projection;
          const offsetX = tree.x - nearestX;
          const offsetZ = tree.z - nearestZ;
          const combinedRadius = vehicleRadius + tree.radius;
          if (offsetX * offsetX + offsetZ * offsetZ < combinedRadius * combinedRadius) {
            const startOffsetX = tree.x - startX;
            const startOffsetZ = tree.z - startZ;
            const endOffsetX = tree.x - endX;
            const endOffsetZ = tree.z - endZ;
            const startDistanceSquared = startOffsetX * startOffsetX + startOffsetZ * startOffsetZ;
            const endDistanceSquared = endOffsetX * endOffsetX + endOffsetZ * endOffsetZ;
            if (projection === 0 && endDistanceSquared > startDistanceSquared) continue;
            return tree;
          }
        }
      }
    }
    return null;
  }

  function updateDriving(dt) {
    if (!drivingVehicle) return;
    if (driveOver) {
      updateDriveCamera();
      setDriveHud();
      return;
    }
    const throttle = driveKeys.has('KeyW') || driveKeys.has('ArrowUp') ? 1 : 0;
    const brake = driveKeys.has('KeyS') || driveKeys.has('ArrowDown') ? 1 : 0;
    const steering =
      (driveKeys.has('KeyA') || driveKeys.has('ArrowLeft') ? 1 : 0) -
      (driveKeys.has('KeyD') || driveKeys.has('ArrowRight') ? 1 : 0);
    const maxSpeed = drivingVehicle.userData.driveGearSpeed || 44;
    if (throttle && driveFuel > 0) {
      driveSpeed = Math.min(maxSpeed, driveSpeed + 18 * dt);
      driveFuel = Math.max(0, driveFuel - 0.42 * dt);
    } else if (brake) {
      driveSpeed = Math.max(-10, driveSpeed - 16 * dt);
    } else {
      driveSpeed *= Math.exp(-1.2 * dt);
    }
    const speed = Math.abs(driveSpeed);
    const maxYawRate = 1.15;
    const yawRate = maxYawRate * Math.min(1, speed / 7);
    const wheelbase = 3.76 * drivingVehicle.scale.x;
    const steeringAngle = Math.min(
      0.16,
      Math.atan(wheelbase * maxYawRate / Math.max(speed, 7))
    );
    if (drivingVehicle.userData.wheels) {
      const wheelCircumferenceRadius =
        drivingVehicle.userData.wheelRadius * drivingVehicle.scale.x;
      for (const wheel of drivingVehicle.userData.wheels) {
        wheel.rotation.x += driveSpeed * dt / wheelCircumferenceRadius;
        wheel.rotation.y = wheel.userData.steering ? steering * steeringAngle : 0;
      }
    }
    updateVehicleAudio(throttle, brake);
    if (steering && Math.abs(driveSpeed) > 0.4) {
      driveYaw += steering * dt * yawRate *
        (driveSpeed < 0 ? -1 : 1);
      drivingVehicle.rotation.y = driveYaw;
    }
    const startX = drivingVehicle.position.x;
    const startZ = drivingVehicle.position.z;
    const targetX = startX + Math.sin(driveYaw) * driveSpeed * dt;
    const targetZ = startZ + Math.cos(driveYaw) * driveSpeed * dt;
    const vehicleRadius = drivingVehicle.userData.collisionRadius * drivingVehicle.scale.x;
    if (findWorldObstacleCollision(startX, startZ, targetX, targetZ, vehicleRadius)) {
      driveSpeed = 0;
      driveCollisionUntil = performance.now() + 1200;
    } else {
      drivingVehicle.translateZ(driveSpeed * dt);
    }
    const forwardGround = drivingVehicle.position.clone().add(
      new THREE.Vector3(Math.sin(driveYaw), 0, Math.cos(driveYaw)).multiplyScalar(3)
    );
    const rearGround = drivingVehicle.position.clone().add(
      new THREE.Vector3(Math.sin(driveYaw), 0, Math.cos(driveYaw)).multiplyScalar(-3)
    );
    const targetPitch = -Math.atan2(
      driveRoadHeightAt(forwardGround.x, forwardGround.z) -
        driveRoadHeightAt(rearGround.x, rearGround.z),
      6
    );
    drivePitch += (targetPitch - drivePitch) * Math.min(1, dt * 5);
    drivingVehicle.rotation.set(drivePitch, driveYaw, steering * 0.025);
    drivingVehicle.position.y = vehicleGroundHeight();
    if (Math.abs(driveSpeed) < 0.25) driveGear = 'N';
    else if (driveSpeed < 0) driveGear = 'R';
    else driveGear = 'D';
    driveDistance += Math.abs(driveSpeed) * dt;
    for (const coin of driveCoinField) {
      if (coin.collected) continue;
      coin.mesh.rotation.y += dt * 2.8;
      if (coin.mesh.position.distanceTo(drivingVehicle.position) < 3.2) {
        coin.collected = true;
        coin.mesh.visible = false;
        driveCoins++;
      }
    }
    for (const fuel of driveFuelField) {
      if (fuel.collected) continue;
      fuel.mesh.rotation.y += dt * 1.4;
      if (fuel.mesh.position.distanceTo(drivingVehicle.position) < 3.5) {
        fuel.collected = true;
        fuel.mesh.visible = false;
        driveFuel = Math.min(100, driveFuel + 35);
      }
    }
    if (driveFuel <= 0) driveOver = 'Out of fuel';
    else if (Math.abs(drivePitch) > 1.35) driveOver = 'Flipped over';
    updateDriveCamera();
    setDriveHud();
  }

  function raceTerrainHeight(x) {
    return Math.sin(x * 0.034) * 2.6 +
      Math.sin(x * 0.091 + 1.4) * 0.9 +
      Math.pow(Math.max(0, Math.sin(x * 0.016 - 0.8)), 2) * 1.8;
  }

  function raceHash(index, salt) {
    let value = (Math.imul(index + salt, 374761393) + 668265263) | 0;
    value = Math.imul(value ^ (value >>> 13), 1274126177);
    return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
  }

  function resizeRaceCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    raceCanvas.width = Math.round(window.innerWidth * ratio);
    raceCanvas.height = Math.round(window.innerHeight * ratio);
    raceCanvas.style.width = window.innerWidth + 'px';
    raceCanvas.style.height = window.innerHeight + 'px';
    raceContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function resetRacing() {
    raceCarType = document.getElementById('world-race-car').value;
    raceCar = {
      x: 0,
      y: raceTerrainHeight(0) + 0.8,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVelocity: 0,
      wheelRotation: 0
    };
    raceFuel = 100;
    raceCoinsCollected = 0;
    raceBestDistance = 0;
    raceOver = '';
    raceCameraY = raceCar.y;
    raceCoinField.length = 0;
    for (let i = 0; i < 700; i++) {
      const x = 13 + i * 10 + raceHash(i, 41) * 5;
      raceCoinField.push({
        x,
        y: raceTerrainHeight(x) + 1.2 + raceHash(i, 83) * 0.5,
        collected: false
      });
    }
    document.getElementById('world-race-over').hidden = true;
    updateRaceHud();
  }

  function updateRaceHud() {
    document.getElementById('world-race-distance').textContent =
      Math.floor(raceBestDistance) + ' m';
    document.getElementById('world-race-coins').textContent = String(raceCoinsCollected);
    document.getElementById('world-race-fuel-fill').style.width = Math.max(0, raceFuel) + '%';
    document.getElementById('world-race-fuel-fill').style.background =
      raceFuel < 25 ? '#e36d52' : '#a6d66b';
    document.getElementById('world-race-fuel-text').textContent =
      Math.ceil(Math.max(0, raceFuel)) + '%';
  }

  function openRacingMode() {
    if (!active || racingActive || drivingVehicle) return;
    cityNote.hidden = true;
    panel.hidden = true;
    raceOverlay.hidden = false;
    racingActive = true;
    raceKeys.clear();
    raceTouchControls.clear();
    startVehicleAudio();
    resizeRaceCanvas();
    resetRacing();
    raceLastTime = performance.now();
  }

  function closeRacingMode() {
    if (!racingActive) return;
    racingActive = false;
    raceKeys.clear();
    raceTouchControls.clear();
    raceOverlay.hidden = true;
    stopVehicleAudio();
    panel.hidden = !active;
    const width = window.innerWidth;
    const height = window.innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  function raceInput(name) {
    return raceKeys.has(name) || raceTouchControls.has(name);
  }

  function updateRacing(dt) {
    if (!raceCar || raceOver) return;
    const throttle = raceInput('accelerate') ? 1 : 0;
    const braking = raceInput('brake');
    const lean = (raceInput('leanBack') ? 1 : 0) - (raceInput('leanForward') ? 1 : 0);
    updateRaceVehicleAudio(throttle, braking);
    const steps = 4;
    const step = Math.min(dt, 0.06) / steps;

    for (let substep = 0; substep < steps; substep++) {
      let totalSpring = 0;
      let torque = 0;
      let wheelContacts = 0;
      const cosine = Math.cos(raceCar.angle);
      const sine = Math.sin(raceCar.angle);
      for (const wheelX of [-1.12, 1.12]) {
        const offsetY = -0.38;
        const worldX = raceCar.x + wheelX * cosine - offsetY * sine;
        const wheelY = raceCar.y + wheelX * sine + offsetY * cosine;
        const compression = raceTerrainHeight(worldX) + 0.4 - wheelY;
        if (compression > 0) {
          const force = Math.max(0, compression * 95 - raceCar.vy * 10);
          totalSpring += force;
          torque += force * wheelX * 0.0055;
          wheelContacts++;
        }
      }

      raceCar.vy -= 17 * step;
      raceCar.vy += totalSpring * step;
      if (wheelContacts > 0) {
        if (throttle) raceCar.vx += 14 * step;
        if (braking) {
          if (raceCar.vx > 0.25) raceCar.vx = Math.max(0, raceCar.vx - 26 * step);
          else raceCar.vx = Math.max(-8, raceCar.vx - 9 * step);
        }
        if (!throttle && !braking) raceCar.vx *= Math.exp(-0.2 * step);
      } else {
        raceCar.vx *= Math.exp(-0.035 * step);
        raceCar.angularVelocity += lean * 3.2 * step;
      }
      raceCar.angularVelocity += torque * step;
      raceCar.angularVelocity *= Math.exp(-1.9 * step);
      raceCar.angle += raceCar.angularVelocity * step;
      raceCar.x += raceCar.vx * step;
      raceCar.y += raceCar.vy * step;
      raceCar.wheelRotation += raceCar.vx * step / 0.4;
    }

    raceFuel = Math.max(0, raceFuel - (0.18 + throttle * 1.8) * dt);
    raceBestDistance = Math.max(raceBestDistance, raceCar.x);
    for (const coin of raceCoinField) {
      if (coin.collected || Math.abs(coin.x - raceCar.x) > 3) continue;
      if (Math.hypot(coin.x - raceCar.x, coin.y - raceCar.y) < 1.8) {
        coin.collected = true;
        raceCoinsCollected++;
      }
    }
    raceCameraY += (raceCar.y - raceCameraY) * Math.min(1, dt * 4);

    if (Math.abs(raceCar.angle) > 1.5) raceOver = 'Flipped over';
    else if (raceFuel <= 0) raceOver = 'Out of fuel';
    else if (raceCar.y < raceTerrainHeight(raceCar.x) - 2) raceOver = 'Crashed';
    if (raceOver) {
      document.getElementById('world-race-over-title').textContent = raceOver;
      document.getElementById('world-race-over-score').textContent =
        Math.floor(raceBestDistance) + ' m · ' + raceCoinsCollected + ' coins';
      document.getElementById('world-race-over').hidden = false;
    }
    updateRaceHud();
  }

  function drawRaceCar(screenX, screenY, scale) {
    const ctx = raceContext;
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(-raceCar.angle);
    ctx.scale(scale, -scale);

    for (const wheelX of [-1.12, 1.12]) {
      ctx.beginPath();
      ctx.arc(wheelX, -0.38, 0.4, 0, Math.PI * 2);
      ctx.fillStyle = '#252a2a';
      ctx.fill();
      ctx.strokeStyle = '#111718';
      ctx.lineWidth = 0.06;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(wheelX, -0.38, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = '#a9b0a7';
      ctx.fill();
      ctx.save();
      ctx.translate(wheelX, -0.38);
      ctx.rotate(raceCar.wheelRotation);
      ctx.strokeStyle = '#5c6560';
      ctx.lineWidth = 0.045;
      for (let spoke = 0; spoke < 4; spoke++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 0.17);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.fillStyle = raceCarPaint[raceCarType] || raceCarPaint.Jeep;
    ctx.strokeStyle = '#27312b';
    ctx.lineWidth = 0.055;
    ctx.beginPath();
    ctx.moveTo(-1.62, -0.08);
    ctx.lineTo(-1.48, 0.38);
    ctx.lineTo(-0.85, 0.52);
    if (raceCarType === 'Sports car') {
      ctx.lineTo(-0.25, 0.88);
      ctx.lineTo(0.65, 0.83);
      ctx.lineTo(1.13, 0.44);
    } else {
      ctx.lineTo(-0.58, 1.03);
      ctx.lineTo(0.43, 1.03);
      ctx.lineTo(0.88, 0.5);
    }
    ctx.lineTo(1.52, 0.35);
    ctx.lineTo(1.62, -0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9bc4ca';
    ctx.beginPath();
    if (raceCarType === 'Sports car') {
      ctx.moveTo(-0.2, 0.83);
      ctx.lineTo(0.55, 0.78);
      ctx.lineTo(0.95, 0.46);
      ctx.lineTo(0.12, 0.46);
    } else {
      ctx.moveTo(-0.48, 0.96);
      ctx.lineTo(0.34, 0.96);
      ctx.lineTo(0.72, 0.5);
      ctx.lineTo(-0.45, 0.5);
    }
    ctx.closePath();
    ctx.fill();
    if (raceCarType === 'Pickup') {
      ctx.strokeStyle = '#3a3028';
      ctx.lineWidth = 0.06;
      ctx.strokeRect(-1.38, 0.04, 0.42, 0.26);
    }
    if (raceCarType === 'Jeep') {
      ctx.strokeStyle = '#aab2aa';
      ctx.lineWidth = 0.035;
      ctx.strokeRect(-1.62, -0.02, 0.4, 0.23);
      ctx.beginPath();
      for (let x = -1.55; x <= -1.25; x += 0.08) {
        ctx.moveTo(x, -0.02);
        ctx.lineTo(x, 0.21);
      }
      ctx.stroke();
      ctx.fillStyle = '#fff0a1';
      ctx.beginPath();
      ctx.arc(-1.46, 0.34, 0.1, 0, Math.PI * 2);
      ctx.arc(-1.62, 0.34, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a5045';
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(-0.78, 1.03);
      ctx.lineTo(-0.78, 1.22);
      ctx.lineTo(0.62, 1.22);
      ctx.lineTo(0.62, 1.03);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-1.8, -0.03, 0.27, 0, Math.PI * 2);
      ctx.fillStyle = '#252a2a';
      ctx.fill();
      ctx.strokeStyle = '#101414';
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe18a';
    ctx.fillRect(1.45, 0.06, 0.13, 0.12);
    ctx.fillStyle = '#ca5948';
    ctx.fillRect(-1.59, 0.06, 0.11, 0.12);
    ctx.restore();
  }

  function drawRacing() {
    if (!raceCar) return;
    const ctx = raceContext;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const scale = Math.min(width / 22, height / 13);
    const horizon = height * 0.65;
    const worldXAt = screenX => raceCar.x + (screenX - width / 2) / scale;
    const screenY = worldY => horizon - (worldY - raceCameraY) * scale;
    ctx.setTransform(raceCanvas.width / width, 0, 0, raceCanvas.height / height, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#72b5d1');
    sky.addColorStop(0.62, '#d7e9ca');
    sky.addColorStop(1, '#e1d6a5');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#9ebc8d';
    ctx.beginPath();
    ctx.moveTo(0, horizon + scale * 0.4);
    for (let px = 0; px <= width; px += 18) {
      const x = worldXAt(px);
      ctx.lineTo(px, horizon + (Math.sin(x * 0.025 + 2) * 0.7 +
        Math.sin(x * 0.009) * 1.4) * scale);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    const leftWorld = worldXAt(-2);
    const rightWorld = worldXAt(width + 2);
    const terrainStep = 0.42;
    ctx.moveTo(-2, screenY(raceTerrainHeight(leftWorld)));
    for (let x = leftWorld; x <= rightWorld + terrainStep; x += terrainStep) {
      const px = width / 2 + (x - raceCar.x) * scale;
      ctx.lineTo(px, screenY(raceTerrainHeight(x)));
    }
    ctx.lineTo(width + 2, height);
    ctx.lineTo(-2, height);
    ctx.closePath();
    const soil = ctx.createLinearGradient(0, horizon, 0, height);
    soil.addColorStop(0, '#4d6637');
    soil.addColorStop(1, '#283d2b');
    ctx.fillStyle = soil;
    ctx.fill();
    ctx.beginPath();
    for (let x = leftWorld; x <= rightWorld + terrainStep; x += terrainStep) {
      const px = width / 2 + (x - raceCar.x) * scale;
      const py = screenY(raceTerrainHeight(x));
      if (x === leftWorld) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#8fa65a';
    ctx.lineWidth = 3;
    ctx.stroke();

    for (const coin of raceCoinField) {
      if (coin.collected || coin.x < leftWorld || coin.x > rightWorld) continue;
      const x = width / 2 + (coin.x - raceCar.x) * scale;
      const y = screenY(coin.y);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(4, scale * 0.2), 0, Math.PI * 2);
      ctx.fillStyle = '#ffd54f';
      ctx.fill();
      ctx.strokeStyle = '#fff0a0';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff2ad';
      ctx.fillRect(x - 1, y - scale * 0.12, 2, scale * 0.24);
    }

    const carScreenY = screenY(raceCar.y);
    ctx.beginPath();
    ctx.ellipse(width / 2, carScreenY + scale * 0.36, scale * 1.45, scale * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,28,22,.35)';
    ctx.fill();
    drawRaceCar(width / 2, carScreenY, scale);
  }

  function applyQuality(name) {
    currentPreset = presets[name];
    sky.scale.setScalar(Math.max(currentPreset.distance * 0.9, 1000));
    sun.shadow.mapSize.set(currentPreset.shadowMapSize, currentPreset.shadowMapSize);
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.enabled = currentPreset.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    updateWorldLighting(0);
    if (vegetationBuilt) updateVegetationCounts();
    if (rainGeometry) rainGeometry.setDrawRange(0, rainDropCount * 2);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentPreset.pixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function saveState() {
    return {
      cameraPosition: camera.position.clone(),
      cameraQuaternion: camera.quaternion.clone(),
      cameraUp: camera.up.clone(),
      fov: camera.fov,
      near: camera.near,
      far: camera.far,
      aspect: camera.aspect,
      zoom: camera.zoom,
      target: controls.target.clone(),
      controlsEnabled: controls.enabled,
      controlsAutoRotate: controls.autoRotate,
      controlsMinDistance: controls.minDistance,
      controlsMaxDistance: controls.maxDistance,
      spaceVisible: space.visible,
      groundVisible: ground.visible,
      skyObjectsVisible: skyObjs.visible,
      celestialVisible: celestial.visible,
      sunLightVisible: sunLight.visible,
      skyLightVisible: skyLight.visible,
      pixelRatio: renderer.getPixelRatio(),
      shadowMapEnabled: renderer.shadowMap.enabled,
      shadowMapType: renderer.shadowMap.type,
      bodyBackground: document.body.style.background,
      lastBackground: lastBg
    };
  }

  function enterWorld() {
    if (active || transitioning) return;
    transitioning = true;
    fade(() => {
      snapshot = saveState();
      ensureTerrain();
      ensureLostCity();
      ensureHomeBase();
      ensureWorldRoad();
      ensureVegetation();
      space.visible = false;
      ground.visible = false;
      skyObjs.visible = false;
      celestial.visible = false;
      sunLight.visible = false;
      skyLight.visible = false;
      controls.enabled = false;
      controls.target.copy(worldCameraTarget);
      camera.position.copy(worldCameraPosition);
      camera.up.set(0, 1, 0);
      camera.fov = 65;
      camera.near = 0.1;
      camera.far = currentPreset.distance + 1000;
      camera.zoom = 1;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.lookAt(worldCameraTarget);
      camera.updateProjectionMatrix();
      applyQuality(document.getElementById('world-quality').value);
      document.body.classList.add('world-active');
      panel.hidden = false;
      cityNote.hidden = true;
      active = true;
      transitioning = false;
      theta = 0;
      phi = Math.acos((camera.position.y - controls.target.y) / camera.position.distanceTo(controls.target));
      lastFrameTime = performance.now();
    });
  }

  function leaveWorld() {
    if (!active || transitioning || !snapshot) return;
    if (racingActive) closeRacingMode();
    if (drivingVehicle) exitDriving();
    transitioning = true;
    fade(() => {
      const saved = snapshot;
      active = false;
      snapshot = null;
      document.body.classList.remove('world-active');
      panel.hidden = true;
      cityNote.hidden = true;
      stats.hidden = true;
      camera.position.copy(saved.cameraPosition);
      camera.quaternion.copy(saved.cameraQuaternion);
      camera.up.copy(saved.cameraUp);
      camera.fov = saved.fov;
      camera.near = saved.near;
      camera.far = saved.far;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.zoom = saved.zoom;
      camera.updateProjectionMatrix();
      controls.target.copy(saved.target);
      controls.enabled = saved.controlsEnabled;
      controls.autoRotate = saved.controlsAutoRotate;
      controls.minDistance = saved.controlsMinDistance;
      controls.maxDistance = saved.controlsMaxDistance;
      space.visible = saved.spaceVisible;
      ground.visible = saved.groundVisible;
      skyObjs.visible = saved.skyObjectsVisible;
      celestial.visible = saved.celestialVisible;
      sunLight.visible = saved.sunLightVisible;
      skyLight.visible = saved.skyLightVisible;
      renderer.shadowMap.enabled = saved.shadowMapEnabled;
      renderer.shadowMap.type = saved.shadowMapType;
      renderer.setPixelRatio(saved.pixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight);
      document.body.style.background = saved.bodyBackground;
      lastBg = saved.lastBackground;
      transitioning = false;
    });
  }

  function updateStats(frameMs) {
    averageFrameMs += (frameMs - averageFrameMs) * 0.12;
    if (racingActive) {
      stats.textContent = 'Hill Climb  |  F3: hide stats\n' +
        'Frame: ' + raceFpsAverage.toFixed(1) + ' ms (' + (1000 / raceFpsAverage).toFixed(0) + ' FPS)\n' +
        'Distance: ' + Math.floor(raceBestDistance) + ' m  |  Coins: ' + raceCoinsCollected +
        '  |  Fuel: ' + Math.ceil(raceFuel) + '%';
      return;
    }
    stats.textContent = 'World mode  |  F3: hide stats\n' +
      'Frame: ' + averageFrameMs.toFixed(1) + ' ms (' + (1000 / averageFrameMs).toFixed(0) + ' FPS)\n' +
      'Draw calls: ' + renderer.info.render.calls + '  |  Quality: ' +
      document.getElementById('world-quality').value + '\n' +
      'Weather: ' + weatherMode + '  |  Time: ' + document.getElementById('world-clock').textContent +
      '  |  Trees: ' + currentPreset.treeCount;
  }

  function worldFrame() {
    if (!active) {
      originalFrame();
      return;
    }
    requestAnimationFrame(worldFrame);
    const now = performance.now();
    const frameMs = Math.min(now - lastFrameTime, 250);
    lastFrameTime = now;
    const dt = frameMs / 1000;
    if (racingActive) {
      const raceDt = Math.min(Math.max((now - raceLastTime) / 1000, 0), 0.06);
      raceLastTime = now;
      raceFpsAverage += (frameMs - raceFpsAverage) * 0.12;
      updateRacing(raceDt);
      drawRacing();
      if (!stats.hidden) updateStats(frameMs);
      return;
    }
    updateWorldLighting(dt);
    updateRain(dt);
    updateRiver(now * 0.001);
    if (drivingVehicle) updateDriving(dt);
    if (plantShader) plantShader.uniforms.uPlantTime.value = now * 0.001;
    sky.position.copy(camera.position);
    camera.updateMatrixWorld();
    renderer.render(world, camera);
    if (!stats.hidden) updateStats(frameMs);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', event => {
    if (!active || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  window.addEventListener('pointermove', event => {
    if (!active || !drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    theta -= dx * 0.006;
    phi = clamp(phi + dy * 0.006, 0.12, Math.PI / 2 - 0.04);
    const distance = camera.position.distanceTo(controls.target);
    camera.position.set(
      controls.target.x + distance * Math.sin(phi) * Math.sin(theta),
      controls.target.y + distance * Math.cos(phi),
      controls.target.z + distance * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(controls.target);
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  window.addEventListener('pointerup', event => {
    if (!active || !drag || drag.id !== event.pointerId) return;
    drag = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  canvas.addEventListener('wheel', event => {
    if (!active) return;
    const offset = camera.position.clone().sub(controls.target);
    const nextDistance = clamp(offset.length() * Math.exp(event.deltaY * 0.001), 10, 1200);
    camera.position.copy(controls.target).add(offset.normalize().multiplyScalar(nextDistance));
    camera.lookAt(controls.target);
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true, passive: false });

  document.getElementById('bw').addEventListener('click', () => {
    if (active) leaveWorld();
    else enterWorld();
  });
  document.getElementById('world-exit').addEventListener('click', leaveWorld);
  document.getElementById('world-base-focus').addEventListener('click', focusHomeBase);
  document.getElementById('world-city-focus').addEventListener('click', focusLostCity);
  document.getElementById('world-garage-focus').addEventListener('click', focusGarage);
  carModelSelect.addEventListener('change', syncSelectedCarPaint);
  carPaintInput.addEventListener('input', updateSelectedCarPaint);
  document.getElementById('world-drive-button').addEventListener('click', toggleDriving);
  document.getElementById('world-sound-button').addEventListener('click', () => {
    setVehicleSoundEnabled(!vehicleAudioEnabled);
  });
  document.getElementById('world-race-button').addEventListener('click', openRacingMode);
  document.getElementById('world-race-exit').addEventListener('click', closeRacingMode);
  document.getElementById('world-race-restart').addEventListener('click', () => {
    resetRacing();
    raceLastTime = performance.now();
  });
  document.getElementById('world-race-over-restart').addEventListener('click', () => {
    resetRacing();
    raceLastTime = performance.now();
  });
  document.getElementById('world-race-car').addEventListener('change', event => {
    raceCarType = event.target.value;
  });
  raceOverlay.querySelectorAll('[data-race-control]').forEach(button => {
    const control = button.dataset.raceControl;
    button.addEventListener('pointerdown', event => {
      if (!racingActive) return;
      event.preventDefault();
      raceTouchControls.add(control);
      if (button.setPointerCapture) button.setPointerCapture(event.pointerId);
    });
    const release = event => {
      raceTouchControls.delete(control);
      if (event.cancelable) event.preventDefault();
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  });
  document.getElementById('world-quality').addEventListener('change', event => {
    if (active) applyQuality(event.target.value);
    else currentPreset = presets[event.target.value];
  });
  document.getElementById('world-weather').addEventListener('change', event => {
    weatherMode = event.target.value;
    lightningTimer = 2 + rainRandom() * 5;
    updateWorldLighting(0);
    updateRain(0);
  });
  document.getElementById('world-time').addEventListener('input', event => {
    worldTime = Number(event.target.value) % 24;
    timeCycle = false;
    document.getElementById('world-cycle-toggle').checked = false;
    updateWorldLighting(0);
  });
  document.getElementById('world-cycle-toggle').addEventListener('change', event => {
    timeCycle = event.target.checked;
  });
  window.addEventListener('keydown', event => {
    if (active && racingActive) {
      if (event.code === 'Escape') {
        event.preventDefault();
        closeRacingMode();
        return;
      }
      const target = event.target;
      if (target && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName))) return;
      if (event.code === 'KeyR') {
        event.preventDefault();
        if (!event.repeat) {
          resetRacing();
          raceLastTime = performance.now();
        }
        return;
      }
      if (raceKeyActions[event.code]) {
        raceKeys.add(raceKeyActions[event.code]);
        event.preventDefault();
        return;
      }
    }
    if (active && drivingVehicle) {
      if (event.code === 'Escape') {
        event.preventDefault();
        exitDriving();
        return;
      }
      const target = event.target;
      if (target && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName))) return;
      if (event.code === 'KeyC') {
        event.preventDefault();
        if (!event.repeat) {
          driveCameraMode = (driveCameraMode + 1) % 4;
          updateDriveCamera();
          setDriveHud();
        }
        return;
      }
      if (event.code === 'KeyH') {
        event.preventDefault();
        if (!event.repeat) playVehicleHorn();
        return;
      }
      if (/^(KeyW|KeyA|KeyS|KeyD|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(event.code)) {
        driveKeys.add(event.code);
        event.preventDefault();
        return;
      }
    }
    if (!active || event.key !== 'F3' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName))) return;
    event.preventDefault();
    stats.hidden = !stats.hidden;
  });
  window.addEventListener('keyup', event => {
    if (racingActive && raceKeyActions[event.code]) raceKeys.delete(raceKeyActions[event.code]);
    driveKeys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    raceKeys.clear();
    raceTouchControls.clear();
    driveKeys.clear();
  });
  window.addEventListener('resize', () => {
    if (!active) return;
    if (racingActive) {
      resizeRaceCanvas();
      return;
    }
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const originalFrame = frame;
  frame = worldFrame;
})();
