import * as THREE from "three";

const _tmpVec = new THREE.Vector3();

export class CombatEffects {
  constructor(scene) {
    this.scene = scene;
    this.grenades = [];
    this.pickups = [];

    // Shared geometries & materials (ZERO runtime allocations during combat)
    this.shellGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.032, 5);
    this.shellMat = new THREE.MeshLambertMaterial({ color: 0xd9a84e });

    this.sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    this.particleMats = {
      spark: new THREE.MeshBasicMaterial({ color: 0xffc66d }),
      blood: new THREE.MeshBasicMaterial({ color: 0xd91c34 }),
      crit: new THREE.MeshBasicMaterial({ color: 0xffd22a }),
      fire: new THREE.MeshBasicMaterial({ color: 0xff6b1a }),
      smoke: new THREE.MeshBasicMaterial({ color: 0x262930 }),
    };

    this.decalGeo = new THREE.CircleGeometry(0.065, 6);
    this.decalMat = new THREE.MeshBasicMaterial({
      color: 0x0b0c10,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    this.grenadeBodyGeo = new THREE.SphereGeometry(0.11, 8, 8);
    this.grenadeBodyMat = new THREE.MeshLambertMaterial({ color: 0x3a4c36 });
    this.grenadeLedGeo = new THREE.SphereGeometry(0.035, 5, 5);
    this.grenadeLedMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });

    this.pickupGeo = new THREE.BoxGeometry(0.55, 0.36, 0.42);
    this.pickupMats = {
      medkit: new THREE.MeshLambertMaterial({ color: 0x22c55e, emissive: 0x0f5c2a }),
      armor: new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0e4f73 }),
      ammo: new THREE.MeshLambertMaterial({ color: 0xfacc15, emissive: 0x6b5608 }),
    };

    // Pre-allocated Tracer Pool (24 lines updated in-place)
    this.tracerPool = [];
    this.tracerCursor = 0;
    const playerTracerMat = new THREE.LineBasicMaterial({ color: 0xffe08a });
    const enemyTracerMat = new THREE.LineBasicMaterial({ color: 0xff5533 });
    this.tracerMats = { player: playerTracerMat, enemy: enemyTracerMat };

    for (let i = 0; i < 24; i++) {
      const positions = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(geo, playerTracerMat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this.tracerPool.push({ line, geo, positions, active: false, life: 0 });
    }

    // Pre-allocated Particle Pool (72 reusable meshes)
    this.particlePool = [];
    this.particleCursor = 0;
    for (let i = 0; i < 72; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, this.particleMats.spark);
      mesh.visible = false;
      scene.add(mesh);
      this.particlePool.push({
        mesh,
        vel: new THREE.Vector3(),
        active: false,
        life: 0,
        maxLife: 0.5,
        baseScale: 1,
      });
    }

    // Pre-allocated Shell Casing Pool (20 reusable meshes)
    this.shellPool = [];
    this.shellCursor = 0;
    for (let i = 0; i < 20; i++) {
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

    // Pre-allocated Bullet-Hole Decal Pool (36 reusable meshes)
    this.decalPool = [];
    this.decalCursor = 0;
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(this.decalGeo, this.decalMat);
      mesh.visible = false;
      scene.add(mesh);
      this.decalPool.push(mesh);
    }

    // Pre-allocated Explosion Fireballs (4) + ONE permanent reusable PointLight
    // Keeping the PointLight mounted at intensity=0 prevents Three.js shader recompiles!
    this.explosionLight = new THREE.PointLight(0xff8822, 0, 22, 1.5);
    this.explosionLight.position.set(0, -50, 0);
    scene.add(this.explosionLight);
    this.explosionLightTimer = 0;

    this.explosionGeo = new THREE.SphereGeometry(0.6, 10, 10);
    this.explosionPool = [];
    this.explosionCursor = 0;
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff6b1a,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const sphere = new THREE.Mesh(this.explosionGeo, mat);
      sphere.visible = false;
      scene.add(sphere);
      this.explosionPool.push({
        sphere,
        mat,
        active: false,
        life: 0,
        maxLife: 0.45,
        maxScale: 6,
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
    t.life = 0.075;
  }

  spawnShellCasing(origin, rightVec, upVec, forwardVec) {
    const s = this.shellPool[this.shellCursor];
    this.shellCursor = (this.shellCursor + 1) % this.shellPool.length;
    s.mesh.position.copy(origin);
    s.mesh.rotation.set(0, 0, 0);
    s.mesh.visible = true;
    s.vel
      .set(0, 0, 0)
      .addScaledVector(rightVec, 2.0 + Math.random() * 1.1)
      .addScaledVector(upVec, 1.3 + Math.random() * 0.7)
      .addScaledVector(forwardVec, -0.4 + Math.random() * 0.5);
    s.active = true;
    s.life = 1.1;
  }

  spawnParticle(pos, mat, vx, vy, vz, life, scale = 1) {
    const p = this.particlePool[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particlePool.length;
    p.mesh.material = mat;
    p.mesh.position.copy(pos);
    p.mesh.scale.setScalar(scale);
    p.mesh.visible = true;
    p.vel.set(vx, vy, vz);
    p.life = life;
    p.maxLife = life;
    p.baseScale = scale;
    p.active = true;
  }

  spawnImpact(point, normal, isFlesh = false, isHeadshot = false) {
    const count = isHeadshot ? 8 : isFlesh ? 5 : 4;
    const mat = isHeadshot
      ? this.particleMats.crit
      : isFlesh
        ? this.particleMats.blood
        : this.particleMats.spark;

    const nx = normal ? normal.x * 2.4 : 0;
    const ny = normal ? normal.y * 2.4 : 0;
    const nz = normal ? normal.z * 2.4 : 0;

    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        point,
        mat,
        (Math.random() - 0.5) * 5.5 + nx,
        Math.random() * 3.6 + 0.8 + ny,
        (Math.random() - 0.5) * 5.5 + nz,
        0.28 + Math.random() * 0.2,
        isHeadshot ? 1.25 : 0.9,
      );
    }

    if (!isFlesh && normal) {
      const decal = this.decalPool[this.decalCursor];
      this.decalCursor = (this.decalCursor + 1) % this.decalPool.length;
      decal.position.copy(point).addScaledVector(normal, 0.015);
      _tmpVec.copy(point).add(normal);
      decal.lookAt(_tmpVec);
      decal.visible = true;
    }
  }

  spawnExplosion(center, radius = 8) {
    const e = this.explosionPool[this.explosionCursor];
    this.explosionCursor = (this.explosionCursor + 1) % this.explosionPool.length;
    e.sphere.position.copy(center);
    e.sphere.scale.setScalar(1);
    e.mat.opacity = 0.85;
    e.sphere.visible = true;
    e.active = true;
    e.life = 0.48;
    e.maxLife = 0.48;
    e.maxScale = radius * 0.8;

    this.explosionLight.position.set(center.x, center.y + 1.2, center.z);
    this.explosionLight.intensity = 28;
    this.explosionLightTimer = 0.42;

    for (let i = 0; i < 16; i++) {
      const isSmoke = i % 3 === 0;
      this.spawnParticle(
        center,
        isSmoke ? this.particleMats.smoke : i % 2 === 0 ? this.particleMats.crit : this.particleMats.fire,
        (Math.random() - 0.5) * 14,
        Math.random() * 10 + 3,
        (Math.random() - 0.5) * 14,
        0.55 + Math.random() * 0.35,
        isSmoke ? 3.8 : 1.8,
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
    }
    this.explosionLight.intensity = 0;
    this.explosionLightTimer = 0;
    for (const g of this.grenades) this.scene.remove(g.group);
    this.grenades = [];
    for (const pk of this.pickups) this.scene.remove(pk.group);
    this.pickups = [];
  }

  update(dt, colliders, playerPos, onGrenadeExplode, onPickupCollect) {
    // Tracers
    for (let i = 0; i < this.tracerPool.length; i++) {
      const t = this.tracerPool[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.line.visible = false;
      }
    }

    // Particles (scale-down fade avoids per-particle material opacity changes)
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 15 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.y *= -0.35;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      }
      const sc = Math.max(0.05, (p.life / p.maxLife) * p.baseScale);
      p.mesh.scale.setScalar(sc);
    }

    // Shell casings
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

    // Explosions
    if (this.explosionLightTimer > 0) {
      this.explosionLightTimer -= dt;
      this.explosionLight.intensity = Math.max(0, (this.explosionLightTimer / 0.42) * 28);
    }
    for (let i = 0; i < this.explosionPool.length; i++) {
      const e = this.explosionPool[i];
      if (!e.active) continue;
      e.life -= dt;
      if (e.life <= 0) {
        e.active = false;
        e.sphere.visible = false;
        continue;
      }
      const p = 1 - e.life / e.maxLife;
      e.sphere.scale.setScalar(1 + p * e.maxScale);
      e.mat.opacity = Math.max(0, (1 - p) * 0.85);
    }

    // Frag grenades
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

    // Pickups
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
