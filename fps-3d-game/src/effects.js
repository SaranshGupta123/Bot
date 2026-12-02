import * as THREE from "three";
import { createBulletHoleTexture } from "./textures";

const _tmpVec = new THREE.Vector3();

export class CombatEffects {
  constructor(scene) {
    this.scene = scene;
    this.grenades = [];
    this.pickups = [];
    this.particleScale = 1.0;

    // Shared geometries & materials (ZERO runtime allocations during combat)
    this.shellGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.034, 6);
    this.shellMat = new THREE.MeshPhongMaterial({ color: 0xe2b44e, specular: 0xfff0b8, shininess: 90 });

    this.sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    this.particleMats = {
      spark: new THREE.MeshBasicMaterial({ color: 0xffd27a }),
      blood: new THREE.MeshBasicMaterial({ color: 0xb91c2c }),
      crit: new THREE.MeshBasicMaterial({ color: 0xffe042 }),
      fire: new THREE.MeshBasicMaterial({ color: 0xff6b1a }),
      smoke: new THREE.MeshBasicMaterial({ color: 0x2c3038, transparent: true, opacity: 0.62, depthWrite: false }),
      dust: new THREE.MeshBasicMaterial({ color: 0x8b867d, transparent: true, opacity: 0.55, depthWrite: false }),
    };

    // Realistic radial bullet-hole crater decals
    this.decalGeo = new THREE.PlaneGeometry(0.18, 0.18);
    this.decalMat = new THREE.MeshBasicMaterial({
      map: createBulletHoleTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    this.grenadeBodyGeo = new THREE.SphereGeometry(0.11, 10, 8);
    this.grenadeBodyMat = new THREE.MeshPhongMaterial({ color: 0x3a4c36, specular: 0x5c6e58, shininess: 35 });
    this.grenadeLedGeo = new THREE.SphereGeometry(0.035, 6, 6);
    this.grenadeLedMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });

    this.pickupGeo = new THREE.BoxGeometry(0.55, 0.36, 0.42);
    this.pickupMats = {
      medkit: new THREE.MeshPhongMaterial({ color: 0x22c55e, emissive: 0x0f5c2a, shininess: 40 }),
      armor: new THREE.MeshPhongMaterial({ color: 0x38bdf8, emissive: 0x0e4f73, shininess: 40 }),
      ammo: new THREE.MeshPhongMaterial({ color: 0xfacc15, emissive: 0x6b5608, shininess: 40 }),
    };

    // Pre-allocated Tracer Pool (28 lines updated in-place)
    this.tracerPool = [];
    this.tracerCursor = 0;
    const playerTracerMat = new THREE.LineBasicMaterial({ color: 0xffe596, transparent: true, opacity: 0.85 });
    const enemyTracerMat = new THREE.LineBasicMaterial({ color: 0xff5a36, transparent: true, opacity: 0.85 });
    this.tracerMats = { player: playerTracerMat, enemy: enemyTracerMat };

    for (let i = 0; i < 28; i++) {
      const positions = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(geo, playerTracerMat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this.tracerPool.push({ line, geo, positions, active: false, life: 0 });
    }

    // Pre-allocated Particle Pool (96 reusable meshes — sparks, blood, dust, smoke)
    this.particlePool = [];
    this.particleCursor = 0;
    for (let i = 0; i < 96; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, this.particleMats.spark);
      mesh.visible = false;
      scene.add(mesh);
      this.particlePool.push({
        mesh,
        vel: new THREE.Vector3(),
        gravity: 15,
        active: false,
        life: 0,
        maxLife: 0.5,
        baseScale: 1,
        grow: false,
      });
    }

    // Pre-allocated Shell Casing Pool (24 reusable meshes)
    this.shellPool = [];
    this.shellCursor = 0;
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(this.shellGeo, this.shellMat);
      mesh.visible = false;
      scene.add(mesh);
      this.shellPool.push({
        mesh,
        vel: new THREE.Vector3(),
        active: false,
        life: 0,
      });
    }

    // Pre-allocated Bullet-Hole Decal Pool (48 reusable craters)
    this.decalPool = [];
    this.decalCursor = 0;
    for (let i = 0; i < 48; i++) {
      const mesh = new THREE.Mesh(this.decalGeo, this.decalMat);
      mesh.visible = false;
      scene.add(mesh);
      this.decalPool.push(mesh);
    }

    // Reusable Explosion PointLight + Fireballs + Expanding Ground Shockwave Rings
    this.explosionLight = new THREE.PointLight(0xff8822, 0, 26, 1.4);
    this.explosionLight.position.set(0, -50, 0);
    scene.add(this.explosionLight);
    this.explosionLightTimer = 0;

    this.explosionGeo = new THREE.SphereGeometry(0.6, 12, 10);
    this.ringGeo = new THREE.RingGeometry(0.55, 0.9, 20);
    this.explosionPool = [];
    this.explosionCursor = 0;
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff6b1a,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sphere = new THREE.Mesh(this.explosionGeo, mat);
      sphere.visible = false;
      scene.add(sphere);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffd28a,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(this.ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      scene.add(ring);

      this.explosionPool.push({
        sphere,
        mat,
        ring,
        ringMat,
        active: false,
        life: 0,
        maxLife: 0.5,
        maxScale: 6.5,
      });
    }
  }

  spawnTracer(start, end, isEnemy = false) {
    const t = this.tracerPool[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracerPool.length;
    const p = t.positions;
    p[0] = start.x;
    p[1] = start.y;
    p[2] = start.z;
    p[3] = end.x;
    p[4] = end.y;
    p[5] = end.z;
    t.geo.attributes.position.needsUpdate = true;
    t.line.material = isEnemy ? this.tracerMats.enemy : this.tracerMats.player;
    t.line.visible = true;
    t.active = true;
    t.life = 0.068;
  }

  setParticleScale(scale) {
    this.particleScale = Math.max(0.25, Math.min(1.0, Number(scale) || 1.0));
  }

  spawnMuzzleSmoke(origin, forwardVec) {
    if (this.particleScale < 0.5) return;
    this.spawnParticle(
      origin,
      this.particleMats.smoke,
      forwardVec.x * 1.4 + (Math.random() - 0.5) * 0.4,
      0.7 + Math.random() * 0.4,
      forwardVec.z * 1.4 + (Math.random() - 0.5) * 0.4,
      0.34,
      1.6,
      -0.8,
      true,
    );
  }

  spawnShellCasing(origin, rightVec, upVec, forwardVec) {
    if (this.particleScale < 0.45) return;
    const s = this.shellPool[this.shellCursor];
    this.shellCursor = (this.shellCursor + 1) % this.shellPool.length;
    s.mesh.position.copy(origin);
    s.mesh.rotation.set(0, 0, 0);
    s.mesh.visible = true;
    s.vel
      .set(0, 0, 0)
      .addScaledVector(rightVec, 2.1 + Math.random() * 1.0)
      .addScaledVector(upVec, 1.35 + Math.random() * 0.65)
      .addScaledVector(forwardVec, -0.35 + Math.random() * 0.45);
    s.active = true;
    s.life = 1.2;
  }

  spawnParticle(pos, mat, vx, vy, vz, life, scale = 1, gravity = 15, grow = false) {
    const p = this.particlePool[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particlePool.length;
    p.mesh.material = mat;
    p.mesh.position.copy(pos);
    p.mesh.scale.setScalar(scale);
    p.mesh.visible = true;
    p.vel.set(vx, vy, vz);
    p.gravity = gravity;
    p.grow = grow;
    p.life = life;
    p.maxLife = life;
    p.baseScale = scale;
    p.active = true;
  }

  spawnImpact(point, normal, isFlesh = false, isHeadshot = false) {
    const baseCount = isHeadshot ? 9 : isFlesh ? 6 : 5;
    const count = Math.max(2, Math.round(baseCount * this.particleScale));
    const mat = isHeadshot
      ? this.particleMats.crit
      : isFlesh
        ? this.particleMats.blood
        : this.particleMats.spark;

    const nx = normal ? normal.x * 2.6 : 0;
    const ny = normal ? normal.y * 2.6 : 0;
    const nz = normal ? normal.z * 2.6 : 0;

    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        point,
        mat,
        (Math.random() - 0.5) * 5.8 + nx,
        Math.random() * 3.8 + 0.7 + ny,
        (Math.random() - 0.5) * 5.8 + nz,
        0.26 + Math.random() * 0.22,
        isHeadshot ? 1.25 : 0.85,
      );
    }

    // Add realistic concrete/wood dust puff on surface hits
    if (!isFlesh && normal) {
      for (let k = 0; k < 2; k++) {
        this.spawnParticle(
          point,
          this.particleMats.dust,
          nx * 0.5 + (Math.random() - 0.5) * 1.4,
          0.9 + Math.random() * 0.8,
          nz * 0.5 + (Math.random() - 0.5) * 1.4,
          0.42,
          2.2,
          -1.2,
          true,
        );
      }

      const decal = this.decalPool[this.decalCursor];
      this.decalCursor = (this.decalCursor + 1) % this.decalPool.length;
      decal.position.copy(point).addScaledVector(normal, 0.015);
      _tmpVec.copy(point).add(normal);
      decal.lookAt(_tmpVec);
      decal.rotation.z = Math.random() * Math.PI * 2;
      decal.visible = true;
    }
  }

  spawnExplosion(center, radius = 8) {
    const e = this.explosionPool[this.explosionCursor];
    this.explosionCursor = (this.explosionCursor + 1) % this.explosionPool.length;
    e.sphere.position.copy(center);
    e.sphere.scale.setScalar(1);
    e.mat.opacity = 0.88;
    e.sphere.visible = true;

    e.ring.position.set(center.x, 0.08, center.z);
    e.ring.scale.setScalar(1);
    e.ringMat.opacity = 0.78;
    e.ring.visible = true;

    e.active = true;
    e.life = 0.5;
    e.maxLife = 0.5;
    e.maxScale = radius * 0.85;

    this.explosionLight.position.set(center.x, center.y + 1.3, center.z);
    this.explosionLight.intensity = 32;
    this.explosionLightTimer = 0.45;

    for (let i = 0; i < 20; i++) {
      const isSmoke = i % 3 === 0;
      this.spawnParticle(
        center,
        isSmoke ? this.particleMats.smoke : i % 2 === 0 ? this.particleMats.crit : this.particleMats.fire,
        (Math.random() - 0.5) * 14,
        Math.random() * 10 + 3,
        (Math.random() - 0.5) * 14,
        0.55 + Math.random() * 0.42,
        isSmoke ? 4.2 : 1.7,
        isSmoke ? -2.5 : 14,
        isSmoke,
      );
    }
  }

  throwGrenade(origin, dir) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(this.grenadeBodyGeo, this.grenadeBodyMat);
    const led = new THREE.Mesh(this.grenadeLedGeo, this.grenadeLedMat);
    led.position.y = 0.11;
    group.add(body, led);
    group.position.copy(origin);
    this.scene.add(group);

    const vel = dir.clone().multiplyScalar(19);
    vel.y += 4.5;
    this.grenades.push({ group, led, vel, fuse: 2.2 });
  }

  spawnPickup(type, position) {
    const box = new THREE.Mesh(this.pickupGeo, this.pickupMats[type] || this.pickupMats.ammo);
    box.position.set(position.x, 0.55, position.z);
    this.scene.add(box);
    this.pickups.push({ type, group: box, phase: Math.random() * Math.PI * 2, life: 35 });
  }

  clearAll() {
    for (const t of this.tracerPool) {
      t.active = false;
      t.line.visible = false;
    }
    for (const p of this.particlePool) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const s of this.shellPool) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const d of this.decalPool) {
      d.visible = false;
    }
    for (const e of this.explosionPool) {
      e.active = false;
      e.sphere.visible = false;
      e.ring.visible = false;
    }
    this.explosionLight.intensity = 0;
    this.explosionLightTimer = 0;
    for (const g of this.grenades) this.scene.remove(g.group);
    this.grenades = [];
    for (const pk of this.pickups) this.scene.remove(pk.group);
    this.pickups = [];
  }

  update(dt, colliders, playerPos, onGrenadeExplode, onPickupCollect) {
    for (let i = 0; i < this.tracerPool.length; i++) {
      const t = this.tracerPool[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.line.visible = false;
      }
    }

    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.gravity > 0 && p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.y *= -0.35;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      }
      const ratio = p.life / p.maxLife;
      const sc = p.grow ? p.baseScale * (1 + (1 - ratio) * 1.4) * Math.min(1, ratio * 2.5) : Math.max(0.05, ratio * p.baseScale);
      p.mesh.scale.setScalar(Math.max(0.05, sc));
    }

    for (let i = 0; i < this.shellPool.length; i++) {
      const s = this.shellPool[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += 12 * dt;
      s.mesh.rotation.y += 16 * dt;
      if (s.mesh.position.y < 0.03) {
        s.mesh.position.y = 0.03;
        s.vel.y *= -0.4;
        s.vel.x *= 0.6;
        s.vel.z *= 0.6;
      }
    }

    if (this.explosionLightTimer > 0) {
      this.explosionLightTimer -= dt;
      this.explosionLight.intensity = Math.max(0, (this.explosionLightTimer / 0.45) * 32);
    }
    for (let i = 0; i < this.explosionPool.length; i++) {
      const e = this.explosionPool[i];
      if (!e.active) continue;
      e.life -= dt;
      if (e.life <= 0) {
        e.active = false;
        e.sphere.visible = false;
        e.ring.visible = false;
        continue;
      }
      const p = 1 - e.life / e.maxLife;
      e.sphere.scale.setScalar(1 + p * e.maxScale);
      e.mat.opacity = Math.max(0, (1 - p) * 0.88);
      e.ring.scale.setScalar(1 + p * e.maxScale * 1.9);
      e.ringMat.opacity = Math.max(0, (1 - p) * 0.72);
    }

    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.led.visible = Math.floor(g.fuse * 10) % 2 === 0;
      g.vel.y -= 20 * dt;
      _tmpVec.copy(g.group.position).addScaledVector(g.vel, dt);

      if (_tmpVec.y < 0.14) {
        _tmpVec.y = 0.14;
        g.vel.y *= -0.45;
        g.vel.x *= 0.68;
        g.vel.z *= 0.68;
      }
      for (let j = 0; j < colliders.length; j++) {
        const c = colliders[j];
        if (
          _tmpVec.x > c.minX - 0.14 &&
          _tmpVec.x < c.maxX + 0.14 &&
          _tmpVec.y > c.minY &&
          _tmpVec.y < c.maxY + 0.14 &&
          _tmpVec.z > c.minZ - 0.14 &&
          _tmpVec.z < c.maxZ + 0.14
        ) {
          g.vel.x *= -0.5;
          g.vel.z *= -0.5;
          _tmpVec.copy(g.group.position);
          break;
        }
      }
      g.group.position.copy(_tmpVec);
      g.group.rotation.x += dt * 7;
      g.group.rotation.z += dt * 5;

      if (g.fuse <= 0) {
        const pos = g.group.position.clone();
        this.scene.remove(g.group);
        this.grenades.splice(i, 1);
        this.spawnExplosion(pos, 8.5);
        onGrenadeExplode(pos, 8.5, 165);
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.phase += dt * 2.8;
      pk.group.rotation.y += dt * 1.8;
      pk.group.position.y = 0.48 + Math.sin(pk.phase) * 0.12;

      const dx = pk.group.position.x - playerPos.x;
      const dz = pk.group.position.z - playerPos.z;
      if (dx * dx + dz * dz < 2.2) {
        this.scene.remove(pk.group);
        this.pickups.splice(i, 1);
        onPickupCollect(pk.type);
        continue;
      }
      if (pk.life <= 0) {
        this.scene.remove(pk.group);
        this.pickups.splice(i, 1);
      }
    }
  }
}
