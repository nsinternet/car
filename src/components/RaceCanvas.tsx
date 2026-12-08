import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CARS, getEffectiveStats } from '../data/cars';
import { buildProceduralCar, buildTrafficCar, type CarRig } from '../engine/carBuilder';
import { sharedAudio } from '../engine/audio';
import { createParticleTexture } from '../engine/textures';
import { buildTrackEnvironment } from '../engine/trackBuilder';
import { createConfiguredRenderer, scheduleAfterDraw } from '../engine/webglGuard';
import { triggerRacingHaptic } from '../services/nativeMobile';
import type {
  CarCustomization,
  CarSpec,
  GameSettings,
  RaceModeSpec,
  RaceResult,
  TelemetrySnapshot,
  TrackSpec,
} from '../types/game';

export interface RaceControlInputs {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  nitro: boolean;
  handbrake: boolean;
}

interface RaceCanvasProps {
  car: CarSpec;
  customization: CarCustomization;
  track: TrackSpec;
  mode: RaceModeSpec;
  settings: GameSettings;
  paused: boolean;
  touchInputsRef: React.MutableRefObject<RaceControlInputs>;
  onTelemetry: (snap: TelemetrySnapshot) => void;
  onFinish: (result: Omit<RaceResult, 'coinsEarned' | 'newlyUnlockedAchievements'>) => void;
}

interface AiRacer {
  rig: CarRig;
  distance: number;
  laneOffset: number;
  targetLaneOffset: number;
  speedMs: number;
  baseSpeedMs: number;
  lap: number;
  prevDistance: number;
  pos: THREE.Vector3;
}

interface TrafficCar {
  mesh: THREE.Group;
  distance: number;
  laneOffset: number;
  speedMs: number;
  nearMissCooldown: number;
  pos: THREE.Vector3;
}

interface SmokeParticle {
  mesh: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

// Pre-allocated math helpers (Zero GC in render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();

export function RaceCanvas({
  car,
  customization,
  track,
  mode,
  settings,
  paused,
  touchInputsRef,
  onTelemetry,
  onFinish,
}: RaceCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    sharedAudio.start();
    sharedAudio.setVolumes(settingsRef.current.masterVolume, settingsRef.current.sfxVolume, settingsRef.current.musicVolume);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const { renderer, isSoftwareGl } = createConfiguredRenderer(
      width,
      height,
      settingsRef.current.graphicsQuality,
    );
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(track.skyColor);
    scene.fog = new THREE.FogExp2(track.fogColor, track.fogDensity);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(64, width / height, 0.25, 650);

    // Balanced 3-point outdoor lighting rig
    const sun = new THREE.DirectionalLight(new THREE.Color(track.sunColor), track.isNight ? 1.15 : 2.1);
    sun.position.set(140, 180, 90);
    sun.castShadow = !isSoftwareGl && settingsRef.current.graphicsQuality !== 'low';
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 380;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    scene.add(sun.target);

    const hemi = new THREE.HemisphereLight(
      new THREE.Color(track.ambientLightColor),
      new THREE.Color(track.groundColor),
      track.isNight ? 0.65 : 0.85,
    );
    scene.add(hemi);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const builtTrack = buildTrackEnvironment(track, maxAniso);
    scene.add(builtTrack.group);

    // Player car
    const playerRig = buildProceduralCar(car, customization, isSoftwareGl);
    scene.add(playerRig.group);

    // Headlight beam for night city / snow pass
    let headSpot: THREE.SpotLight | null = null;
    if (track.isNight) {
      headSpot = new THREE.SpotLight(0xe0f2fe, 45, 75, Math.PI / 5, 0.55, 1.4);
      headSpot.position.set(0, 1.1, 2.1);
      headSpot.target.position.set(0, 0.2, 24);
      playerRig.group.add(headSpot);
      playerRig.group.add(headSpot.target);
    }

    // Tire smoke particle pool
    const particleTex = createParticleTexture();
    const smokePool: SmokeParticle[] = [];
    for (let i = 0; i < 42; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: particleTex,
          color: track.hasSnow ? 0xf8fafc : 0xcbd5e1,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      sprite.visible = false;
      scene.add(sprite);
      smokePool.push({ mesh: sprite, vel: new THREE.Vector3(), life: 0, maxLife: 0.6 });
    }
    let smokeCursor = 0;

    // Position player on starting grid
    const startPos = new THREE.Vector3();
    const startTan = new THREE.Vector3();
    const startRight = new THREE.Vector3();
    builtTrack.sampleAtDistance(builtTrack.totalLength - 8, startPos, startTan, startRight);

    let playerX = startPos.x - startRight.x * 2.8;
    let playerZ = startPos.z - startRight.z * 2.8;
    let playerY = startPos.y;
    let playerHeading = Math.atan2(startTan.x, startTan.z);
    let speedMs = 0;
    let slipAngle = 0;
    let steerAngle = 0;
    let wheelSpin = 0;

    const stats = getEffectiveStats(car, customization);
    const maxSpeedMs = (stats.topSpeedKmh / 3.6);
    const accelForce = 13 + (stats.acceleration / 100) * 16;
    const brakeForce = 24 + (stats.braking / 100) * 22;
    const steerStrength = 1.65 + (stats.handling / 100) * 1.15;
    const maxNitro = 100 + (customization.upgrades.nitro - 1) * 12;
    let nitro = maxNitro;

    // AI Opponents
    const aiRacers: AiRacer[] = [];
    const opponentPalette = ['#ef4444', '#f59e0b', '#10b981', '#8b5cf6', '#06b6d4'];
    for (let i = 0; i < mode.opponentsCount; i++) {
      const aiSpec = CARS[(i + 1) % CARS.length];
      const aiRig = buildProceduralCar(
        aiSpec,
        { color: opponentPalette[i % opponentPalette.length], accentColor: '#f8fafc', rimColor: '#1e293b' },
        isSoftwareGl,
      );
      scene.add(aiRig.group);
      const lane = (i % 2 === 0 ? 1 : -1) * (2.6 + (i % 3) * 1.4);
      const dist = builtTrack.totalLength - 14 - i * 8;
      aiRacers.push({
        rig: aiRig,
        distance: dist,
        laneOffset: lane,
        targetLaneOffset: lane,
        speedMs: 0,
        baseSpeedMs: maxSpeedMs * (0.78 + (i % 4) * 0.055),
        lap: 1,
        prevDistance: dist,
        pos: new THREE.Vector3(),
      });
    }

    // Traffic Cars
    const trafficCars: TrafficCar[] = [];
    const trafficColors = ['#64748b', '#94a3b8', '#475569', '#0f766e', '#1d4ed8', '#b45309'];
    for (let i = 0; i < mode.trafficDensity; i++) {
      const tMesh = buildTrafficCar(trafficColors[i % trafficColors.length]);
      scene.add(tMesh);
      const laneChoices = [-6.2, -2.4, 2.4, 6.2];
      const lane = laneChoices[i % laneChoices.length];
      const dist = ((i + 1) / (mode.trafficDensity + 1)) * builtTrack.totalLength;
      trafficCars.push({
        mesh: tMesh,
        distance: dist,
        laneOffset: lane,
        speedMs: 17 + (i % 4) * 3.5,
        nearMissCooldown: 0,
        pos: new THREE.Vector3(),
      });
    }

    // Keyboard listeners
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Race progression state
    const totalLaps = mode.id === 'free_drive' ? 99 : mode.laps;
    let currentLap = 1;
    let passedHalfway = false;
    let hintIndex = builtTrack.samples.length - 4;
    let lastDistAlong = builtTrack.totalLength - 8;

    let countdownTimer = 3.2;
    let lastBeepSecond = 4;
    let raceTimeMs = 0;
    let lapStartMs = 0;
    let bestLapMs = 0;
    let topSpeedKmh = 0;
    let driftScore = 0;
    let activeDriftPoints = 0;
    let nearMisses = 0;
    let collisions = 0;
    let collisionCooldown = 0;
    let finished = false;
    let telemetryAcc = 0;

    // Initialize camera behind player car
    camera.position.set(
      playerX - Math.sin(playerHeading) * 9,
      playerY + 4,
      playerZ - Math.cos(playerHeading) * 9,
    );
    camera.lookAt(playerX, playerY + 1.2, playerZ);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const spawnSmoke = (wx: number, wy: number, wz: number, intensity: number) => {
      const p = smokePool[smokeCursor];
      smokeCursor = (smokeCursor + 1) % smokePool.length;
      p.mesh.position.set(wx, wy + 0.22, wz);
      p.mesh.scale.setScalar(0.8 + Math.random() * 0.6);
      p.mesh.visible = true;
      (p.mesh.material as THREE.SpriteMaterial).opacity = 0.45 * intensity;
      p.vel.set((Math.random() - 0.5) * 1.4, 0.9 + Math.random() * 0.8, (Math.random() - 0.5) * 1.4);
      p.life = 0;
      p.maxLife = 0.48 + Math.random() * 0.25;
    };

    const tick = () => {
      if (disposed) return;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      if (pausedRef.current || finished) {
        sharedAudio.updateTelemetry(800, false, false, true);
        renderer.render(scene, camera);
        if (isSoftwareGl) {
          scheduleAfterDraw(renderer, tick, (id) => {
            frameId = id;
          });
        } else {
          frameId = requestAnimationFrame(tick);
        }
        return;
      }

      // Countdown phase
      let countdownVal = -1;
      if (countdownTimer > 0) {
        countdownTimer -= dt;
        const sec = Math.ceil(countdownTimer);
        if (sec !== lastBeepSecond && sec >= 1 && sec <= 3) {
          lastBeepSecond = sec;
          sharedAudio.playCountdownBeep(false);
        }
        if (countdownTimer <= 0) {
          sharedAudio.playCountdownBeep(true);
          countdownVal = 0;
        } else {
          countdownVal = sec;
        }
      } else {
        raceTimeMs += dt * 1000;
      }

      const raceActive = countdownTimer <= 0;
      if (collisionCooldown > 0) collisionCooldown -= dt;

      // Read combined keyboard + touch inputs
      const touch = touchInputsRef.current;
      const accelInput =
        (keys['KeyW'] || keys['ArrowUp'] || touch.accelerate || (settingsRef.current.controlScheme === 'auto_accel' && raceActive)) &&
        raceActive;
      const brakeInput = (keys['KeyS'] || keys['ArrowDown'] || touch.brake) && raceActive;
      const leftInput = (keys['KeyA'] || keys['ArrowLeft'] || touch.left) && raceActive;
      const rightInput = (keys['KeyD'] || keys['ArrowRight'] || touch.right) && raceActive;
      const handbrakeInput = (keys['Space'] || touch.handbrake) && raceActive;
      const nitroWanted = (keys['ShiftLeft'] || keys['ShiftRight'] || keys['KeyN'] || touch.nitro) && raceActive;

      const isBoosting = nitroWanted && nitro > 1.5 && speedMs > 4;
      if (isBoosting) {
        nitro = Math.max(0, nitro - dt * 24);
      } else {
        nitro = Math.min(maxNitro, nitro + dt * 5.2);
      }

      // Vehicle longitudinal physics
      const effectiveMax = isBoosting ? maxSpeedMs * 1.28 : maxSpeedMs;
      if (accelInput) {
        const boostBonus = isBoosting ? 24 : 0;
        const lowEndCurve = 1.15 - Math.min(0.65, (Math.abs(speedMs) / effectiveMax) * 0.65);
        speedMs += (accelForce * lowEndCurve + boostBonus) * dt;
      } else if (brakeInput) {
        if (speedMs > 1.5) {
          speedMs -= brakeForce * dt;
        } else {
          speedMs -= 14 * dt; // Reverse
        }
      } else {
        // Rolling drag
        speedMs -= speedMs * 0.42 * dt;
      }

      if (handbrakeInput && speedMs > 8) {
        speedMs -= 7.5 * dt;
      }

      speedMs = THREE.MathUtils.clamp(speedMs, -16, effectiveMax);

      // Steering & Drift Dynamics
      const steerTarget = (leftInput ? 1 : 0) - (rightInput ? 1 : 0);
      steerAngle = THREE.MathUtils.damp(steerAngle, steerTarget * 0.42, 12, dt);

      const speedFactor = THREE.MathUtils.clamp(Math.abs(speedMs) / 14, 0.15, 1.0);
      const directionSign = speedMs >= -0.2 ? 1 : -1;
      const driftTurnMult = handbrakeInput ? 1.48 : 1.0;
      playerHeading += steerTarget * steerStrength * speedFactor * driftTurnMult * directionSign * dt;

      const isDrifting =
        raceActive &&
        Math.abs(speedMs) > 15 &&
        Math.abs(steerTarget) > 0.1 &&
        (handbrakeInput || Math.abs(speedMs) > maxSpeedMs * 0.62);

      const targetSlip = isDrifting ? -steerTarget * (handbrakeInput ? 0.34 : 0.17) : 0;
      slipAngle = THREE.MathUtils.damp(slipAngle, targetSlip, 7.5, dt);

      if (isDrifting) {
        const pts = Math.abs(speedMs) * (handbrakeInput ? 14 : 7) * dt;
        activeDriftPoints += pts;
        nitro = Math.min(maxNitro, nitro + dt * 8);
        if (Math.random() < 0.65) {
          const rx = playerX - Math.sin(playerHeading) * 1.4;
          const rz = playerZ - Math.cos(playerHeading) * 1.4;
          spawnSmoke(rx, playerY, rz, handbrakeInput ? 1.0 : 0.6);
        }
      } else if (activeDriftPoints > 0) {
        driftScore += Math.round(activeDriftPoints);
        activeDriftPoints = 0;
      }

      // Move vehicle along travel heading (slightly offset by slipAngle)
      const moveHeading = playerHeading + slipAngle * 0.45;
      playerX += Math.sin(moveHeading) * speedMs * dt;
      playerZ += Math.cos(moveHeading) * speedMs * dt;

      // Track containment & lap tracking
      const prog = builtTrack.findClosestProgress(playerX, playerZ, hintIndex);
      hintIndex = prog.index;
      playerY = THREE.MathUtils.damp(playerY, prog.groundY, 16, dt);

      const maxLateral = builtTrack.roadWidth * 0.5 + 0.65;
      if (Math.abs(prog.lateralOffset) > maxLateral) {
        const clampedLat = Math.sign(prog.lateralOffset) * maxLateral;
        playerX = prog.centerPoint.x + prog.right.x * clampedLat;
        playerZ = prog.centerPoint.z + prog.right.z * clampedLat;
        speedMs *= 0.88;
        if (collisionCooldown <= 0 && Math.abs(speedMs) > 12) {
          collisions++;
          collisionCooldown = 0.6;
          sharedAudio.playCollision(0.75);
          triggerRacingHaptic(35, 160);
        }
        // Gently align heading back toward track tangent
        const trackHeading = Math.atan2(prog.tangent.x, prog.tangent.z);
        const diff = Math.atan2(Math.sin(trackHeading - playerHeading), Math.cos(trackHeading - playerHeading));
        playerHeading += diff * 0.24;
      }

      // Lap detection
      const distAlong = prog.distanceAlong;
      if (distAlong > builtTrack.totalLength * 0.42 && distAlong < builtTrack.totalLength * 0.68) {
        passedHalfway = true;
      }
      if (
        passedHalfway &&
        lastDistAlong > builtTrack.totalLength * 0.82 &&
        distAlong < builtTrack.totalLength * 0.18
      ) {
        passedHalfway = false;
        const lapDuration = raceTimeMs - lapStartMs;
        lapStartMs = raceTimeMs;
        if (lapDuration > 4000 && (bestLapMs === 0 || lapDuration < bestLapMs)) {
          bestLapMs = lapDuration;
        }
        if (mode.id !== 'free_drive') {
          if (currentLap >= totalLaps) {
            finished = true;
          } else {
            currentLap++;
          }
        } else {
          currentLap++;
        }
      }
      lastDistAlong = distAlong;

      // Wrong-way check
      _forward.set(Math.sin(playerHeading), 0, Math.cos(playerHeading));
      const wrongWay = _forward.dot(prog.tangent) < -0.35 && speedMs > 6;

      // Update player visual rig
      playerRig.group.position.set(playerX, playerY, playerZ);
      playerRig.group.rotation.set(0, playerHeading + slipAngle, 0);
      playerRig.group.rotation.z = THREE.MathUtils.damp(
        playerRig.group.rotation.z,
        steerTarget * Math.min(1, Math.abs(speedMs) / 30) * 0.045,
        10,
        dt,
      );

      wheelSpin += speedMs * dt * 2.5;
      for (const w of playerRig.wheels) {
        w.rotation.x = wheelSpin;
      }
      for (const p of playerRig.frontSteerPivots) {
        p.rotation.y = steerAngle;
      }
      playerRig.brakeLightsMat.emissiveIntensity = brakeInput || handbrakeInput ? 3.5 : 1.0;
      for (const flame of playerRig.nitroFlames) {
        flame.visible = isBoosting;
        if (isBoosting) {
          flame.scale.set(1 + Math.random() * 0.3, 0.85 + Math.random() * 0.65, 1 + Math.random() * 0.3);
        }
      }

      // Update AI Racers
      const playerTotalDist = (currentLap - 1) * builtTrack.totalLength + distAlong;
      let playerRank = 1;

      for (let i = 0; i < aiRacers.length; i++) {
        const ai = aiRacers[i];
        if (raceActive) {
          const targetSpd = ai.baseSpeedMs * (0.94 + Math.sin(raceTimeMs * 0.0008 + i * 2) * 0.08);
          ai.speedMs = THREE.MathUtils.damp(ai.speedMs, targetSpd, 1.4, dt);
          ai.prevDistance = ai.distance;
          ai.distance = (ai.distance + ai.speedMs * dt) % builtTrack.totalLength;
          if (ai.distance < ai.prevDistance && ai.prevDistance > builtTrack.totalLength * 0.8) {
            ai.lap++;
          }
          if (Math.random() < 0.008) {
            ai.targetLaneOffset = (Math.random() - 0.5) * (builtTrack.roadWidth * 0.62);
          }
          ai.laneOffset = THREE.MathUtils.damp(ai.laneOffset, ai.targetLaneOffset, 2.2, dt);
        }

        builtTrack.sampleAtDistance(ai.distance, _vecA, _vecB, _vecC);
        ai.pos.copy(_vecA).addScaledVector(_vecC, ai.laneOffset);
        ai.rig.group.position.copy(ai.pos);
        ai.rig.group.rotation.set(0, Math.atan2(_vecB.x, _vecB.z), 0);
        for (const w of ai.rig.wheels) {
          w.rotation.x += ai.speedMs * dt * 2.4;
        }

        const aiTotalDist = (ai.lap - 1) * builtTrack.totalLength + ai.distance;
        if (aiTotalDist > playerTotalDist) playerRank++;

        // Collision with AI racer
        const dx = playerX - ai.pos.x;
        const dz = playerZ - ai.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.8 && d > 0.01) {
          const push = (2.8 - d) * 0.6;
          playerX += (dx / d) * push;
          playerZ += (dz / d) * push;
          speedMs *= 0.86;
          if (collisionCooldown <= 0) {
            collisions++;
            collisionCooldown = 0.55;
            sharedAudio.playCollision(0.9);
            triggerRacingHaptic(45, 190);
          }
        }
      }

      // Update Traffic Vehicles + Near-Miss Detection
      for (let i = 0; i < trafficCars.length; i++) {
        const tc = trafficCars[i];
        if (tc.nearMissCooldown > 0) tc.nearMissCooldown -= dt;
        tc.distance = (tc.distance + tc.speedMs * dt) % builtTrack.totalLength;
        builtTrack.sampleAtDistance(tc.distance, _vecA, _vecB, _vecC);
        tc.pos.copy(_vecA).addScaledVector(_vecC, tc.laneOffset);
        tc.mesh.position.copy(tc.pos);
        tc.mesh.rotation.set(0, Math.atan2(_vecB.x, _vecB.z), 0);

        const dx = playerX - tc.pos.x;
        const dz = playerZ - tc.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.75 && d > 0.01) {
          const push = (2.75 - d) * 0.7;
          playerX += (dx / d) * push;
          playerZ += (dz / d) * push;
          speedMs *= 0.58;
          if (collisionCooldown <= 0) {
            collisions++;
            collisionCooldown = 0.75;
            sharedAudio.playCollision(1.2);
            triggerRacingHaptic(65, 230);
          }
        } else if (d < 4.4 && tc.nearMissCooldown <= 0 && speedMs > 25) {
          tc.nearMissCooldown = 2.5;
          nearMisses++;
          nitro = Math.min(maxNitro, nitro + 14);
        }
      }

      // Update Smoke Particles
      for (let i = 0; i < smokePool.length; i++) {
        const p = smokePool[i];
        if (!p.mesh.visible) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.mesh.visible = false;
          continue;
        }
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.addScalar(dt * 1.9);
        (p.mesh.material as THREE.SpriteMaterial).opacity = (1 - p.life / p.maxLife) * 0.42;
      }

      // Update falling snow around player
      if (builtTrack.snowPoints) {
        const pos = builtTrack.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          let sy = pos.getY(i) - dt * 7.5;
          if (sy < 0) sy = 42;
          pos.setY(i, sy);
        }
        pos.needsUpdate = true;
        builtTrack.snowPoints.position.set(playerX, playerY, playerZ);
      }

      // Dynamic Shadow & Camera Choreography
      sun.position.set(playerX + 75, playerY + 110, playerZ + 55);
      sun.target.position.set(playerX, playerY, playerZ);
      sun.target.updateMatrixWorld();

      const speedKmh = Math.round(Math.abs(speedMs) * 3.6);
      if (speedKmh > topSpeedKmh) topSpeedKmh = speedKmh;

      const camMode = settingsRef.current.cameraMode;
      const targetFov = (camMode === 'hood' ? 74 : 62) + Math.min(18, (speedKmh / 350) * 14) + (isBoosting ? 8 : 0);
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
      camera.updateProjectionMatrix();

      if (camMode === 'hood') {
        _camGoal.set(
          playerX + Math.sin(playerHeading) * 0.45,
          playerY + 1.48,
          playerZ + Math.cos(playerHeading) * 0.45,
        );
        _camTarget.set(
          playerX + Math.sin(playerHeading) * 28,
          playerY + 1.1,
          playerZ + Math.cos(playerHeading) * 28,
        );
        camera.position.copy(_camGoal);
        camera.lookAt(_camTarget);
      } else {
        const followDist = camMode === 'far' ? 11.2 : 7.6;
        const followHeight = camMode === 'far' ? 4.3 : 2.95;
        _camGoal.set(
          playerX - Math.sin(playerHeading) * followDist,
          playerY + followHeight,
          playerZ - Math.cos(playerHeading) * followDist,
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 9, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 9, dt);

        _camTarget.set(
          playerX + Math.sin(playerHeading) * 8,
          playerY + 1.15,
          playerZ + Math.cos(playerHeading) * 8,
        );
        camera.lookAt(_camTarget);
      }

      // Gear & RPM calculation
      const gearRatio = Math.min(1, Math.abs(speedMs) / maxSpeedMs);
      const gear = speedMs < -0.5 ? 0 : Math.min(6, Math.max(1, Math.floor(gearRatio * 6) + 1));
      const rpm = 1200 + ((gearRatio * 6) % 1) * 5800 + (gear === 6 ? gearRatio * 1400 : 0);
      sharedAudio.updateTelemetry(rpm, isDrifting, isBoosting, false);

      // Handle Race Completion
      if (finished) {
        const finalDrift = driftScore + Math.round(activeDriftPoints);
        const posBonus = Math.max(0, (mode.opponentsCount + 1 - playerRank) * 1800);
        const speedBonus = topSpeedKmh * 12;
        const nearMissBonus = nearMisses * 350;
        const timePenalty = Math.round(raceTimeMs * 0.02);
        const totalScore = Math.max(
          500,
          Math.round((posBonus + speedBonus + finalDrift + nearMissBonus - timePenalty) * mode.rewardMultiplier),
        );

        onFinishRef.current({
          mode: mode.id,
          trackId: track.id,
          carId: car.id,
          position: playerRank,
          totalRacers: mode.opponentsCount + 1,
          totalTimeMs: Math.round(raceTimeMs),
          bestLapMs: Math.round(bestLapMs || raceTimeMs),
          topSpeedKmh,
          driftScore: finalDrift,
          nearMisses,
          collisions,
          score: totalScore,
          won: playerRank === 1 && mode.id !== 'free_drive',
        });
      }

      // Throttled HUD Telemetry (~20 Hz)
      telemetryAcc += dt;
      if (telemetryAcc >= 0.05 || countdownVal >= 0) {
        telemetryAcc = 0;
        const racerCoords = [
          { x: playerX, z: playerZ, isPlayer: true },
          ...aiRacers.map((a) => ({ x: a.pos.x, z: a.pos.z, isPlayer: false })),
        ];
        onTelemetryRef.current({
          speedKmh,
          rpm: Math.round(rpm),
          gear,
          nitro: Math.round((nitro / maxNitro) * 100),
          isDrifting,
          isBoosting,
          lap: currentLap,
          totalLaps,
          position: playerRank,
          totalRacers: mode.opponentsCount + 1,
          raceTimeMs: Math.round(raceTimeMs),
          lapTimeMs: Math.round(raceTimeMs - lapStartMs),
          bestLapMs: Math.round(bestLapMs),
          driftScore: driftScore + Math.round(activeDriftPoints),
          activeDriftPoints: Math.round(activeDriftPoints),
          nearMisses,
          progressPct: Math.round((distAlong / builtTrack.totalLength) * 100),
          countdownValue: countdownVal,
          wrongWay,
          playerX,
          playerZ,
          playerHeading,
          racerCoords,
        });
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      sharedAudio.updateTelemetry(0, false, false, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      renderer.dispose();
    };
  }, [car, customization, track, mode, touchInputsRef]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#07090e]/95 text-slate-200 text-sm">
          Restoring 3D racing viewport...
        </div>
      )}
    </div>
  );
}
