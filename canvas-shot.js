import { Vector3 } from 'three';

const ROOM = 15;
const HEIGHT = 7;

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

  const sides = [
    { point: (x, y) => [x, y, -ROOM], base: '#2a3a57', accent: '#5bd7cd' },
    { point: (x, y) => [-ROOM, y, -x], base: '#343450', accent: '#ae9de9' },
    { point: (x, y) => [-x, y, ROOM], base: '#263850', accent: '#b995f7' },
    { point: (x, y) => [ROOM, y, x], base: '#2c3c59', accent: '#78d5ed' },
  ];

  const floor = [[-ROOM, 0, -ROOM], [ROOM, 0, -ROOM], [ROOM, 0, ROOM], [-ROOM, 0, ROOM]];
  const rings = [1.32, 4.5, 4.67].map(radius => Array.from({ length: 68 }, (_, i) => {
    const angle = i / 68 * Math.PI * 2;
    return [Math.sin(angle) * radius, 0, Math.cos(angle) * radius];
  }));
  const pools = ['#35dfed', '#ae78ff', '#fb997f'];

  function drawRoom(camera, zoom) {
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#0f1429');
    gradient.addColorStop(.64, '#202d45');
    gradient.addColorStop(1, '#10172a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    shape(floor, camera, zoom, '#1b293e', true);
    for (let offset = -ROOM; offset <= ROOM; offset++) {
      shape([[offset, 0, -ROOM], [offset, 0, ROOM]], camera, zoom, '#56718b42');
      shape([[-ROOM, 0, offset], [ROOM, 0, offset]], camera, zoom, '#56718b42');
    }
    for (const ring of rings) shape(ring, camera, zoom, '#78adbc70');
    for (const side of sides) {
      const rect = (x1, y1, x2, y2, color) => shape(
        [side.point(x1,y1),side.point(x2,y1),side.point(x2,y2),side.point(x1,y2)], camera, zoom, color, true,
      );
      rect(-ROOM, 0, ROOM, HEIGHT, side.base);
      rect(-ROOM, 5.2, ROOM, HEIGHT, '#18253a');
      rect(-ROOM, 0, ROOM, .18, '#131c2d');
      for (let x = -12; x <= 12; x += 4) {
        rect(x-1.94,.34,x+1.94,5.08,'#ffffff08');
        rect(x-1.94,.34,x-1.91,5.08,'#152033');
        rect(x-1.28,.25,x+1.28,.29,side.accent);
        if (x % 8 === 0) {
          rect(x+1.43,1.3,x+1.78,4.76,side.accent+'15');
          rect(x+1.56,1.3,x+1.63,4.76,side.accent);
        }
      }
    }
  }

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

  function drawEnergy(effects, camera, zoom, playerDepth, behind) {
    for (const shot of effects) {
      const position = point.copy(shot.node.position).applyMatrix4(camera.matrixWorldInverse).toArray();
      if (position[2] >= -near || (position[2] < playerDepth) !== behind) continue;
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
      drawRoom(camera, zoom);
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
      drawEnergy(effects, camera, zoom, anchor[2], true);
      ctx.imageSmoothingEnabled = false;
      const sx = Math.round(offset.x * image.width);
      const sy = Math.round((1 - offset.y - repeat.y) * image.height);
      const sw = Math.round(repeat.x * image.width);
      const sh = Math.round(repeat.y * image.height);
      ctx.drawImage(image, sx, sy, sw, sh,
        x - width / 2, y - height * (1 - character.center.y), width, height);
      drawEnergy(effects, camera, zoom, anchor[2], false);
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
