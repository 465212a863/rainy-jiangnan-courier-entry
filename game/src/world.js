// Rainy Jiangnan Courier — the water town itself.
// Builds every static thing in the scene: ground, canal and stone
// arch bridge, two banks of white-walled grey-tile houses with lit
// windows and shop signs, lantern poles (a capped number carry real
// point lights), willows, drifting black-awning boats, distant
// mountains, the moon and the rain particle field. Returns an `env`
// handle the rest of the game animates and collides against.
window.RJC = window.RJC || {};

RJC.world = (function () {
  const cfg = RJC.config;

  function palette() {
    const std = (color, extra) =>
      new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9 }, extra));
    return {
      wall: std(0xe8e0cc), wallDim: std(0xd9cdb2),
      roof: std(0x3d4a52, { roughness: 0.85 }), roofDim: std(0x2f3c44, { roughness: 0.85 }),
      wood: std(0x6b4a2f), stone: std(0x7d8a90, { roughness: 0.95 }),
      street: std(0x4c5a60, { roughness: 0.7 }), grass: std(0x2c4638, { roughness: 1 }),
      leaf: std(0x2e5d3a, { roughness: 1 }),
      water: std(0x17506b, { roughness: 0.15, metalness: 0.55, transparent: true, opacity: 0.92 }),
      lantern: std(0xff5a3c, { emissive: 0xff6a2a, emissiveIntensity: 1.6, roughness: 0.5 }),
      windowGlow: std(0xffc46b, { emissive: 0xffa63c, emissiveIntensity: 1.1 }),
      gold: std(0xffc93c, { emissive: 0xcc8800, emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.3 }),
      red: std(0xa83226, { roughness: 0.8 })
    };
  }

  function build(scene) {
    const M = palette();
    const colliders = [];      // AABBs: {x, z, hw, hd}
    const lanternLights = [];  // real PointLights, capped for perf
    const boats = [];
    const H = cfg.worldHalf;

    function box(w, h, d, mat, x, y, z, parent, shadow) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      if (shadow !== false) { mesh.castShadow = true; mesh.receiveShadow = true; }
      (parent || scene).add(mesh);
      return mesh;
    }
    function flat(w, d, mat, x, y, z) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    }

    // --- ground, canal, streets -------------------------------------
    flat(H * 2 + 30, H * 2 + 30, M.grass, 0, 0, 0);
    const river = flat(H * 2 + 30, 10, M.water, 0, 0.06, 0);
    river.receiveShadow = false;
    for (const z of [-5.4, 5.4]) box(H * 2 + 30, 0.5, 0.9, M.stone, 0, 0.22, z);
    for (const z of [-8.5, 8.5]) flat(H * 2, 5.4, M.street, 0, 0.03, z);
    flat(6, H * 2, M.street, 0, 0.025, 0); // main street over the bridge

    // --- stone arch bridge ------------------------------------------
    // Deck height follows a cosine arch; bridgeHeight() is the same
    // curve, so feet and seals sit exactly on the stones.
    function bridgeHeight(z) {
      if (Math.abs(z) > cfg.canalHalfWidth) return 0;
      return 0.55 + Math.cos(z / cfg.canalHalfWidth * Math.PI / 2) * 1.15;
    }
    const bridge = new THREE.Group();
    scene.add(bridge);
    for (let i = -5; i <= 5; i++) {
      const z = i * 1.08;
      box(5.6, 0.35, 1.15, M.stone, 0, bridgeHeight(z) - 0.2, z, bridge);
      if (i % 2 === 0) {
        for (const x of [-2.65, 2.65]) {
          box(0.28, 0.95, 0.28, M.stone, x, bridgeHeight(z) + 0.35, z, bridge);
        }
      }
    }
    // Guardian lions at the four bridge feet (sphere on a plinth).
    for (const x of [-3.6, 3.6]) for (const z of [-6.4, 6.4]) {
      box(0.8, 0.7, 0.8, M.stone, x, 0.35, z);
      const lion = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), M.stone);
      lion.position.set(x, 1.05, z);
      lion.castShadow = true;
      scene.add(lion);
    }

    // --- lanterns ----------------------------------------------------
    function lantern(x, y, z, withLight) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), M.lantern);
      globe.scale.y = 0.85;
      g.add(globe);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10), M.gold);
      cap.position.y = 0.32;
      g.add(cap);
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.4, 6), M.red);
      tassel.position.y = -0.45;
      g.add(tassel);
      scene.add(g);
      if (withLight && lanternLights.length < 10) {
        const light = new THREE.PointLight(0xff9040, 14, 17, 1.8);
        light.position.set(x, y, z);
        scene.add(light);
        lanternLights.push(light);
      }
      return g;
    }

    // --- houses ------------------------------------------------------
    // A proper gabled tile roof: two sloped slabs meeting at a ridge
    // beam, with triangular gable ends closing the walls. The slope
    // angle comes from the house depth, so wide houses get shallow
    // roofs and narrow ones steep roofs, like the real town.
    function roof(w, h, d, mat, gableMat) {
      const g = new THREE.Group();
      const slopeLen = Math.hypot(d / 2, h) + 0.35; // slight eave overhang
      const slopeAngle = Math.atan2(h, d / 2);
      for (const side of [-1, 1]) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, slopeLen), mat);
        slab.position.set(0, h / 2, side * d / 4);
        slab.rotation.x = side * slopeAngle;
        slab.castShadow = true;
        slab.receiveShadow = true;
        g.add(slab);
      }
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.2, 0.34), mat);
      ridge.position.y = h + 0.04;
      ridge.castShadow = true;
      g.add(ridge);
      // Gable triangles at both ends, in wall plaster.
      const tri = new THREE.Shape();
      tri.moveTo(-d / 2, 0);
      tri.lineTo(d / 2, 0);
      tri.lineTo(0, h);
      tri.closePath();
      const triGeo = new THREE.ShapeGeometry(tri);
      for (const side of [-1, 1]) {
        const gable = new THREE.Mesh(triGeo, gableMat);
        gable.rotation.y = side * Math.PI / 2;
        gable.position.x = side * (w / 2 - 0.55);
        g.add(gable);
      }
      return g;
    }

    const signColors = [0xa83226, 0x1f5f5b, 0x8a6d1f, 0x35507a, 0x6b2d5b];
    function house(x, z, w, d, h, faceDir, signIndex) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      scene.add(g);
      box(w, h, d, Math.random() < 0.5 ? M.wall : M.wallDim, 0, h / 2, 0, g);
      const roofH = Math.min(2.2, w * 0.34);
      const wallMat = Math.random() < 0.5 ? M.wall : M.wallDim;
      const r = roof(w + 1.1, roofH, d + 1.1,
                     Math.random() < 0.5 ? M.roof : M.roofDim, wallMat);
      r.position.y = h - 0.05; // eaves rest on the wall top
      g.add(r);
      const faceZ = faceDir * (d / 2 + 0.03);
      box(1.1, 2.0, 0.08, M.wood, 0, 1.0, faceZ, g, false); // door
      for (const wx of [-w / 4, w / 4]) {
        if (Math.abs(wx) > 0.9) box(1.0, 1.1, 0.08, M.windowGlow, wx, h * 0.58, faceZ, g, false);
        if (h > 4.2) box(0.9, 1.0, 0.08, M.windowGlow, wx, h * 0.82, faceZ, g, false);
      }
      if (signIndex !== undefined) {
        const signMat = new THREE.MeshStandardMaterial({
          color: signColors[signIndex % signColors.length], roughness: 0.7 });
        box(0.55, 2.4, 0.12, signMat, w / 2 - 0.5, h * 0.62, faceDir * (d / 2 + 0.35), g, false);
      }
      lantern(x - w / 2 + 0.4, 2.6, z + faceDir * (d / 2 + 0.55));
      lantern(x + w / 2 - 0.4, 2.6, z + faceDir * (d / 2 + 0.55));
      colliders.push({ x, z, hw: w / 2 + 0.35, hd: d / 2 + 0.35 });
    }

    let sign = 0;
    for (const side of [-1, 1]) {
      for (let x = -40; x <= 40; x += 8.6) {          // canal-front row
        if (Math.abs(x) < 6) continue;                 // keep bridge clear
        house(x + (Math.random() - 0.5) * 1.2, side * 14.5,
              6.4 + Math.random() * 1.6, 6, 3.6 + Math.random() * 2.6, -side, sign++);
      }
      for (let x = -38; x <= 38; x += 10.5) {         // two back rows
        if (Math.abs(x) < 7) continue;
        house(x, side * 25, 7.5, 7, 4 + Math.random() * 3, -side);
        house(x + 4, side * 36, 8, 7, 3.6 + Math.random() * 2.4, -side);
      }
    }
    // Street lantern poles along both banks; these carry the lights.
    for (let x = -36; x <= 36; x += 12) {
      for (const z of [-6.8, 6.8]) {
        if (Math.abs(x) < 4) continue;
        box(0.16, 3.6, 0.16, M.wood, x, 1.8, z);
        lantern(x, 3.7, z, true);
      }
    }
    lantern(-3.4, 3.4, 0, true);
    lantern(3.4, 3.4, 0, true);

    // --- willows -----------------------------------------------------
    function willow(x, z) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      scene.add(g);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.6, 8), M.wood);
      trunk.position.y = 1.3;
      trunk.castShadow = true;
      g.add(trunk);
      for (let i = 0; i < 7; i++) {                    // drooping strands
        const a = i / 7 * Math.PI * 2;
        const strand = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.2, 7), M.leaf);
        strand.position.set(Math.cos(a) * 1.15, 2.5, Math.sin(a) * 1.15);
        strand.rotation.x = Math.PI;
        strand.castShadow = true;
        g.add(strand);
      }
      const crown = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), M.leaf);
      crown.position.y = 4.1;
      crown.scale.y = 0.75;
      crown.castShadow = true;
      g.add(crown);
      colliders.push({ x, z, hw: 0.55, hd: 0.55 });
    }
    [[-16, -6.6], [18, -6.6], [-26, 6.6], [28, 6.6],
     [-8, 6.6], [10, -6.6], [-34, -6.6], [36, 6.6]].forEach(p => willow(p[0], p[1]));

    // --- boats, mountains, moon --------------------------------------
    function boat(x, z, dir) {
      const g = new THREE.Group();
      g.position.set(x, 0.15, z);
      scene.add(g);
      box(4.6, 0.5, 1.5, M.wood, 0, 0.25, 0, g);
      const canopy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.85, 2.4, 12, 1, false, 0, Math.PI), M.roofDim);
      canopy.rotation.set(0, Math.PI / 2, Math.PI / 2);
      canopy.position.y = 0.55;
      g.add(canopy);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), M.lantern);
      lamp.position.set(2.1, 1.0, 0);
      g.add(lamp);
      boats.push({ g, dir, speed: 0.7 + Math.random() * 0.5, phase: Math.random() * 9 });
    }
    boat(-24, -2.2, 1); boat(14, 2.4, -1); boat(34, -2.2, 1);

    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(26 + Math.random() * 14, 20 + Math.random() * 13, 6),
        new THREE.MeshStandardMaterial({ color: 0x1c3542, roughness: 1 }));
      peak.position.set(Math.cos(a) * 105, 6, Math.sin(a) * 105);
      scene.add(peak);
    }
    const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xf6ead0 }));
    moonMesh.position.set(-62, 48, -78);
    scene.add(moonMesh);

    // --- rain ---------------------------------------------------------
    // One Points cloud recycled around the courier, so the shower
    // feels endless without covering the whole map. The weather
    // module drives fall speed and opacity.
    const RAIN_N = 1600;
    const rainPos = new Float32Array(RAIN_N * 3);
    for (let i = 0; i < RAIN_N; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 110;
      rainPos[i * 3 + 1] = Math.random() * 34;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xaecfe0, size: 0.16, transparent: true, opacity: 0.55 });
    scene.add(new THREE.Points(rainGeo, rainMat));

    function updateRain(dt, center, fallSpeed, opacity) {
      rainMat.opacity = opacity;
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_N; i++) {
        arr[i * 3 + 1] -= fallSpeed * dt;
        arr[i * 3] += 3.5 * dt; // slanting wind
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 32;
          arr[i * 3] = center.x + (Math.random() - 0.5) * 90;
          arr[i * 3 + 2] = center.z + (Math.random() - 0.5) * 90;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    function updateBoats(dt, t) {
      for (const b of boats) {
        b.g.position.x += b.dir * b.speed * dt;
        b.g.position.y = 0.15 + Math.sin(t * 1.4 + b.phase) * 0.07;
        b.g.rotation.z = Math.sin(t + b.phase) * 0.03;
        if (b.g.position.x > H + 16) b.g.position.x = -H - 16;
        if (b.g.position.x < -H - 16) b.g.position.x = H + 16;
      }
    }

    // Lantern flames breathe; in a downpour they gutter harder.
    function updateLanterns(t, gutter) {
      lanternLights.forEach((light, i) => {
        light.intensity = 13 + Math.sin(t * 7 + i * 2.3) * (2.2 + gutter * 3.5);
      });
    }

    return {
      materials: M, colliders, lanternLights, boats,
      bridgeHeight, updateRain, updateBoats, updateLanterns
    };
  }

  return { build };
})();
