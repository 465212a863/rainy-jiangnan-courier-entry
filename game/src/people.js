// Rainy Jiangnan Courier — the courier and the townsfolk.
// makePerson() builds the shared low-poly figure (robe, belt, straw
// hat, swinging arms and legs); the courier gets a letter satchel, a
// hand lantern with its own light and a red scarf. The Courier class
// owns movement: input vector in, collision against houses/trees and
// the canal rule applied, walk cycle and heading smoothed. Townsfolk
// patrol the two bank streets and greet the courier up close.
window.RJC = window.RJC || {};

RJC.people = (function () {
  const cfg = RJC.config;

  function makePerson(scene, mats, opts) {
    const o = opts || {};
    const robe = new THREE.MeshStandardMaterial({ color: o.robe, roughness: 0.85 });
    const g = new THREE.Group();

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.46, 1.05, 12), robe);
    body.position.y = 0.95;
    body.castShadow = true;
    g.add(body);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.42, 0.16, 12), mats.wood);
    belt.position.y = 0.95;
    g.add(belt);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xe8b98d, roughness: 0.7 }));
    head.position.y = 1.78;
    head.castShadow = true;
    g.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.34, 16),
      new THREE.MeshStandardMaterial({ color: o.hat || 0xc9a86a, roughness: 0.95 }));
    hat.position.y = 2.02;
    hat.castShadow = true;
    g.add(hat);

    function limb(geo, mat, x, y) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, 0);
      g.add(m);
      return m;
    }
    const armGeo = new THREE.CylinderGeometry(0.10, 0.09, 0.78, 8);
    const legGeo = new THREE.CylinderGeometry(0.13, 0.11, 0.55, 8);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x333a40, roughness: 0.9 });
    const parts = {
      g,
      armL: limb(armGeo, robe, -0.46, 1.18),
      armR: limb(armGeo, robe, 0.46, 1.18),
      legL: limb(legGeo, legMat, -0.18, 0.28),
      legR: limb(legGeo, legMat, 0.18, 0.28),
      phase: Math.random() * 9
    };

    if (o.courier) {
      const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9 }));
      satchel.position.set(0.42, 0.92, 0.1);
      satchel.rotation.z = 0.15;
      g.add(satchel);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), mats.lantern);
      lamp.position.set(0.62, 0.78, 0.35);
      g.add(lamp);
      const glow = new THREE.PointLight(0xffa050, 10, 12, 1.8);
      glow.position.set(0.6, 1.1, 0.4);
      g.add(glow);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.10, 8, 16), mats.red);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 1.52;
      g.add(scarf);
    }
    scene.add(g);
    return parts;
  }

  // Swing arms/legs from a phase; amplitude 0 settles to standing.
  function poseWalk(parts, phase, amplitude) {
    const swing = Math.sin(phase) * amplitude;
    parts.armL.rotation.x = swing;
    parts.armR.rotation.x = -swing;
    parts.legL.rotation.x = -swing * 0.85;
    parts.legR.rotation.x = swing * 0.85;
  }

  class Courier {
    constructor(scene, mats, env) {
      this.parts = makePerson(scene, mats, { robe: 0x1f6f6b, hat: 0xc9a86a, courier: true });
      this.env = env;
      this.heading = Math.PI; // facing the bridge (-z)
      this.walkPhase = 0;
      this.moving = false;
      this.reset();
    }
    get pos() { return this.parts.g.position; }
    reset() {
      this.pos.set(0, 0, 8.5);
      this.heading = Math.PI;
      this.parts.g.rotation.y = this.heading;
      poseWalk(this.parts, 0, 0);
    }
    // Push the courier out of house/tree AABBs, keep him inside the
    // town, and enforce the canal rule: water is only crossable on
    // the bridge strip, everywhere else the bank stops him.
    collide(p) {
      const H = cfg.worldHalf;
      p.x = THREE.MathUtils.clamp(p.x, -H, H);
      p.z = THREE.MathUtils.clamp(p.z, -H, H);
      if (Math.abs(p.z) < cfg.canalHalfWidth && Math.abs(p.x) >= cfg.bridgeHalfWidth) {
        p.z = p.z >= 0 ? cfg.canalHalfWidth : -cfg.canalHalfWidth;
      }
      for (const c of this.env.colliders) {
        const dx = p.x - c.x, dz = p.z - c.z;
        if (Math.abs(dx) < c.hw && Math.abs(dz) < c.hd) {
          const pushX = c.hw - Math.abs(dx);
          const pushZ = c.hd - Math.abs(dz);
          if (pushX < pushZ) p.x = c.x + Math.sign(dx || 1) * c.hw;
          else p.z = c.z + Math.sign(dz || 1) * c.hd;
        }
      }
    }
    // input: {x, z} in world axes (already camera-relative), sprint bool.
    update(dt, input, sprint) {
      const len = Math.hypot(input.x, input.z);
      this.moving = len > 0.12;
      if (this.moving) {
        const scale = 1 / Math.max(1, len);
        const speed = sprint ? 11.5 : 6.8;
        this.pos.x += input.x * scale * speed * dt;
        this.pos.z += input.z * scale * speed * dt;
        this.collide(this.pos);
        // Turn toward travel direction along the shortest arc.
        let delta = Math.atan2(input.x, input.z) - this.heading;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        this.heading += delta * Math.min(1, dt * 12);
        this.walkPhase += dt * (sprint ? 13 : 9);
      }
      const bob = this.moving ? Math.abs(Math.sin(this.walkPhase)) * 0.09 : 0;
      this.pos.y = this.env.bridgeHeight(this.pos.z) + bob;
      this.parts.g.rotation.y = this.heading;
      poseWalk(this.parts, this.walkPhase, this.moving ? 0.65 : 0);
    }
  }

  // Nine townsfolk strolling the two bank streets. Each carries a
  // name and a line from config; when the courier comes within
  // greeting range (and the per-person cooldown has passed) the
  // onGreet callback fires so main can show the speech panel.
  function makeTownsfolk(scene, mats) {
    const robeColors = [0x7a4a6b, 0x4a5d8a, 0x8a6d3b, 0x5b7a4a, 0x9a4a3a,
                        0x3a6b7a, 0x6b5b8a, 0x7a7a4a, 0x8a5a6b];
    return cfg.folk.map((folk, i) => {
      const parts = makePerson(scene, mats, { robe: robeColors[i % robeColors.length], hat: 0x8a7a5a });
      const laneZ = (i % 2 ? -8.5 : 8.5) + (Math.random() - 0.5) * 2.4;
      parts.g.position.set((Math.random() - 0.5) * 72, 0, laneZ);
      return {
        parts, name: folk.name, line: folk.line, laneZ,
        dir: Math.random() < 0.5 ? -1 : 1,
        speed: 1.1 + Math.random() * 1.1,
        greetCooldown: 0
      };
    });
  }

  function updateTownsfolk(folk, dt, t, courierPos, onGreet) {
    for (const person of folk) {
      const g = person.parts.g;
      g.position.x += person.dir * person.speed * dt;
      if (g.position.x > cfg.worldHalf - 3) person.dir = -1;
      if (g.position.x < -cfg.worldHalf + 3) person.dir = 1;
      g.rotation.y = person.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      poseWalk(person.parts, t * 6 + person.parts.phase, 0.5);
      g.position.y = Math.abs(Math.sin(t * 6 + person.parts.phase)) * 0.05;
      person.greetCooldown -= dt;
      if (onGreet && person.greetCooldown <= 0) {
        const near = Math.hypot(g.position.x - courierPos.x, g.position.z - courierPos.z);
        if (near < 3.2) {
          person.greetCooldown = 14;
          onGreet(person);
        }
      }
    }
  }

  return { makePerson, Courier, makeTownsfolk, updateTownsfolk };
})();
