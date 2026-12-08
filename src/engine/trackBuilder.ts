import * as THREE from 'three';
import type { TrackId, TrackSpec } from '../types/game';
import {
  createBuildingFacadeTexture,
  createCheckeredTexture,
  createKerbTexture,
  createRoadTexture,
} from './textures';

export interface TrackSample {
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
}

export interface BuiltTrack {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  roadWidth: number;
  snowPoints: THREE.Points | null;
  sampleAtDistance: (distance: number, outPos: THREE.Vector3, outTan: THREE.Vector3, outRight: THREE.Vector3) => void;
  findClosestProgress: (x: number, z: number, hintIndex?: number) => {
    index: number;
    distanceAlong: number;
    lateralOffset: number;
    groundY: number;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
    centerPoint: THREE.Vector3;
  };
}

function getTrackControlPoints(trackId: TrackId): THREE.Vector3[] {
  switch (trackId) {
    case 'city_highway':
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 160),
        new THREE.Vector3(70, 0, 290),
        new THREE.Vector3(220, 0, 340),
        new THREE.Vector3(350, 0, 250),
        new THREE.Vector3(380, 0, 80),
        new THREE.Vector3(280, 0, -90),
        new THREE.Vector3(140, 0, -140),
        new THREE.Vector3(20, 0, -110),
      ];
    case 'mountain_roads':
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 2, 150),
        new THREE.Vector3(105, 8, 260),
        new THREE.Vector3(240, 14, 240),
        new THREE.Vector3(310, 10, 110),
        new THREE.Vector3(210, 5, 20),
        new THREE.Vector3(290, 2, -110),
        new THREE.Vector3(150, 0, -210),
        new THREE.Vector3(10, 0, -130),
      ];
    case 'desert_track':
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 190),
        new THREE.Vector3(110, 2, 330),
        new THREE.Vector3(290, 4, 320),
        new THREE.Vector3(410, 2, 180),
        new THREE.Vector3(340, 0, 20),
        new THREE.Vector3(250, 0, -130),
        new THREE.Vector3(100, 0, -180),
        new THREE.Vector3(-10, 0, -120),
      ];
    case 'night_city':
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 140),
        new THREE.Vector3(120, 0, 220),
        new THREE.Vector3(260, 0, 220),
        new THREE.Vector3(320, 0, 100),
        new THREE.Vector3(210, 0, 20),
        new THREE.Vector3(250, 0, -110),
        new THREE.Vector3(120, 0, -170),
        new THREE.Vector3(0, 0, -110),
      ];
    case 'snow_roads':
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 1, 155),
        new THREE.Vector3(95, 5, 280),
        new THREE.Vector3(245, 7, 290),
        new THREE.Vector3(345, 4, 150),
        new THREE.Vector3(280, 1, 10),
        new THREE.Vector3(200, 0, -120),
        new THREE.Vector3(85, 0, -175),
        new THREE.Vector3(-5, 0, -110),
      ];
    case 'pro_circuit':
    default:
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 210),
        new THREE.Vector3(90, 0, 340),
        new THREE.Vector3(250, 0, 350),
        new THREE.Vector3(330, 0, 230),
        new THREE.Vector3(230, 0, 130),
        new THREE.Vector3(330, 0, 20),
        new THREE.Vector3(270, 0, -140),
        new THREE.Vector3(105, 0, -170),
        new THREE.Vector3(0, 0, -120),
      ];
  }
}

export function buildTrackEnvironment(
  spec: TrackSpec,
  maxAnisotropy: number,
): BuiltTrack {
  const group = new THREE.Group();
  const controlPts = getTrackControlPoints(spec.id);
  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();

  const SAMPLE_COUNT = 360;
  const samples: TrackSample[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    samples.push({ point, tangent, right });
  }

  const roadW = spec.roadWidth;
  const halfRoad = roadW / 2;
  const kerbW = 1.45;

  // Extended terrain base (no boxed floating void)
  const groundGeo = new THREE.PlaneGeometry(3600, 3600, 32, 32);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const gx = posAttr.getX(i);
    const gz = posAttr.getZ(i);
    const distFromCenter = Math.hypot(gx - 160, gz - 70);
    if (distFromCenter > 390) {
      const hill =
        Math.sin(gx * 0.012) * Math.cos(gz * 0.012) * (spec.id === 'mountain_roads' || spec.id === 'snow_roads' ? 42 : 18) +
        Math.max(0, (distFromCenter - 400) * 0.08);
      posAttr.setY(i, hill - 2.5);
    } else {
      posAttr.setY(i, -0.35);
    }
  }
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.groundColor),
    roughness: spec.hasSnow ? 0.72 : 0.94,
    metalness: 0.02,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Build continuous road ribbon + shoulders/kerbs + barrier rails
  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  const kerbVerts: number[] = [];
  const kerbUvs: number[] = [];
  const kerbIndices: number[] = [];

  const railVerts: number[] = [];
  const railIndices: number[] = [];

  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const s = samples[i % SAMPLE_COUNT];
    const vDist = (i / SAMPLE_COUNT) * (totalLength / 18);

    const leftEdge = s.point.clone().addScaledVector(s.right, -halfRoad);
    const rightEdge = s.point.clone().addScaledVector(s.right, halfRoad);
    roadVerts.push(leftEdge.x, leftEdge.y + 0.04, leftEdge.z);
    roadVerts.push(rightEdge.x, rightEdge.y + 0.04, rightEdge.z);
    roadUvs.push(0, vDist, 1, vDist);

    const leftKerbOut = s.point.clone().addScaledVector(s.right, -(halfRoad + kerbW));
    const rightKerbOut = s.point.clone().addScaledVector(s.right, halfRoad + kerbW);
    kerbVerts.push(leftKerbOut.x, leftKerbOut.y + 0.02, leftKerbOut.z);
    kerbVerts.push(leftEdge.x, leftEdge.y + 0.03, leftEdge.z);
    kerbVerts.push(rightEdge.x, rightEdge.y + 0.03, rightEdge.z);
    kerbVerts.push(rightKerbOut.x, rightKerbOut.y + 0.02, rightKerbOut.z);
    kerbUvs.push(0, vDist * 2, 1, vDist * 2, 0, vDist * 2, 1, vDist * 2);

    // Outer guardrails
    const railL = s.point.clone().addScaledVector(s.right, -(halfRoad + kerbW + 0.5));
    const railR = s.point.clone().addScaledVector(s.right, halfRoad + kerbW + 0.5);
    railVerts.push(railL.x, railL.y + 0.0, railL.z);
    railVerts.push(railL.x, railL.y + 0.95, railL.z);
    railVerts.push(railR.x, railR.y + 0.0, railR.z);
    railVerts.push(railR.x, railR.y + 0.95, railR.z);

    if (i < SAMPLE_COUNT) {
      const rBase = i * 2;
      roadIndices.push(rBase, rBase + 1, rBase + 2, rBase + 1, rBase + 3, rBase + 2);

      const kBase = i * 4;
      kerbIndices.push(kBase, kBase + 1, kBase + 4, kBase + 1, kBase + 5, kBase + 4);
      kerbIndices.push(kBase + 2, kBase + 3, kBase + 6, kBase + 3, kBase + 7, kBase + 6);

      const gBase = i * 4;
      railIndices.push(gBase, gBase + 1, gBase + 4, gBase + 1, gBase + 5, gBase + 4);
      railIndices.push(gBase + 2, gBase + 6, gBase + 3, gBase + 3, gBase + 6, gBase + 7);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const roadTex = createRoadTexture(
    spec.roadColor,
    spec.id === 'pro_circuit',
    spec.hasSnow,
    maxAnisotropy,
  );
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: spec.isNight ? 0.35 : spec.hasSnow ? 0.55 : 0.72,
    metalness: spec.isNight ? 0.25 : 0.08,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const kerbGeo = new THREE.BufferGeometry();
  kerbGeo.setAttribute('position', new THREE.Float32BufferAttribute(kerbVerts, 3));
  kerbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(kerbUvs, 2));
  kerbGeo.setIndex(kerbIndices);
  kerbGeo.computeVertexNormals();

  const kerbTex = createKerbTexture(
    spec.id === 'pro_circuit' ? '#ef4444' : spec.shoulderColor,
    '#f1f5f9',
    maxAnisotropy,
  );
  const kerbMesh = new THREE.Mesh(
    kerbGeo,
    new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.8 }),
  );
  kerbMesh.receiveShadow = true;
  group.add(kerbMesh);

  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railVerts, 3));
  railGeo.setIndex(railIndices);
  railGeo.computeVertexNormals();
  const railMesh = new THREE.Mesh(
    railGeo,
    new THREE.MeshStandardMaterial({
      color: spec.isNight ? 0x1e293b : 0x94a3b8,
      metalness: 0.75,
      roughness: 0.35,
      side: THREE.DoubleSide,
    }),
  );
  group.add(railMesh);

  // Start / Finish Gantry Arch + Checkered Line at sample 0
  const startSample = samples[0];
  const startMat4 = new THREE.Matrix4().makeBasis(
    startSample.right,
    up,
    startSample.tangent,
  );
  const startQuat = new THREE.Quaternion().setFromRotationMatrix(startMat4);

  const gantryGroup = new THREE.Group();
  gantryGroup.position.copy(startSample.point);
  gantryGroup.quaternion.copy(startQuat);

  const checkerTex = createCheckeredTexture(maxAnisotropy);
  const finishLine = new THREE.Mesh(
    new THREE.PlaneGeometry(roadW, 4),
    new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  finishLine.rotation.x = -Math.PI / 2;
  finishLine.position.y = 0.06;
  gantryGroup.add(finishLine);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.5, 0.9), pillarMat);
    pillar.position.set(side * (halfRoad + 1.2), 4.25, 0);
    pillar.castShadow = true;
    gantryGroup.add(pillar);
  }
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(roadW + 3.4, 1.8, 1.2), bannerMat);
  archTop.position.set(0, 8.1, 0);
  archTop.castShadow = true;
  gantryGroup.add(archTop);
  group.add(gantryGroup);

  // Scenery Props via InstancedMesh
  const dummy = new THREE.Object3D();

  // Urban buildings or canyon mesas or mountain peaks
  if (spec.id === 'city_highway' || spec.id === 'night_city' || spec.id === 'pro_circuit') {
    const buildingCount = spec.id === 'pro_circuit' ? 28 : 72;
    const facadeTex = createBuildingFacadeTexture(spec.isNight, maxAnisotropy);
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const bMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughness: 0.5,
      metalness: 0.3,
      emissive: spec.isNight ? new THREE.Color(0x1d4ed8) : new THREE.Color(0x000000),
      emissiveMap: spec.isNight ? facadeTex : null,
      emissiveIntensity: spec.isNight ? 0.9 : 0,
    });
    const bInst = new THREE.InstancedMesh(bGeo, bMat, buildingCount);
    bInst.castShadow = true;
    bInst.receiveShadow = true;

    for (let i = 0; i < buildingCount; i++) {
      const s = samples[Math.floor((i / buildingCount) * SAMPLE_COUNT) % SAMPLE_COUNT];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = halfRoad + 18 + ((i * 17) % 45);
      const pos = s.point.clone().addScaledVector(s.right, side * dist);
      const h = spec.id === 'pro_circuit' ? 12 + ((i * 7) % 14) : 28 + ((i * 19) % 68);
      const w = 14 + ((i * 11) % 18);
      const d = 14 + ((i * 13) % 18);
      dummy.position.set(pos.x, h / 2 - 0.5, pos.z);
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
    }
    bInst.instanceMatrix.needsUpdate = true;
    bInst.computeBoundingSphere();
    group.add(bInst);
  }

  if (spec.id === 'mountain_roads' || spec.id === 'snow_roads' || spec.id === 'pro_circuit') {
    const treeCount = 110;
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 3.2, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.9 });
    const crownGeo = new THREE.ConeGeometry(2.4, 7.2, 7);
    const crownMat = new THREE.MeshStandardMaterial({
      color: spec.hasSnow ? 0xdbeafe : 0x166534,
      roughness: 0.85,
    });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);

    for (let i = 0; i < treeCount; i++) {
      const s = samples[Math.floor((i / treeCount) * SAMPLE_COUNT) % SAMPLE_COUNT];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = halfRoad + 8 + ((i * 23) % 38);
      const pos = s.point.clone().addScaledVector(s.right, side * dist);
      const sc = 0.8 + ((i * 7) % 10) * 0.05;
      dummy.position.set(pos.x, pos.y + 1.5 * sc, pos.z);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(pos.x, pos.y + 5.6 * sc, pos.z);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      crowns.setColorAt(
        i,
        new THREE.Color(spec.hasSnow ? '#e2e8f0' : i % 3 === 0 ? '#15803d' : '#166534'),
      );
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks, crowns);
  }

  if (spec.id === 'desert_track' || spec.id === 'mountain_roads') {
    const rockCount = 85;
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: spec.id === 'desert_track' ? 0xb45309 : 0x475569,
      roughness: 0.92,
      flatShading: true,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const s = samples[Math.floor((i / rockCount) * SAMPLE_COUNT) % SAMPLE_COUNT];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = halfRoad + 14 + ((i * 29) % 55);
      const pos = s.point.clone().addScaledVector(s.right, side * dist);
      const sx = 4 + ((i * 11) % 10);
      const sy = 4 + ((i * 17) % 18);
      const sz = 4 + ((i * 7) % 10);
      dummy.position.set(pos.x, pos.y + sy * 0.38, pos.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();
    group.add(rocks);
  }

  // Streetlights / Trackside Floodlight Poles
  const poleCount = 48;
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 8, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const bulbGeo = new THREE.BoxGeometry(1.4, 0.22, 0.45);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: spec.isNight ? 0x38bdf8 : 0xfef08a,
    emissiveIntensity: spec.isNight ? 2.8 : 0.8,
  });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, poleCount);
  for (let i = 0; i < poleCount; i++) {
    const s = samples[Math.floor((i / poleCount) * SAMPLE_COUNT) % SAMPLE_COUNT];
    const side = i % 2 === 0 ? 1 : -1;
    const pos = s.point.clone().addScaledVector(s.right, side * (halfRoad + 2.2));
    dummy.position.set(pos.x, pos.y + 4, pos.z);
    dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    const bulbPos = pos.clone().addScaledVector(s.right, -side * 0.7);
    dummy.position.set(bulbPos.x, pos.y + 7.9, bulbPos.z);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  bulbs.computeBoundingSphere();
  group.add(poles, bulbs);

  // Falling Snow Particles for Glacier Pass
  let snowPoints: THREE.Points | null = null;
  if (spec.hasSnow) {
    const count = 900;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 260;
      arr[i * 3 + 1] = Math.random() * 45;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 260;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.45,
        transparent: true,
        opacity: 0.85,
      }),
    );
    snowPoints.frustumCulled = false;
    group.add(snowPoints);
  }

  const sampleAtDistance = (
    distance: number,
    outPos: THREE.Vector3,
    outTan: THREE.Vector3,
    outRight: THREE.Vector3,
  ) => {
    const wrapped = ((distance % totalLength) + totalLength) % totalLength;
    const fIdx = (wrapped / totalLength) * SAMPLE_COUNT;
    const i0 = Math.floor(fIdx) % SAMPLE_COUNT;
    const i1 = (i0 + 1) % SAMPLE_COUNT;
    const alpha = fIdx - Math.floor(fIdx);
    outPos.lerpVectors(samples[i0].point, samples[i1].point, alpha);
    outTan.lerpVectors(samples[i0].tangent, samples[i1].tangent, alpha).normalize();
    outRight.lerpVectors(samples[i0].right, samples[i1].right, alpha).normalize();
  };

  const findClosestProgress = (x: number, z: number, hintIndex?: number) => {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    const start = hintIndex !== undefined ? hintIndex - 28 : 0;
    const end = hintIndex !== undefined ? hintIndex + 28 : SAMPLE_COUNT - 1;

    for (let k = start; k <= end; k++) {
      const idx = ((k % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
      const p = samples[idx].point;
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }

    // Fallback global scan if car jumped far from hint
    if (bestDistSq > 1600 && hintIndex !== undefined) {
      for (let idx = 0; idx < SAMPLE_COUNT; idx++) {
        const p = samples[idx].point;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }

    const s = samples[bestIdx];
    const dx = x - s.point.x;
    const dz = z - s.point.z;
    const lateralOffset = dx * s.right.x + dz * s.right.z;

    return {
      index: bestIdx,
      distanceAlong: (bestIdx / SAMPLE_COUNT) * totalLength,
      lateralOffset,
      groundY: s.point.y,
      tangent: s.tangent,
      right: s.right,
      centerPoint: s.point,
    };
  };

  return {
    group,
    curve,
    samples,
    totalLength,
    roadWidth: roadW,
    snowPoints,
    sampleAtDistance,
    findClosestProgress,
  };
}
