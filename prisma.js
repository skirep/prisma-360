import * as THREE from 'three';
import { makeCanvasRenderer } from './canvas-renderer.js';

const TAU = Math.PI * 2;
const DIRECTIONS = 16;
const HALF_ROOM = 15;
const EDGE = HALF_ROOM - 1.65;
const GRAVITY = 19;
const JUMP_SPEED = 6.8;
const CLIPS = {
  idle: { frames: 8, fps: 7, label: 'En repòs' },
  walk: { frames: 12, fps: 14, label: 'Caminant' },
  run: { frames: 12, fps: 22, label: 'Corrent' },
  jump: { frames: 10, fps: 0, label: 'Saltant' },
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
    'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyQ', 'KeyE', 'KeyR']);
  const stick = document.querySelector('#stick');
  const thumb = document.querySelector('#thumb');
  const runButton = document.querySelector('#run');
  const control = {
    axis: new THREE.Vector2(), keys, run: false, requestedJump: false, reset: false,
    dragX: 0, dragY: 0, zoom: 0,
  };

  window.addEventListener('keydown', event => {
    if (!captured.has(event.code) || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    keys.add(event.code);
    if (!event.repeat && event.code === 'Space') control.requestedJump = true;
    if (!event.repeat && event.code === 'KeyR') control.reset = true;
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    control.axis.set(0, 0);
    control.requestedJump = false;
    thumb.style.transform = '';
  });
  document.querySelector('#reset').addEventListener('click', () => { control.reset = true; });
  document.querySelector('#jump').addEventListener('click', () => { control.requestedJump = true; });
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
  const atlases = Object.fromEntries(await Promise.all(Object.entries(CLIPS).map(async ([name, clip]) => {
    const texture = await loader.loadAsync(`./assets/${name}.png`);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.repeat.set(1 / DIRECTIONS, 1 / clip.frames);
    return [name, texture];
  })));

  const character = new THREE.Sprite(new THREE.SpriteMaterial({
    map: atlases.idle, transparent: true, alphaTest: .5, toneMapped: false,
  }));
  character.center.set(.5, 12 / 144);
  character.scale.set(1.86, 2.79, 1);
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
  let angle = .18, tilt = .24, distance = 6.55, heading = 0, vertical = 0;
  let previous = performance.now(), clock = 0, phase = 0, jumpTime = 0, currentClip = 'idle';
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
    if (input.reset) { angle = .18; tilt = .24; distance = 6.55; input.reset = false; }
    angle += input.dragX * -.008 + (has('KeyE') - has('KeyQ')) * dt * 1.9;
    tilt = THREE.MathUtils.clamp(tilt + input.dragY * .006, .09, .66);
    distance = THREE.MathUtils.clamp(distance + input.zoom * .004, 3.85, 10.5);
    input.dragX = input.dragY = input.zoom = 0;

    motion.set(has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + input.axis.x,
      has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp') + input.axis.y).clampLength(0, 1);
    const moving = motion.lengthSq() > .018;
    const running = Boolean(has('ShiftLeft', 'ShiftRight') || input.run);
    if (moving) {
      const dx = Math.cos(angle) * motion.x + Math.sin(angle) * motion.y;
      const dz = -Math.sin(angle) * motion.x + Math.cos(angle) * motion.y;
      heading = Math.atan2(dx, dz);
      const speed = running ? 5.55 : 2.3;
      player.x = THREE.MathUtils.clamp(player.x + dx * speed * dt, -EDGE, EDGE);
      player.z = THREE.MathUtils.clamp(player.z + dz * speed * dt, -EDGE, EDGE);
    }
    if (input.requestedJump && player.y === 0) { vertical = JUMP_SPEED; jumpTime = 0; }
    input.requestedJump = false;
    if (player.y > 0 || vertical > 0) {
      jumpTime += dt;
      player.y = Math.max(0, JUMP_SPEED * jumpTime - GRAVITY * jumpTime ** 2 / 2);
      vertical = player.y > 0 ? JUMP_SPEED - GRAVITY * jumpTime : 0;
    }

    const nextClip = player.y > 0 ? 'jump' : moving ? (running ? 'run' : 'walk') : 'idle';
    if (nextClip !== currentClip) {
      phase = 0;
      currentClip = nextClip;
      character.material.map = atlases[currentClip];
      pose.textContent = CLIPS[currentClip].label;
    }
    const clip = CLIPS[currentClip];
    phase += dt * clip.fps;
    const frame = currentClip === 'jump'
      ? Math.min(clip.frames - 1, Math.floor(jumpTime * GRAVITY / (2 * JUMP_SPEED) * clip.frames))
      : Math.floor(phase) % clip.frames;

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
    renderer.render(scene, camera, character, shadow, lights, direction, frame);
  }

  renderer.setAnimationLoop(update);
}
