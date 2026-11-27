// Skylark Courier — hud.js: the instruments. A DOM overlay kept in sync
// with the flight state every frame: altitude, speed, heading compass,
// throttle, fuel, score, ring counter, timer, objective arrow and messages.
const $ = (id) => document.getElementById(id);

export function buildHud() {
  return {
    alt: $('hud-alt'), spd: $('hud-spd'), hdg: $('hud-hdg'),
    thr: $('hud-thr'), fuelBar: $('hud-fuel-bar'), fuelText: $('hud-fuel'),
    score: $('hud-score'), rings: $('hud-rings'), timer: $('hud-timer'),
    objective: $('hud-objective'), arrow: $('hud-arrow'), dist: $('hud-dist'),
    msg: $('hud-msg'), stall: $('hud-stall'), banner: $('hud-banner'),
    results: $('hud-results'),
  };
}

function compassLetter(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export function updateHud(hud, s) {
  // s: {alt, speed, headingDeg, throttle, fuel, score, ring, ringTotal,
  // time, objective, arrowDeg, dist, stall, message}
  hud.alt.textContent = `${Math.round(s.alt)} m`;
  hud.spd.textContent = `${Math.round(s.speed * 3.6)} km/h`;
  hud.hdg.textContent = `${String(Math.round(s.headingDeg)).padStart(3, '0')}° ${compassLetter(s.headingDeg)}`;
  hud.thr.textContent = `${Math.round(s.throttle * 100)}%`;
  hud.fuelBar.style.width = `${Math.max(0, s.fuel)}%`;
  hud.fuelBar.className = s.fuel < 25 ? 'fuel-fill low' : 'fuel-fill';
  hud.fuelText.textContent = `FUEL ${Math.round(s.fuel)}%`;
  hud.score.textContent = String(s.score);
  hud.rings.textContent = `${s.ring}/${s.ringTotal}`;
  const t = Math.floor(s.time);
  hud.timer.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  hud.objective.textContent = s.objective;
  hud.arrow.style.transform = `rotate(${s.arrowDeg}deg)`;
  hud.dist.textContent = s.dist > 1000 ? `${(s.dist / 1000).toFixed(1)} km` : `${Math.round(s.dist)} m`;
  hud.stall.style.display = s.stall ? 'block' : 'none';
  if (s.message !== undefined) hud.msg.textContent = s.message;
}

export function showBanner(hud, text, sub) {
  hud.banner.innerHTML = `<div class="banner-title">${text}</div><div class="banner-sub">${sub || ''}</div>`;
  hud.banner.style.display = 'block';
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => { hud.banner.style.display = 'none'; }, 2600);
}

export function showResults(hud, rows) {
  hud.results.innerHTML = `
    <div class="results-card">
      <h2>SORTIE COMPLETE</h2>
      <p class="results-sub">Skylark Courier — mail delivered, wheels down.</p>
      ${rows.map(([k, v]) => `<div class="results-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      <p class="results-hint">Press R to fly again</p>
    </div>`;
  hud.results.style.display = 'flex';
}

export function hideResults(hud) {
  hud.results.style.display = 'none';
  hud.results.innerHTML = '';
}
