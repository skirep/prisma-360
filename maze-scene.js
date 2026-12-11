import * as THREE from 'three';
import { HALF_MAZE, WALLS, PALETTES, START, EXIT } from './maze.js';

export function makeMazeScene(scene) {
  const size = HALF_MAZE * 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ color: '#253550', roughness: .48, metalness: .28 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const grid = new THREE.GridHelper(size, 70, 0x42647c, 0x2d4863);
  grid.position.y = .008;
  grid.material.opacity = .54;
  grid.material.transparent = true;
  scene.add(grid);

  const paints = PALETTES.map(({wall, side, top, trim}) => {
    const material = color => new THREE.MeshStandardMaterial({color, roughness: .58});
    const front = material(wall), end = material(side), cap = material(top);
    return {
      faces: [end, end, cap, end, front, front],
      light: new THREE.MeshBasicMaterial({ color: trim }),
    };
  });

  function box(width, height, depth, x, y, z, paint) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),paint);
    mesh.position.set(x,y,z);
    scene.add(mesh);
  }

  for (const wall of WALLS) {
    const w = wall.maxX - wall.minX, d = wall.maxZ - wall.minZ;
    const x = (wall.minX + wall.maxX) / 2, z = (wall.minZ + wall.maxZ) / 2;
    const { faces, light } = paints[wall.zone];
    box(w, wall.height, d, x, wall.height / 2, z, faces);
    box(w > d ? w - .12 : w + .012, .038, d > w ? d - .12 : d + .012,
      x, wall.height - .20, z, light);
  }

  for (const [tile, color] of [[START, '#63e5d6'], [EXIT, '#ffd88a']]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1.05, 48),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(tile.x,.018,tile.z);
    const lamp = new THREE.PointLight(color, 18, 5);
    lamp.position.set(tile.x,.8,tile.z);
    scene.add(ring, lamp);
  }
}
