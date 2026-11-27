// Skylark Courier — rings.js: the mail run. Ten glowing rings in route
// order; fly through the lit one to score, refuel and light the next.
// The last ring hands you back to the runway for the landing.
import * as THREE from 'three';
import { CONFIG, RING_ROUTE } from './config.js';

export function buildRings(scene) {
  const rings = [];
  const group = new THREE.Group();
  for (let i = 0; i < RING_ROUTE.length; i++) {
    const p = RING_ROUTE[i];
    const ring = new THREE.Group();
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(CONFIG.ringRadius, 0.85, 12, 40),
      new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffd23f : 0x3fa7ff }),
    );
    ring.add(torus);
    // A soft inner disc so the ring reads at distance in fog.
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(CONFIG.ringRadius - 1.2, 32),
      new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xffd23f : 0x3fa7ff,
        transparent: true, opacity: 0.14, side: THREE.DoubleSide,
      }),
    );
    ring.add(disc);
    // A floating number plate above each ring.
    const plate = makeNumberSprite(i + 1, i === 0);
    plate.position.y = CONFIG.ringRadius + 7;
    ring.add(plate);
    ring.position.set(p.x, p.y, p.z);
    ring.userData = { index: i, torus, disc, plate, passed: false, baseY: p.y };
    group.add(ring);
    rings.push(ring);
  }
  scene.add(group);
  return { rings, group };
}

function makeNumberSprite(n, active) {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = active ? '#ffd23f' : '#3fa7ff';
  ctx.beginPath(); ctx.arc(64, 64, 56, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#101418';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(10, 10, 1);
  return sprite;
}

// Call every frame: bob the rings, spin the active one, and test the pass.
export function updateRings(mission, planePos, time) {
  const ring = mission.rings[mission.next];
  if (!ring) return null;
  for (const r of mission.rings) {
    const u = r.userData;
    u.torus.rotation.y = time * 0.4;
    r.position.y = u.baseY + Math.sin(time * 0.8 + u.index) * 1.2;
    if (!u.passed) {
      const mat = u.torus.material;
      mat.color.setHex(u.index === mission.next ? 0xffd23f : 0x3fa7ff);
    }
  }
  // Passed when the plane crosses the ring's plane within its radius.
  const rp = ring.position;
  const dist = planePos.distanceTo(rp);
  if (dist < CONFIG.ringRadius - 0.5) {
    const u = ring.userData;
    u.passed = true;
    u.torus.material.color.setHex(0x37d67a);
    u.disc.material.color.setHex(0x37d67a);
    u.disc.material.opacity = 0.35;
    mission.next += 1;
    mission.score += CONFIG.ringScore;
    return { ring: u.index + 1, done: mission.next >= mission.rings.length };
  }
  return null;
}

export function createMission() {
  return { rings: [], next: 0, score: 0 };
}

// Bearing (radians, 0 = ahead) from the plane to the next objective.
export function bearingToNext(mission, planePos, heading) {
  let target;
  if (mission.next < mission.rings.length) {
    const r = mission.rings[mission.next];
    target = { x: r.position.x, z: r.position.z };
  } else {
    target = { x: CONFIG.runway.x, z: CONFIG.runway.z };
  }
  const dx = target.x - planePos.x, dz = target.z - planePos.z;
  const targetHeading = Math.atan2(-dx, -dz);
  let rel = targetHeading - heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return { rel, dist: Math.hypot(dx, dz) };
}
