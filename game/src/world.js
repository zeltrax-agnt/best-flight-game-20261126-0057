// Skylark Courier — world.js: the archipelago. A seeded heightmap island
// chain, the sea, the runway strip, trees, houses, a lighthouse and clouds.
// heightAt(x, z) is the single source of truth for terrain height, shared
// with the flight model for collision and with the runway flattening.
import * as THREE from 'three';
import { CONFIG } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Island centres: a loose chain the ring route threads through.
const ISLANDS = [
  { x: 0, z: 300, r: 210, h: 26 },
  { x: -220, z: 60, r: 260, h: 46 },
  { x: -140, z: -320, r: 240, h: 62 },
  { x: 180, z: -380, r: 230, h: 54 },
  { x: 360, z: -60, r: 220, h: 40 },
  { x: 260, z: 220, r: 190, h: 30 },
  { x: -420, z: -140, r: 170, h: 38 },
  { x: 480, z: -330, r: 150, h: 34 },
];

function smoothNoise(x, z) {
  // Cheap deterministic value noise from two sine layers.
  const a = Math.sin(x * 0.013 + z * 0.017) * 0.5 + Math.sin(x * 0.031 - z * 0.021) * 0.3;
  const b = Math.sin((x + z) * 0.008 + 1.7) * 0.5 + Math.sin((x - z) * 0.023) * 0.35;
  return a * 0.6 + b * 0.4;
}

export function heightAt(x, z) {
  let h = -6; // seabed
  for (const isl of ISLANDS) {
    const dx = (x - isl.x) / isl.r, dz = (z - isl.z) / isl.r;
    const d2 = dx * dx + dz * dz;
    if (d2 < 1.6) {
      const fall = Math.max(0, 1 - d2);
      h = Math.max(h, -6 + fall * fall * (isl.h + smoothNoise(x, z) * 14));
    }
  }
  // Flatten the runway plateau so landings are fair: fully flat inside
  // the strip, then a smooth ramp back to the island height outside it.
  const rx = x - CONFIG.runway.x, rz = z - CONFIG.runway.z;
  const along = Math.abs(rz), across = Math.abs(rx);
  if (along < 100 && across < 22) return 8.0;
  const edge = Math.max((along - 100) / 40, (across - 22) / 18);
  if (edge < 1) {
    const t = edge * edge * (3 - 2 * edge);
    return h * t + 8.0 * (1 - t);
  }
  return h;
}

function terrainColour(y, h, x, z) {
  const c = new THREE.Color();
  if (y < CONFIG.seaLevel + 1.6) c.setHex(CONFIG.colours.sand);
  else if (y < 32) c.setHex(CONFIG.colours.grass);
  else if (y < 50) c.setHex(CONFIG.colours.rock);
  else c.setHex(CONFIG.colours.snow);
  // Gentle variation so the ground reads as fields, not flat paint.
  const v = 0.92 + 0.08 * Math.abs(Math.sin(x * 0.11 + z * 0.07));
  c.multiplyScalar(v);
  return c;
}

export function buildWorld(scene) {
  const size = CONFIG.worldSize, seg = 150;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setY(i, y);
    const col = terrainColour(y, y, x, z);
    colours[i * 3] = col.r; colours[i * 3 + 1] = col.g; colours[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Sea: a big flat sheet just under the beaches.
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 2.2, size * 2.2),
    new THREE.MeshLambertMaterial({ color: CONFIG.colours.sea, transparent: true, opacity: 0.92 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = CONFIG.seaLevel;
  scene.add(sea);

  buildRunway(scene);
  buildProps(scene);
  buildClouds(scene);

  // Sun + sky: a warm directional light and a soft hemisphere fill.
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
  sun.position.set(300, 500, 200);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbfd9ff, 0x4a6b3a, 0.9));
  scene.fog = new THREE.Fog(CONFIG.colours.fog, 260, 1150);
  return { terrain };
}

function buildRunway(scene) {
  const r = CONFIG.runway;
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(r.width, r.length),
    new THREE.MeshLambertMaterial({ color: 0x3a3d42 }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(r.x, 8.35, r.z);
  strip.receiveShadow = true;
  scene.add(strip);
  // White centre dashes and threshold bars.
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f0 });
  for (let d = -70; d <= 70; d += 24) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 10), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(r.x, 8.4, r.z + d);
    scene.add(dash);
  }
  // Windsock beside the runway so the strip is findable from the air.
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 9, 6),
    new THREE.MeshLambertMaterial({ color: 0xdddddd }),
  );
  pole.position.set(r.x + 14, 12.5, r.z + 70);
  scene.add(pole);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 5, 8),
    new THREE.MeshLambertMaterial({ color: 0xff5a2a }),
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(r.x + 16.5, 16.4, r.z + 70);
  scene.add(sock);
}

function buildProps(scene) {
  const rng = mulberry32(20261126);
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 3, 6);
  const leafGeo = new THREE.ConeGeometry(2.4, 6.5, 7);
  const trunkMat = new THREE.MeshLambertMaterial({ color: CONFIG.colours.trunk });
  const leafMat = new THREE.MeshLambertMaterial({ color: CONFIG.colours.tree });
  const houseMat = new THREE.MeshLambertMaterial({ color: 0xe8dcc0 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xb04a30 });
  for (let i = 0; i < 260; i++) {
    const x = (rng() - 0.5) * CONFIG.worldSize * 0.92;
    const z = (rng() - 0.5) * CONFIG.worldSize * 0.92;
    const y = heightAt(x, z);
    if (y < CONFIG.seaLevel + 2.5 || y > 42) continue;
    if (Math.abs(x - CONFIG.runway.x) < 30 && Math.abs(z - CONFIG.runway.z) < 120) continue;
    if (rng() < 0.72) {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(x, y + 1.5, z);
      const leaves = new THREE.Mesh(leafGeo, leafMat);
      leaves.position.set(x, y + 5.5, z);
      const s = 0.8 + rng() * 0.9;
      trunk.scale.setScalar(s); leaves.scale.setScalar(s);
      scene.add(trunk); scene.add(leaves);
    } else {
      const base = new THREE.Mesh(new THREE.BoxGeometry(7, 4.5, 6), houseMat);
      base.position.set(x, y + 2.2, z);
      base.rotation.y = rng() * Math.PI;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 3, 4), roofMat);
      roof.position.set(x, y + 6, z);
      roof.rotation.y = Math.PI / 4 + base.rotation.y;
      scene.add(base); scene.add(roof);
    }
  }
  // Lighthouse on the southern headland — the landmark you steer home by.
  const lhX = -60, lhZ = 430;
  const lhY = heightAt(lhX, lhZ);
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(3, 4.5, 22, 10),
    new THREE.MeshLambertMaterial({ color: 0xf2ede2 }),
  );
  tower.position.set(lhX, lhY + 11, lhZ);
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.6, 4, 10),
    new THREE.MeshLambertMaterial({ color: 0xd23c2e }),
  );
  band.position.set(lhX, lhY + 16, lhZ);
  const lamp = new THREE.Mesh(
    new THREE.CylinderGeometry(2, 2, 3, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }),
  );
  lamp.position.set(lhX, lhY + 23, lhZ);
  scene.add(tower); scene.add(band); scene.add(lamp);
}

function buildClouds(scene) {
  const rng = mulberry32(77);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 26; i++) {
    const group = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(6 + rng() * 9, 8, 6), mat);
      s.position.set((rng() - 0.5) * 26, (rng() - 0.5) * 4, (rng() - 0.5) * 12);
      s.scale.y = 0.45;
      group.add(s);
    }
    group.position.set((rng() - 0.5) * 1300, 110 + rng() * 70, (rng() - 0.5) * 1300);
    group.userData.drift = 1.5 + rng() * 2;
    scene.add(group);
    clouds.push(group);
  }
}

export const clouds = [];
