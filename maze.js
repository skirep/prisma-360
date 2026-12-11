const CELLS = 7;
const CELL = 5.4;
const THICKNESS = .38;
const HEIGHT = 2.65;
export const HALF_MAZE = CELLS * CELL / 2;
const startCell = (CELLS - 1) * CELLS;
const endCell = CELLS - 1;

function center(index) {
  return {
    x: (index % CELLS + .5) * CELL - HALF_MAZE,
    z: (Math.floor(index / CELLS) + .5) * CELL - HALF_MAZE,
  };
}

export const START = center(startCell);
export const EXIT = center(endCell);
export const PALETTES = [
  { wall: '#293f58', side: '#233249', top: '#435973', trim: '#63e5d6' },
  { wall: '#353956', side: '#282e48', top: '#515878', trim: '#ada1ff' },
  { wall: '#374055', side: '#293448', top: '#53627d', trim: '#75c5fa' },
];

function makeMaze() {
  let seed = 19339;
  const randomIndex = length => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * length);
  };
  const joined = new Set();
  const link = (a, b) => Math.min(a, b) * CELLS ** 2 + Math.max(a, b);
  const stack = [startCell - CELLS];
  const visited = new Set([startCell, stack[0]]);
  joined.add(link(startCell, stack[0]));
  while (stack.length) {
    const current = stack.at(-1);
    const col = current % CELLS, row = Math.floor(current / CELLS);
    const neighbors = [
      col > 0 ? current - 1 : -1,
      col < CELLS - 1 ? current + 1 : -1,
      row > 0 ? current - CELLS : -1,
      row < CELLS - 1 ? current + CELLS : -1,
    ].filter(next => next >= 0 && !visited.has(next));
    if (!neighbors.length) { stack.pop(); continue; }
    const next = neighbors[randomIndex(neighbors.length)];
    joined.add(link(current, next));
    visited.add(next);
    stack.push(next);
  }
  const walls = [];
  function wall(x, z, width, depth, height, zone) {
    walls.push({ minX: x - width / 2, maxX: x + width / 2,
      minZ: z - depth / 2, maxZ: z + depth / 2, height, zone });
  }
  for (let cell = 0; cell < CELLS ** 2; cell++) {
    const {x,z} = center(cell);
    const col = cell % CELLS, row = Math.floor(cell / CELLS);
    const zone = Math.floor((row + col) / 3) % PALETTES.length;
    const h = CELL / 2;
    const long = CELL + THICKNESS;
    if (col === 0) wall(x - h, z, THICKNESS, long, HEIGHT, zone);
    if (row === 0) wall(x, z - h, long, THICKNESS, HEIGHT, zone);
    if (col === CELLS - 1 || !joined.has(link(cell, cell + 1))) {
      wall(x + h, z, THICKNESS, long, HEIGHT, zone);
    }
    if (row === CELLS - 1 || !joined.has(link(cell, cell + CELLS))) {
      wall(x, z + h, long, THICKNESS, HEIGHT, zone);
    }
  }
  return walls;
}
export const WALLS = makeMaze();

function intersectWall(wall, origin, ray, limit, padding) {
  let entry = 0, exit = limit;
  const axes = [
    [origin.x, ray.x, wall.minX - padding, wall.maxX + padding],
    [origin.y, ray.y, -padding, wall.height + padding],
    [origin.z, ray.z, wall.minZ - padding, wall.maxZ + padding],
  ];
  for (const [pos, velocity, min, max] of axes) {
    if (Math.abs(velocity) < 1e-8) {
      if (pos < min || pos > max) return limit;
      continue;
    }
    const a = (min - pos) / velocity, b = (max - pos) / velocity;
    entry = Math.max(entry, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (entry > exit) return limit;
  }
  return entry;
}

export function traceWalls(origin, direction, limit, padding = 0) {
  let nearest = limit;
  for (const wall of WALLS) nearest = intersectWall(wall, origin, direction, nearest, padding);
  return nearest;
}

const PLAYER_RADIUS = .55;
function clear(x, z) {
  return !WALLS.some(wall => x > wall.minX - PLAYER_RADIUS && x < wall.maxX + PLAYER_RADIUS &&
    z > wall.minZ - PLAYER_RADIUS && z < wall.maxZ + PLAYER_RADIUS);
}

export function moveInMaze(player, dx, dz) {
  if (clear(player.x + dx, player.z)) player.x += dx;
  if (clear(player.x, player.z + dz)) player.z += dz;
}
