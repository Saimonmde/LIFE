/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Moneda Simon Jewels: tres anillos (oro, plata, cobre) que giran en el eje Y.
   El arrastre usa pointer events, así vale para ratón y táctil. Sin recursos externos. */
import * as T from './three.module.js';

const BASE = 0.85;
const views = new Set();
let loop = 0;
let last = 0;

function metal(color, roughness) {
  return new T.MeshStandardMaterial({
    color: color,
    metalness: 0.92,
    roughness: roughness,
    emissive: color,
    emissiveIntensity: 0.16,
  });
}

function disk(radius, height, color, roughness) {
  const geo = new T.CylinderGeometry(radius, radius, height, 72);
  geo.rotateX(Math.PI / 2);
  const mesh = new T.Mesh(geo, metal(color, roughness));
  mesh.castShadow = false;
  return mesh;
}

function coin() {
  const group = new T.Group();
  /* El cilindro más ancho es el borde de cobre. Los de encima, más estrechos,
     dejan ver el anillo y una ranura oscura entre metales. */
  group.add(disk(1.0, 0.12, 0xb87333, 0.34));
  group.add(disk(0.78, 0.07, 0x1a120c, 0.72));
  group.add(disk(0.74, 0.16, 0xd5dee8, 0.2));
  group.add(disk(0.46, 0.1, 0x1a120c, 0.72));
  group.add(disk(0.42, 0.2, 0xf0c14a, 0.28));
  return group;
}

function mount(host) {
  if (!host || host.dataset.joyaOn) return null;
  host.dataset.joyaOn = '1';
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  const ratio = document.documentElement.classList.contains('movil') ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
  renderer.setPixelRatio(ratio);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 20);
  camera.position.set(0.15, 0.42, 2.55);
  camera.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0xfff4dd, 0x3a2a22, 1.15));
  const key = new T.DirectionalLight(0xfff1c8, 1.35);
  key.position.set(2.2, 2.4, 3);
  scene.add(key);
  const rim = new T.DirectionalLight(0xc9d7e6, 0.7);
  rim.position.set(-2.4, 0.4, -1.2);
  scene.add(rim);
  const pivot = new T.Group();
  pivot.add(coin());
  scene.add(pivot);
  host.appendChild(renderer.domElement);
  const view = {
    host: host,
    renderer: renderer,
    scene: scene,
    camera: camera,
    pivot: pivot,
    velocity: BASE,
    dragging: false,
    lastX: 0,
    lastT: 0,
  };
  function size() {
    const width = Math.max(120, host.clientWidth || 280);
    const height = Math.max(120, host.clientHeight || 168);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  size();
  view.resize = size;
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (event) => {
    view.dragging = true;
    view.lastX = event.clientX;
    view.lastT = performance.now();
    if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!view.dragging) return;
    const now = performance.now();
    const dt = Math.max(0.016, (now - view.lastT) / 1000);
    const delta = (event.clientX - view.lastX) * 0.012;
    view.pivot.rotation.y += delta;
    view.velocity = delta / dt;
    view.lastX = event.clientX;
    view.lastT = now;
    event.preventDefault();
  });
  function release(event) {
    if (!view.dragging) return;
    view.dragging = false;
    if (event) event.preventDefault();
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  views.add(view);
  if (!loop) {
    last = performance.now();
    loop = requestAnimationFrame(frame);
  }
  return view;
}

function visible(host) {
  if (!host || !host.isConnected) return false;
  let node = host;
  while (node) {
    if (node.hidden) return false;
    node = node.parentElement;
  }
  const rect = host.getBoundingClientRect();
  return rect.width > 8 && rect.height > 8;
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  views.forEach((view) => {
    if (!view.host.isConnected) {
      dispose(view);
      return;
    }
    if (!visible(view.host)) return;
    view.resize();
    if (!view.dragging) {
      view.velocity += (BASE - view.velocity) * Math.min(1, dt * 1.8);
      view.pivot.rotation.y += view.velocity * dt;
    }
    view.renderer.render(view.scene, view.camera);
  });
  loop = views.size ? requestAnimationFrame(frame) : 0;
}

function dispose(view) {
  views.delete(view);
  view.renderer.dispose();
  if (view.renderer.domElement.parentNode) view.renderer.domElement.parentNode.removeChild(view.renderer.domElement);
  delete view.host.dataset.joyaOn;
}

function scan() {
  views.forEach((view) => {
    if (!view.host.isConnected) dispose(view);
  });
  document.querySelectorAll('[data-simon-joya]').forEach((host) => mount(host));
}

window.SimonJoya = { scan: scan, mount: mount };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
else scan();
