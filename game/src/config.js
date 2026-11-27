// Skylark Courier — shared tuning constants. One place for every number
// the flight model, the mission and the HUD agree on.
export const CONFIG = {
  worldSize: 1400,          // terrain spans -700..700 on x and z
  seaLevel: 2.0,
  maxSpeed: 62,             // m/s at full throttle
  cruiseSpeed: 34,
  minSpeed: 12,             // below this the wing stalls
  stallSpeed: 15,
  throttleDrain: 0.55,      // fuel % per second at full throttle
  ringFuelBonus: 22,        // fuel % added per ring
  ringScore: 100,
  ringRadius: 9,
  ringCount: 10,
  startFuel: 100,
  startPos: { x: 0, y: 46, z: 330 },
  startHeading: 0,         // heading 0 faces -z, toward ring 1
  runway: { x: 0, z: 300, length: 170, width: 16, heading: Math.PI },
  colours: {
    skyTop: 0x2f6fb2,
    skyBottom: 0xbfe3f2,
    fog: 0xa8c8dd,
    sea: 0x1e6f8e,
    sand: 0xd9c28a,
    grass: 0x5d9b4a,
    rock: 0x8a8d90,
    snow: 0xf2f5f7,
    tree: 0x2f6b2f,
    trunk: 0x6b4a2f,
  },
};

// The mission route: ten rings strung across the archipelago, each one
// reachable from the last in a smooth turn, ending back at the runway.
export const RING_ROUTE = [
  { x: 0, y: 52, z: 180 },
  { x: -120, y: 58, z: 40 },
  { x: -260, y: 66, z: -120 },
  { x: -160, y: 60, z: -300 },
  { x: 40, y: 72, z: -420 },
  { x: 260, y: 64, z: -340 },
  { x: 380, y: 58, z: -160 },
  { x: 300, y: 56, z: 40 },
  { x: 160, y: 50, z: 190 },
  { x: 0, y: 44, z: 300 },
];
