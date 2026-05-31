const HOTSPOTS = {
  lounge: {
    type: "info",
    kicker: "Spatial note",
    title: "Lounge Perspective",
    body:
      "A calm viewing point that keeps the furniture, wall depth, and open circulation readable without interrupting the panoramic atmosphere.",
  },
  lighting: {
    type: "info",
    kicker: "Lighting",
    title: "Soft Ambient Glow",
    body:
      "Layered light gives the room a warm, gallery-like quality while preserving the clean contrast of the 360 interior image.",
  },
  materials: {
    type: "info",
    kicker: "Detail",
    title: "Material Palette",
    body:
      "Muted surfaces, gentle reflections, and restrained contrast keep attention on the space instead of the interface.",
  },
  enterRoom1: {
    type: "room",
    target: "room1",
  },
  backLiving: {
    type: "room",
    target: "living",
  },
};

const SPACES = {
  living: {
    title: "Living Room",
    sky: "assets/panorama.png",
    image: "assets/panorama.png",
    rotation: "0 -88 0",
  },
  room1: {
    title: "Room 1",
    sky: "assets/room1.png",
    image: "assets/room1.png",
    rotation: "0 -88 0",
  },
};

const loader = document.querySelector("#loader");
const transitionVeil = document.querySelector("#transitionVeil");
const panel = document.querySelector("#infoPanel");
const panelKicker = document.querySelector("#panelKicker");
const panelTitle = document.querySelector("#panelTitle");
const panelBody = document.querySelector("#panelBody");
const closePanel = document.querySelector("#closePanel");
const resetView = document.querySelector("#resetView");
const calendarTool = document.querySelector("#calendarTool");
const clockTool = document.querySelector("#clockTool");
const cinemaTool = document.querySelector("#cinemaTool");
const clearPlaced = document.querySelector("#clearPlaced");
const dragGhost = document.querySelector("#dragGhost");
const dragGhostImage = document.querySelector("#dragGhostImage");
const cinemaVideo = document.querySelector("#cinemaVideo");
const videoChoices = Array.from(document.querySelectorAll("[data-video-index]"));
const scene = document.querySelector("a-scene");
const roomSky = document.querySelector("#roomSky");
const spaceTitle = document.querySelector("#spaceTitle");
const rig = document.querySelector("#rig");
const camera = document.querySelector("#camera");
const placedLayer = document.querySelector("#placedLayer");

let currentSpace = "living";
let isSwitchingSpace = false;
let draggedTool = null;
let selectedPlaced = null;
let placedCount = 0;
let currentVideoIndex = 0;
const dragPointer = new THREE.Vector2();
const dragDirection = new THREE.Vector3();
const dragCameraPosition = new THREE.Vector3();

const PLACEMENT_TOOLS = {
  calendar: {
    asset: "#calendarImage",
    ghost: "assets/calendar.png",
    width: 0.95,
    height: 0.92,
    button: calendarTool,
  },
  clock: {
    asset: "#clockImage",
    ghost: "assets/clock.png",
    width: 0.82,
    height: 0.82,
    button: clockTool,
  },
  cinema: {
    ghost: "assets/cinema.svg",
    width: 9.8,
    height: 2.4,
    radius: 3.35,
    angle: 170,
    button: cinemaTool,
  },
};

const CINEMA_VIDEOS = [
  { label: "1", src: "/mp4/1.mov" },
  { label: "2", src: "/mp4/2.mov" },
  { label: "3", src: "/mp4/3.mp4" },
];

AFRAME.registerComponent("face-camera", {
  tick() {
    const camera = this.el.sceneEl.camera;
    if (!camera) return;

    const cameraPosition = new THREE.Vector3();
    camera.getWorldPosition(cameraPosition);
    this.el.object3D.lookAt(cameraPosition);
  },
});

AFRAME.registerComponent("hotspot", {
  schema: {
    key: { type: "string" },
  },

  init() {
    this.baseScale = new THREE.Vector3(1, 1, 1);
    this.targetScale = new THREE.Vector3(1, 1, 1);
    this.el.object3D.scale.copy(this.baseScale);
    this.surfaces = [this.el, ...Array.from(this.el.children)];

    this.surfaces.forEach((surface) => {
      surface.addEventListener("click", () => activateHotspot(this.data.key));
      surface.addEventListener("mouseenter", () => this.setActive(true));
      surface.addEventListener("mouseleave", () => this.setActive(false));
    });
  },

  setActive(active) {
    const scale = active ? 1.24 : 1;
    this.targetScale.set(scale, scale, scale);
    Array.from(this.el.children).forEach((child) => {
      const material = child.getAttribute("material") || {};
      child.setAttribute("material", {
        ...material,
        opacity: active ? 0.96 : child.tagName === "A-RING" ? 0.42 : 0.88,
      });
    });
  },

  tick(_time, delta) {
    const alpha = 1 - Math.pow(0.001, delta / 1000);
    this.el.object3D.scale.lerp(this.targetScale, alpha);
  },
});

AFRAME.registerComponent("smooth-move", {
  schema: {
    speed: { default: 2.1 },
    damping: { default: 0.9 },
    radius: { default: 2.6 },
  },

  init() {
    this.keys = new Set();
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.side = new THREE.Vector3();

    window.addEventListener("keydown", (event) => this.keys.add(event.code));
    window.addEventListener("keyup", (event) => this.keys.delete(event.code));
  },

  tick(_time, delta) {
    const camera = this.el.sceneEl.camera;
    if (!camera) return;

    this.direction.set(0, 0, 0);
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) this.direction.z -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) this.direction.z += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) this.direction.x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) this.direction.x += 1;

    if (this.direction.lengthSq() > 0) {
      this.direction.normalize();
      camera.getWorldDirection(this.forward);
      this.forward.y = 0;
      this.forward.normalize();
      this.side.crossVectors(this.forward, new THREE.Vector3(0, 1, 0)).normalize();

      const seconds = Math.min(delta / 1000, 0.05);
      this.velocity.addScaledVector(this.forward, -this.direction.z * this.data.speed * seconds);
      this.velocity.addScaledVector(this.side, this.direction.x * this.data.speed * seconds);
    }

    this.el.object3D.position.add(this.velocity);
    this.velocity.multiplyScalar(Math.pow(this.data.damping, delta / 16.67));

    const flatDistance = Math.hypot(this.el.object3D.position.x, this.el.object3D.position.z);
    if (flatDistance > this.data.radius) {
      const clamp = this.data.radius / flatDistance;
      this.el.object3D.position.x *= clamp;
      this.el.object3D.position.z *= clamp;
      this.velocity.multiplyScalar(0.35);
    }
  },
});

AFRAME.registerComponent("screen-hotspot-picker", {
  init() {
    this.pointerStart = null;
    this.worldPosition = new THREE.Vector3();
    this.screenPosition = new THREE.Vector3();
    this.bindCanvas = this.bindCanvas.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);

    if (this.el.canvas) {
      this.bindCanvas();
    } else {
      this.el.addEventListener("render-target-loaded", this.bindCanvas, { once: true });
    }
  },

  bindCanvas() {
    this.canvas = this.el.canvas;
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
  },

  onPointerDown(event) {
    this.pointerStart = { x: event.clientX, y: event.clientY };
  },

  onPointerUp(event) {
    if (!this.pointerStart || !this.el.camera) return;

    const dragDistance = Math.hypot(
      event.clientX - this.pointerStart.x,
      event.clientY - this.pointerStart.y,
    );
    this.pointerStart = null;
    if (dragDistance > 8) return;

    const rect = this.canvas.getBoundingClientRect();
    const hotspots = Array.from(this.el.querySelectorAll("[hotspot]"));

    for (const hotspot of hotspots) {
      if (hotspot.getAttribute("visible") === false) continue;

      hotspot.object3D.getWorldPosition(this.worldPosition);
      this.screenPosition.copy(this.worldPosition).project(this.el.camera);

      const x = rect.left + ((this.screenPosition.x + 1) / 2) * rect.width;
      const y = rect.top + ((1 - this.screenPosition.y) / 2) * rect.height;
      const distance = Math.hypot(event.clientX - x, event.clientY - y);

      if (distance <= 44) {
        activateHotspot(hotspot.getAttribute("hotspot").key);
        return;
      }
    }

    const placedItems = Array.from(this.el.querySelectorAll("[placed-item]"));
    for (const item of placedItems) {
      if (item.getAttribute("visible") === false) continue;

      item.object3D.getWorldPosition(this.worldPosition);
      this.screenPosition.copy(this.worldPosition).project(this.el.camera);

      const x = rect.left + ((this.screenPosition.x + 1) / 2) * rect.width;
      const y = rect.top + ((1 - this.screenPosition.y) / 2) * rect.height;
      const distance = Math.hypot(event.clientX - x, event.clientY - y);

      if (distance <= 52) {
        selectPlacedItem(item);
        return;
      }
    }

  },

  remove() {
    if (!this.canvas) return;
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
  },
});

AFRAME.registerComponent("placed-item", {
  schema: {
    id: { type: "string" },
    room: { type: "string" },
  },

  init() {
    this.el.addEventListener("click", (event) => {
      event.stopPropagation();
      selectPlacedItem(this.el);
    });
  },
});

AFRAME.registerComponent("cinema-screen", {
  schema: {
    width: { default: 9.8 },
    height: { default: 2.4 },
    radius: { default: 3.35 },
    angle: { default: 170 },
  },

  init() {
    this.video = cinemaVideo;
    this.onVideoUpdate = this.onVideoUpdate.bind(this);
    this.onClick = this.onClick.bind(this);
    this.createMesh();
    document.addEventListener("cinema-video-updated", this.onVideoUpdate);
    this.el.addEventListener("click", this.onClick);
  },

  createMesh() {
    const segments = 72;
    const halfAngle = THREE.MathUtils.degToRad(this.data.angle / 2);
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const angle = THREE.MathUtils.lerp(-halfAngle, halfAngle, t);
      const x = Math.sin(angle) * this.data.radius;
      const z = this.data.radius * (1 - Math.cos(angle));

      positions.push(x, this.data.height / 2, z, x, -this.data.height / 2, z);
      uvs.push(t, 1, t, 0);
    }

    for (let i = 0; i < segments; i += 1) {
      const topLeft = i * 2;
      const bottomLeft = topLeft + 1;
      const topRight = topLeft + 2;
      const bottomRight = topLeft + 3;
      indices.push(topLeft, bottomLeft, topRight, bottomLeft, bottomRight, topRight);
    }

    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    this.material = new THREE.MeshBasicMaterial({
      map: this.makePlaceholderTexture(
        "Cinema Screen",
        "Choose 1, 2, or 3 below to play a video",
      ),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.el.setObject3D("mesh", this.mesh);
    this.onVideoUpdate();
  },

  makePlaceholderTexture(title, subtitle) {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 720;
    const context = canvas.getContext("2d");
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "#10131a");
    gradient.addColorStop(0.55, "#19212b");
    gradient.addColorStop(1, "#050608");
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "rgba(255, 255, 255, 0.34)";
    context.lineWidth = 10;
    context.strokeRect(34, 34, canvas.width - 68, canvas.height - 68);
    context.fillStyle = "rgba(255, 255, 255, 0.88)";
    context.font = "600 58px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(title, canvas.width / 2, canvas.height / 2 - 12);
    context.font = "500 30px Inter, system-ui, sans-serif";
    context.fillStyle = "rgba(255, 255, 255, 0.62)";
    context.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 48);
    return new THREE.CanvasTexture(canvas);
  },

  onVideoUpdate() {
    if (!this.video || (!this.video.currentSrc && !this.video.src)) return;

    if (!this.videoTexture) {
      this.videoTexture = new THREE.VideoTexture(this.video);
      this.videoTexture.colorSpace = THREE.SRGBColorSpace;
      this.videoTexture.minFilter = THREE.LinearFilter;
      this.videoTexture.magFilter = THREE.LinearFilter;
    }

    this.material.map = this.videoTexture;
    this.material.needsUpdate = true;
  },

  onClick(event) {
    event.stopPropagation();
    if (!hasCinemaVideoSource()) {
      setCinemaVideoSource(currentVideoIndex);
      return;
    }

    if (this.video.paused) {
      this.video.play().catch(() => setCinemaVideoSource(currentVideoIndex));
    } else {
      this.video.pause();
    }
  },

  remove() {
    document.removeEventListener("cinema-video-updated", this.onVideoUpdate);
    this.el.removeEventListener("click", this.onClick);
    this.el.removeObject3D("mesh");
    this.mesh?.geometry?.dispose();
    this.material?.map?.dispose?.();
    this.material?.dispose?.();
  },
});

function activateHotspot(key) {
  const data = HOTSPOTS[key];
  if (!data) return;

  if (data.type === "room") {
    switchSpace(data.target);
    return;
  }

  openPanel(key);
}

function openPanel(key) {
  const data = HOTSPOTS[key];
  if (!data || data.type !== "info") return;

  panelKicker.textContent = data.kicker;
  panelTitle.textContent = data.title;
  panelBody.textContent = data.body;
  panel.classList.add("is-open");
  panel.setAttribute("aria-hidden", "false");
}

function resetRig() {
  rig.setAttribute("position", "0 1.6 0");
  camera.setAttribute("rotation", "0 0 0");
}

function syncHotspots() {
  document.querySelectorAll("[data-room]").forEach((hotspot) => {
    hotspot.setAttribute("visible", hotspot.dataset.room === currentSpace);
  });
  syncPlacedItems();
}

function syncPlacedItems() {
  document.querySelectorAll("[placed-item]").forEach((item) => {
    const data = item.getAttribute("placed-item");
    const isVisible = data.room === currentSpace;
    item.setAttribute("visible", isVisible);
    if (!isVisible && selectedPlaced === item) selectPlacedItem(null);
  });
}

function startToolDrag(tool, event) {
  const toolConfig = PLACEMENT_TOOLS[tool];
  if (!toolConfig) return;

  draggedTool = tool;
  dragGhostImage.src = toolConfig.ghost;
  toolConfig.button.classList.add("is-active");
  toolConfig.button.setAttribute("aria-pressed", "true");
  document.body.classList.add("is-dragging-tool");
  selectPlacedItem(null);
  moveDragGhost(event.clientX, event.clientY);

  if (event.pointerId !== undefined) {
    toolConfig.button.setPointerCapture(event.pointerId);
  }
}

function moveDragGhost(x, y) {
  if (!draggedTool) return;

  dragGhost.classList.add("is-visible");
  dragGhost.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
}

function finishToolDrag(event) {
  if (!draggedTool) return;

  const tool = draggedTool;
  draggedTool = null;
  dragGhost.classList.remove("is-visible");
  clearToolButtonStates();
  document.body.classList.remove("is-dragging-tool");

  const placementPosition = getPlacementPosition(event.clientX, event.clientY);
  if (placementPosition) placeObject(tool, placementPosition);
}

function getPlacementPosition(clientX, clientY) {
  if (!scene.canvas || !scene.camera) return null;

  const rect = scene.canvas.getBoundingClientRect();
  const isInsideCanvas =
    clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;

  if (!isInsideCanvas) return null;

  dragPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  dragPointer.y = -(((clientY - rect.top) / rect.height) * 2 - 1);

  dragDirection
    .set(dragPointer.x, dragPointer.y, 0.5)
    .unproject(scene.camera)
    .sub(scene.camera.getWorldPosition(dragCameraPosition))
    .normalize();

  return dragCameraPosition.clone().add(dragDirection.multiplyScalar(4.8));
}

function cancelToolDrag() {
  if (!draggedTool) return;

  draggedTool = null;
  dragGhost.classList.remove("is-visible");
  clearToolButtonStates();
  document.body.classList.remove("is-dragging-tool");
}

function placeObject(tool, position) {
  const toolConfig = PLACEMENT_TOOLS[tool];
  if (!toolConfig) return;

  placedCount += 1;
  const item = document.createElement(tool === "cinema" ? "a-entity" : "a-image");
  if (toolConfig.asset) item.setAttribute("src", toolConfig.asset);
  item.setAttribute("class", "clickable placed-object");
  item.setAttribute("position", `${position.x.toFixed(3)} ${position.y.toFixed(3)} ${position.z.toFixed(3)}`);
  if (tool === "cinema") {
    item.setAttribute(
      "cinema-screen",
      `width: ${toolConfig.width}; height: ${toolConfig.height}; radius: ${toolConfig.radius}; angle: ${toolConfig.angle}`,
    );
  } else {
    item.setAttribute("width", String(toolConfig.width));
    item.setAttribute("height", String(toolConfig.height));
    item.setAttribute("transparent", "true");
    item.setAttribute("material", "shader: flat; alphaTest: 0.05; side: double");
  }
  item.setAttribute("look-at-camera", "");
  item.setAttribute("placed-item", `id: ${tool}-${placedCount}; room: ${currentSpace}`);
  placedLayer.appendChild(item);

  if (tool === "cinema" && !hasCinemaVideoSource()) setCinemaVideoSource(currentVideoIndex);
}

function clearToolButtonStates() {
  Object.values(PLACEMENT_TOOLS).forEach((toolConfig) => {
    toolConfig.button.classList.remove("is-active");
    toolConfig.button.setAttribute("aria-pressed", "false");
  });
}

function selectPlacedItem(item) {
  if (selectedPlaced) {
    selectedPlaced.removeAttribute("animation__selected");
    selectedPlaced.setAttribute("scale", "1 1 1");
  }

  selectedPlaced = item;
  clearPlaced.textContent = selectedPlaced ? "Delete" : "Clear";

  if (!selectedPlaced) return;
  if (selectedPlaced.hasAttribute("cinema-screen")) return;

  selectedPlaced.setAttribute("scale", "1.12 1.12 1.12");
  selectedPlaced.setAttribute(
    "animation__selected",
    "property: scale; from: 1.08 1.08 1.08; to: 1.16 1.16 1.16; dir: alternate; loop: true; dur: 850; easing: easeInOutSine",
  );
}

function hasCinemaVideoSource() {
  return Boolean(cinemaVideo.currentSrc || cinemaVideo.src);
}

function setCinemaVideoSource(index) {
  const video = CINEMA_VIDEOS[index];
  if (!video) return;

  currentVideoIndex = index;
  cinemaVideo.src = video.src;
  cinemaVideo.load();
  syncVideoChoices();
  document.dispatchEvent(new CustomEvent("cinema-video-updated"));
  cinemaVideo.play().catch(() => {});
}

function syncVideoChoices() {
  videoChoices.forEach((button, index) => {
    button.classList.toggle("is-active", index === currentVideoIndex);
    button.setAttribute("aria-pressed", String(index === currentVideoIndex));
  });
}

AFRAME.registerComponent("look-at-camera", {
  tick() {
    const activeCamera = this.el.sceneEl.camera;
    if (!activeCamera) return;

    const cameraPosition = new THREE.Vector3();
    activeCamera.getWorldPosition(cameraPosition);
    this.el.object3D.lookAt(cameraPosition);
  },
});

function switchSpace(spaceKey) {
  const nextSpace = SPACES[spaceKey];
  if (!nextSpace || isSwitchingSpace || spaceKey === currentSpace) return;

  isSwitchingSpace = true;
  hidePanel();
  transitionVeil.classList.add("is-active");

  window.setTimeout(() => {
    currentSpace = spaceKey;
    roomSky.setAttribute("src", nextSpace.sky);
    roomSky.setAttribute("rotation", nextSpace.rotation);
    document.body.dataset.space = spaceKey;
    spaceTitle.textContent = nextSpace.title;
    resetRig();
    syncHotspots();
  }, 260);

  window.setTimeout(() => {
    transitionVeil.classList.remove("is-active");
    isSwitchingSpace = false;
  }, 620);
}

function hidePanel() {
  panel.classList.remove("is-open");
  panel.setAttribute("aria-hidden", "true");
}

function hideLoader() {
  window.setTimeout(() => loader.classList.add("is-hidden"), 280);
}

closePanel.addEventListener("click", hidePanel);

resetView.addEventListener("click", () => {
  resetRig();
  hidePanel();
});

calendarTool.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  startToolDrag("calendar", event);
});
clockTool.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  startToolDrag("clock", event);
});
cinemaTool.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  startToolDrag("cinema", event);
});
window.addEventListener("pointermove", (event) => moveDragGhost(event.clientX, event.clientY));
window.addEventListener("pointerup", finishToolDrag);
window.addEventListener("pointercancel", cancelToolDrag);
videoChoices.forEach((button) => {
  button.addEventListener("click", () => {
    setCinemaVideoSource(Number(button.dataset.videoIndex));
  });
});
clearPlaced.addEventListener("click", () => {
  if (selectedPlaced) {
    selectedPlaced.remove();
    selectPlacedItem(null);
    return;
  }

  document.querySelectorAll("[placed-item]").forEach((item) => item.remove());
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    hidePanel();
  }
});

scene.addEventListener("loaded", hideLoader);
document.querySelector("#panorama").addEventListener("load", hideLoader, { once: true });
syncHotspots();
syncVideoChoices();
