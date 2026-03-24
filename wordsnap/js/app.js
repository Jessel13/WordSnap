/* ============================================================
   WordSnap — app.js
   Kindle-style word lookup for physical books
   ============================================================ */

'use strict';

// ── State ──────────────────────────────────────────────────
let stream      = null;   // MediaStream from camera
let ocrData     = null;   // Tesseract result data
let imgNaturalW = 0;
let imgNaturalH = 0;
let imgDisplayW = 0;
let imgDisplayH = 0;
let imgOffsetX  = 0;
let imgOffsetY  = 0;

// ── Screen Management ──────────────────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ── Camera ─────────────────────────────────────────────────
async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width:  { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    });
    document.getElementById('video').srcObject = stream;
    showScreen('camera-screen');
  } catch (e) {
    alert('Camera access is needed to scan your book page. Please allow camera access and try again.');
  }
}

function stopCamera() {
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  showScreen('home-screen');
}

// ── Capture ────────────────────────────────────────────────
function capturePhoto() {
  const video  = document.getElementById('video');
  const canvas = document.getElementById('capture-canvas');
  canvas.width  = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  const dataURL = canvas.toDataURL('image/jpeg', 0.92);

  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }

  const img = document.getElementById('captured-photo');
  img.src = dataURL;
  img.onload = () => {
    imgNaturalW = img.naturalWidth;
    imgNaturalH = img.naturalHeight;
    showScreen('review-screen');
    setTimeout(computeImgLayout, 100);
    runOCR(dataURL);
  };
}

// ── Layout Helpers ─────────────────────────────────────────
function computeImgLayout() {
  const img       = document.getElementById('captured-photo');
  const container = document.getElementById('photo-container');
  const cw = container.clientWidth;
  const ch = container.clientHeight;
  const ratio = imgNaturalW / imgNaturalH;
  let dw, dh;
  if (cw / ch < ratio) { dw = cw; dh = cw / ratio; }
  else                  { dh = ch; dw = ch * ratio; }
  imgDisplayW = dw;
  imgDisplayH = dh;
  imgOffsetX  = (cw - dw) / 2;
  imgOffsetY  = (ch - dh) / 2;
}

function retake() {
  ocrData = null;
  document.getElementById('word-overlay').innerHTML = '';
  document.getElementById('word-overlay').classList.remove('ready');
  document.getElementById('ocr-bar').style.width = '0%';
  document.getElementById('ocr-pct').textContent  = '0%';
  document.getElementById('status-dot').classList.remove('ready');
  document.getElementById('status-text').textContent = 'Reading text...';
  hideDefCard();
  showScreen('home-screen');
}

// ── OCR ────────────────────────────────────────────────────
async function runOCR(dataURL) {
  const progressEl = document.getElementById('ocr-progress');
  const barEl      = document.getElementById('ocr-bar');
  const pctEl      = document.getElementById('ocr-pct');
  progressEl.classList.add('visible');

  try {
    const result = await Tesseract.recognize(dataURL, 'eng', {
      logger: m => {
        if (m.status === 'recognizing text') {
          const pct = Math.round(m.progress * 100);
          barEl.style.width   = pct + '%';
          pctEl.textContent   = pct + '%';
        }
      }
    });

    ocrData = result.data;
    progressEl.classList.remove('visible');
    document.getElementById('status-dot').classList.add('ready');
    document.getElementById('status-text').textContent = 'Tap any word';
    computeImgLayout();
    buildWordOverlay();
  } catch (e) {
    progressEl.classList.remove('visible');
    document.getElementById('status-text').textContent = 'OCR failed — retake?';
    console.error('OCR error:', e);
  }
}

// ── Word Overlay ───────────────────────────────────────────
function buildWordOverlay() {
  const overlay = document.getElementById('word-overlay');
  overlay.innerHTML = '';
  if (!ocrData || !ocrData.words) return;

  const scaleX = imgDisplayW / imgNaturalW;
  const scaleY = imgDisplayH / imgNaturalH;

  ocrData.words.forEach(word => {
    const clean = word.text.replace(/[^a-zA-Z'-]/g, '');
    if (!clean || word.confidence < 40) return;

    const b  = word.bbox;
    const el = document.createElement('div');
    el.className    = 'word-hit';
    el.style.left   = (imgOffsetX + b.x0 * scaleX) + 'px';
    el.style.top    = (imgOffsetY + b.y0 * scaleY) + 'px';
    el.style.width  = ((b.x1 - b.x0) * scaleX)    + 'px';
    el.style.height = ((b.y1 - b.y0) * scaleY)    + 'px';
    el.dataset.word = clean;
    el.addEventListener('click', onWordTap);
    overlay.appendChild(el);
  });

  overlay.classList.add('ready');
}

// ── Word Tap ───────────────────────────────────────────────
function onWordTap(e) {
  document.querySelectorAll('.word-hit').forEach(w => w.classList.remove('tapped'));
  e.currentTarget.classList.add('tapped');
  const word = e.currentTarget.dataset.word;
  if (!word) return;
  showDefCard(word);
  lookupWord(word);
}

// ── Definition Card ────────────────────────────────────────
function showDefCard(word) {
  document.getElementById('def-content').innerHTML = `
    <div class="def-loading"><div class="spinner"></div> Looking up <em>${word}</em>...</div>
  `;
  document.getElementById('def-card').classList.add('visible');
}

function hideDefCard() {
  document.getElementById('def-card').classList.remove('visible');
}

async function lookupWord(word) {
  const clean = word.toLowerCase().replace(/[^a-z'-]/g, '');
  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${clean}`);
    if (!res.ok) throw new Error('not found');
    const data    = await res.json();
    const entry   = data[0];
    const meaning = entry.meanings?.[0];
    const def     = meaning?.definitions?.[0];
    const phonetic = entry.phonetic || entry.phonetics?.find(p => p.text)?.text || '';

    document.getElementById('def-content').innerHTML = `
      <div class="def-word">${entry.word}</div>
      ${phonetic ? `<div class="def-phonetic">${phonetic}</div>` : ''}
      ${meaning  ? `<div class="def-pos">${meaning.partOfSpeech}</div>` : ''}
      ${def      ? `<div class="def-text">${def.definition}</div>` : ''}
      ${def?.example ? `<div class="def-example">"${def.example}"</div>` : ''}
    `;
  } catch (e) {
    document.getElementById('def-content').innerHTML = `
      <div class="def-word">${clean}</div>
      <div class="def-error">Definition not found. Try a different word.</div>
    `;
  }
}

// ── Event Listeners ────────────────────────────────────────
document.getElementById('def-card').addEventListener('click', e => {
  const card   = document.getElementById('def-card');
  const handle = card.querySelector('.def-handle');
  if (e.target === card || e.target === handle) hideDefCard();
});

window.addEventListener('resize', () => {
  if (ocrData) { computeImgLayout(); buildWordOverlay(); }
});
