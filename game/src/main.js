// Skylark Courier — main.js: boot and the game loop. Chase and cockpit
// cameras, keyboard + mouse-drag input, crash/respawn, the landing, the
// timer, and the glue between flight model, rings, world and HUD.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { buildWorld, heightAt, clouds } from './world.js';
import { buildPlaneMesh, createFlightState, stepFlight, checkLanding, applyToMesh } from './plane.js';
import { buildRings, createMission, updateRings, bearingToNext } from './rings.js';
import { buildHud, updateHud, showBanner, showResults, hideResults } from './hud.js';
import { ensureAudio, setEngine, playRing, playCrash, playLand, playStallWarn } from './audio.js';
import { shotFromUrl, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.colours.skyBottom);
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 4000);

buildWorld(scene);
const planeMesh = buildPlaneMesh();
scene.add(planeMesh);
const mission = createMission();
const ringSet = buildRings(scene);
mission.rings = ringSet.rings;

const flight = createFlightState();
const hud = buildHud();

// ---- Input: keyboard + mouse drag to look around -------------------------
const keys = {};
const input = { pitchUp: false, pitchDown: false, rollLeft: false, rollRight: false, throttleUp: false, throttleDown: false };
let lookYaw = 0, lookPitch = 0, dragging = false;
let cameraMode = 'chase';
let started = false, finished = false, crashed = false;
let elapsed = 0, shake = 0, stallWarnAt = 0;

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyC') cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
  if (e.code === 'KeyR' && (finished || crashed)) resetSortie();
  if (e.code === 'Enter' && !started) startSortie();
  ensureAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('mousedown', () => { dragging = true; });
window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  lookYaw -= e.movementX * 0.003;
  lookPitch = THREE.MathUtils.clamp(lookPitch - e.movementY * 0.003, -0.5, 0.5);
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function readInput() {
  input.pitchUp = keys.ArrowDown || keys.KeyS;
  input.pitchDown = keys.ArrowUp || keys.KeyW;
  input.rollLeft = keys.ArrowLeft || keys.KeyA;
  input.rollRight = keys.ArrowRight || keys.KeyD;
  input.throttleUp = keys.ShiftLeft || keys.ShiftRight || keys.KeyE;
  input.throttleDown = keys.ControlLeft || keys.ControlRight || keys.KeyQ;
}

function startSortie() {
  started = true;
  document.getElementById('title').style.display = 'none';
  showBanner(hud, 'MAIL RUN — 10 RINGS', 'Fly the gold rings, then land on the runway');
}

function resetSortie() {
  const fresh = createFlightState();
  Object.assign(flight, fresh);
  mission.next = 0;
  mission.score = 0;
  elapsed = 0; finished = false; crashed = false; shake = 0;
  for (const r of mission.rings) {
    const u = r.userData;
    u.passed = false;
    u.torus.material.color.setHex(u.index === 0 ? 0xffd23f : 0x3fa7ff);
    u.disc.material.color.setHex(u.index === 0 ? 0xffd23f : 0x3fa7ff);
    u.disc.material.opacity = 0.14;
  }
  hideResults(hud);
  showBanner(hud, 'MAIL RUN — 10 RINGS', 'Fly the gold rings, then land on the runway');
}

function crash(reason) {
  crashed = true;
  shake = 1;
  playCrash();
  const why = reason === 'fuel' ? 'Out of fuel!' : reason === 'water' ? 'Ditched in the sea!' : 'Crashed into terrain!';
  showBanner(hud, why, 'Respawning at the last ring — press R to restart the sortie');
  setTimeout(() => {
    if (!finished) {
      flight.pos.copy(flight.lastSafe);
      flight.pos.y += 6;
      flight.heading = flight.lastSafeHeading;
      flight.pitch = 0; flight.roll = 0;
      flight.speed = CONFIG.cruiseSpeed;
      flight.fuel = Math.max(flight.fuel, 45);
      crashed = false;
      showBanner(hud, 'BACK IN THE AIR', 'Mind the fuel gauge — rings top you up');
    }
  }, 1800);
}

function land() {
  finished = true;
  flight.landed = true;
  playLand();
  const landingBonus = Math.max(0, 600 - Math.floor(elapsed));
  const total = mission.score + landingBonus;
  const mins = Math.floor(elapsed / 60), secs = Math.floor(elapsed % 60);
  showResults(hud, [
    ['Rings flown', `${mission.rings.length} / ${mission.rings.length}`],
    ['Ring score', String(mission.score)],
    ['Time', `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`],
    ['Landing bonus', `+${landingBonus}`],
    ['TOTAL SCORE', String(total)],
  ]);
}

// ---- Screenshot staging ---------------------------------------------------
const shotName = shotFromUrl();
let frozen = false;
if (shotName) {
  started = true;
  document.getElementById('title').style.display = 'none';
  const staged = applyShot(shotName, flight, mission);
  cameraMode = staged.camera;
  elapsed = staged.time;
  frozen = true;
  updateHud(hud, hudSnapshot(staged.message));
}

// ---- Camera ----------------------------------------------------------------
const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();
function updateCamera(dt) {
  const forward = new THREE.Vector3(-Math.sin(flight.heading), 0, -Math.cos(flight.heading));
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(forward, up).normalize();
  if (cameraMode === 'cockpit') {
    // Eye just ahead of the canopy: the nose and prop sit at the bottom
    // of the frame, so the view reads as a cockpit, not a bare camera.
    const eye = flight.pos.clone().addScaledVector(forward, 2.0).addScaledVector(up, 1.35);
    const look = eye.clone().addScaledVector(forward, 40);
    look.y += Math.sin(flight.pitch) * -30 + lookPitch * 12;
    look.addScaledVector(right, lookYaw * 8);
    camera.position.lerp(eye, Math.min(1, dt * 14));
    camTarget.lerp(look, Math.min(1, dt * 14));
    camera.lookAt(camTarget);
  } else {
    const back = flight.pos.clone().addScaledVector(forward, -13).addScaledVector(up, 4.2);
    back.addScaledVector(right, lookYaw * 6);
    back.y += lookPitch * 4;
    camera.position.lerp(back, Math.min(1, dt * 5));
    const look = flight.pos.clone().addScaledVector(forward, 22);
    look.y += 1;
    camTarget.lerp(look, Math.min(1, dt * 8));
    camera.lookAt(camTarget);
  }
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake * 1.4;
    camera.position.y += (Math.random() - 0.5) * shake * 1.4;
    shake = Math.max(0, shake - dt * 0.7);
  }
}

function hudSnapshot(message) {
  const ground = heightAt(flight.pos.x, flight.pos.z);
  const b = bearingToNext(mission, flight.pos, flight.heading);
  const headingDeg = ((THREE.MathUtils.radToDeg(-flight.heading) % 360) + 360) % 360;
  return {
    alt: Math.max(0, flight.pos.y - ground),
    speed: flight.speed,
    headingDeg,
    throttle: flight.throttle,
    fuel: flight.fuel,
    score: mission.score,
    ring: Math.min(mission.next + 1, mission.rings.length),
    ringTotal: mission.rings.length,
    time: elapsed,
    objective: mission.next < mission.rings.length
      ? `Ring ${mission.next + 1} of ${mission.rings.length}`
      : 'Land on the runway',
    arrowDeg: THREE.MathUtils.radToDeg(b.rel),
    dist: b.dist,
    stall: flight.stalled,
    message,
  };
}

// ---- Main loop ---------------------------------------------------------------
const clock = new THREE.Clock();
let lastStallBeep = 0;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  for (const c of clouds) {
    c.position.x += c.userData.drift * dt;
    if (c.position.x > 750) c.position.x = -750;
  }
  if (started && !finished && !frozen) {
    elapsed += dt;
    readInput();
    const event = stepFlight(flight, input, dt);
    if (event === 'fuel' || event === 'terrain' || event === 'water') {
      crash(event);
    } else if (!crashed) {
      const ringEvent = updateRings(mission, flight.pos, time);
      if (ringEvent) {
        flight.fuel = Math.min(100, flight.fuel + CONFIG.ringFuelBonus);
        playRing();
        if (ringEvent.done) {
          showBanner(hud, 'ALL RINGS FLOWN', 'Bring her home — land on the runway');
        } else {
          showBanner(hud, `RING ${ringEvent.ring} — +${CONFIG.ringScore}`, `Fuel +${CONFIG.ringFuelBonus}% · Ring ${ringEvent.ring + 1} ahead`);
        }
      }
      const landing = checkLanding(flight);
      if (landing === 'landed') land();
      else if (landing === 'too-fast') updateHud(hud, hudSnapshot('Too fast to land — ease off the throttle'));
      else if (landing === 'not-level') updateHud(hud, hudSnapshot('Level the wings to land'));
    }
    if (flight.stalled && time - lastStallBeep > 1.2) {
      lastStallBeep = time;
      playStallWarn();
    }
    setEngine(flight.throttle, flight.speed);
  } else if (frozen) {
    updateRings(mission, flight.pos, time);
  }
  applyToMesh(planeMesh, flight, time);
  updateCamera(dt);
  if (!frozen) updateHud(hud, hudSnapshot());
  renderer.render(scene, camera);
}
animate();
