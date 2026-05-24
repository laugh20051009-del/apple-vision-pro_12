const root = document.documentElement;
const device = document.querySelector("#visionDevice");
const scene = document.querySelector("#deviceScene");
const calmButton = document.querySelector("#calmMode");
const revealNodes = document.querySelectorAll(".reveal");

let pointerX = 0;
let pointerY = 0;
let scrollRatio = 0;

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add("is-visible");
    });
  },
  { threshold: 0.14 }
);

revealNodes.forEach((node) => observer.observe(node));

window.addEventListener("pointermove", (event) => {
  pointerX = event.clientX / window.innerWidth - 0.5;
  pointerY = event.clientY / window.innerHeight - 0.5;
});

window.addEventListener("scroll", () => {
  scrollRatio = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
});

function animateHero() {
  const rotateY = -18 + pointerX * 16;
  const rotateX = 10 - pointerY * 10;
  const z = 80 + scrollRatio * 70;
  if (device) {
    device.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(${z}px)`;
  }
  if (scene) {
    scene.style.transform = `translateY(${scrollRatio * -50}px)`;
  }
  requestAnimationFrame(animateHero);
}
animateHero();

calmButton?.addEventListener("click", () => {
  document.body.classList.toggle("calm");
});

const video = document.querySelector("#camera");
const tryonCanvas = document.querySelector("#tryonCanvas");
const cameraPanel = document.querySelector(".camera-panel");
const cameraButton = document.querySelector("#cameraButton");
const trackingState = document.querySelector("#trackingState");
const depthRange = document.querySelector("#depthRange");
const tryonCtx = tryonCanvas?.getContext("2d");
const drawerTab = document.querySelector("#drawerTab");
const tryonDrawer = document.querySelector("#tryonDrawer");
let cameraLive = false;
let selectedColor = "silver";
const productImage = new Image();
productImage.src = document.body.classList.contains("tryon-page")
  ? "assets/front-product-source.png"
  : "assets/re-cutout.png";
let processedProduct = null;
productImage.addEventListener("load", () => {
  processedProduct = createProductCutout(productImage);
});

function drawTryonFallback(time = 0) {
  if (!tryonCtx || !tryonCanvas) return;
  resizeTryonCanvas();
  const { width, height } = tryonCanvas;
  const grad = tryonCtx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, "#151923");
  grad.addColorStop(1, "#dfe8f4");
  tryonCtx.fillStyle = grad;
  tryonCtx.fillRect(0, 0, width, height);
  tryonCtx.save();
  tryonCtx.translate(width / 2, height / 2 + Math.sin(time / 900) * 8);
  drawHeadset(tryonCtx, 0, -20, Math.min(width * 0.72, height * 0.92), selectedColor, 0);
  tryonCtx.restore();
}

function drawHeadset(ctx, x, y, w, color, reflection = 62) {
  const h = document.body.classList.contains("tryon-page") ? w * 0.54 : w * 0.49;
  const tint = {
    silver: "rgba(255, 255, 255, 0)",
    black: "rgba(15, 18, 24, 0.28)",
    blue: "rgba(70, 145, 255, 0.18)",
    pink: "rgba(255, 118, 160, 0.16)",
    green: "rgba(55, 190, 126, 0.15)",
  }[color] || "rgba(255, 255, 255, 0)";

  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 18;
  ctx.globalAlpha = 0.96;

  const imageSource = processedProduct || productImage;
  if (imageSource && (imageSource.width || productImage.naturalWidth) > 0) {
    ctx.drawImage(imageSource, -w / 2, -h / 2, w, h);
    ctx.shadowColor = "transparent";
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = tint;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = Math.min(0.42, reflection / 220);
    const shine = ctx.createLinearGradient(-w * 0.22, -h * 0.34, w * 0.24, h * 0.08);
    shine.addColorStop(0, "rgba(255,255,255,0)");
    shine.addColorStop(0.5, "rgba(255,255,255,0.85)");
    shine.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = shine;
    roundRect(ctx, -w * 0.19, -h * 0.31, w * 0.48, h * 0.13, 24);
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    roundRect(ctx, -w / 2, -h / 2, w, h, h * 0.28);
    ctx.fill();
  }
  ctx.restore();
}

function createProductCutout(image) {
  const canvas = document.createElement("canvas");
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);

  let imageData;
  try {
    imageData = ctx.getImageData(0, 0, width, height);
  } catch {
    return image;
  }

  const { data } = imageData;
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = [];
  let head = 0;

  const isNeutralBackground = (index) => {
    const offset = index * 4;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return max - min < 34 && max > 35;
  };

  const add = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const index = y * width + x;
    if (visited[index] || !isNeutralBackground(index)) return;
    visited[index] = 1;
    queue.push(index);
  };

  for (let x = 0; x < width; x += 1) {
    add(x, 0);
    add(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    add(0, y);
    add(width - 1, y);
  }

  while (head < queue.length) {
    const index = queue[head];
    head += 1;
    const x = index % width;
    const y = Math.floor(index / width);
    add(x + 1, y);
    add(x - 1, y);
    add(x, y + 1);
    add(x, y - 1);
  }

  for (let i = 0; i < total; i += 1) {
    if (visited[i]) data[i * 4 + 3] = 0;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function resizeTryonCanvas() {
  if (!tryonCanvas) return;
  const rect = tryonCanvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.floor(rect.width * dpr));
  const height = Math.max(1, Math.floor(rect.height * dpr));
  if (tryonCanvas.width !== width || tryonCanvas.height !== height) {
    tryonCanvas.width = width;
    tryonCanvas.height = height;
  }
}

function drawVideoCover(ctx, source, width, height) {
  const videoWidth = source.videoWidth || width;
  const videoHeight = source.videoHeight || height;
  const scale = Math.max(width / videoWidth, height / videoHeight);
  const sw = width / scale;
  const sh = height / scale;
  const sx = (videoWidth - sw) / 2;
  const sy = (videoHeight - sh) / 2;
  ctx.save();
  ctx.scale(-1, 1);
  ctx.drawImage(source, sx, sy, sw, sh, -width, 0, width, height);
  ctx.restore();
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

async function enableCamera() {
  if (!video || !tryonCanvas) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    cameraLive = true;
    cameraPanel?.classList.add("is-live");
    if (trackingState) trackingState.textContent = "Tracking";
    if (cameraButton) cameraButton.textContent = "Camera Enabled";
  } catch (error) {
    if (trackingState) trackingState.textContent = "Blocked";
    if (cameraButton) cameraButton.textContent = "Retry Camera";
  }
}

cameraButton?.addEventListener("click", enableCamera);

drawerTab?.addEventListener("click", () => {
  tryonDrawer?.classList.add("is-open");
  document.body.classList.add("drawer-open");
});

document.addEventListener("pointerdown", (event) => {
  if (!tryonDrawer?.classList.contains("is-open")) return;
  if (tryonDrawer.contains(event.target) || drawerTab?.contains(event.target)) return;
  tryonDrawer.classList.remove("is-open");
  document.body.classList.remove("drawer-open");
});

function renderTryon(time) {
  if (!tryonCtx || !tryonCanvas) return;
  resizeTryonCanvas();
  if (cameraLive && video?.readyState >= 2) {
    drawVideoCover(tryonCtx, video, tryonCanvas.width, tryonCanvas.height);
    const faceX = tryonCanvas.width / 2 + pointerX * 80;
    const faceY = tryonCanvas.height * 0.41 + pointerY * 34;
    const sizeControl = Number(depthRange?.value || 58) / 100;
    const size = Math.min(tryonCanvas.width * 0.78, tryonCanvas.height * 1.0) * (0.72 + sizeControl * 0.46);
    drawHeadset(tryonCtx, faceX, faceY, size, selectedColor, 0);
  } else {
    drawTryonFallback(time);
  }
  requestAnimationFrame(renderTryon);
}
requestAnimationFrame(renderTryon);

const alignFrame = document.querySelector("#alignFrame");
document.querySelectorAll(".step").forEach((step) => {
  step.addEventListener("click", () => {
    document.querySelectorAll(".step").forEach((node) => node.classList.remove("active"));
    step.classList.add("active");
    alignFrame?.setAttribute("data-step", step.dataset.step || "0");
  });
});

const room = document.querySelector("#spatialRoom");
let draggedTile = null;
let dragStart = { x: 0, y: 0 };

document.querySelectorAll(".app-tile").forEach((tile) => {
  tile.addEventListener("pointerdown", (event) => {
    draggedTile = tile;
    dragStart = { x: event.clientX - tile.offsetLeft, y: event.clientY - tile.offsetTop };
    tile.setPointerCapture(event.pointerId);
    tile.style.cursor = "grabbing";
  });
  tile.addEventListener("pointerup", () => {
    draggedTile = null;
    tile.style.cursor = "grab";
  });
  tile.addEventListener("click", () => setRoomMood(tile.dataset.mood || "photos"));
});

window.addEventListener("pointermove", (event) => {
  if (!draggedTile || !room) return;
  const rect = room.getBoundingClientRect();
  const x = Math.min(rect.width - draggedTile.offsetWidth, Math.max(0, event.clientX - rect.left - dragStart.x));
  const y = Math.min(rect.height - draggedTile.offsetHeight, Math.max(0, event.clientY - rect.top - dragStart.y));
  draggedTile.style.left = `${x}px`;
  draggedTile.style.top = `${y}px`;
  draggedTile.style.right = "auto";
  draggedTile.style.bottom = "auto";
});

function setRoomMood(mood) {
  if (!room) return;
  const moods = {
    music: "rgba(232, 238, 255, 0.76)",
    photos: "rgba(255, 244, 247, 0.76)",
    safari: "rgba(236, 249, 255, 0.76)",
    notes: "rgba(255, 251, 226, 0.78)",
    facetime: "rgba(232, 255, 244, 0.76)",
    calendar: "rgba(246, 241, 255, 0.78)",
  };
  room.style.backgroundColor = moods[mood] || moods.photos;
}

const immersiveCanvas = document.querySelector("#immersiveCanvas");
const immersiveCtx = immersiveCanvas?.getContext("2d");
let environment = "living";
let keys = new Set();
let camera = { x: 0, y: 0 };

window.addEventListener("keydown", (event) => keys.add(event.key.toLowerCase()));
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

document.querySelectorAll(".mode").forEach((mode) => {
  mode.addEventListener("click", () => {
    document.querySelectorAll(".mode").forEach((node) => node.classList.remove("active"));
    mode.classList.add("active");
    environment = mode.dataset.env || "living";
  });
});

function renderImmersive(time = 0) {
  if (!immersiveCtx || !immersiveCanvas) return;
  const canvas = immersiveCanvas;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const targetWidth = Math.floor(rect.width * dpr);
  const targetHeight = Math.floor(rect.height * dpr);
  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }
  const ctx = immersiveCtx;
  if (keys.has("w")) camera.y -= 1.8;
  if (keys.has("s")) camera.y += 1.8;
  if (keys.has("a")) camera.x -= 1.8;
  if (keys.has("d")) camera.x += 1.8;
  const w = canvas.width;
  const h = canvas.height;
  const palettes = {
    living: ["#f8fafc", "#dce9ff", "#ffffff"],
    studio: ["#f6f7fb", "#e6e7ef", "#d7e5ff"],
    space: ["#f5f7ff", "#cddcff", "#edf8ff"],
    water: ["#f5fffd", "#cdeffd", "#f2f7ff"],
  };
  const [top, mid, bottom] = palettes[environment] || palettes.living;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, top);
  sky.addColorStop(0.48, mid);
  sky.addColorStop(1, bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(camera.x * dpr, camera.y * dpr);
  drawDepthGrid(ctx, w, h, time);
  drawFloatingForms(ctx, w, h, time);
  ctx.restore();
  requestAnimationFrame(renderImmersive);
}

function drawDepthGrid(ctx, w, h, time) {
  ctx.strokeStyle = "rgba(60, 86, 130, 0.12)";
  ctx.lineWidth = 1;
  const horizon = h * 0.56;
  for (let i = -8; i <= 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * 34, horizon);
    ctx.lineTo(w / 2 + i * w * 0.14, h);
    ctx.stroke();
  }
  for (let y = horizon; y < h; y += 38) {
    const t = (y - horizon) / (h - horizon);
    ctx.beginPath();
    ctx.moveTo(w * (0.12 - t * 0.2), y);
    ctx.lineTo(w * (0.88 + t * 0.2), y);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.ellipse(w * 0.5, horizon + Math.sin(time / 1100) * 8, w * 0.2, h * 0.04, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawFloatingForms(ctx, w, h, time) {
  const forms = [
    [0.24, 0.33, 150, 86, 0],
    [0.58, 0.28, 210, 118, 1.4],
    [0.75, 0.48, 135, 80, 2.2],
  ];
  forms.forEach(([x, y, fw, fh, phase]) => {
    const px = w * x + Math.sin(time / 900 + phase) * 10;
    const py = h * y + Math.cos(time / 1000 + phase) * 8;
    ctx.save();
    ctx.shadowColor = "rgba(36, 54, 92, 0.16)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
    roundRect(ctx, px - fw / 2, py - fh / 2, fw, fh, 18);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.stroke();
    ctx.restore();
  });
}

requestAnimationFrame(renderImmersive);
