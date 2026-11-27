// Skylark Courier — shots.js: deterministic staged states for the four
// screenshots. ?shot=cover|cockpit|runway|islands parks the plane and the
// camera in a fixed pose and freezes the mission clock, so a headless
// render shows the real game at its best. The game itself is unchanged.
import * as THREE from 'three';
import { CONFIG } from './config.js';

const SHOTS = {
  cover: {
    pos: [-30, 58, 250], heading: 0.35, pitch: -0.04, roll: -0.12,
    speed: 40, throttle: 0.7, fuel: 82, next: 1, score: 100, time: 42,
    camera: 'chase', message: 'Ring 2 of 10 — thread the gold ring',
  },
  cockpit: {
    pos: [-40, 62, 140], heading: 0.65, pitch: -0.02, roll: 0.08,
    speed: 44, throttle: 0.75, fuel: 78, next: 2, score: 200, time: 96,
    camera: 'cockpit', message: 'Ring 3 of 10 — keep her level',
  },
  runway: {
    pos: [6, 26, 430], heading: 0, pitch: -0.12, roll: 0.02,
    speed: 24, throttle: 0.35, fuel: 64, next: 10, score: 1000, time: 512,
    camera: 'chase', message: 'Final approach — runway ahead, gear down',
  },
  islands: {
    pos: [180, 34, -60], heading: -2.26, pitch: -0.02, roll: -0.28,
    speed: 48, throttle: 0.8, fuel: 71, next: 6, score: 500, time: 287,
    camera: 'chase', message: 'Low pass over the islands — Ring 7 ahead',
  },
};

export function shotFromUrl() {
  const q = new URLSearchParams(window.location.search).get('shot');
  return q && SHOTS[q] ? q : null;
}

// Apply a staged pose to the live flight state and mission. Returns the
// camera mode the shot wants, or null when no shot was requested.
export function applyShot(name, flight, mission) {
  const s = SHOTS[name];
  if (!s) return null;
  flight.pos.set(s.pos[0], s.pos[1], s.pos[2]);
  flight.heading = s.heading;
  flight.pitch = s.pitch;
  flight.roll = s.roll;
  flight.speed = s.speed;
  flight.throttle = s.throttle;
  flight.fuel = s.fuel;
  flight.lastSafe.copy(flight.pos);
  flight.lastSafeHeading = s.heading;
  mission.next = s.next;
  mission.score = s.score;
  for (let i = 0; i < mission.rings.length; i++) {
    const u = mission.rings[i].userData;
    u.passed = i < s.next;
    if (u.passed) {
      u.torus.material.color.setHex(0x37d67a);
      u.disc.material.color.setHex(0x37d67a);
      u.disc.material.opacity = 0.35;
    }
  }
  return { camera: s.camera, time: s.time, message: s.message };
}

export function shotList() {
  return Object.keys(SHOTS);
}

export { THREE, CONFIG };
