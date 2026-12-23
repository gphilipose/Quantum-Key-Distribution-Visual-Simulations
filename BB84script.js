/*
Author: Gina Philipose
File: BB84script.js
Last Update: December 1st, 2025 (step-by-step, noise floor, high-count grid)
*/

const canvas   = document.getElementById("canvas");
const ctx      = canvas.getContext('2d');
const qubits   = document.getElementById('qubits');
const qubitnum = document.getElementById('qubitnum');
const eve      = document.getElementById('eve');
const noise    = document.getElementById('noise');
const run      = document.getElementById('run');
const sift     = document.getElementById('sift');
const error    = document.getElementById('error');
const modeFull = document.getElementById('mode-full');
const modeStep = document.getElementById('mode-step');
const stepNav  = document.getElementById('step-nav');
const stepExpl = document.getElementById('step-explain');
const stepTitle= document.getElementById('step-title');
const stepDesc = document.getElementById('step-desc');
const stepDots = document.getElementById('step-dots');
const btnPrev  = document.getElementById('btn-prev');
const btnNext  = document.getElementById('btn-next');
const noiseNote= document.getElementById('noise-note');

const COLORS = {
  bg:      '#14112a',
  blue:    '#5b9cf6',
  red:     '#ff5e6c',
  green:   '#00d4b4',
  amber:   '#f0a500',
  text:    '#9b94cc',
  textDim: '#3e3860',
  purple:  '#7b6ef6',
  grid:    'rgba(130,110,255,0.06)',
};

// Baseline noise even without Eve (~3%), used when "Channel noise" is checked
const NOISE_RATE = 0.03;

// Step definitions
const STEPS = [
  {
    label: 'Alice generates random bits',
    desc: '<strong>Alice</strong> uses a quantum random number generator to produce a string of random bits (0 or 1). These are the proto-key bits she wants to secretly share with Bob.',
    show: 'alice-bits',
  },
  {
    label: 'Alice chooses random bases',
    desc: 'For each bit, Alice randomly picks a <strong>measurement basis</strong>: rectilinear (+) or diagonal (×). She encodes each bit as a photon polarization in that basis and sends the photons to Bob over the quantum channel.',
    show: 'alice-bases',
  },
  {
    label: 'Bob measures',
    desc: '<strong>Bob</strong> receives the photons and measures each one in his own randomly chosen basis. When his basis matches Alice\'s original basis, he gets the correct bit. When it does not match, quantum mechanics gives him a completely random 50/50 result.',
    show: 'bob',
  },
  {
    label: 'Basis reconciliation',
    desc: 'Alice and Bob <strong>announce their bases over a public classical channel</strong> - not the bits themselves. They keep only positions where bases matched (shown bright). These form the <strong>sifted key</strong>. Mismatched positions (faded) are discarded - Bob\'s result there was random and useless.',
    show: 'sift',
  },
  {
    label: 'Error rate check',
    desc: 'Alice and Bob sacrifice a sample of sifted bits, comparing them openly to measure the <strong>Quantum Bit Error Rate (QBER)</strong>. Without Eve, real channels still show ~1–5% noise. If the QBER exceeds ~11%, Eve\'s disturbance is statistically certain and they <strong>abort the key entirely</strong>. Below that threshold, the remaining bits are safe to use.',
    show: 'error',
  },
  {
    label: 'What if Eve was listening?',
    desc: 'When Eve is enabled above, this is what her interception looks like. <strong>Eve</strong> intercepts each photon mid-channel and measures it in a randomly chosen basis. She guesses wrong ~50% of the time - and each wrong guess <strong>irreversibly collapses the photon\'s quantum state</strong>, forcing her to re-emit a disturbed photon toward Bob. This introduces errors in the sifted key that Alice and Bob can detect. Toggle <em>Include Eve</em> above and re-run to see the error rate spike.',
    show: 'eve-explain',
  },
];

let stepMode = false;
let currentStep = 0;
let simData = null; // holds last run's data

qubits.oninput = () => { qubitnum.textContent = qubits.value; };

modeFull.onclick = () => {
  stepMode = false;
  modeFull.classList.add('active');
  modeStep.classList.remove('active');
  stepNav.classList.remove('visible');
  stepExpl.classList.remove('visible');
};

modeStep.onclick = () => {
  stepMode = true;
  modeStep.classList.add('active');
  modeFull.classList.remove('active');
  stepNav.classList.add('visible');
  stepExpl.classList.add('visible');
};

function randomBits(n) {
  return Array.from({length: n}, () => Math.round(Math.random()));
}

function measure(bit, fromBase, toBase) {
  return fromBase === toBase ? bit : Math.round(Math.random());
}

function applyNoise(bit) {
  return Math.random() < NOISE_RATE ? bit ^ 1 : bit;
}

// Sending Alice's photons to Bob, with Eve intercepting and resending if she is present
function transmit(aliceBits, aliceBases, bobBases, includeEve, includeNoise) {
  const n = aliceBits.length;
  const eveBases = includeEve ? randomBits(n) : null;
  const eveBits  = includeEve ? [] : null;
  const bobResults = [];

  for (let i = 0; i < n; i++) {
    let bit  = aliceBits[i];
    let base = aliceBases[i];
    if (includeEve) {
      // Eve measures, then resends what she saw in her own basis
      bit  = measure(bit, base, eveBases[i]);
      base = eveBases[i];
      eveBits.push(bit);
    }
    const bobBit = measure(bit, base, bobBases[i]);
    // Apply baseline noise to simulate real channel imperfections
    bobResults.push(includeNoise ? applyNoise(bobBit) : bobBit);
  }
  return {eveBases, eveBits, bobResults};
}

function runBB84(n, includeEve, includeNoise) {
  const aliceBits  = randomBits(n);
  const aliceBases = randomBits(n);
  const bobBases   = randomBits(n);
  // includeEve and includeNoise are saved so the run keeps the settings it started with
  return {aliceBits, aliceBases, bobBases, includeEve, includeNoise,
    ...transmit(aliceBits, aliceBases, bobBases, includeEve, includeNoise)};
}

function getSiftedKey(aliceBits, aliceBases, bobResults, bobBases) {
  return aliceBits.reduce((acc, _, i) => {
    if (aliceBases[i] === bobBases[i]) acc.push(bobResults[i]);
    return acc;
  }, []);
}

function getErrorRate(aliceBits, aliceBases, bobResults, bobBases) {
  let matches = 0, errors = 0;
  for (let i = 0; i < aliceBits.length; i++) {
    if (aliceBases[i] === bobBases[i]) {
      matches++;
      if (aliceBits[i] !== bobResults[i]) errors++;
    }
  }
  return matches === 0 ? 0 : (errors / matches) * 100;
}

// ── Canvas drawing ────────────────────────────────────────────

const DISPLAY_THRESHOLD = 60; // switch to grid view above this

function drawCanvas(data, step = 'all') {
  const {aliceBits, aliceBases, eveBases, bobResults, bobBases, includeEve} = data;
  const n = aliceBits.length;

  const dpr = window.devicePixelRatio || 1;
  const W   = canvas.offsetWidth || 1000;

  if (n > DISPLAY_THRESHOLD) {
    drawGrid(data, W, dpr, step);
  } else {
    drawPhotons(data, W, dpr, step);
  }
}

function drawPhotons(data, W, dpr, step) {
  const {aliceBits, aliceBases, eveBases, eveBits, bobResults, bobBases, includeEve} = data;
  const n = aliceBits.length;
  const showEve = includeEve && (step === 'eve' || step === 'bob' || step === 'sift' || step === 'error' || step === 'all');
  const rows = showEve ? 3 : 2;
  const H = rows === 3 ? 440 : 310;

  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  canvas.style.height = H + 'px';
  ctx.scale(dpr, dpr);

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);

  // grid lines
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  const LABEL_W = 58, PAD = 20;
  const spacing = (W - LABEL_W - PAD) / (n + 1);
  const RADIUS  = Math.min(10, spacing / 2.5);

  const rowY      = showEve ? [70, 200, 340] : [90, 240];
  const rowLabels = showEve ? ['Alice', 'Eve', 'Bob'] : ['Alice', 'Bob'];
  const lblColors = ['#a89dff', '#00d4b4', '#a89dff'];

  // Show Alice always; others depend on step
  const showAliceBases = step !== 'alice-bits';
  const showBob        = ['bob','sift','error','all'].includes(step);
  const showSiftFade   = ['sift','error','all'].includes(step);

  ctx.font = `500 12px 'Space Mono', monospace`;
  rowLabels.forEach((lbl, ri) => {
    ctx.fillStyle = lblColors[ri];
    ctx.globalAlpha = 1;
    ctx.fillText(lbl, 8, rowY[ri] + 4);
  });

  const bases = ['+', '×'];

  for (let i = 0; i < n; i++) {
    const x     = LABEL_W + spacing * (i + 1);
    const match = aliceBases[i] === bobBases[i];
    const alpha = showSiftFade ? (match ? 1 : 0.2) : 1;

    // Alice photon
    const aCol = aliceBits[i] === 0 ? COLORS.blue : COLORS.red;
    drawPhoton(x, rowY[0], RADIUS, aCol, alpha,
      showAliceBases ? bases[aliceBases[i]] : null);

    // Eve photon
    if (showEve && eveBases) {
      const eCol = eveBits[i] === 0 ? COLORS.green : COLORS.amber;
      drawPhoton(x, rowY[1], RADIUS, eCol, alpha, bases[eveBases[i]]);
    }

    // Bob photon
    if (showBob) {
      const bCol = bobResults[i] === 0 ? COLORS.blue : COLORS.red;
      drawPhoton(x, rowY[rowY.length - 1], RADIUS, bCol, alpha, bases[bobBases[i]]);

      // connection line on matched
      if (match && showSiftFade) {
        ctx.globalAlpha = 0.06;
        ctx.strokeStyle = aCol;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, rowY[0] + RADIUS + 2);
        ctx.lineTo(x, rowY[rowY.length - 1] - RADIUS - 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }
}

function drawPhoton(x, y, r, color, alpha, baseChar) {
  ctx.globalAlpha = alpha;
  if (alpha > 0.5) { ctx.shadowColor = color; ctx.shadowBlur = 10; }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowBlur = 0;

  if (baseChar) {
    ctx.fillStyle = alpha > 0.5 ? COLORS.text : COLORS.textDim;
    ctx.font = `400 16px 'Space Mono', monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(baseChar, x, y + r + 18);
    ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
}

// Grid view for high photon counts
function drawGrid(data, W, dpr, step) {
  const {aliceBits, aliceBases, eveBases, eveBits, bobResults, bobBases, includeEve} = data;
  const n = aliceBits.length;
  const showEve = includeEve && ['eve','bob','sift','error','all'].includes(step);
  const rows = showEve ? 3 : 2;

  const CELL = 10, GAP = 2, COLS = Math.floor((W - 80) / (CELL + GAP));
  const gridRows = Math.ceil(n / COLS);
  const rowH = (gridRows * (CELL + GAP)) + 36;
  const H = rows * rowH + 40;

  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  canvas.style.height = H + 'px';
  ctx.scale(dpr, dpr);

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);

  const showBob      = ['bob','sift','error','all'].includes(step);
  const showSiftFade = ['sift','error','all'].includes(step);

  function drawRow(label, color, bits, bases_arr, offsetY) {
    ctx.font = `500 11px 'Space Mono', monospace`;
    ctx.fillStyle = color;
    ctx.fillText(label, 8, offsetY + 12);
    for (let i = 0; i < n; i++) {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const x = 72 + col * (CELL + GAP);
      const y = offsetY + row * (CELL + GAP);
      const match = aliceBases[i] === bobBases[i];
      const alpha = showSiftFade ? (match ? 1 : 0.2) : 1;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = bits[i] === 0 ? COLORS.blue : COLORS.red;
      ctx.fillRect(x, y, CELL, CELL);
    }
    ctx.globalAlpha = 1;
  }

  drawRow('Alice', '#a89dff', aliceBits, aliceBases, 20);
  if (showEve && eveBases) {
    drawRow('Eve', '#00d4b4', eveBits, eveBases, 20 + rowH);
    if (showBob) drawRow('Bob', '#a89dff', bobResults, bobBases, 20 + rowH * 2);
  } else {
    if (showBob) drawRow('Bob', '#a89dff', bobResults, bobBases, 20 + rowH);
  }
}

// ── Step-by-step logic ────────────────────────────────────────

function buildStepDots(numSteps) {
  stepDots.innerHTML = '';
  for (let i = 0; i < numSteps; i++) {
    const d = document.createElement('div');
    d.className = 'step-dot';
    d.onclick = () => goToStep(i);
    stepDots.appendChild(d);
  }
}

function updateDots(step, total) {
  const dots = stepDots.querySelectorAll('.step-dot');
  dots.forEach((d, i) => {
    d.className = 'step-dot' + (i < step ? ' done' : i === step ? ' current' : '');
  });
}

function goToStep(i) {
  currentStep = i;
  renderStep();
}

function getStepsForMode(includeEve) {
  // All steps always shown; last step adjusts desc based on whether Eve is active
  return STEPS.map((s, i) => {
    let step = {...s, title: `Step ${i + 1} - ${s.label}`};
    // Personalise the Eve explanation step based on current run
    if (s.show === 'eve-explain' && includeEve) {
      step.title = `Step ${i + 1} - Eve was listening`;
      step.desc = '<strong>Eve</strong> was active this run. Her interception is shown above - a middle row of photons measured in her own random bases. Because she guessed wrong ~50% of the time, she re-emitted disturbed photons toward Bob, raising the error rate above the baseline channel noise. If the QBER exceeded ~11%, Alice and Bob would abort and discard this key entirely.';
    }
    return step;
  });
}

function renderStep() {
  // Always use the includeEve value that was locked in when Run was clicked
  const includeEve = simData.includeEve;
  const steps = getStepsForMode(includeEve);
  const s = steps[currentStep];

  stepTitle.textContent = s.title;
  stepDesc.innerHTML    = s.desc;
  updateDots(currentStep, steps.length);

  btnPrev.disabled = currentStep === 0;
  btnNext.textContent = currentStep === steps.length - 1 ? 'Restart' : 'Next →';
  btnNext.classList.toggle('primary', true);

  const showMap = {
    'alice-bits':  'alice-bits',
    'alice-bases': 'alice-bases',
    'eve':         'eve',
    'bob':         'bob',
    'sift':        'sift',
    'error':       'error',
    'eve-explain': 'all',  // show full canvas including Eve row (if present)
  };

  // For eve-explain step: always show Eve row. If Eve wasn't in this run, resend the same
  // photons with her listening (saved so it stays the same when going back and forth).
  let drawData = simData;
  if (s.show === 'eve-explain' && !includeEve) {
    if (!simData.withEve) {
      simData.withEve = transmit(simData.aliceBits, simData.aliceBases, simData.bobBases, true, simData.includeNoise);
    }
    drawData = {...simData, ...simData.withEve, includeEve: true};
  }
  drawCanvas(drawData, showMap[s.show] || 'all');

  const showResults = s.show === 'error';
  if (showResults) {
    const sifted    = getSiftedKey(simData.aliceBits, simData.aliceBases, simData.bobResults, simData.bobBases);
    const errorRate = getErrorRate(simData.aliceBits, simData.aliceBases, simData.bobResults, simData.bobBases);
    sift.textContent  = sifted.length ? sifted.join('') : '(no matching bases)';
    error.textContent = `${errorRate.toFixed(1)}%`;
    updateNoiseNote(errorRate, includeEve, simData.includeNoise);
  } else {
    sift.textContent  = '-';
    error.textContent = '-';
    noiseNote.classList.remove('visible');
  }
}

btnNext.onclick = () => {
  const includeEve = simData.includeEve;
  const steps = getStepsForMode(includeEve);
  if (currentStep < steps.length - 1) {
    currentStep++;
    renderStep();
  } else {
    // restart - re-run with same Eve and noise settings that were locked in
    currentStep = 0;
    simData = runBB84(parseInt(qubits.value), includeEve, simData.includeNoise);
    buildStepDots(steps.length);
    renderStep();
  }
};

btnPrev.onclick = () => {
  if (currentStep > 0) { currentStep--; renderStep(); }
};

function updateNoiseNote(errorRate, includeEve, includeNoise) {
  const threshold = 11;
  let msg = '';
  if (errorRate > threshold && !includeEve) {
    msg = `⚠ Error rate ${errorRate.toFixed(1)}% exceeds the ~11% abort threshold, but Eve was not present - this is channel noise in a small sample. Alice and Bob could not tell the difference and would discard this key. Try more photons.`;
  } else if (errorRate > threshold) {
    msg = `⚠ Error rate ${errorRate.toFixed(1)}% exceeds the ~11% abort threshold - Eve's presence is statistically detectable. Alice and Bob would discard this key.`;
  } else if (includeEve) {
    msg = `Error rate ${errorRate.toFixed(1)}% - Eve was present but got lucky with basis choices this run. Repeat with more photons to see the rate rise.`;
  } else if (!includeNoise) {
    msg = `Error rate ${errorRate.toFixed(1)}% - perfect channel (no noise, no Eve). Every bit with matching bases agrees.`;
  } else {
    msg = `Error rate ${errorRate.toFixed(1)}% - baseline channel noise only (no Eve). Real channels typically show 1–5% QBER even without eavesdropping.`;
  }
  noiseNote.textContent = msg;
  noiseNote.classList.add('visible');
}

// ── Main run ──────────────────────────────────────────────────

run.onclick = () => {
  const n          = parseInt(qubits.value);
  const includeEve = eve.checked;
  simData = runBB84(n, includeEve, noise.checked);

  if (stepMode) {
    currentStep = 0;
    const steps = getStepsForMode(includeEve);
    buildStepDots(steps.length);
    renderStep();
  } else {
    drawCanvas({...simData, includeEve}, 'all');
    const sifted    = getSiftedKey(simData.aliceBits, simData.aliceBases, simData.bobResults, simData.bobBases);
    const errorRate = getErrorRate(simData.aliceBits, simData.aliceBases, simData.bobResults, simData.bobBases);
    sift.textContent  = sifted.length ? sifted.join('') : '(no matching bases)';
    error.textContent = `${errorRate.toFixed(1)}%`;
    updateNoiseNote(errorRate, includeEve, simData.includeNoise);
  }
};

window.addEventListener('load',   () => run.click());
window.addEventListener('resize', () => { if (simData) drawCanvas({...simData, includeEve: eve.checked}, 'all'); });