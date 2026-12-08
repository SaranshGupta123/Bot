import * as THREE from "three";

// ============================================================================
// DETAILED 3D VEHICLES (Supercar, Muscle, SUV, Police Cruiser, Armored Truck)
// ============================================================================

export const VEHICLE_SPECS = {
  supercar: {
    name: "NEON GT SUPERCAR",
    color: 0xff1e7a,
    accent: 0x38bdf8,
    maxSpeed: 54,
    accel: 34,
    turnRate: 2.35,
    maxHull: 120,
    width: 2.2,
    length: 4.7,
    cabinH: 0.72,
    bodyH: 0.65,
    spoiler: true,
  },
  muscle: {
    name: "VICE DOMINATOR V8",
    color: 0xf59e0b,
    accent: 0x111827,
    maxSpeed: 44,
    accel: 28,
    turnRate: 2.1,
    maxHull: 150,
    width: 2.15,
    length: 4.8,
    cabinH: 0.78,
    bodyH: 0.75,
    spoiler: false,
  },
  suv: {
    name: "METRO ENFORCER SUV",
    color: 0x334155,
    accent: 0x94a3b8,
    maxSpeed: 36,
    accel: 22,
    turnRate: 1.9,
    maxHull: 210,
    width: 2.35,
    length: 4.9,
    cabinH: 1.02,
    bodyH: 0.88,
    spoiler: false,
  },
  police: {
    name: "VCPD INTERCEPTOR",
    color: 0x0f172a,
    accent: 0xf8fafc,
    maxSpeed: 48,
    accel: 31,
    turnRate: 2.25,
    maxHull: 170,
    width: 2.2,
    length: 4.8,
    cabinH: 0.82,
    bodyH: 0.75,
    police: true,
  },
  armored: {
    name: "VICE BANK ARMORED VAN",
    color: 0x1e3a5f,
    accent: 0xfacc15,
    maxSpeed: 32,
    accel: 18,
    turnRate: 1.6,
    maxHull: 360,
    width: 2.6,
    length: 5.8,
    cabinH: 1.45,
    bodyH: 1.1,
    spoiler: false,
  },
};

const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 14);
wheelGeo.rotateZ(Math.PI / 2);
const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.1 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.9 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.85 });
const headLightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef9c3, emissiveIntensity: 3.0 });
const tailLightMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xef4444, emissiveIntensity: 2.6 });

export function createVehicle(type, x, z, rotY = 0, customColor = null) {
  const spec = VEHICLE_SPECS[type] || VEHICLE_SPECS.muscle;
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: customColor ?? spec.color,
    roughness: 0.22,
    metalness: 0.78,
  });

  // Lower chassis
  const body = new THREE.Mesh(new THREE.BoxGeometry(spec.width, spec.bodyH, spec.length), bodyMat);
  body.position.y = 0.42 + spec.bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Police white doors accent
  if (spec.police) {
    const doors = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.03, spec.bodyH * 0.88, spec.length * 0.44),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.4 }),
    );
    doors.position.set(0, 0.42 + spec.bodyH / 2, -0.1);
    group.add(doors);
  }

  // Tinted Cabin
  const cabinLen = spec.length * (type === "armored" ? 0.78 : 0.52);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.84, spec.cabinH, cabinLen),
    glassMat,
  );
  cabin.position.set(0, 0.42 + spec.bodyH + spec.cabinH / 2 - 0.05, -0.2);
  cabin.castShadow = true;
  group.add(cabin);

  // Roof cap
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.8, 0.1, cabinLen * 0.85),
    bodyMat,
  );
  roof.position.set(0, 0.42 + spec.bodyH + spec.cabinH - 0.04, -0.2);
  group.add(roof);

  // Supercar Spoiler & Underglow
  if (spec.spoiler) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.96, 0.1, 0.45), bodyMat);
    wing.position.set(0, 0.42 + spec.bodyH + 0.35, -spec.length / 2 + 0.3);
    group.add(wing);

    const underglow = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.width * 0.88, spec.length * 0.82),
      new THREE.MeshBasicMaterial({ color: spec.accent, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.09;
    group.add(underglow);
  }

  // Headlights & Taillights (front is +Z in local space)
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), headLightMat);
  hlL.position.set(-spec.width * 0.32, 0.42 + spec.bodyH * 0.58, spec.length / 2 + 0.02);
  const hlR = hlL.clone();
  hlR.position.x = spec.width * 0.32;
  group.add(hlL, hlR);

  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.08), tailLightMat);
  tlL.position.set(-spec.width * 0.32, 0.42 + spec.bodyH * 0.58, -spec.length / 2 - 0.02);
  const tlR = tlL.clone();
  tlR.position.x = spec.width * 0.32;
  group.add(tlL, tlR);

  // Police flashing red/blue lightbar
  let redLight = null;
  let blueLight = null;
  if (spec.police) {
    const rMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xef4444, emissiveIntensity: 3.5 });
    const bMat = new THREE.MeshStandardMaterial({ color: 0x0066ff, emissive: 0x3b82f6, emissiveIntensity: 3.5 });
    redLight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.32), rMat);
    redLight.position.set(-0.32, 0.42 + spec.bodyH + spec.cabinH + 0.08, -0.15);
    blueLight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.32), bMat);
    blueLight.position.set(0.32, 0.42 + spec.bodyH + spec.cabinH + 0.08, -0.15);
    group.add(redLight, blueLight);
  }

  // Nitro flame cones (hidden unless boosting)
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
  const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 6), flameMat);
  flameL.rotation.x = -Math.PI / 2;
  flameL.position.set(-0.45, 0.45, -spec.length / 2 - 0.5);
  flameL.visible = false;
  const flameR = flameL.clone();
  flameR.position.x = 0.45;
  group.add(flameL, flameR);

  // 4 Wheels
  const wheels = [];
  const wx = spec.width / 2 - 0.05;
  const wz = spec.length * 0.33;
  for (const [px, pz] of [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]]) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.37, 8).rotateZ(Math.PI / 2), rimMat);
    wg.add(tire, rim);
    wg.position.set(px, 0.42, pz);
    group.add(wg);
    wheels.push(wg);
  }

  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  return {
    type,
    spec,
    mesh: group,
    bodyMat,
    wheels,
    redLight,
    blueLight,
    flames: [flameL, flameR],
    x,
    y: 0,
    z,
    vy: 0,
    rotY,
    speed: 0,
    hull: spec.maxHull,
    maxHull: spec.maxHull,
    nitro: 100,
    destroyed: false,
    isTraffic: false,
    isPolice: Boolean(spec.police),
    isMissionTarget: false,
    aiDir: rotY,
    sirenPhase: Math.random() * 6,
  };
}

// ============================================================================
// ARTICULATED 3D HUMANOID CHARACTERS (Player, Civilians, Gang, Police SWAT)
// ============================================================================

export function createCharacter(role = "player", x = 0, z = 0) {
  const group = new THREE.Group();

  const palette = {
    player: { shirt: 0x0ea5e9, pants: 0x0f172a, skin: 0xf1c27d, accent: 0xec4899 },
    police: { shirt: 0x1d4ed8, pants: 0x0f172a, skin: 0xe0ac69, accent: 0xfacc15 },
    gang: { shirt: 0xdc2626, pants: 0x18181b, skin: 0xc68642, accent: 0xf97316 },
    civilian: {
      shirt: [0x22c55e, 0xa855f7, 0xf59e0b, 0x14b8a6, 0xf43f5e][Math.floor(Math.random() * 5)],
      pants: 0x334155,
      skin: [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524][Math.floor(Math.random() * 4)],
      accent: 0xffffff,
    },
  }[role] || { shirt: 0x64748b, pants: 0x1e293b, skin: 0xf1c27d, accent: 0xffffff };

  const shirtMat = new THREE.MeshStandardMaterial({ color: palette.shirt, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.6 });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.24, 0.76, 0.24);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.16, 0.38, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.16, 0.38, 0);
  rightLeg.castShadow = true;

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.34), shirtMat);
  torso.position.y = 1.12;
  torso.castShadow = true;

  // Neon jacket stripe for player
  if (role === "player") {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.1, 0.36),
      new THREE.MeshStandardMaterial({ color: palette.accent, emissive: palette.accent, emissiveIntensity: 1.1 }),
    );
    stripe.position.y = 1.18;
    group.add(stripe);
  }

  // Head + Shades/Helmet
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), skinMat);
  head.position.y = 1.72;
  head.castShadow = true;

  const shades = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.1, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.1, metalness: 0.9 }),
  );
  shades.position.set(0, 1.75, 0.19);
  group.add(shades);

  if (role === "police") {
    const helmet = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.18, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 }),
    );
    helmet.position.y = 1.9;
    group.add(helmet);
  }

  // Arms
  const armGeo = new THREE.BoxGeometry(0.2, 0.66, 0.2);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.42, 1.14, 0);
  leftArm.castShadow = true;

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 1.4, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, shirtMat);
  rightArmMesh.position.y = -0.26;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);

  // Held weapon mesh attached to right arm
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0, -0.45, 0.28);
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.85 });
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.68), gunMat);
  gunGroup.add(gunBody);
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.4, 8).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.95, roughness: 0.2 }),
  );
  barrel.position.set(0, 0.03, 0.45);
  gunGroup.add(barrel);

  if (role === "civilian") gunGroup.visible = false;
  else rightArm.rotation.x = -Math.PI / 2.2;
  rightArm.add(gunGroup);

  group.add(leftLeg, rightLeg, torso, head, leftArm, rightArm);
  group.position.set(x, 0, z);

  // Hostile HP indicator bar above head
  let hpBarFill = null;
  let hpBarGroup = null;
  if (role === "gang" || role === "police") {
    hpBarGroup = new THREE.Group();
    hpBarGroup.position.y = 2.25;
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide }),
    );
    hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.08),
      new THREE.MeshBasicMaterial({ color: role === "police" ? 0x38bdf8 : 0xef4444, side: THREE.DoubleSide }),
    );
    hpBarFill.position.z = 0.01;
    hpBarGroup.add(bg, hpBarFill);
    group.add(hpBarGroup);
  }

  return {
    role,
    mesh: group,
    parts: { leftLeg, rightLeg, leftArm, rightArm, gunGroup, gunBody, barrel },
    hpBarFill,
    hpBarGroup,
    x,
    y: 0,
    z,
    vy: 0,
    rotY: 0,
    hp: role === "police" ? 95 : role === "gang" ? 80 : 50,
    maxHp: role === "police" ? 95 : role === "gang" ? 80 : 50,
    alive: true,
    animPhase: Math.random() * 6,
    aiAngle: Math.random() * Math.PI * 2,
    aiTimer: 1 + Math.random() * 3,
    fireCooldown: 0.5 + Math.random(),
    isMissionTarget: false,
  };
}
