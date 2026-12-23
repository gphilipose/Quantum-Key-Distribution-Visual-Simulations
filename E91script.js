/*
Author: Gina Philipose
File: E91script.js
Last Update: December 1st, 2025 (proper E91 - entanglement + Bell/CHSH test)

E91 differs fundamentally from BB84:
- An entangled pair source sends one photon to Alice and one to Bob simultaneously
- Each independently chooses from THREE measurement angles (not two bases)
- Pairs where both chose the same angle form the sifted key
- Pairs where they chose different angles are used for a CHSH Bell test
- If |S| ≈ 2√2 ≈ 2.828 → no eavesdropping (quantum correlations intact)
- If |S| < 2 → eavesdropping has broken entanglement
*/

const canvas   = document.getElementById("canvas");
const ctx      = canvas.getContext('2d');
const qubits   = document.getElementById('qubits');
const qubitnum = document.getElementById('qubitnum');
const eve      = document.getElementById('eve');
const run      = document.getElementById('run');
const sift     = document.getElementById('sift');
const error    = document.getElementById('error');
const chshVal  = document.getElementById('chsh-val');
const chshBar  = document.getElementById('chsh-bar');
const chshNote = document.getElementById('chsh-note');

const COLORS = {
  bg:      '#14112a',
  blue:    '#5b9cf6',
  red:     '#ff5e6c',
  green:   '#00d4b4',
  amber:   '#f0a500',
  purple:  '#7b6ef6',
  text:    '#9b94cc',
  textDim: '#3e3860',
  grid:    'rgba(130,110,255,0.06)',
};

qubits.oninput = () => { qubitnum.textContent = qubits.value; };

/*
  E91 measurement angles:
  Alice: 0°, 45°, 90°
  Bob:   45°, 90°, 135°

  Shared angles (for key): 45° and 90°
  Different angles (for CHSH test): all other combinations

  For a singlet state |ψ⁻⟩, the correlation is:
    E(a,b) = -cos(a - b)
  Perfect anti-correlation when angles match.
  CHSH value: S = E(0,45) - E(0,135) + E(90,45) + E(90,135)
  Max quantum: S = 2√2 ≈ 2.828
*/

const ALICE_ANGLES = [0, 45, 90];       // degrees
const BOB_ANGLES   = [45, 90, 135];
const EVE_ANGLES   = [0, 45, 90, 135];

function degToRad(d) { return d * Math.PI / 180; }

// Quantum correlation for singlet state: E(a,b) = -cos(a-b)
function quantumCorrelation(a, b) {
  return -Math.cos(degToRad(a - b));
}

// Simulate a single entangled pair measurement.
// Returns {aliceBit, bobBit} for the given angles.
function measureEntangledPair(aliceAngle, bobAngle, evePresent) {
  if (evePresent) {
    // Eve measures Bob's photon at a random angle, which breaks the entanglement,
    // then resends a photon matching her result.
    const eveAngle = EVE_ANGLES[Math.floor(Math.random() * EVE_ANGLES.length)];
    const eveBit   = Math.round(Math.random());
    // Alice's photon is now fixed opposite to Eve's result, along Eve's angle
    const pAliceSame = (1 + quantumCorrelation(aliceAngle, eveAngle)) / 2;
    const aliceBit   = Math.random() < pAliceSame ? eveBit : 1 - eveBit;
    // Bob measures Eve's resent photon: same result if his angle matches hers
    const pBobSame = (1 + Math.cos(degToRad(bobAngle - eveAngle))) / 2;
    const bobBit   = Math.random() < pBobSame ? eveBit : 1 - eveBit;
    return {aliceBit, bobBit};
  }

  // No Eve: use quantum correlation
  // Simulate by: pick Alice's result randomly, then Bob's
  // correlated according to quantum mechanics
  const aliceBit = Math.round(Math.random());
  const corr = quantumCorrelation(aliceAngle, bobAngle);
  // P(same result) = (1 + corr) / 2
  const pSame = (1 + corr) / 2;
  const bobBit = Math.random() < pSame ? aliceBit : 1 - aliceBit;
  return {aliceBit, bobBit};
}

function runE91(n, includeEve) {
  const aliceAngleIdx = Array.from({length: n}, () => Math.floor(Math.random() * 3));
  const bobAngleIdx   = Array.from({length: n}, () => Math.floor(Math.random() * 3));

  const aliceBits = [], bobBits = [];

  for (let i = 0; i < n; i++) {
    const aAngle = ALICE_ANGLES[aliceAngleIdx[i]];
    const bAngle = BOB_ANGLES[bobAngleIdx[i]];
    const {aliceBit, bobBit} = measureEntangledPair(aAngle, bAngle, includeEve);
    aliceBits.push(aliceBit);
    bobBits.push(bobBit);
  }

  return {aliceAngleIdx, bobAngleIdx, aliceBits, bobBits};
}

// Sifted key: pairs where Alice and Bob chose the same angle (45° or 90°)
// Alice 45° = idx 1, Alice 90° = idx 2
// Bob  45°  = idx 0, Bob  90°  = idx 1
// Matching: Alice[1]=45 ↔ Bob[0]=45; Alice[2]=90 ↔ Bob[1]=90
function getSiftedKey(data) {
  const {aliceAngleIdx, bobAngleIdx, aliceBits, bobBits} = data;
  const key = [];
  for (let i = 0; i < aliceAngleIdx.length; i++) {
    const aA = ALICE_ANGLES[aliceAngleIdx[i]];
    const bA = BOB_ANGLES[bobAngleIdx[i]];
    if (aA === bA) {
      // Anti-correlated in singlet state: Bob flips his bit to match Alice
      key.push(aliceBits[i]);
    }
  }
  return key;
}

// Error rate: at matching angles Bob's bit should always be the opposite of Alice's,
// so any pair where the bits are the same is an error
function getErrorRate(data) {
  const {aliceAngleIdx, bobAngleIdx, aliceBits, bobBits} = data;
  let matches = 0, errors = 0;
  for (let i = 0; i < aliceAngleIdx.length; i++) {
    if (ALICE_ANGLES[aliceAngleIdx[i]] === BOB_ANGLES[bobAngleIdx[i]]) {
      matches++;
      if (aliceBits[i] === bobBits[i]) errors++;
    }
  }
  return matches === 0 ? 0 : (errors / matches) * 100;
}

// CHSH S value from measured correlations
// S = E(0,135) - E(0,45) + E(90,135) + E(90,45)
function computeCHSH(data, includeEve) {
  const {aliceAngleIdx, bobAngleIdx, aliceBits, bobBits} = data;
  const n = aliceAngleIdx.length;

  // Accumulate E(a,b) = avg of (+1 if same, -1 if different)
  const counts = {}; // key: "aAngle_bAngle" → {sum, n}

  for (let i = 0; i < n; i++) {
    const aA = ALICE_ANGLES[aliceAngleIdx[i]];
    const bA = BOB_ANGLES[bobAngleIdx[i]];
    const key = `${aA}_${bA}`;
    if (!counts[key]) counts[key] = {sum: 0, n: 0};
    // +1 if same, -1 if different (singlet: anti-correlated at same angle)
    counts[key].sum += (aliceBits[i] === bobBits[i]) ? 1 : -1;
    counts[key].n++;
  }

  function E(a, b) {
    const k = `${a}_${b}`;
    if (!counts[k] || counts[k].n === 0) return quantumCorrelation(a, b);
    return counts[k].sum / counts[k].n;
  }

  // CHSH: S = E(0,45) - E(0,135) + E(90,45) + E(90,135)
  const S = E(0,45) - E(0,135) + E(90,45) + E(90,135);
  return Math.abs(S);
}

// ── Canvas drawing ────────────────────────────────────────────

function drawCanvas(data, includeEve) {
  const {aliceAngleIdx, bobAngleIdx, aliceBits, bobBits} = data;
  const n = aliceAngleIdx.length;

  const dpr = window.devicePixelRatio || 1;
  const W   = canvas.offsetWidth || 1000;
  const H   = 340;

  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  canvas.style.height = H + 'px';
  ctx.scale(dpr, dpr);

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  const LABEL_W = 68, PAD = 20;
  const spacing = (W - LABEL_W - PAD) / (n + 1);
  const RADIUS  = Math.min(9, spacing / 2.5);

  const SOURCE_Y = 170; // center - entangled source
  const ALICE_Y  = 60;
  const BOB_Y    = 280;

  // Source label
  ctx.font = `500 11px 'Space Mono', monospace`;
  ctx.fillStyle = COLORS.purple;
  ctx.fillText('Source', 8, SOURCE_Y + 4);
  ctx.fillStyle = '#a89dff';
  ctx.fillText('Alice', 8, ALICE_Y + 4);
  ctx.fillStyle = '#a89dff';
  ctx.fillText('Bob', 8, BOB_Y + 4);

  // shrink the angle labels to fit between photons, or hide them if they would overlap
  let labelSize = 11;
  ctx.font = `400 ${labelSize}px 'Space Mono', monospace`;
  while (labelSize >= 8 && ctx.measureText('135°').width + 2 > spacing) {
    labelSize--;
    ctx.font = `400 ${labelSize}px 'Space Mono', monospace`;
  }
  if (labelSize < 8) labelSize = 0;

  const angleLabels = ['0°', '45°', '90°'];
  const bobAngleLabels = ['45°', '90°', '135°'];

  for (let i = 0; i < n; i++) {
    const x = LABEL_W + spacing * (i + 1);
    const aA = ALICE_ANGLES[aliceAngleIdx[i]];
    const bA = BOB_ANGLES[bobAngleIdx[i]];
    const sameAngle = aA === bA;
    const alpha = sameAngle ? 1 : 0.25;

    // Entangled pair lines from source
    ctx.globalAlpha = 0.07;
    ctx.strokeStyle = COLORS.purple;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, SOURCE_Y); ctx.lineTo(x, ALICE_Y + RADIUS + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, SOURCE_Y); ctx.lineTo(x, BOB_Y - RADIUS - 2); ctx.stroke();

    // Source dot
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.arc(x, SOURCE_Y, 3, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.purple; ctx.fill();

    // Alice photon
    const aCol = aliceBits[i] === 0 ? COLORS.blue : COLORS.red;
    drawE91Photon(x, ALICE_Y, RADIUS, aCol, alpha, angleLabels[aliceAngleIdx[i]], labelSize);

    // Bob photon
    const bCol = bobBits[i] === 0 ? COLORS.blue : COLORS.red;
    drawE91Photon(x, BOB_Y, RADIUS, bCol, alpha, bobAngleLabels[bobAngleIdx[i]], labelSize);
  }
}

function drawE91Photon(x, y, r, color, alpha, label, labelSize) {
  ctx.globalAlpha = alpha;
  if (alpha > 0.5) { ctx.shadowColor = color; ctx.shadowBlur = 8; }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowBlur = 0;

  if (labelSize) {
    ctx.fillStyle = alpha > 0.5 ? COLORS.text : COLORS.textDim;
    ctx.font = `400 ${labelSize}px 'Space Mono', monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + r + 14);
    ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
}

// ── CHSH indicator update ─────────────────────────────────────

function updateCHSH(S, includeEve) {
  const quantum = 2 * Math.sqrt(2); // ≈ 2.828
  const pct = Math.min(100, (S / quantum) * 100);

  chshVal.textContent = S.toFixed(3);
  chshBar.style.width = pct + '%';

  const safe = S > 2;
  chshBar.style.background = safe ? COLORS.green : COLORS.red;

  if (S > 2.6) {
    chshNote.textContent = `|S| = ${S.toFixed(3)} - strong Bell violation (≤ 2√2 ≈ 2.828). Entanglement is intact, no eavesdropping detected.`;
    chshNote.style.color = COLORS.green;
  } else if (S > 2) {
    chshNote.textContent = `|S| = ${S.toFixed(3)} - Bell inequality violated (> 2), but weaker than expected. Small sample size causes variance.`;
    chshNote.style.color = COLORS.amber;
  } else {
    chshNote.textContent = `|S| = ${S.toFixed(3)} - Bell inequality NOT violated (≤ 2). Entanglement has been broken - Eve is almost certainly present.`;
    chshNote.style.color = COLORS.red;
  }
}

// ── Main run ──────────────────────────────────────────────────

run.onclick = () => {
  const n          = parseInt(qubits.value);
  const includeEve = eve.checked;
  const data       = runE91(n, includeEve);

  drawCanvas(data, includeEve);

  const key   = getSiftedKey(data);
  const S     = computeCHSH(data, includeEve);
  const errorRate = getErrorRate(data);

  sift.textContent  = key.length ? key.join('') : '(no matched angles)';
  error.textContent = `${errorRate.toFixed(1)}%`;
  updateCHSH(S, includeEve);
};

window.addEventListener('load',   () => run.click());
window.addEventListener('resize', () => run.click());
