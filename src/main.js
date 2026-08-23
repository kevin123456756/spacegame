import * as THREE from 'three';
import { Engine } from './core/engine.js';
import { Input } from './core/input.js';
import { PhysicsWorld } from './core/physics.js';
import { AudioEngine } from './core/audio.js';
import { GameUI } from './ui/ui.js';
import { buildStation } from './world/station.js';
import { createAmbientFX } from './world/ambient.js';
import { Player } from './player/player.js';
import { Story } from './interact/story.js';

const app = document.getElementById('app');
const engine = new Engine(app);
const input = new Input(engine.renderer.domElement);
const physics = new PhysicsWorld();
const ui = new GameUI();
const audio = new AudioEngine();

let station = null;
let player = null;
let fx = null;
let story = null;

let ready = false;
let paused = false;
let freeRoam = false;
let elapsed = 0;
let expoTarget = 1.0;

const crosshairEl = document.querySelector('.gui-crosshair');
if (crosshairEl) crosshairEl.style.display = 'none';

const ROOM_TITLES = {
  hub: 'HUB CENTRAL — ATRIO',
  puente: 'PUENTE — CONTROL DE MISIÓN',
  laboratorio: 'LABORATORIO DE CIENCIAS',
  invernadero: 'INVERNADERO HIDROPÓNICO',
  almacen: 'ALMACÉN DE CARGA',
  reactor: 'SALA DE REACTORES',
  dormitorios: 'DORMITORIOS DE TRIPULACIÓN'
};

let currentRoomName = null;
let currentSurface = 'metal';
const cellLightFade = [];
let hovered = null;
let radioPosFound = false;
let flashlight = null;
let flOn = false;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camDir = new THREE.Vector3();

function findRoom(pos) {
  for (const r of station.rooms) {
    if (
      pos.x >= r.bounds.min.x && pos.x <= r.bounds.max.x &&
      pos.y >= r.bounds.min.y && pos.y <= r.bounds.max.y + 1 &&
      pos.z >= r.bounds.min.z && pos.z <= r.bounds.max.z
    ) return r;
  }
  return null;
}

function buildWorld() {
  station = buildStation(physics);
  engine.scene.add(station.root);

  for (const d of station.doors) {
    d.onStartOpen = () => audio.doorStart(true);
    d.onStartClose = () => audio.doorStart(false);
    d.onOpened = () => audio.doorEnd(false);
    d.onClosed = () => audio.doorEnd(true);
  }

  fx = createAmbientFX(engine.scene, station);
  story = new Story({ ui, audio });
  story.onPowerRestored = beginEnding;

  engine.scene.add(engine.camera);
  flashlight = new THREE.SpotLight(0xfff1d6, 0, 24, 0.48, 0.5, 1.35);
  flashlight.position.set(0.22, -0.18, 0.05);
  const flTarget = new THREE.Object3D();
  flTarget.position.set(0.05, -0.35, -8);
  engine.camera.add(flashlight);
  engine.camera.add(flTarget);
  flashlight.target = flTarget;

  let cellLight = null;
  station.root.traverse((o) => {
    if (o.isPointLight && Math.abs(o.position.x - -5.5) < 0.2 && Math.abs(o.position.z - 38) < 0.2) {
      cellLight = o;
    }
  });
  if (cellLight) cellLightFade.push(cellLight);
}

async function startGame() {
  try {
    audio.init();
    buildWorld();
    ui.setLoading(0.08);

    player = new Player({
      scene: engine.scene,
      camera: engine.camera,
      input,
      physics,
      glbUrl: 'models/jorge.glb'
    });

    await player.load((p01) => {
      ui.setLoading(Math.min(0.98, 0.1 + p01 * 0.88));
    });

    player.teleport(station.spawn, station.spawnYaw);
    player.onFootstep = () => {
      const running = (player.animState || '').startsWith('Run');
      audio.footstep(currentSurface, running);
    };
    player.onLand = (fallSpeed) => audio.land(fallSpeed < -9);
    player.onJump = () => audio.jump();

    ui.hideLoading();
    ui.closeIntro();
    if (crosshairEl) crosshairEl.style.display = '';

    input.requestPointerLock();
    ready = true;
    elapsed = 0;
    introSequence();
    window.__KHIONE = {
      get player() { return player; },
      get station() { return station; },
      get ready() { return ready; },
      story,
      engine
    };
  } catch (err) {
    console.error(err);
    ui.toast('ERROR DE CARGA: ' + (err.message || err), 8000);
  }
}

function introSequence() {
  setTimeout(() => {
    if (ready && !paused) ui.toast('SISTEMAS AUXILIARES EN LÍNEA', 3200);
  }, 700);
  setTimeout(() => {
    if (ready && !paused) ui.flashToastAlert('ENERGÍA PRINCIPAL — CRÍTICA', 4200);
  }, 3100);
  setTimeout(() => {
    if (ready && !paused) ui.toast('Revisa tus objetivos · esquina inferior izquierda', 4200);
  }, 5600);
  story.markStarted();
}

function beginEnding() {
  freeRoam = false;
  audio.power();
  station.lightsControl.setPowered(true);
  expoTarget = 1.14;
  player.playOnce('Yes');

  setTimeout(() => {
    ui.showDialogue({
      title: 'TRANSMISIÓN ENTRANTE — CONTROL TIERRA',
      body:
        '«Khione-7, leemos subida de potencia en todos los anillos. ¡Buen trabajo, equipo!\n\n' +
        'La ventana de rescate abre en 14 días. Mantengan los sistemas estables y… den una vuelta por el invernadero de nuestra parte.\n\n' +
        'Fin de la transmisión.»'
    });
    audio.success();
  }, 2400);

  setTimeout(() => {
    ui.closeDialogue?.();
    ui.showEnd(story.getStats(), () => {
      freeRoam = true;
      ui.toast('Modo exploración libre — la estación es tuya', 5000);
    });
  }, 11000);
}

function updateInteraction(dt) {
  if (!ready || paused) return;
  const dialogOpen = ui.isDialogueOpen();
  const overlayBusy = !freeRoam && story.flags.ended && !ui.isDialogueOpen();

  engine.camera.getWorldDirection(_camDir);
  hovered = null;
  let bestScore = Infinity;

  if (!dialogOpen && !overlayBusy && input.locked) {
    for (const inter of station.interactables) {
      if (!inter.object3D.visible) continue;
      if (inter.id === 'cell_storage' && story.flags.hasCell) continue;
      if (inter.id === 'socket_reactor' && story.flags.installed) continue;
      if (inter.id === 'console_bridge' && story.flags.powered) continue;

      inter.object3D.getWorldPosition(_v1);
      _v1.y += 0.45;

      _v2.subVectors(_v1, engine.camera.position);
      const dist = _v2.length();
      if (dist > 3.0 || dist < 0.25) continue;

      _v2.multiplyScalar(1 / dist);
      const dot = _v2.dot(_camDir);
      if (dot <= 0) continue;
      const ang = Math.acos(Math.min(1, dot));
      const maxAng = 0.22 + 0.4 * (1 - dist / 3.0);
      if (ang > maxAng) continue;

      if (!physics.hasLineOfSight(engine.camera.position, _v1)) continue;

      const score = dist * 2.2 + ang;
      if (score < bestScore) {
        bestScore = score;
        hovered = inter;
      }
    }
  }

  if (hovered && !dialogOpen) {
    ui.setPrompt('[E] ' + hovered.label);
    ui.setCrosshairActive(true);
  } else {
    ui.setPrompt(null);
    ui.setCrosshairActive(dialogOpen);
  }

  if (input.wasPressed('KeyE')) {
    if (ui.isDialogueOpen()) {
      if (ui._typing) {
        ui.advanceTypewriter();
      } else {
        ui.closeDialogue();
        audio.beep(true);
      }
      return;
    }
    if (hovered) {
      const res = story.handle(hovered);
      if (res.pickedUp) {
        player.setCarrying(true);
        player.playOnce('Pickup');
      } else if (res.inserted) {
        player.setCarrying(false);
        player.playOnce('Pickup');
      } else if (res.saidYes) {
        player.playOnce('Yes');
      } else if (res.radioOn !== undefined && !radioPosFound) {
        radioPosFound = true;
        hovered.object3D.getWorldPosition(_v1);
        story.radioPosition(_v1);
      }
    }
  }
}

let lastFov = 62;
function tick() {
  requestAnimationFrame(tick);
  const now = performance.now() / 1000;
  let dt = now - tPrevGlobal;
  tPrevGlobal = now;
  dt = Math.min(0.05, Math.max(0.0001, dt));

  if (ready && !paused) {
    elapsed += dt;

    if (flashlight && input.wasPressed('KeyF')) {
      flOn = !flOn;
      flashlight.intensity = flOn ? 85 : 0;
      audio.beep(flOn);
      if (flOn) ui.toast('Linterna activada', 1600);
    }

    player.update(dt);

    const room = findRoom(player.position);
    if (room && room.name !== currentRoomName) {
      currentRoomName = room.name;
      currentSurface = room.surface === 'grate' ? 'grate' : 'metal';
      if (ROOM_TITLES[room.name]) ui.showRoomTitle(ROOM_TITLES[room.name]);
    }

    for (const d of station.doors) d.update(dt, player.position);
    station.dynamicUpdate(dt, elapsed);
    fx.update(dt, elapsed);

    for (let i = cellLightFade.length - 1; i >= 0; i--) {
      const l = cellLightFade[i];
      l.intensity = Math.max(0, l.intensity - dt * 6);
      if (l.intensity <= 0) {
        l.visible = false;
        cellLightFade.splice(i, 1);
      }
    }

    updateInteraction(dt);

    const targetFov = player.desiredFov || 62;
    lastFov += (targetFov - lastFov) * Math.min(1, 6 * dt);
    engine.setFov(lastFov);

    audio.update(dt, {
      x: engine.camera.position.x,
      y: engine.camera.position.y,
      z: engine.camera.position.z
    });

    const curExpo = engine.renderer.toneMappingExposure;
    if (Math.abs(curExpo - expoTarget) > 0.002) {
      engine.renderer.toneMappingExposure = curExpo + (expoTarget - curExpo) * Math.min(1, 1.8 * dt);
    }
  }

  input.endFrame();
  engine.render();
}

input.onLockChange = (locked) => {
  if (!ready) return;
  if (!locked && !paused) {
    paused = true;
    audio.duckForPause(true);
    ui.showPause({
      onResume: () => input.requestPointerLock()
    });
  } else if (locked && paused) {
    paused = false;
    audio.duckForPause(false);
    ui.closePause();
  }
};

ui.showIntro({
  title: 'ESTACIÓN KHIONE-7',
  subtitle: 'Protocolo de restauración de energía · Simulador de paseo',
  controls: [
    { key: 'W A S D', label: 'Moverse' },
    { key: 'SHIFT', label: 'Correr' },
    { key: 'ESPACIO', label: 'Saltar' },
    { key: 'E', label: 'Interactuar' },
    { key: 'F', label: 'Linterna' },
    { key: 'V', label: 'Cámara 1ª / 3ª persona' },
    { key: 'ESC', label: 'Pausa' }
  ],
  buttonLabel: 'INICIAR EXPLORACIÓN',
  onStart: startGame
});

let tPrevGlobal = performance.now() / 1000;
tick();
