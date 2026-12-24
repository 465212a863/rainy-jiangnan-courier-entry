// Rainy Jiangnan Courier — entry point and game loop.
// The town, people, quest, weather and sound live in their own
// modules (config / audio / world / people / tasks / weather, loaded
// before this file as classic scripts so file:// play works). This
// file wires them together: renderer and lights, keyboard + touch
// input, the menu/playing/ended state machine, HUD updates, speech
// panel for townsfolk and recipients, and the follow/menu cameras.
(function () {
  const cfg = RJC.config;
  const $ = id => document.getElementById(id);

  // --- renderer, scene, lights --------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('game').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10222e);
  scene.fog = new THREE.FogExp2(0x142a36, 0.011);
  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 300);
  camera.position.set(0, 16, 26);

  const hemi = new THREE.HemisphereLight(0x9fc4d8, 0x2a2018, 0.85);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xbcd8ee, 1.1);
  moon.position.set(-30, 45, -20);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -55;
  moon.shadow.camera.right = 55;
  moon.shadow.camera.top = 55;
  moon.shadow.camera.bottom = -55;
  scene.add(moon);
  scene.add(new THREE.AmbientLight(0x33454f, 0.6));

  // --- world and actors ----------------------------------------------
  const env = RJC.world.build(scene);
  const courier = new RJC.people.Courier(scene, env.materials, env);
  const townsfolk = RJC.people.makeTownsfolk(scene, env.materials);
  const quest = new RJC.tasks.Quest(scene, env.materials, env);
  const weather = new RJC.weather.Weather(scene, env, hemi, () => RJC.audio.thunder());
  const minimapCtx = $('minimap').getContext('2d');

  // --- state ----------------------------------------------------------
  let state = 'menu'; // menu | playing | ended
  let timeLeft = cfg.roundSeconds;
  let lastTickSecond = -1;
  let shownWeather = '';

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.style.opacity = 1;
    clearTimeout(el._hide);
    el._hide = setTimeout(() => { el.style.opacity = 0; }, 1900);
  }

  // Speech panel: recipient thanks and townsfolk small talk.
  function speak(name, line) {
    const el = $('speech');
    el.innerHTML = '<b>' + name + '</b>：' + line;
    el.style.opacity = 1;
    clearTimeout(el._hide);
    el._hide = setTimeout(() => { el.style.opacity = 0; }, 3400);
  }

  function refreshHud() {
    $('letters').textContent = quest.delivered + '/' + cfg.stops.length;
    $('score').textContent = quest.score;
    const stop = quest.currentStop;
    $('questName').textContent = stop ? stop.name : '全部送达';
    if (weather.label !== shownWeather) {
      shownWeather = weather.label;
      $('weather').textContent = shownWeather;
    }
  }

  function startGame() {
    RJC.audio.init();
    timeLeft = cfg.roundSeconds;
    lastTickSecond = -1;
    quest.reset();
    courier.reset();
    $('time').textContent = cfg.roundSeconds;
    $('startScreen').style.display = 'none';
    $('endScreen').style.display = 'none';
    state = 'playing';
    refreshHud();
    toast('✉️ 第一封信：送到' + cfg.stops[0].name + '！');
    RJC.audio.start();
  }

  function endGame(win) {
    state = 'ended';
    const timeBonus = win ? quest.addTimeBonus(timeLeft) : 0;
    refreshHud();
    $('endTitle').textContent = win ? '🎉 五封信全送达！' : '⏰ 雨夜打烊了';
    $('endSub').textContent = win
      ? '信差之名，名不虚传'
      : '还剩 ' + (cfg.stops.length - quest.delivered) + ' 封信，明晚再战';
    const codexLine = quest.codex.length
      ? '印章图鉴 <b>' + quest.codex.length + ' / ' + cfg.seals.length + '</b>：' +
        quest.codex.join(' · ') + '<br>'
      : '印章图鉴 <b>0 / ' + cfg.seals.length + '</b>（金印多在巷子口）<br>';
    $('endStats').innerHTML =
      '送达信件 <b>' + quest.delivered + ' / ' + cfg.stops.length + '</b><br>' +
      codexLine +
      (win ? '剩余时间奖励 <b>+' + timeBonus + '</b><br>' : '') +
      '最终得分 <b>' + quest.score + '</b> ' + quest.rankLabel();
    $('endScreen').style.display = 'flex';
    if (win) RJC.audio.deliver(cfg.stops.length);
  }

  $('startBtn').onclick = startGame;
  $('restartBtn').onclick = startGame;

  // --- input -----------------------------------------------------------
  const keys = {};
  let joyVec = { x: 0, y: 0 };
  let touchRun = false;
  addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    if (e.key.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  const joy = $('joy'), knob = $('joyKnob');
  let joyId = null;
  function joyMove(touch) {
    const r = joy.getBoundingClientRect();
    let dx = touch.clientX - (r.left + r.width / 2);
    let dy = touch.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy), max = r.width / 2 - 8;
    if (len > max) { dx *= max / len; dy *= max / len; }
    knob.style.transform = 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px))';
    joyVec = { x: dx / max, y: dy / max };
  }
  joy.addEventListener('touchstart', e => {
    joyId = e.changedTouches[0].identifier;
    joyMove(e.changedTouches[0]);
    e.preventDefault();
  }, { passive: false });
  addEventListener('touchmove', e => {
    for (const t of e.changedTouches) if (t.identifier === joyId) joyMove(t);
  }, { passive: true });
  addEventListener('touchend', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        joyId = null;
        joyVec = { x: 0, y: 0 };
        knob.style.transform = 'translate(-50%,-50%)';
      }
    }
  });
  const runBtn = $('runBtn');
  runBtn.addEventListener('touchstart', e => { touchRun = true; e.preventDefault(); }, { passive: false });
  runBtn.addEventListener('touchend', () => { touchRun = false; });

  // Fixed-north controls: W heads across the canal (-z), matching the
  // follow camera that always looks north over the courier's shoulder.
  function readInput() {
    let x = joyVec.x, z = joyVec.y;
    if (keys['w'] || keys['arrowup']) z -= 1;
    if (keys['s'] || keys['arrowdown']) z += 1;
    if (keys['a'] || keys['arrowleft']) x -= 1;
    if (keys['d'] || keys['arrowright']) x += 1;
    return { x, z, sprint: !!keys['shift'] || touchRun };
  }

  // --- quest events ------------------------------------------------------
  const questEvents = {
    onDeliver(stop, gained, nextStop) {
      RJC.audio.deliver(quest.delivered);
      speak(stop.who, stop.line);
      if (nextStop) {
        toast('✅ 已送达 ' + stop.name + '！+' + gained + ' 分，下一站：' + nextStop.name);
      }
      refreshHud();
    },
    onSeal(seal, count) {
      RJC.audio.pickup(count);
      toast('🪙 拾取「' + seal.name + '」+50（图鉴 ' + count + '/' + cfg.seals.length + '）');
      refreshHud();
    }
  };

  function greet(person) {
    if (state !== 'playing') return;
    speak(person.name, person.line);
    RJC.audio.talk();
  }

  // --- main loop -----------------------------------------------------------
  const clock = new THREE.Clock();
  const camGoal = new THREE.Vector3();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    weather.update(dt, t, courier.pos);
    env.updateBoats(dt, t);
    env.materials.water.emissive = new THREE.Color(0x0a2e42);
    quest.animate(t, dt);
    RJC.people.updateTownsfolk(townsfolk, dt, t, courier.pos, greet);

    if (state === 'playing') {
      timeLeft -= dt;
      $('time').textContent = Math.max(0, Math.ceil(timeLeft));
      const whole = Math.ceil(timeLeft);
      if (timeLeft <= 10.5 && whole !== lastTickSecond) {
        lastTickSecond = whole;
        RJC.audio.tick();
      }
      if (timeLeft <= 0) {
        endGame(false);
      } else {
        const input = readInput();
        courier.update(dt, input, input.sprint);
        const dist = quest.distanceToStop(courier.pos);
        $('questDist').textContent = isFinite(dist) ? '· 距离 ' + Math.round(dist) + ' 米' : '';
        if (quest.check(courier.pos, timeLeft, questEvents)) endGame(true);
        if (weather.label !== shownWeather) refreshHud();
      }
    }

    if (weather.label !== shownWeather) refreshHud();
    if (state === 'menu') {
      const a = t * 0.07 + 0.6; // slow orbit, opening on the canal bend
      camera.position.set(Math.sin(a) * 34, 15, Math.cos(a) * 34);
      camera.lookAt(0, 2, 0);
    } else {
      // High enough to see over the near bank's roofs when the courier
      // runs the north street, close enough to keep him readable.
      camGoal.set(courier.pos.x, 17, courier.pos.z + 15);
      camera.position.lerp(camGoal, Math.min(1, dt * 3.2));
      camera.lookAt(courier.pos.x, 1.6, courier.pos.z - 2);
    }

    quest.drawMinimap(minimapCtx, 132, courier.pos, performance.now());
    renderer.render(scene, camera);
  }

  quest.reset();
  refreshHud();
  animate();

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  // Small handle for automated screenshot posing / debugging. Harmless
  // in normal play; lets a headless driver start a run and read state.
  window.RJC.game = {
    start: startGame,
    get state() { return state; },
    courier, quest, weather
  };
})();
