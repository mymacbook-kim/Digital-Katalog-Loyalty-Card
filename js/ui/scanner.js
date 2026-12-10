// Pemindai QR Kasir: Kamera Live (playsinline + track.stop), Foto QR (Kompresi <= 800x800), & Ketik Kode/Nama (PRD Tugas 6)
import { el, clearNode, showToast } from "../utils.js";
import { createIcon } from "../icons.js";

let activeMediaStream = null;
let activeScanLoopId = null;

export function stopActiveCameraStream() {
  if (activeScanLoopId) {
    cancelAnimationFrame(activeScanLoopId);
    activeScanLoopId = null;
  }
  if (activeMediaStream) {
    activeMediaStream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch (e) {}
    });
    activeMediaStream = null;
  }
}

// Matikan kamera otomatis saat tab disembunyikan atau halaman berpindah (PRD Bagian 2 & Tugas 6)
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopActiveCameraStream();
    }
  });
}

// Kompresi gambar ke <= 800x800 piksel di <canvas> lalu pindai dengan jsQR (PRD Tugas 6)
export function decodeQrFromImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("Berkas foto tidak ditemukan."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca berkas foto."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format gambar tidak didukung."));
      img.onload = () => {
        const maxDim = 800;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        if (typeof window.jsQR !== "function") {
          reject(new Error("Pustaka pemindai QR belum siap."));
          return;
        }
        const code = window.jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "attemptBoth"
        });
        if (code && code.data) {
          resolve(code.data.trim());
        } else {
          reject(new Error("QR tidak terbaca dari foto. Pastikan QR terlihat jelas atau ketik kodenya."));
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function createScannerPanel({ onCodeDetected, onNameSearch }) {
  const videoEl = el("video", { playsinline: true, muted: true, autoplay: true });
  videoEl.setAttribute("playsinline", "true");
  videoEl.setAttribute("muted", "true");

  const stopCamBtn = el("button", {
    type: "button",
    className: "scan-stop",
    icon: "x",
    iconSize: 16,
    textContent: "Matikan kamera",
    onClick: () => {
      stopActiveCameraStream();
      videoWrap.style.display = "none";
    }
  });

  const videoWrap = el("div", { className: "scan-frame", style: { display: "none" } }, [
    videoEl,
    el("div", { className: "scan-reticle" }),
    el("div", { className: "scan-caption", textContent: "Arahkan kamera ke QR pelanggan" }),
    stopCamBtn
  ]);

  const cameraStatusMsg = el("div", { className: "banner banner-warn", style: { display: "none" }, role: "alert" });
  const showCameraMsg = (text) => {
    clearNode(cameraStatusMsg);
    cameraStatusMsg.appendChild(createIcon("triangle-alert", 18));
    cameraStatusMsg.appendChild(el("span", { textContent: text }));
    cameraStatusMsg.style.display = "flex";
  };

  async function startLiveCamera() {
    stopActiveCameraStream();
    cameraStatusMsg.style.display = "none";

    // Meminta izin kamera lewat jembatan native Android jika tersedia
    if (
      typeof window.NabilaNativeBridge !== "undefined" &&
      typeof window.NabilaNativeBridge.requestCameraPermission === "function"
    ) {
      try {
        window.NabilaNativeBridge.requestCameraPermission();
      } catch (e) {}
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      showCameraMsg("Kamera belum diizinkan. Kamu bisa mengetik kodenya.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      activeMediaStream = stream;
      videoEl.srcObject = stream;
      videoWrap.style.display = "block";
      await videoEl.play();

      const scanCanvas = document.createElement("canvas");
      const scanCtx = scanCanvas.getContext("2d", { willReadFrequently: true });

      const scanFrame = () => {
        if (!activeMediaStream) return;
        if (videoEl.readyState === videoEl.HAVE_ENOUGH_DATA && typeof window.jsQR === "function") {
          scanCanvas.width = videoEl.videoWidth || 480;
          scanCanvas.height = videoEl.videoHeight || 360;
          scanCtx.drawImage(videoEl, 0, 0, scanCanvas.width, scanCanvas.height);
          const imgData = scanCtx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
          const qrResult = window.jsQR(imgData.data, imgData.width, imgData.height, {
            inversionAttempts: "dontInvert"
          });
          if (qrResult && qrResult.data) {
            const detected = qrResult.data.trim();
            stopActiveCameraStream();
            videoWrap.style.display = "none";
            if (typeof onCodeDetected === "function") {
              onCodeDetected(detected);
            }
            return;
          }
        }
        activeScanLoopId = requestAnimationFrame(scanFrame);
      };

      activeScanLoopId = requestAnimationFrame(scanFrame);
    } catch (err) {
      stopActiveCameraStream();
      videoWrap.style.display = "none";
      showCameraMsg("Kamera belum diizinkan. Kamu bisa mengetik kodenya.");
    }
  }

  // Input Foto QR Terkompresi
  const fileInput = el("input", {
    type: "file",
    accept: "image/*",
    style: { display: "none" },
    onChange: async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      try {
        const qrText = await decodeQrFromImageFile(file);
        if (typeof onCodeDetected === "function") {
          onCodeDetected(qrText);
        }
      } catch (err) {
        showToast(err.message);
      } finally {
        fileInput.value = "";
      }
    }
  });

  // Input Ketik Kode NBL-XXXXX atau Cari Nama (Awalan <= 20 Hasil)
  const codeOrNameInput = el("input", {
    id: "cashier-search-input",
    type: "text",
    className: "input input-xl",
    placeholder: "Kode NBL-XXXXX atau nama…",
    autocomplete: "off",
    autocapitalize: "characters",
    enterkeyhint: "search"
  });

  const handleLookupSubmit = (ev) => {
    ev.preventDefault();
    const raw = codeOrNameInput.value.trim();
    if (!raw) {
      showToast("Masukkan kode NBL-XXXXX atau nama pelanggan.");
      return;
    }
    const upper = raw.toUpperCase().replace(/\s+/g, "");
    const looksLikeCode = upper.startsWith("NBL-") || /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{5}$/.test(upper);
    if (looksLikeCode) {
      if (typeof onCodeDetected === "function") onCodeDetected(upper);
    } else if (typeof onNameSearch === "function") {
      onNameSearch(raw);
    }
  };

  return el("div", { className: "card stack" }, [
    el("div", {}, [
      el("h2", { className: "h2", textContent: "Pindai atau cari pelanggan" }),
      el("p", { className: "lead", textContent: "Pindai QR pelanggan, atau ketik kode / nama mereka." })
    ]),
    el("div", { className: "method-grid" }, [
      el("button", {
        type: "button",
        id: "btn-cashier-live-cam",
        className: "method-tile is-primary",
        onClick: startLiveCamera
      }, [createIcon("camera", 26), "Kamera Live"]),
      el("button", {
        type: "button",
        id: "btn-cashier-photo-qr",
        className: "method-tile",
        onClick: () => fileInput.click()
      }, [createIcon("image", 26), "Foto QR"])
    ]),
    fileInput,
    videoWrap,
    cameraStatusMsg,
    el("div", { className: "divider", textContent: "atau ketik" }),
    el("form", { onSubmit: handleLookupSubmit, className: "stack-sm" }, [
      codeOrNameInput,
      el("button", {
        type: "submit",
        id: "btn-cashier-search-submit",
        className: "btn btn-secondary btn-lg btn-block",
        icon: "search",
        textContent: "Cari pelanggan"
      })
    ])
  ]);
}
