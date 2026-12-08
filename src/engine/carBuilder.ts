import * as THREE from 'three';
import type { CarCustomization, CarSpec } from '../types/game';
import { createContactShadowTexture } from './textures';

export interface CarRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  brakeLightsMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  bodyMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  rimMaterial: THREE.MeshStandardMaterial;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getShadowTexture() {
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  return sharedShadowTex;
}

export function buildProceduralCar(
  spec: CarSpec,
  customization?: Partial<CarCustomization>,
  isSoftwareGl = false,
): CarRig {
  const group = new THREE.Group();
  const paintColor = customization?.color ?? spec.defaultColor;
  const accentColor = customization?.accentColor ?? spec.defaultAccent;
  const rimColor = customization?.rimColor ?? '#cbd5e1';
  const spoilerStyle = customization?.spoilerStyle ?? (spec.bodyStyle === 'suv' ? 'none' : 'gt');

  const isSuv = spec.bodyStyle === 'suv';
  const isHyper = spec.bodyStyle === 'hyper';
  const isMuscle = spec.bodyStyle === 'muscle';
  const isSuper = spec.bodyStyle === 'super';

  const bodyW = isSuv ? 2.15 : isHyper ? 2.12 : 2.02;
  const bodyL = isSuv ? 4.65 : isHyper ? 4.85 : isMuscle ? 4.75 : 4.55;
  const bodyH = isSuv ? 0.72 : isHyper ? 0.44 : 0.52;
  const groundClearance = isSuv ? 0.34 : isHyper ? 0.16 : 0.2;

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintColor),
    metalness: 0.65,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    metalness: 0.55,
    roughness: 0.3,
  });

  const carbonMaterial = new THREE.MeshStandardMaterial({
    color: 0x16181f,
    metalness: 0.25,
    roughness: 0.62,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.1,
    roughness: 0.06,
    clearcoat: 1.0,
    transmission: isSoftwareGl ? 0 : 0.35,
    transparent: true,
    opacity: isSoftwareGl ? 0.88 : 0.92,
  });

  const tireMaterial = new THREE.MeshStandardMaterial({
    color: 0x111318,
    metalness: 0.05,
    roughness: 0.88,
  });

  const rimMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(rimColor),
    metalness: 0.92,
    roughness: 0.18,
  });

  const caliperMaterial = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    metalness: 0.4,
    roughness: 0.35,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });

  const brakeLightsMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });

  // 1. Contact shadow grounded at y = 0.02
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(bodyW + 1.2, bodyL + 1.3),
    new THREE.MeshBasicMaterial({
      map: getShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);

  // 2. Sculpted side-profile main chassis using ExtrudeGeometry (+Z forward after rotation)
  const profile = new THREE.Shape();
  const halfL = bodyL / 2;
  profile.moveTo(-halfL, 0);
  profile.lineTo(halfL, 0);
  profile.lineTo(halfL, bodyH * (isMuscle ? 0.86 : isSuv ? 0.9 : 0.52)); // nose
  profile.lineTo(halfL * 0.45, bodyH * (isSuv ? 1.0 : 0.92)); // hood line
  profile.lineTo(halfL * 0.15, bodyH * (isSuv ? 1.75 : isHyper ? 1.65 : 1.72)); // windshield
  profile.lineTo(-halfL * 0.42, bodyH * (isSuv ? 1.78 : isHyper ? 1.55 : 1.68)); // roof
  profile.lineTo(-halfL * 0.88, bodyH * (isSuv ? 1.12 : 0.98)); // rear deck
  profile.lineTo(-halfL, bodyH * 0.85); // tail
  profile.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(profile, {
    depth: bodyW * 0.86,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  extrudeGeo.center();
  // Rotate so profile X aligns along Z (+Z is forward), extrusion depth along X
  extrudeGeo.rotateY(-Math.PI / 2);

  const mainBody = new THREE.Mesh(extrudeGeo, bodyMaterial);
  mainBody.position.y = groundClearance + bodyH * 0.72;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // 3. Carbon Aero Splitter & Side Skirts
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW + 0.06, 0.08, bodyL + 0.14),
    carbonMaterial,
  );
  splitter.position.y = groundClearance + 0.04;
  splitter.castShadow = true;
  group.add(splitter);

  // 4. Sculpted Greenhouse Canopy (Glass Cabin)
  const cabinGeo = new THREE.BoxGeometry(
    bodyW * 0.72,
    bodyH * (isSuv ? 0.72 : 0.62),
    bodyL * (isSuv ? 0.56 : 0.42),
  );
  const cabin = new THREE.Mesh(cabinGeo, glassMaterial);
  cabin.position.set(
    0,
    groundClearance + bodyH * (isSuv ? 1.38 : 1.24),
    -bodyL * (isHyper ? 0.04 : 0.07),
  );
  group.add(cabin);

  // 5. Racing Accent Stripe & Hood Vent
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.24, 0.03, bodyL * 0.88),
    accentMaterial,
  );
  stripe.position.set(0, groundClearance + bodyH * (isSuv ? 0.98 : 0.96), 0.05);
  group.add(stripe);

  if (isMuscle || isHyper || isSuper) {
    const hoodIntake = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.34, 0.08, 0.7),
      carbonMaterial,
    );
    hoodIntake.position.set(0, groundClearance + bodyH * 0.95, bodyL * 0.24);
    group.add(hoodIntake);
  }

  // 6. Side Intakes / Fenders
  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, bodyH * 0.48, bodyL * 0.26),
      carbonMaterial,
    );
    intake.position.set(side * (bodyW * 0.46), groundClearance + bodyH * 0.5, -0.2);
    group.add(intake);

    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.1, 0.14),
      accentMaterial,
    );
    mirror.position.set(side * (bodyW * 0.52), groundClearance + bodyH * 1.05, bodyL * 0.12);
    group.add(mirror);
  }

  // 7. LED Headlights & Taillights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.11, 0.12),
      headlightMat,
    );
    hl.position.set(side * (bodyW * 0.3), groundClearance + bodyH * 0.58, bodyL * 0.49);
    group.add(hl);
  }

  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.82, 0.1, 0.1),
    brakeLightsMat,
  );
  tailBar.position.set(0, groundClearance + bodyH * 0.68, -bodyL * 0.5);
  group.add(tailBar);

  // 8. Rear Diffuser + Twin Exhausts
  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.8, 0.16, 0.22),
    carbonMaterial,
  );
  diffuser.position.set(0, groundClearance + 0.12, -bodyL * 0.48);
  group.add(diffuser);

  const nitroFlames: THREE.Mesh[] = [];
  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.95,
    roughness: 0.15,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const xOffset of [-0.36, 0.36]) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, 0.22, 12),
      exhaustMat,
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(xOffset, groundClearance + 0.14, -bodyL * 0.52);
    group.add(pipe);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.95, 10),
      flameMat,
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(xOffset, groundClearance + 0.14, -bodyL * 0.54 - 0.48);
    flame.visible = false;
    group.add(flame);
    nitroFlames.push(flame);
  }

  // 9. Rear Spoiler Wing
  if (spoilerStyle !== 'none') {
    const wingY = groundClearance + bodyH * 1.15 + (spoilerStyle === 'gt' ? 0.22 : 0.16);
    const wingMat = spoilerStyle === 'carbon' ? carbonMaterial : accentMaterial;
    const wingBlade = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.96, 0.06, 0.34),
      wingMat,
    );
    wingBlade.position.set(0, wingY, -bodyL * 0.45);
    wingBlade.castShadow = true;
    group.add(wingBlade);

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.28, 0.18),
        carbonMaterial,
      );
      pylon.position.set(side * (bodyW * 0.28), wingY - 0.14, -bodyL * 0.44);
      group.add(pylon);

      const endplate = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.2, 0.4),
        accentMaterial,
      );
      endplate.position.set(side * (bodyW * 0.48), wingY, -bodyL * 0.45);
      group.add(endplate);
    }
  }

  // 10. Multi-Part Wheels (Tire + Alloy Rim + 5 Spokes + Red Brake Caliper)
  const wheelRadius = isSuv ? 0.44 : 0.36;
  const wheelWidth = isSuv ? 0.32 : 0.3;
  const wheelX = bodyW * 0.46;
  const frontZ = bodyL * 0.31;
  const rearZ = -bodyL * 0.31;

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const wheelPositions: Array<[number, number, boolean]> = [
    [-wheelX, frontZ, true],
    [wheelX, frontZ, true],
    [-wheelX, rearZ, false],
    [wheelX, rearZ, false],
  ];

  for (const [wx, wz, isFront] of wheelPositions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wheelRadius, wz);
    group.add(steerPivot);
    if (isFront) frontSteerPivots.push(steerPivot);

    const wheelSpinGroup = new THREE.Group();
    steerPivot.add(wheelSpinGroup);
    wheels.push(wheelSpinGroup);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 20),
      tireMaterial,
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheelSpinGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius * 0.66, wheelRadius * 0.66, wheelWidth + 0.02, 16),
      rimMaterial,
    );
    rim.rotation.z = Math.PI / 2;
    wheelSpinGroup.add(rim);

    // 5-spoke star
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(wheelWidth + 0.03, wheelRadius * 1.12, 0.055),
        rimMaterial,
      );
      spoke.rotation.x = (s * Math.PI) / 5;
      wheelSpinGroup.add(spoke);
    }

    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(wheelWidth * 0.7, 0.14, 0.18),
      caliperMaterial,
    );
    caliper.position.set(wx > 0 ? -0.02 : 0.02, 0.08, -0.08);
    steerPivot.add(caliper);
  }

  return {
    group,
    wheels,
    frontSteerPivots,
    brakeLightsMat,
    nitroFlames,
    bodyMaterial,
    accentMaterial,
    rimMaterial,
  };
}

export function buildTrafficCar(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    metalness: 0.4,
    roughness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.2,
    roughness: 0.15,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.9,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 4.3), bodyMat);
  hull.position.y = 0.52;
  hull.castShadow = true;
  g.add(hull);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.54, 2.2), glassMat);
  cabin.position.set(0, 1.05, -0.15);
  cabin.castShadow = true;
  g.add(cabin);

  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.12, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.2 }),
  );
  tail.position.set(0, 0.62, -2.16);
  g.add(tail);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.12, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.4 }),
  );
  head.position.set(0, 0.54, 2.16);
  g.add(head);

  for (const [wx, wz] of [
    [-0.92, 1.3],
    [0.92, 1.3],
    [-0.92, -1.3],
    [0.92, -1.3],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.34, wz);
    g.add(w);
  }

  return g;
}
