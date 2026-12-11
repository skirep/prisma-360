import * as THREE from 'three';

const COLORS = { nara: '#65fadd', kael: '#ffb65d' };
const SPEED = 22;
const IMPACT_TIME = .18;

export function makeEnergy(scene, glow, roomEdge) {
  const effects = [];
  const geometry = new THREE.SphereGeometry(1, 10, 8);
  const materials = Object.fromEntries(Object.entries(COLORS).map(([id, color]) => [id, {
    core: new THREE.MeshBasicMaterial({ color: 0xfff5dd, toneMapped: false }),
    trail: new THREE.MeshBasicMaterial({ color, toneMapped: false }),
    halo: new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: .76,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  }]));
  const up = new THREE.Vector3(0, 0, 1);

  function fire(id, player, heading, height) {
    const direction = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    const distance = .66;
    const node = new THREE.Group();
    node.position.copy(player).addScaledVector(direction, distance);
    node.position.y += height;
    node.position.x = THREE.MathUtils.clamp(node.position.x, -roomEdge, roomEdge);
    node.position.z = THREE.MathUtils.clamp(node.position.z, -roomEdge, roomEdge);
    const {core, trail, halo} = materials[id];
    const streak = new THREE.Mesh(geometry, trail);
    streak.scale.set(.045, .045, .42);
    streak.quaternion.setFromUnitVectors(up, direction);
    streak.position.copy(direction).multiplyScalar(-.30);
    const tip = new THREE.Mesh(geometry, core);
    tip.scale.setScalar(.073);
    const light = new THREE.Sprite(halo);
    light.scale.setScalar(.76);
    node.add(streak, tip, light);
    scene.add(node);
    effects.push({node, direction, light, streak, tip, color: COLORS[id], impact: null, age: 0});
  }

  function update(dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const shot = effects[i];
      shot.age += dt;
      const p = shot.node.position;
      if (shot.impact === null) {
        p.addScaledVector(shot.direction, SPEED * dt);
        if (Math.abs(p.x) < roomEdge && Math.abs(p.z) < roomEdge) continue;
        p.x = THREE.MathUtils.clamp(p.x, -roomEdge, roomEdge);
        p.z = THREE.MathUtils.clamp(p.z, -roomEdge, roomEdge);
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
