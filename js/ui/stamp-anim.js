// Animasi Gagang Stempel 3D, Suara Ketukan (Web Audio API), Getar, dan Confetti Kartu Penuh (PRD 11.4 & Tugas 8)
import { el } from "../utils.js";

// Fallback stempel saat folder assets masih kosong (sebelum logo diunggah).
const STAMP_FALLBACK_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#B40001" stroke="#E8C77B" stroke-width="4"/><path d="M18 33l9 9 19-20" stroke="#F7E7C6" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
function stampFallback(img) {
  img.onerror = null;
  img.src = STAMP_FALLBACK_SVG;
}

let sharedAudioCtx = null;
let cachedThudNoiseBuffer = null;
let isAudioMuted = localStorage.getItem("nabila_audio_muted") === "true";

// Buka kunci AudioContext langsung di dalam gestur sentuhan/klik pengguna (Safari iOS & Chrome Android)
export function ensureAudioUnlocked() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch (e) {
    return null;
  }
}

function getThudNoiseBuffer(ctx) {
  if (cachedThudNoiseBuffer && cachedThudNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedThudNoiseBuffer;
  }
  const durationSec = 0.04;
  const frameCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    // Envelope peluruhan cepat untuk sentuhan bantalan karet & kertas tebal
    const decay = Math.pow(1 - i / frameCount, 2.2);
    data[i] = (Math.random() * 2 - 1) * decay;
  }
  cachedThudNoiseBuffer = buffer;
  return buffer;
}

// Buka kunci AudioContext pada ketukan pertama pelanggan/kasir (PRD 11.4)
export function unlockAudioOnFirstTap() {
  const unlock = () => {
    ensureAudioUnlocked();
  };
  window.addEventListener("pointerdown", unlock, { once: true, passive: true });
}

export function getAudioMutedState() {
  return isAudioMuted;
}

export function toggleAudioMutedState() {
  isAudioMuted = !isAudioMuted;
  localStorage.setItem("nabila_audio_muted", isAudioMuted ? "true" : "false");
  return isAudioMuted;
}

// Efek suara 'thud' cap kayu hangat & empuk (3 lapis: sub-thump + resonansi kayu + sentuhan tinta)
export function playStampKnockSound(isFullCard = false) {
  if (isAudioMuted) return;
  try {
    const ctx = ensureAudioUnlocked();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Master gain anti-clipping agar bulat dan hangat di speaker HP/tablet
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.88, now);
    masterGain.connect(ctx.destination);

    // Lapis 1: Sub-thump empuk (dentuman bawah berbobot 145Hz -> 42Hz)
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(148, now);
    subOsc.frequency.exponentialRampToValueAtTime(42, now + 0.115);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.68, now + 0.004);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.145);

    subOsc.connect(subGain);
    subGain.connect(masterGain);
    subOsc.start(now);
    subOsc.stop(now + 0.155);

    // Lapis 2: Resonansi gagang kayu hangat (triangle 285Hz -> 115Hz lewat lowpass 680Hz)
    const woodOsc = ctx.createOscillator();
    const woodFilter = ctx.createBiquadFilter();
    const woodGain = ctx.createGain();
    woodOsc.type = "triangle";
    woodOsc.frequency.setValueAtTime(285, now);
    woodOsc.frequency.exponentialRampToValueAtTime(115, now + 0.055);

    woodFilter.type = "lowpass";
    woodFilter.frequency.setValueAtTime(680, now);
    woodFilter.Q.setValueAtTime(1.4, now);

    woodGain.gain.setValueAtTime(0.001, now);
    woodGain.gain.linearRampToValueAtTime(0.32, now + 0.003);
    woodGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    woodOsc.connect(woodFilter);
    woodFilter.connect(woodGain);
    woodGain.connect(masterGain);
    woodOsc.start(now);
    woodOsc.stop(now + 0.085);

    // Lapis 3: Sentuhan karet cap & kertas kartu (short filtered noise burst ~32ms)
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = getThudNoiseBuffer(ctx);
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "lowpass";
    noiseFilter.frequency.setValueAtTime(920, now);
    noiseFilter.Q.setValueAtTime(1.1, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.28, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noiseSource.start(now);
    noiseSource.stop(now + 0.04);

    if (isFullCard) {
      // Nada perayaan kartu penuh (kord naik emas lembut tepat setelah ketukan thud)
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const chOsc = ctx.createOscillator();
        const chGain = ctx.createGain();
        chOsc.type = "sine";
        const t = now + 0.14 + idx * 0.075;
        chOsc.frequency.setValueAtTime(freq, t);
        chGain.gain.setValueAtTime(0.001, t);
        chGain.gain.linearRampToValueAtTime(0.2, t + 0.012);
        chGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        chOsc.connect(chGain);
        chGain.connect(masterGain);
        chOsc.start(t);
        chOsc.stop(t + 0.36);
      });
    }
  } catch (e) {
    // Jangan gagal bila audio dibisukan iOS/Android
  }
}

export const playStampThudSound = playStampKnockSound;

export function triggerConfettiCelebration() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) return;

  const container = document.getElementById("confetti-layer");
  if (!container) return;

  const colors = ["#FAE19C", "#E6BE6A", "#FF5651", "#B40001", "#FFF8F0"];
  for (let i = 0; i < 36; i++) {
    const piece = el("div", { className: "confetti-piece" });
    const leftPct = 8 + Math.random() * 84;
    const dx = (Math.random() - 0.5) * 220;
    const rot = (Math.random() > 0.5 ? 1 : -1) * (320 + Math.random() * 380);
    piece.style.left = `${leftPct}%`;
    piece.style.backgroundColor = colors[i % colors.length];
    piece.style.setProperty("--dx", `${dx}px`);
    piece.style.setProperty("--rot", `${rot}deg`);
    piece.style.animationDelay = `${Math.random() * 240}ms`;
    container.appendChild(piece);
    setTimeout(() => {
      if (piece.parentNode) piece.parentNode.removeChild(piece);
    }, 1850);
  }
}

let activeStampAnimSeq = 0;

function triggerImpactFeedback(isFullCard = false) {
  playStampKnockSound(isFullCard);
  if (typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(isFullCard ? [60, 40, 90] : 45);
    } catch (e) {
      // Safari iOS tidak mendukung vibrate
    }
  }
  if (isFullCard) {
    triggerConfettiCelebration();
  }
}

async function animateStampOverlayOnElement(targetEl, { isFullCard = false, onImpact = null } = {}) {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const handleEl = document.getElementById("stamp-handle-overlay");

  if (prefersReduced || !targetEl || !handleEl) {
    if (typeof onImpact === "function") onImpact();
    triggerImpactFeedback(isFullCard);
    return;
  }

  const seqId = ++activeStampAnimSeq;
  const rect = targetEl.getBoundingClientRect();
  const targetX = Math.round(rect.left + rect.width / 2 - 46);
  const targetY = Math.round(rect.top + rect.height / 2 - 114);

  // Fase 0: Tempatkan di atas titik stempel dalam keadaan tersembunyi tanpa transisi
  handleEl.classList.remove("entering", "descending", "impact", "ascending");
  handleEl.style.opacity = "0";
  handleEl.style.transform = `translate3d(${targetX}px, ${targetY - 110}px, 0) scale(1.24) rotate(-6deg)`;
  void handleEl.offsetWidth;

  await new Promise((r) => requestAnimationFrame(r));
  if (seqId !== activeStampAnimSeq) return;

  // Fase 1 (entering): Muncul halus melayang di atas slot
  handleEl.classList.add("entering");
  handleEl.style.opacity = "1";
  handleEl.style.transform = `translate3d(${targetX}px, ${targetY - 70}px, 0) scale(1.16) rotate(-3deg)`;

  await new Promise((r) => setTimeout(r, 175));
  if (seqId !== activeStampAnimSeq) return;

  // Fase 2 (descending): Gagang turun mulus menekan tepat ke pusat stempel
  handleEl.classList.remove("entering");
  handleEl.classList.add("descending");
  handleEl.style.transform = `translate3d(${targetX}px, ${targetY + 4}px, 0) scale(0.96) rotate(0deg)`;

  await new Promise((r) => setTimeout(r, 270));
  if (seqId !== activeStampAnimSeq) return;

  // Fase 3 (impact): Pantulan mikro + ketukan suara + getar + animasi slot terisi
  handleEl.classList.remove("descending");
  handleEl.classList.add("impact");
  handleEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) scale(1) rotate(0deg)`;

  requestAnimationFrame(() => {
    if (seqId !== activeStampAnimSeq) return;
    if (typeof onImpact === "function") onImpact();
    triggerImpactFeedback(isFullCard);
  });

  await new Promise((r) => setTimeout(r, 150));
  if (seqId !== activeStampAnimSeq) return;

  // Fase 4 (ascending): Gagang terangkat dan memudar secara halus
  handleEl.classList.remove("impact");
  handleEl.classList.add("ascending");
  handleEl.style.opacity = "0";
  handleEl.style.transform = `translate3d(${targetX}px, ${targetY - 82}px, 0) scale(1.14) rotate(4deg)`;

  await new Promise((r) => setTimeout(r, 330));
  if (seqId !== activeStampAnimSeq) return;

  handleEl.classList.remove("ascending");
  handleEl.style.transform = "translate3d(-999px, -999px, 0) scale(1.25)";
}

// Urutan Animasi Stempel Pelanggan (Kartu 3D balik -> gagang turun halus -> ketukan -> gagang naik)
export async function playStampHandleSequence({ cardComponent, targetSlotIndex, isFullCard = false }) {
  if (!cardComponent) return;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Balik kartu ke sisi belakang
  cardComponent.flipCard(true);

  if (prefersReduced) {
    triggerImpactFeedback(isFullCard);
    return;
  }

  await new Promise((r) => setTimeout(r, 410));

  const slotEl = cardComponent.getSlotElement(targetSlotIndex);
  await animateStampOverlayOnElement(slotEl, {
    isFullCard,
    onImpact: () => {
      if (!slotEl) return;
      slotEl.classList.remove("newly-stamped");
      void slotEl.offsetWidth;
      slotEl.classList.add("filled", "newly-stamped");
      slotEl.textContent = "";
      const rotDeg = ((targetSlotIndex * 9) % 15) - 7;
      slotEl.appendChild(
        el("img", {
          src: "./assets/favicon.svg",
          alt: `Stempel ${targetSlotIndex + 1}`,
          className: "stamp-seal-icon",
          style: { transform: `rotate(${rotDeg}deg)` },
          onerror: (ev) => stampFallback(ev.currentTarget)
        })
      );
    }
  });
}

// Animasi Gagang Stempel Langsung di Layar Kasir saat Penempelan Berhasil
export async function playCashierStampOverlayAnimation({ targetElement, isFullCard = false }) {
  await animateStampOverlayOnElement(targetElement, {
    isFullCard,
    onImpact: () => {
      if (!targetElement) return;
      targetElement.classList.remove("newly-stamped");
      void targetElement.offsetWidth;
      targetElement.classList.add("newly-stamped");
    }
  });
}
