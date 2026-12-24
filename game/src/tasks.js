// Rainy Jiangnan Courier — the delivery route and the seal codex.
// Quest owns the glowing destination marker (ring, light beam,
// spinning envelope), the twelve collectible seals, delivery and
// pickup detection, scoring, and the minimap. It reports events
// through callbacks so main.js stays in charge of HUD and state.
window.RJC = window.RJC || {};

RJC.tasks = (function () {
  const cfg = RJC.config;

  class Quest {
    constructor(scene, mats, env) {
      this.scene = scene;
      this.env = env;
      this.delivered = 0;
      this.score = 0;
      this.codex = []; // names of seals collected, in pickup order
      this.buildMarker(mats);
      this.buildSeals(mats);
    }

    buildMarker(mats) {
      const marker = new THREE.Group();
      this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.13, 10, 36), mats.gold);
      this.ring.rotation.x = Math.PI / 2;
      this.ring.position.y = 0.25;
      marker.add(this.ring);
      this.beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.95, 15, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0.2,
                                      side: THREE.DoubleSide, depthWrite: false }));
      this.beam.position.y = 7.5;
      marker.add(this.beam);
      this.envelope = new THREE.Group();
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xf3e3bc, roughness: 0.6 }));
      this.envelope.add(paper);
      const stamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.1), mats.red);
      this.envelope.add(stamp);
      this.envelope.position.y = 2.3;
      marker.add(this.envelope);
      const glow = new THREE.PointLight(0xffc93c, 16, 16, 1.8);
      glow.position.y = 2.5;
      marker.add(glow);
      this.marker = marker;
      this.scene.add(marker);
    }

    buildSeals(mats) {
      this.seals = cfg.seals.map(spec => {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 6), mats.gold);
        mesh.rotation.x = Math.PI / 2.4;
        const baseY = 1.15 + this.env.bridgeHeight(spec.z) * 0.7;
        mesh.position.set(spec.x, baseY, spec.z);
        mesh.castShadow = true;
        this.scene.add(mesh);
        return { name: spec.name, mesh, baseY, taken: false };
      });
    }

    get currentStop() {
      return this.delivered < cfg.stops.length ? cfg.stops[this.delivered] : null;
    }
    get finished() { return this.delivered >= cfg.stops.length; }

    reset() {
      this.delivered = 0;
      this.score = 0;
      this.codex = [];
      for (const seal of this.seals) {
        seal.taken = false;
        seal.mesh.visible = true;
      }
      this.placeMarker();
    }

    placeMarker() {
      const stop = this.currentStop;
      this.marker.visible = !!stop;
      if (stop) this.marker.position.set(stop.x, 0, stop.z);
    }

    // Idle animation: pulsing ring, bobbing envelope, spinning seals.
    animate(t, dt) {
      if (this.marker.visible) {
        this.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.12);
        this.envelope.position.y = 2.3 + Math.sin(t * 2.4) * 0.28;
        this.envelope.rotation.y = t * 1.6;
        this.beam.material.opacity = 0.16 + Math.sin(t * 3) * 0.06;
      }
      for (const seal of this.seals) {
        if (seal.taken) continue;
        seal.mesh.rotation.y += dt * 2.4;
        seal.mesh.position.y = seal.baseY + Math.sin(t * 2.6 + seal.mesh.position.x) * 0.16;
      }
    }

    // Returns metres to the current stop (Infinity when finished).
    distanceToStop(pos) {
      const stop = this.currentStop;
      return stop ? Math.hypot(pos.x - stop.x, pos.z - stop.z) : Infinity;
    }

    // Check delivery + pickups for this frame. `timeLeft` feeds the
    // speed bonus. Events: onDeliver(stop, gained, nextStop),
    // onSeal(seal, codexCount). Returns true when the route finished
    // on this frame.
    check(pos, timeLeft, events) {
      const stop = this.currentStop;
      let justFinished = false;
      if (stop && this.distanceToStop(pos) < 2.1) {
        const speedBonus = Math.round((timeLeft / cfg.roundSeconds) *
                                       cfg.scoring.speedBonusMax);
        const gained = cfg.scoring.deliveryBase + Math.max(0, speedBonus);
        this.score += gained;
        this.delivered += 1;
        this.placeMarker();
        justFinished = this.finished;
        if (events.onDeliver) events.onDeliver(stop, gained, this.currentStop);
      }
      for (const seal of this.seals) {
        if (seal.taken) continue;
        const near = Math.hypot(pos.x - seal.mesh.position.x,
                                pos.z - seal.mesh.position.z);
        if (near < 1.5) {
          seal.taken = true;
          seal.mesh.visible = false;
          this.codex.push(seal.name);
          this.score += cfg.scoring.seal;
          if (events.onSeal) events.onSeal(seal, this.codex.length);
        }
      }
      return justFinished;
    }

    addTimeBonus(timeLeft) {
      const bonus = Math.max(0, Math.round(timeLeft)) * cfg.scoring.timeBonusPerSecond;
      this.score += bonus;
      return bonus;
    }

    rankLabel() {
      for (const rank of cfg.scoring.ranks) {
        if (this.score >= rank.min) return rank.label;
      }
      return '';
    }

    // Minimap: grass, canal, bridge, house blocks, untaken seals as
    // gold dots, the pulsing red target and the courier in teal.
    drawMinimap(ctx2d, size, courierPos, nowMs) {
      const H = cfg.worldHalf;
      const scale = size / (H * 2 + 8);
      const cx = size / 2, cy = size / 2;
      const px = x => cx + x * scale;
      const py = z => cy + z * scale;
      ctx2d.clearRect(0, 0, size, size);
      ctx2d.fillStyle = '#1d3a2e';
      ctx2d.fillRect(0, 0, size, size);
      ctx2d.fillStyle = '#17506b';                       // canal
      ctx2d.fillRect(0, py(-5), size, 10 * scale);
      ctx2d.fillStyle = '#7d8a90';                       // bridge
      ctx2d.fillRect(px(-cfg.bridgeHalfWidth), py(-6),
                     cfg.bridgeHalfWidth * 2 * scale, 12 * scale);
      ctx2d.fillStyle = 'rgba(232,224,204,.55)';         // houses
      for (const c of this.env.colliders) {
        if (c.hw > 2) {
          ctx2d.fillRect(px(c.x - c.hw), py(c.z - c.hd),
                         c.hw * 2 * scale, c.hd * 2 * scale);
        }
      }
      ctx2d.fillStyle = '#ffc93c';                       // seals
      for (const seal of this.seals) {
        if (seal.taken) continue;
        ctx2d.beginPath();
        ctx2d.arc(px(seal.mesh.position.x), py(seal.mesh.position.z), 2, 0, 7);
        ctx2d.fill();
      }
      const stop = this.currentStop;                     // target
      if (stop) {
        const pulse = 3.5 + Math.sin(nowMs / 220) * 1.6;
        ctx2d.fillStyle = '#ff5a3c';
        ctx2d.beginPath();
        ctx2d.arc(px(stop.x), py(stop.z), pulse, 0, 7);
        ctx2d.fill();
        ctx2d.strokeStyle = '#ffd98a';
        ctx2d.beginPath();
        ctx2d.arc(px(stop.x), py(stop.z), pulse + 3, 0, 7);
        ctx2d.stroke();
      }
      ctx2d.fillStyle = '#3ce0c8';                       // courier
      ctx2d.beginPath();
      ctx2d.arc(px(courierPos.x), py(courierPos.z), 3.6, 0, 7);
      ctx2d.fill();
      ctx2d.strokeStyle = '#fff';
      ctx2d.lineWidth = 1.4;
      ctx2d.stroke();
    }
  }

  return { Quest };
})();
