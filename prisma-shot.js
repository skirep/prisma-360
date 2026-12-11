import * as THREE from 'three';
import { makeCanvasRenderer } from './canvas-shot.js';
import { getMuzzlePosition, makeEnergy } from './energy-shot.js';

const TAU = Math.PI * 2;
const DIRECTIONS = 8;
const HALF_ROOM = 15;
const EDGE = HALF_ROOM - 1.65;
const GRAVITY = 19;
const JUMP_SPEED = 6.8;
const JUMP_PREP = .085;
const AIR_TIME = 2 * JUMP_SPEED / GRAVITY;
const JUMP_END = JUMP_PREP + AIR_TIME + .09;
const DODGE_LENGTH = .44;
const FIRE_DELAY = .235;
const FIRE_RELEASE = .04;
const FIRE_RECOIL = .115;
const FIRE_END = .18;
const JUMP_TIMING = [0, .03, .06, .084, .103, .137, .178, .225, .272, .356, .428, .52, .62, .75, .80];
const CLIPS = {
  idle: { frames: 8, fps: 8, label: 'En repòs' },
  walk: { frames: 8, label: 'Caminant' },
  run: { frames: 16, fps: 28, label: 'Corrent' },
  jump: { frames: JUMP_TIMING.length, label: 'Saltant' },
  crouch: { frames: 7, label: 'Ajupida' },
  dodge: { frames: 7, label: 'Esquivant' },
  fire: { frames: 2, label: 'Disparant' },
};
const PLAYERS = {
  nara: {
    name: 'Nara',
    files: { walk: 'nara-walk', fire: 'nara-fire' },
  },
  kael: {
    name: 'Kael',
    files: Object.fromEntries(Object.keys(CLIPS).map(clip => [clip, 'kael-' + clip])),
    frames: { idle: 4, run: 8, jump: 7, crouch: 5, dodge: 5 },
  },
};

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const stops = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.addColorStop(0, '#fff');
  stops.addColorStop(.4, '#ffffff70');
  stops.addColorStop(1, '#ffffff00');
  ctx.fillStyle = stops;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function makeRoom(scene, glow) {
  function box(w, h, d, x, y, z, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ color: 0x253550, roughness: .48, metalness: .35 }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const grid = new THREE.GridHelper(30, 30, 0x3f687c, 0x233d57);
  grid.position.y = .008;
  grid.material.opacity = .62;
  grid.material.transparent = true;
  scene.add(grid);

  const wall = new THREE.MeshStandardMaterial({ color: 0x202c40, roughness: .7 });
  const panels = new THREE.MeshStandardMaterial({ color: 0x344964, roughness: .53 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x0b1626 });
  const colors = [0x6cebe1, 0x9ca6ff, 0xcb91ff, 0x6cebe1];
  for (let side = 0; side < 4; side++) {
    const group = new THREE.Group();
    group.rotation.y = side * Math.PI / 2;
    scene.add(group);
    const add = (...args) => group.add(box(...args));
    add(30, 7, .4, 0, 3.5, -15.2, wall);
    add(30, .15, .16, 0, .13, -14.91, trim);
    add(30, .45, .16, 0, 5.7, -14.91, trim);

    const accent = new THREE.MeshBasicMaterial({ color: colors[side] });
    for (let x = -12; x <= 12; x += 4) {
      add(3.87, 4.65, .05, x, 2.8, -14.97, panels);
      add(.022, 4.55, .08, x - 1.9, 2.8, -14.9, trim);
      add(2.48, .034, .065, x, .27, -14.87, accent);
      if (x % 8 === 0) {
        add(.045, 2.45, .065, x+1.6, 3.17, -14.87, accent);
        const halo = new THREE.Mesh(
          new THREE.PlaneGeometry(2.5, 6),
          new THREE.MeshBasicMaterial({ map: glow, color: colors[side], transparent: true,
            opacity: .20, blending: THREE.AdditiveBlending, depthWrite: false }),
        );
        halo.position.set(x+1.6, 3.17, -14.8);
        group.add(halo);
      }
    }
  }

  const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x517b8b, transparent: true, opacity: .35, side: THREE.DoubleSide });
  for (const [radius, thickness] of [[4.5, .024], [4.67, .012], [1.32, .018]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius, radius + thickness, 120), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = .012;
    scene.add(ring);
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      box(.65, .008, .035, x * 5, .014, z * 5, ringMaterial);
      box(.035, .008, .65, x * 5, .014, z * 5, ringMaterial);
    }
  }
}

function makeLights(scene, glow) {
  const colors = [0x47e6f4, 0x9d67ff, 0xff9b79];
  scene.add(new THREE.HemisphereLight(0xb5dcff, 0x2a233c, 1.82));
  return colors.map((color, i) => {
    const spot = new THREE.SpotLight(color, 645, 26, .57, .64, 2);
    spot.position.set(6 * Math.cos(i * TAU / 3), 8, 6 * Math.sin(i * TAU / 3));
    scene.add(spot, spot.target);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshBasicMaterial({ map: glow, color, transparent: true,
        opacity: .21, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    pool.rotation.x = -Math.PI / 2;
    scene.add(pool);
    return { spot, pool };
  });
}

function bindControls(canvas) {
  const keys = new Set();
  const captured = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown',
    'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyQ', 'KeyE', 'KeyR', 'KeyC', 'KeyX', 'KeyF']);
  const stick = document.querySelector('#stick');
  const thumb = document.querySelector('#thumb');
  const runButton = document.querySelector('#run');
  const crouchButton = document.querySelector('#crouch');
  const control = {
    axis: new THREE.Vector2(), keys, run: false, crouch: false, requestedJump: false, requestedDodge: false, requestedFire: false, fireHeld: false, reset: false,
    dragX: 0, dragY: 0, zoom: 0,
  };

  window.addEventListener('keydown', event => {
    if (event.target instanceof HTMLSelectElement && /^(Arrow|Space)/.test(event.code)) return;
    if (!captured.has(event.code) || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    keys.add(event.code);
    if (!event.repeat && event.code === 'Space') control.requestedJump = true;
    if (!event.repeat && event.code === 'KeyF') control.requestedFire = true;
    if (!event.repeat && event.code === 'KeyX') control.requestedDodge = true;
    if (!event.repeat && event.code === 'KeyR') control.reset = true;
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    control.axis.set(0, 0);
    control.requestedJump = control.requestedDodge = control.requestedFire = control.fireHeld = false;
    thumb.style.transform = '';
  });
  document.querySelector('#reset').addEventListener('click', () => { control.reset = true; });
  document.querySelector('#jump').addEventListener('click', () => { control.requestedJump = true; });
  document.querySelector('#dodge').addEventListener('click', () => { control.requestedDodge = true; });
  const fireButton = document.querySelector('#fire');
  fireButton.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    fireButton.setPointerCapture(event.pointerId);
    control.fireHeld = control.requestedFire = true;
  });
  fireButton.addEventListener('lostpointercapture', () => { control.fireHeld = false; });
  fireButton.addEventListener('click', event => {
    if (event.detail === 0) control.requestedFire = true;
  });
  crouchButton.addEventListener('click', () => {
    control.crouch = !control.crouch;
    crouchButton.setAttribute('aria-pressed', String(control.crouch));
  });
  runButton.addEventListener('click', () => {
    control.run = !control.run;
    runButton.setAttribute('aria-pressed', String(control.run));
  });

  function stickMove(event) {
    if (!stick.hasPointerCapture(event.pointerId)) return;
    const rect = stick.getBoundingClientRect();
    const radius = rect.width * .32;
    control.axis.set((event.clientX - rect.x - rect.width / 2) / radius,
      (event.clientY - rect.y - rect.height / 2) / radius).clampLength(0, 1);
    thumb.style.transform = `translate(${control.axis.x * radius}px, ${control.axis.y * radius}px)`;
  }
  stick.addEventListener('pointerdown', event => {
    if (!event.isPrimary && event.pointerType !== 'touch') return;
    stick.setPointerCapture(event.pointerId);
    stickMove(event);
  });
  stick.addEventListener('pointermove', stickMove);
  stick.addEventListener('lostpointercapture', () => {
    control.axis.set(0, 0);
    thumb.style.transform = '';
  });

  let drag = null;
  canvas.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    control.dragX += event.clientX - drag.x;
    control.dragY += event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) drag = null;
  });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    control.zoom += event.deltaY * (event.deltaMode === 1 ? 14 : 1);
  }, { passive: false });
  return control;
}

export async function start() {
  const canvas = document.querySelector('#scene');
  const pose = document.querySelector('#pose');
  const status = document.querySelector('#status');
  const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  const renderer = context
    ? new THREE.WebGLRenderer({ canvas, context, antialias: true, powerPreference: 'high-performance' })
    : makeCanvasRenderer(canvas);
  if (context) {
    renderer.setClearColor(0x0a1020);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
  }
  canvas.dataset.renderer = context ? 'webgl' : 'canvas';

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x101a2d, .046);
  const camera = new THREE.PerspectiveCamera(42, 1, .06, 75);
  const glow = makeGlowTexture();
  makeRoom(scene, glow);
  const lights = makeLights(scene, glow);
  const loader = new THREE.TextureLoader();
  const bank = new Map();
  function loadPlayer(id) {
    if (bank.has(id)) return bank.get(id);
    const player = PLAYERS[id];
    const load = Promise.all(Object.entries(CLIPS).map(async ([name, clip]) => {
      const frames = player.frames?.[name] ?? clip.frames;
      const file = player.files[name] ?? name + '-motion';
      const texture = await loader.loadAsync(`./assets/${file}.png`);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      texture.repeat.set(1 / DIRECTIONS, 1 / frames);
      return [name, { ...clip, frames, texture }];
    })).then(Object.fromEntries);
    bank.set(id, load);
    load.catch(() => bank.delete(id));
    return load;
  }
  let activePlayer = 'nara';
  let atlases = await loadPlayer(activePlayer);
  const energy = makeEnergy(scene, glow, HALF_ROOM - .05);

  const character = new THREE.Sprite(new THREE.SpriteMaterial({
    map: atlases.idle.texture, transparent: true, alphaTest: .5, toneMapped: false,
  }));
  character.center.set(.5, 14 / 192);
  character.scale.set(2.40, 2.88, 1);
  scene.add(character);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 1.62),
    new THREE.MeshBasicMaterial({ map: glow, color: 0x070b15, transparent: true, opacity: .81, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  const input = bindControls(canvas);
  const player = new THREE.Vector3();
  const motion = new THREE.Vector2();
  const focus = new THREE.Vector3(0, 1.03, 0);
  const target = new THREE.Vector3();
  let angle = .18, tilt = .24, distance = 6.15, heading = 0;
  let previous = performance.now(), clock = 0, phase = 0, jumpTime = null, currentClip = 'idle';
  let dodgeTime = null;
  let crouchPhase = 0, cooldown = 0, fireTime = null;
  const selector = document.querySelector('#character');
  const actor = document.querySelector('#actor');
  let selection = 0;
  selector.value = activePlayer;
  selector.disabled = false;
  selector.addEventListener('change', async () => {
    const id = selector.value;
    const revision = ++selection;
    if (id === activePlayer) {
      status.hidden = true;
      return;
    }
    status.textContent = `Carregant ${PLAYERS[id].name}…`;
    status.hidden = false;
    try {
      const loaded = await loadPlayer(id);
      if (revision !== selection) return;
      atlases = loaded;
      activePlayer = id;
      actor.textContent = PLAYERS[id].name;
      canvas.setAttribute('aria-label', `Sala tridimensional amb ${PLAYERS[id].name} en pixel art`);
      document.documentElement.dataset.character = id;
      currentClip = 'idle';
      character.material.map = atlases.idle.texture;
      pose.textContent = atlases.idle.label;
      phase = 0;
      fireTime = null;
      status.hidden = true;
      if (document.activeElement === selector) canvas.focus({ preventScroll: true });
    } catch (error) {
      if (revision !== selection) return;
      console.error(error);
      selector.value = activePlayer;
      status.textContent = 'No s’ha pogut carregar el personatge. Torna’l a seleccionar.';
    }
  });
  const lowMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    renderer.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.fov = canvas.clientWidth < 580 ? 49 : 42;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  status.hidden = true;

  const has = (first, second) => Number(input.keys.has(first) || input.keys.has(second));
  function update(now) {
    const dt = Math.min((now - previous) / 1000, .04);
    previous = now;
    clock += dt;
    cooldown = Math.max(0, cooldown - dt);
    let releaseShot = false;
    if (fireTime !== null) {
      releaseShot = fireTime < FIRE_RELEASE && fireTime + dt >= FIRE_RELEASE;
      fireTime += dt;
      if (fireTime >= FIRE_END) fireTime = null;
    }
    if (input.reset) { angle = .18; tilt = .24; distance = 6.15; input.reset = false; }
    angle += input.dragX * -.008 + (has('KeyE') - has('KeyQ')) * dt * 1.9;
    tilt = THREE.MathUtils.clamp(tilt + input.dragY * .006, .09, .66);
    distance = THREE.MathUtils.clamp(distance + input.zoom * .004, 3.85, 10.5);
    input.dragX = input.dragY = input.zoom = 0;

    motion.set(has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + input.axis.x,
      has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp') + input.axis.y).clampLength(0, 1);
    const moving = motion.lengthSq() > .018;
    const running = Boolean(has('ShiftLeft', 'ShiftRight') || input.run);
    const wantsCrouch = input.crouch || input.keys.has('KeyC');
    const dx = Math.cos(angle) * motion.x + Math.sin(angle) * motion.y;
    const dz = -Math.sin(angle) * motion.x + Math.cos(angle) * motion.y;
    const free = jumpTime === null && dodgeTime === null && fireTime === null;
    const wantsFire = input.requestedFire || input.fireHeld || input.keys.has('KeyF');

    if (free && input.requestedJump) jumpTime = 0;
    else if (free && input.requestedDodge) {
      if (moving) heading = Math.atan2(dx, dz);
      dodgeTime = 0;
    }
    if (fireTime === null) input.requestedJump = input.requestedDodge = false;

    if (jumpTime !== null) {
      jumpTime += dt;
      const airborne = Math.max(0, jumpTime - JUMP_PREP);
      player.y = Math.max(0, JUMP_SPEED * airborne - GRAVITY * airborne ** 2 / 2);
      if (jumpTime >= JUMP_END) jumpTime = null;
    }
    if (jumpTime !== null || dodgeTime !== null) crouchPhase = 0;
    else {
      const stayLow = wantsCrouch && fireTime === null && !wantsFire;
      const delta = dt * 3.2 * (stayLow ? 1 : -1);
      crouchPhase = THREE.MathUtils.clamp(crouchPhase + delta, 0, 1);
    }

    if (wantsFire && fireTime === null && cooldown === 0 &&
        jumpTime === null && dodgeTime === null && crouchPhase === 0) {
      if (moving) heading = Math.atan2(dx, dz);
      fireTime = 0;
      cooldown = FIRE_DELAY;
      input.requestedFire = false;
    }

    let vx = 0, vz = 0;
    if (dodgeTime !== null) {
      dodgeTime += dt;
      const progress = Math.min(1, dodgeTime / DODGE_LENGTH);
      const speed = 12 * Math.sin(progress * Math.PI) * (1 - progress * .45);
      vx = Math.sin(heading) * speed;
      vz = Math.cos(heading) * speed;
      if (progress === 1) dodgeTime = null;
    } else if (moving && crouchPhase === 0 && fireTime === null) {
      heading = Math.atan2(dx, dz);
      const speed = running ? 5.55 : 2.3;
      vx = dx * speed;
      vz = dz * speed;
    }
    const x = player.x, z = player.z;
    player.x = THREE.MathUtils.clamp(player.x + vx * dt, -EDGE, EDGE);
    player.z = THREE.MathUtils.clamp(player.z + vz * dt, -EDGE, EDGE);

    const steps = Math.hypot(player.x - x, player.z - z);
    let nextClip = 'idle';
    if (jumpTime !== null) nextClip = 'jump';
    else if (dodgeTime !== null) nextClip = 'dodge';
    else if (crouchPhase > 0) nextClip = 'crouch';
    else if (fireTime !== null) nextClip = 'fire';
    else if (steps > .001) nextClip = running ? 'run' : 'walk';
    if (nextClip !== currentClip) {
      phase = 0;
      currentClip = nextClip;
      character.material.map = atlases[currentClip].texture;
      pose.textContent = currentClip === 'crouch' && activePlayer === 'kael' ? 'Ajupit' : atlases[currentClip].label;
    }
    const clip = atlases[currentClip];
    let frame;
    if (jumpTime !== null) {
      const timelineIndex = JUMP_TIMING.findLastIndex(time => jumpTime >= time);
      frame = Math.round(timelineIndex * (clip.frames - 1) / (JUMP_TIMING.length - 1));
    }
    else if (dodgeTime !== null) frame = Math.min(clip.frames - 1, Math.floor(dodgeTime / DODGE_LENGTH * clip.frames));
    else if (currentClip === 'crouch') frame = Math.round(crouchPhase * (clip.frames - 1));
    else if (currentClip === 'fire') frame = Number(fireTime < FIRE_RELEASE || fireTime >= FIRE_RECOIL);
    else if (currentClip === 'walk') {
      phase = (phase + steps * clip.frames / 1.85) % clip.frames;
      frame = Math.floor(phase);
    }
    else {
      phase = (phase + dt * clip.fps * clip.frames / CLIPS[currentClip].frames) % clip.frames;
      frame = Math.floor(phase);
    }

    target.set(player.x, 1.03 + player.y * .32, player.z);
    focus.lerp(target, 1 - Math.exp(-dt * 12));
    const orbitX = Math.sin(angle) * Math.cos(tilt);
    const orbitZ = Math.cos(angle) * Math.cos(tilt);
    const roomDistance = (position, ray) => ray === 0 ? Infinity : (Math.sign(ray) * (HALF_ROOM - .45) - position) / ray;
    const orbit = Math.min(distance, roomDistance(focus.x, orbitX), roomDistance(focus.z, orbitZ));
    camera.position.set(focus.x + orbit * orbitX, focus.y + orbit * Math.sin(tilt), focus.z + orbit * orbitZ);
    camera.lookAt(focus);
    const view = Math.atan2(camera.position.x - player.x, camera.position.z - player.z);
    const facing = Math.round((heading - view) * DIRECTIONS / TAU);
    const direction = THREE.MathUtils.euclideanModulo(facing, DIRECTIONS);
    character.material.map.offset.set(direction / DIRECTIONS, 1 - (frame + 1) / clip.frames);
    character.position.copy(player);
    shadow.position.set(player.x, .021, player.z);
    shadow.scale.setScalar(1 - player.y * .18);
    shadow.material.opacity = .79 - player.y * .27;

    for (const [index, light] of lights.entries()) {
      const t = (lowMotion ? 0 : clock) * .23 + index * TAU / 3;
      light.spot.target.position.set(Math.sin(t) * 7.6, 0, Math.cos(t * .83 + index) * 7.6);
      light.pool.position.copy(light.spot.target.position);
      light.pool.position.y = .017 + index * .001;
    }
    energy.update(dt);
    if (releaseShot) energy.fire(activePlayer, getMuzzlePosition(activePlayer, character, camera, direction), heading);
    renderer.render(scene, camera, character, shadow, lights, energy.effects);
  }

  renderer.setAnimationLoop(update);
}
