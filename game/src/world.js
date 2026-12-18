// Ringrunner Skymail world: 3 island mail routes, 18 target rings, terrain, wind.
export const ROUTES = [
  { name: "Dawn Atoll Run", sky: ["#1b4f8a", "#7ec8f2", "#ffe3a3"], sea: "#0e6e8c", sand: "#f2d492", grass: "#3fae5a", rock: "#7a6a58", wind: 6, rings: 6 },
  { name: "Volcano Post", sky: ["#2a2356", "#b0537a", "#ffb36b"], sea: "#274b73", sand: "#e8c48a", grass: "#4d9e57", rock: "#5c4a52", wind: 11, rings: 6 },
  { name: "Storm Reef Delivery", sky: ["#12263f", "#3d6e8f", "#9fc6d8"], sea: "#0b4a63", sand: "#d9c493", grass: "#2f8f6e", rock: "#4c5a66", wind: 17, rings: 6 },
];
export const TOTAL_RINGS = ROUTES.reduce((sum, route) => sum + route.rings, 0);

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function buildRoute(routeIndex) {
  const route = ROUTES[routeIndex];
  const rand = seededRandom(9182 + routeIndex * 733);
  const rings = [];
  for (let i = 0; i < route.rings; i++) {
    rings.push({
      id: i + 1,
      x: Math.round((rand() - 0.5) * 900),
      y: Math.round(260 + rand() * 520),
      z: 900 + i * 1150 + Math.round(rand() * 240),
      radius: 120 - routeIndex * 14,
      passed: false,
      missed: false,
    });
  }
  const islands = [];
  for (let i = 0; i < 26; i++) {
    islands.push({
      x: Math.round((rand() - 0.5) * 5200),
      z: Math.round(rand() * 8600),
      width: 420 + Math.round(rand() * 980),
      peak: 90 + Math.round(rand() * (routeIndex === 1 ? 520 : 300)),
      palms: 3 + Math.floor(rand() * 7),
      village: rand() > 0.55,
    });
  }
  const clouds = [];
  for (let i = 0; i < 34; i++) {
    clouds.push({ x: (rand() - 0.5) * 6000, y: 620 + rand() * 620, z: rand() * 9000, scale: 0.7 + rand() * 1.6 });
  }
  return {
    route,
    rings,
    islands,
    clouds,
    runway: { x: rings[rings.length - 1].x, z: rings[rings.length - 1].z + 1500, length: 1250, width: 150 },
    dropZone: { x: rings[2].x + 260, z: rings[2].z + 420, radius: 230 },
    finishZ: rings[rings.length - 1].z + 2750,
  };
}

export function terrainHeightAt(world, x, z) {
  let height = 0;
  for (const island of world.islands) {
    const dx = (x - island.x) / island.width;
    const dz = (z - island.z) / (island.width * 0.62);
    const falloff = Math.max(0, 1 - dx * dx - dz * dz);
    height = Math.max(height, island.peak * falloff * falloff);
  }
  return height;
}

export function windAt(routeIndex, time, altitude) {
  const base = ROUTES[routeIndex].wind;
  const gust = Math.sin(time * 0.7 + altitude * 0.004) * base * 0.65;
  const cross = Math.sin(time * 0.23 + routeIndex * 2.1) * base;
  return { cross: Math.round(cross + gust), gusting: Math.abs(gust) > base * 0.45 };
}

export function compassLabel(headingDegrees) {
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return points[Math.round(((headingDegrees % 360) + 360) % 360 / 45) % 8];
}
