import * as THREE from 'three';
import { traceWalls } from './maze.js';

const COLORS = { nara: '#65fadd', kael: '#ffb65d' };
const SPEED = 22;
const IMPACT_TIME = .18;
const TRAIL_LENGTH = .74;
const MUZZLES = {
  nara: [[81, 48], [121, 46], [140, 46], [134, 46], [80, 46], [26, 46], [20, 46], [39, 46]],
  kael: [[82, 44], [127, 43], [142, 43], [139, 43], [80, 43], [21, 43], [18, 43], [33, 43]],
};

export function getMuzzlePosition(id, sprite, camera, view) {
  // The anchors are measured in the extended-arm frame of the 160 × 192 atlases.
  const [x, y] = MUZZLES[id][view];
  const muzzle = new THREE.Vector3(
    ((x + .5) / 160 - sprite.center.x) * sprite.scale.x,
    (1 - (y + .5) / 192 - sprite.center.y) * sprite.scale.y,
    0,
  ).applyQuaternion(camera.quaternion).add(sprite.position);
  // Slide along the viewing ray so the muzzle projects to the same pixel.
  // From the back the emitter is behind the character's silhouette.
  const towardCamera = Math.cos(view * Math.PI / 4) * .46 + .01;
  return muzzle.addScaledVector(new THREE.Vector3().subVectors(camera.position, muzzle).normalize(), towardCamera);
}

export function makeEnergy(scene, glow) {
  const effects = [];
  const geometry = new THREE.SphereGeometry(1, 10, 8);
  const materials = Object.fromEntries(Object.entries(COLORS).map(([id, color]) => [id, {
    core: new THREE.MeshBasicMaterial({ color: 0xfff5dd, toneMapped: false }),
    trail: new THREE.MeshBasicMaterial({ color, toneMapped: false }),
    halo: new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: .76,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  }]));
  const up = new THREE.Vector3(0, 0, 1);

  function fire(id, muzzle, player, heading) {
    const direction = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    const node = new THREE.Group();
    const origin = new THREE.Vector3(player.x, muzzle.y, player.z);
    const bore = new THREE.Vector3().subVectors(muzzle, origin);
    const length = bore.length();
    bore.normalize();
    const available = traceWalls(origin, bore, length, .02);
    node.position.copy(origin).addScaledVector(bore, available);
    const {core, trail, halo} = materials[id];
    const streak = new THREE.Mesh(geometry, trail);
    streak.scale.set(.045, .045, 0);
    streak.visible = false;
    streak.quaternion.setFromUnitVectors(up, direction);
    const tip = new THREE.Mesh(geometry, core);
    tip.scale.setScalar(.073);
    const light = new THREE.Sprite(halo);
    light.scale.setScalar(.76);
    node.add(streak, tip, light);
    scene.add(node);
    effects.push({node, direction, light, streak, tip, color: COLORS[id], impact: null, age: 0, trail: 0});
  }

  function update(dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const shot = effects[i];
      shot.age += dt;
      const p = shot.node.position;
      if (shot.impact === null) {
        const step = SPEED * dt;
        const available = traceWalls(p, shot.direction, step, .04);
        p.addScaledVector(shot.direction, available);
        if (available === step) {
          shot.trail = Math.min(TRAIL_LENGTH, shot.age * SPEED);
          shot.streak.visible = true;
          shot.streak.scale.z = shot.trail / 2;
          shot.streak.position.copy(shot.direction).multiplyScalar(-shot.trail / 2);
          continue;
        }
        shot.impact = shot.age;
        shot.streak.visible = false;
        shot.tip.visible = false;
      }
      const progress = (shot.age - shot.impact) / IMPACT_TIME;
      shot.light.scale.setScalar(.12 + 1.28 * Math.sin(Math.PI * Math.min(1, progress + .16)));
      if (progress >= 1) {
        scene.remove(shot.node);
        effects.splice(i, 1);
      }
    }
  }

  return { fire, update, effects };
}
