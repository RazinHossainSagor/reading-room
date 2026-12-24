import * as THREE from 'three';
import { vertexShader, fragmentShader } from './shaders.js';

// Scene, camera, renderer
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 1.7, 1.8);
camera.lookAt(0, 1, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

// Keep the view correct when the window is resized
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Light values shared by every material
const lights = {
  lampPos:   { value: new THREE.Vector3() },
  lampPower: { value: 1.6 },
  roomPos:   { value: new THREE.Vector3(1.5, 3.2, 0) },
  roomPower: { value: 1.2 }
};

const loader = new THREE.TextureLoader();

function loadTex(file) {
  const tex = loader.load('textures/' + file);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Every object uses our own custom shader
function makeMat(tex, glow = 0, tint = 0xffffff, side = THREE.FrontSide) {
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: tex },
      tint: { value: new THREE.Color(tint) },
      glow: { value: glow },
      ...lights
    },
    vertexShader,
    fragmentShader,
    side
  });
}

// Room: floor, 4 walls and ceiling
function addPlane(file, w, h, x, y, z, rx, ry) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    makeMat(loadTex(file))
  );
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, 0);
  scene.add(mesh);
}

addPlane('floor.jpg', 8, 8,  0, 0,  0, -Math.PI / 2, 0);  // floor
addPlane('wall.jpg',  8, 4,  0, 2, -4, 0, 0);             // back
addPlane('wall.jpg',  8, 4, -4, 2,  0, 0, Math.PI / 2);   // left
addPlane('wall.jpg',  8, 4,  4, 2,  0, 0, -Math.PI / 2);  // right
addPlane('wall.jpg',  8, 4,  0, 2,  4, 0, Math.PI);       // front
addPlane('wall.jpg',  8, 8,  0, 4,  0, Math.PI / 2, 0);   // ceiling

// Furniture: every part is a textured box inside a group
const woodTex = loadTex('wood.jpg');
const tableMat = makeMat(woodTex);
const chairMat = makeMat(woodTex, 0, 0xbbbbbb);

function addBox(group, mat, w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  group.add(mesh);
}

// Table
const table = new THREE.Group();
addBox(table, tableMat, 2.2, 0.1, 1.1, 0, 0.8, 0);          // top
for (const x of [-1, 1])
  for (const z of [-0.45, 0.45])
    addBox(table, tableMat, 0.1, 0.75, 0.1, x, 0.375, z);   // 4 legs
table.position.set(0, 0, -1.5);
scene.add(table);

// Chair (behind the table, facing the camera)
const chair = new THREE.Group();
addBox(chair, chairMat, 0.7, 0.08, 0.7, 0, 0.5, 0);         // seat
addBox(chair, chairMat, 0.7, 0.75, 0.08, 0, 0.91, -0.31);   // back
for (const x of [-0.3, 0.3])
  for (const z of [-0.3, 0.3])
    addBox(chair, chairMat, 0.08, 0.47, 0.08, x, 0.235, z); // 4 legs
chair.position.set(0, 0, -2.5);
scene.add(chair);

// Desk lamp (a child of the table, so it sits on the table top)
const metalMat = makeMat(loadTex('metal.jpg'));
const shadeTex = loadTex('shade.jpg');
const shadeMat = makeMat(shadeTex, 0.35, 0xffffff, THREE.DoubleSide);
const bulbMat = makeMat(shadeTex, 0.8);

function addPart(group, geometry, mat, y) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.y = y;
  group.add(mesh);
}

const lamp = new THREE.Group();
addPart(lamp, new THREE.CylinderGeometry(0.15, 0.17, 0.04, 32), metalMat, 0.02);      // base
addPart(lamp, new THREE.CylinderGeometry(0.025, 0.025, 0.5, 16), metalMat, 0.29);     // stand
addPart(lamp, new THREE.CylinderGeometry(0.1, 0.22, 0.24, 32, 1, true), shadeMat, 0.6); // shade
addPart(lamp, new THREE.SphereGeometry(0.06, 24, 16), bulbMat, 0.54);                 // bulb
lamp.position.set(-0.75, 0.85, 0);
table.add(lamp);

// Put the lamp light exactly where the bulb is
lamp.updateWorldMatrix(true, false);
lights.lampPos.value.copy(lamp.localToWorld(new THREE.Vector3(0, 0.54, 0)));

// ---------- Camera movement, lamp control, texture change, light animation ----------

// On-screen help
const help = document.createElement('div');
help.style.cssText = 'position:fixed;top:10px;left:10px;padding:10px 14px;background:#000a;' +
                     'color:#fff;font:14px/1.6 sans-serif;border-radius:6px;white-space:pre';
document.body.appendChild(help);

// Table texture change (T key or click on the table)
const tableTextures = [woodTex, loadTex('floor.jpg'), loadTex('metal.jpg')];
const tableNames = ['Wood', 'Plank', 'Metal'];
let tableIndex = 0;

function changeTableTexture() {
  tableIndex = (tableIndex + 1) % tableTextures.length;
  tableMat.uniforms.map.value = tableTextures[tableIndex];
}

// Lamp intensity, limited between 0 and 4
function changeLamp(amount) {
  lights.lampPower.value = THREE.MathUtils.clamp(lights.lampPower.value + amount, 0, 4);
}

// Small glowing ball that shows where the rotating light is
const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), makeMat(shadeTex));
orb.material.uniforms.tint.value.setScalar(6);
scene.add(orb);

// Keyboard
const keys = {};
let rotating = true;

addEventListener('keydown', e => {
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyT' && !e.repeat) changeTableTexture();
  if (e.code === 'Space' && !e.repeat) rotating = !rotating;
  if (e.code === 'Equal' || e.code === 'NumpadAdd') changeLamp(0.2);
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') changeLamp(-0.2);
  if (e.code === 'KeyR') resetCamera();
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// Mouse: drag to look, wheel for lamp, click on table for texture
camera.rotation.order = 'YXZ';
let yaw, pitch;

function resetCamera() {
  camera.position.set(0, 1.7, 1.8);
  yaw = 0;
  pitch = Math.atan2(-0.7, 1.8);
}
resetCamera();

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let dragging = false, moved = 0;

renderer.domElement.addEventListener('pointerdown', e => {
  dragging = true;
  moved = 0;
  renderer.domElement.setPointerCapture(e.pointerId);
});

renderer.domElement.addEventListener('pointermove', e => {
  if (!dragging) return;
  moved += Math.abs(e.movementX) + Math.abs(e.movementY);
  yaw -= e.movementX * 0.004;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.004, -1.2, 1.2);
});

renderer.domElement.addEventListener('pointerup', e => {
  dragging = false;
  if (moved > 5) return;                       // it was a drag, not a click
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(mouse, camera);
  const hit = raycaster.intersectObjects(scene.children, true)[0];
  if (hit && hit.object.material === tableMat) changeTableTexture();
});

renderer.domElement.addEventListener('wheel', e => {
  e.preventDefault();
  changeLamp(e.deltaY < 0 ? 0.2 : -0.2);
}, { passive: false });

// Render loop
const clock = new THREE.Clock();
let angle = 0;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);

  // Walk in the direction the camera is facing
  const forward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const side = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const step = 2 * dt;
  camera.position.x += (-Math.sin(yaw) * forward + Math.cos(yaw) * side) * step;
  camera.position.z += (-Math.cos(yaw) * forward - Math.sin(yaw) * side) * step;

  // Stay inside the room
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -3.5, 3.5);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -3.5, 3.5);
  camera.rotation.set(pitch, yaw, 0);

  // Room light rotates around the room
  if (rotating) angle += dt * 0.7;
  lights.roomPos.value.set(Math.cos(angle) * 2.8, 2.3, Math.sin(angle) * 2.8);
  orb.position.copy(lights.roomPos.value);

  help.textContent =
    'W A S D / Arrows : move\nMouse drag : look around\nR : reset camera\n' +
    `+ / - or wheel : lamp light (${lights.lampPower.value.toFixed(1)})\n` +
    `T or click table : texture (${tableNames[tableIndex]})\n` +
    `Space : light rotation (${rotating ? 'on' : 'off'})`;

  renderer.render(scene, camera);
});