// Skylark Courier — plane.js: the mail plane itself (built from primitives,
// no borrowed model) and the arcade flight model: throttle, pitch, roll,
// heading, speed, stall and landing behaviour.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { heightAt } from './world.js';

export function buildPlaneMesh() {
  const group = new THREE.Group();
  const cream = new THREE.MeshLambertMaterial({ color: 0xf3e3b8 });
  const red = new THREE.MeshLambertMaterial({ color: 0xc23b2e });
  const dark = new THREE.MeshLambertMaterial({ color: 0x33363b });
  const glass = new THREE.MeshLambertMaterial({ color: 0x9fd4e8 });

  // Fuselage: a tapered cylinder pointing -z (the plane flies toward -z).
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.55, 7.2, 10), cream);
  body.rotation.x = Math.PI / 2;
  group.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.6, 10), red);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -4.4;
  group.add(nose);
  // Propeller: two blades spinning on the nose.
  const prop = new THREE.Group();
  const bladeGeo = new THREE.BoxGeometry(0.24, 2.6, 0.12);
  const blade1 = new THREE.Mesh(bladeGeo, dark);
  const blade2 = new THREE.Mesh(bladeGeo, dark);
  blade2.rotation.z = Math.PI / 2;
  prop.add(blade1); prop.add(blade2);
  prop.position.z = -5.3;
  group.add(prop);
  // Canopy glass.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), glass);
  canopy.scale.set(0.9, 0.75, 1.6);
  canopy.position.set(0, 0.75, -1.2);
  group.add(canopy);
  // Wings and tail, red-tipped.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 2.1), cream);
  wing.position.set(0, 0.1, -0.6);
  group.add(wing);
  const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, 2.1), red);
  wingTipL.position.set(-5.6, 0.1, -0.6);
  const wingTipR = wingTipL.clone();
  wingTipR.position.x = 5.6;
  group.add(wingTipL); group.add(wingTipR);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 1.5), cream);
  tail.position.set(0, 0.35, 3.2);
  group.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 1.6), red);
  fin.position.set(0, 1.1, 3.2);
  group.add(fin);
  // Fixed landing gear: two wheels and a tail wheel.
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1.1, 1.1]) {
    const wheel = new THREE.Mesh(wheelGeo, dark);
    wheel.position.set(sx, -1.25, -0.8);
    group.add(wheel);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    strut.position.set(sx, -0.75, -0.8);
    group.add(strut);
  }
  // Mail sacks strapped under the wings — the courier's cargo.
  const sackMat = new THREE.MeshLambertMaterial({ color: 0x8a6b3f });
  for (const sx of [-2.6, 2.6]) {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), sackMat);
    sack.scale.set(1, 0.8, 1.4);
    sack.position.set(sx, -0.45, -0.6);
    group.add(sack);
  }
  group.userData.prop = prop;
  return group;
}

// Arcade flight state. Angles in radians; heading 0 faces -z, +x is east.
export function createFlightState() {
  return {
    pos: new THREE.Vector3(CONFIG.startPos.x, CONFIG.startPos.y, CONFIG.startPos.z),
    heading: CONFIG.startHeading,
    pitch: 0,
    roll: 0,
    speed: CONFIG.cruiseSpeed,
    throttle: 0.55,
    fuel: CONFIG.startFuel,
    lastSafe: new THREE.Vector3(CONFIG.startPos.x, CONFIG.startPos.y, CONFIG.startPos.z),
    lastSafeHeading: CONFIG.startHeading,
    stalled: false,
    landed: false,
    crashed: false,
  };
}

// One physics step. input: {pitchUp, pitchDown, rollLeft, rollRight,
// throttleUp, throttleDown, brake}. Returns an event string or null.
export function stepFlight(state, input, dt) {
  if (state.crashed || state.landed) return null;
  const f = state;
  // Throttle: W/S or Shift/Ctrl, eased toward its target.
  if (input.throttleUp) f.throttle = Math.min(1, f.throttle + dt * 0.55);
  if (input.throttleDown) f.throttle = Math.max(0, f.throttle - dt * 0.7);
  const targetSpeed = CONFIG.minSpeed + f.throttle * (CONFIG.maxSpeed - CONFIG.minSpeed);
  f.speed += (targetSpeed - f.speed) * Math.min(1, dt * 0.8);
  // Pitch and roll ease toward the keys; banking turns the plane.
  const pitchTarget = (input.pitchUp ? 0.42 : 0) + (input.pitchDown ? -0.38 : 0);
  const rollTarget = (input.rollLeft ? 0.85 : 0) + (input.rollRight ? -0.85 : 0);
  f.pitch += (pitchTarget - f.pitch) * Math.min(1, dt * 3.2);
  f.roll += (rollTarget - f.roll) * Math.min(1, dt * 3.0);
  // Turn rate grows with bank and speed; climb follows pitch.
  f.heading += -Math.sin(f.roll) * (0.28 + f.speed * 0.006) * dt;
  const forward = new THREE.Vector3(-Math.sin(f.heading), 0, -Math.cos(f.heading));
  const climb = Math.sin(f.pitch) * f.speed;
  f.pos.addScaledVector(forward, Math.cos(f.pitch) * f.speed * dt);
  f.pos.y += climb * dt;
  // Gravity nibbles at low speed; a stall warning shows below stallSpeed.
  f.stalled = f.speed < CONFIG.stallSpeed;
  if (f.stalled) f.pos.y -= (CONFIG.stallSpeed - f.speed) * 0.35 * dt;
  // Fuel burns with throttle; empty tanks end the sortie.
  f.fuel -= f.throttle * CONFIG.throttleDrain * dt;
  if (f.fuel <= 0) {
    f.fuel = 0;
    return 'fuel';
  }
  // Terrain and sea collisions.
  const ground = heightAt(f.pos.x, f.pos.z);
  if (f.pos.y < ground + 1.6) return 'terrain';
  if (f.pos.y < CONFIG.seaLevel + 0.8) return 'water';
  // Remember the last safe spot (high and slow is not safe).
  if (f.pos.y > ground + 12) {
    f.lastSafe.copy(f.pos);
    f.lastSafeHeading = f.heading;
  }
  // Stay inside the charted area.
  const lim = CONFIG.worldSize / 2 - 20;
  f.pos.x = THREE.MathUtils.clamp(f.pos.x, -lim, lim);
  f.pos.z = THREE.MathUtils.clamp(f.pos.z, -lim, lim);
  return null;
}

// Gentle landing check: slow, low, level-ish, over the runway strip.
export function checkLanding(state) {
  const r = CONFIG.runway;
  const dx = Math.abs(state.pos.x - r.x);
  const dz = Math.abs(state.pos.z - r.z);
  if (dx > r.width / 2 + 3 || dz > r.length / 2) return false;
  const ground = heightAt(state.pos.x, state.pos.z);
  if (state.pos.y - ground > 3.2) return false;
  if (state.speed > 26) return 'too-fast';
  if (Math.abs(state.roll) > 0.35 || Math.abs(state.pitch) > 0.25) return 'not-level';
  return 'landed';
}

export function applyToMesh(mesh, state, time) {
  mesh.position.copy(state.pos);
  mesh.rotation.set(0, 0, 0);
  mesh.rotateY(state.heading);
  mesh.rotateX(-state.pitch);
  mesh.rotateZ(state.roll);
  mesh.userData.prop.rotation.z += state.throttle * 28 * 0.016 + 2 * 0.016;
  void time;
}
