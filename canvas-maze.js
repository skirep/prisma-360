import { Vector3 } from 'three';

import { HALF_MAZE, WALLS, PALETTES, START, EXIT } from './maze.js';

export function makeCanvasRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('No s’ha pogut obrir el llenç 2D.');
  const point = new Vector3();
  const near = .09;

  function project([x, y, z], zoom) {
    return [canvas.width / 2 + x * zoom / -z, canvas.height / 2 - y * zoom / -z];
  }

  function path(points, camera, zoom, closed) {
    const view = points.map(p => point.set(...p).applyMatrix4(camera.matrixWorldInverse).toArray());
    const clipped = [];
    for (let i = 0; i < view.length; i++) {
      const current = view[i];
      const next = view[(i + 1) % view.length];
      const visible = current[2] <= -near;
      if (visible) clipped.push(current);
      if ((closed || i < view.length - 1) && visible !== (next[2] <= -near)) {
        const t = (-near - current[2]) / (next[2] - current[2]);
        clipped.push([current[0] + (next[0] - current[0]) * t, current[1] + (next[1] - current[1]) * t, -near]);
      }
    }
    if (clipped.length < 2) return false;
    ctx.beginPath();
    clipped.forEach((value, i) => {
      const [x, y] = project(value, zoom);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (closed) ctx.closePath();
    return true;
  }

  function shape(points, camera, zoom, color, filled = false) {
    if (!path(points, camera, zoom, filled || points.length > 2)) return;
    if (filled) { ctx.fillStyle = color; ctx.fill(); }
    else { ctx.strokeStyle = color; ctx.stroke(); }
  }

  const floor = [[-HALF_MAZE, 0, -HALF_MAZE], [HALF_MAZE, 0, -HALF_MAZE],
    [HALF_MAZE, 0, HALF_MAZE], [-HALF_MAZE, 0, HALF_MAZE]];
  const rings = [START, EXIT].map(({x,z}) => Array.from({length: 40}, (_, i) => {
    const angle = i * Math.PI / 20;
    return [x + Math.sin(angle), .013, z + Math.cos(angle)];
  }));
  const pools = ['#35dfed', '#ae78ff', '#fb997f'];

  function drawFloor(camera, zoom) {
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#0f1429');
    gradient.addColorStop(1, '#202d45');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    shape(floor, camera, zoom, '#1b293e', true);
    for (let offset = -HALF_MAZE; offset <= HALF_MAZE + .01; offset += .54) {
      shape([[offset, 0, -HALF_MAZE], [offset, 0, HALF_MAZE]], camera, zoom, '#56718b42');
      shape([[-HALF_MAZE, 0, offset], [HALF_MAZE, 0, offset]], camera, zoom, '#56718b42');
    }
    shape(rings[0], camera, zoom, '#63e5d6');
    shape(rings[1], camera, zoom, '#ffd88a');
  }

  const blocks = WALLS.map(({ minX, maxX, minZ, maxZ, height, zone }) => {
    const color = PALETTES[zone];
    const mx = (minX + maxX) / 2, mz = (minZ + maxZ) / 2;
    const rect = (a,b,base,top) => [[a[0],base,a[1]],[b[0],base,b[1]],[b[0],top,b[1]],[a[0],top,a[1]]];
    function face(a,b,x,z,visible,paint) {
      return { x, z, y: height / 2, visible, paint, geometry: rect(a,b,0,height),
        stripe: rect(a,b,height - .222,height - .180) };
    }
    return [
      face([minX,minZ],[maxX,minZ],mx,minZ,c => c.z < minZ,color.wall),
      face([minX,maxZ],[maxX,maxZ],mx,maxZ,c => c.z > maxZ,color.wall),
      face([minX,minZ],[minX,maxZ],minX,mz,c => c.x < minX,color.side),
      face([maxX,minZ],[maxX,maxZ],maxX,mz,c => c.x > maxX,color.side),
      { x: mx, y: height, z: mz, visible: c => c.y > height, paint: color.top,
        geometry: [[minX,height,minZ],[maxX,height,minZ],[maxX,height,maxZ],[minX,height,maxZ]] },
    ].map(face => ({ ...face, trim: color.trim }));
  }).flat();

  function floorGlow(x, z, radius, color, camera, zoom) {
    const segments = 22;
    for (let band = 10; band >= 1; band--) {
      const ring = Array.from({ length: segments }, (_, i) => {
        const angle = i / segments * Math.PI * 2;
        return [x + Math.sin(angle) * radius * band / 10, 0, z + Math.cos(angle) * radius * band / 10];
      });
      shape(ring, camera, zoom, color, true);
    }
  }

  function drawEnergy(shot, position, camera, zoom) {
      if (position[2] >= -near) return;
      const [x,y] = project(position, zoom);
      const size = shot.light.scale.x * zoom / -position[2];
      if (shot.impact === null && shot.trail > 0) {
        const p = shot.node.position;
        const d = shot.direction;
        ctx.lineWidth = Math.max(1, size * .12);
        shape([[p.x-d.x*shot.trail,p.y,p.z-d.z*shot.trail],p.toArray()], camera, zoom, shot.color);
        ctx.lineWidth = 1;
      }
      const halo = ctx.createRadialGradient(x, y, 0, x, y, size / 2);
      halo.addColorStop(0, '#fff8dd');
      halo.addColorStop(.28, shot.color + 'bf');
      halo.addColorStop(1, shot.color + '00');
      ctx.fillStyle = halo;
      ctx.fillRect(x-size/2,y-size/2,size,size);
  }

  return {
    setSize(width, height) {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
    },
    render(_scene, camera, character, shadow, lights, effects) {
      camera.updateMatrixWorld();
      const zoom = canvas.height / (2 * Math.tan(camera.fov * Math.PI / 360));
      drawFloor(camera, zoom);
      ctx.save();
      if (path(floor, camera, zoom, true)) {
        ctx.clip();
        for (const [i, light] of lights.entries()) {
          floorGlow(light.pool.position.x, light.pool.position.z, 3.9, pools[i]+'0b', camera, zoom);
        }
        floorGlow(shadow.position.x, shadow.position.z, .63 * shadow.scale.x,
          shadow.material.opacity > .65 ? '#03061528' : '#03061514', camera, zoom);
      }
      ctx.restore();
      const { image, offset, repeat } = character.material.map;
      const anchor = point.copy(character.position).applyMatrix4(camera.matrixWorldInverse).toArray();
      const [x, y] = project(anchor, zoom);
      const width = character.scale.x * zoom / -anchor[2];
      const height = character.scale.y * zoom / -anchor[2];
      const sprites = [{depth: anchor[2], draw() {
        ctx.imageSmoothingEnabled = false;
        const sx = Math.round(offset.x * image.width);
        const sy = Math.round((1 - offset.y - repeat.y) * image.height);
        const sw = Math.round(repeat.x * image.width);
        const sh = Math.round(repeat.y * image.height);
        ctx.drawImage(image, sx, sy, sw, sh,
          x - width / 2, y - height * (1 - character.center.y), width, height);
      }}];
      for (const shot of effects) {
        const position = point.copy(shot.node.position).applyMatrix4(camera.matrixWorldInverse).toArray();
        sprites.push({depth: position[2], draw: () => drawEnergy(shot, position, camera, zoom)});
      }
      for (const face of blocks) {
        if (!face.visible(camera.position)) continue;
        const depth = point.set(face.x,face.y,face.z).applyMatrix4(camera.matrixWorldInverse).z;
        sprites.push({depth, draw() {
          shape(face.geometry, camera, zoom, face.paint, true);
          if (face.stripe) shape(face.stripe, camera, zoom, face.trim, true);
        }});
      }
      sprites.sort((a,b) => a.depth - b.depth);
      for (const sprite of sprites) sprite.draw();
    },
    setAnimationLoop(update) {
      function tick(time) {
        update(time);
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    },
  };
}
