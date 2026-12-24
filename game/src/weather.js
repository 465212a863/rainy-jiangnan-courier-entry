// Rainy Jiangnan Courier — the living sky.
// Weather cycles through the phases in config (drizzle → rain →
// downpour → clearing), easing fog density, sky colour, rain fall
// speed and opacity between them so the town visibly breathes.
// Downpours gutter the lanterns and roll occasional thunder with a
// brief lightning lift on the hemisphere light. The current phase
// label is exposed for the HUD.
window.RJC = window.RJC || {};

RJC.weather = (function () {
  const cfg = RJC.config;

  class Weather {
    // scene: for background + fog; env: rain/lantern animation;
    // hemi: hemisphere light flashed by lightning; onThunder: sound.
    constructor(scene, env, hemi, onThunder) {
      this.scene = scene;
      this.env = env;
      this.hemi = hemi;
      this.onThunder = onThunder || function () {};
      this.phaseIndex = 1; // start in plain rain, the game's namesake
      this.phaseTime = 0;
      this.flash = 0;               // lightning intensity, decays fast
      this.nextThunderIn = 6 + Math.random() * 8;
      const start = this.phase;
      this.current = {
        fog: start.fog,
        rainSpeed: start.rainSpeed,
        rainOpacity: start.rainOpacity,
        sky: new THREE.Color(start.sky)
      };
      this.applySky();
    }

    get phase() { return cfg.weather[this.phaseIndex]; }
    get label() { return this.phase.label; }
    get isDownpour() { return this.phase.id === 'downpour'; }

    applySky() {
      this.scene.background.copy(this.current.sky);
      this.scene.fog.color.copy(this.current.sky).lerp(new THREE.Color(0x2a4a5a), 0.35);
      this.scene.fog.density = this.current.fog;
    }

    // Ease every live value toward the active phase's targets; the
    // easing rate makes transitions take a few seconds, not snap.
    update(dt, t, courierPos) {
      this.phaseTime += dt;
      if (this.phaseTime >= this.phase.seconds) {
        this.phaseTime = 0;
        this.phaseIndex = (this.phaseIndex + 1) % cfg.weather.length;
      }
      const target = this.phase;
      const ease = Math.min(1, dt * 0.45);
      const c = this.current;
      c.fog += (target.fog - c.fog) * ease;
      c.rainSpeed += (target.rainSpeed - c.rainSpeed) * ease;
      c.rainOpacity += (target.rainOpacity - c.rainOpacity) * ease;
      c.sky.lerp(new THREE.Color(target.sky), ease);
      this.applySky();

      this.env.updateRain(dt, courierPos, c.rainSpeed, c.rainOpacity);
      this.env.updateLanterns(t, this.isDownpour ? 1 : 0.25);

      // Thunder only in a downpour: a double lightning flicker, then
      // the rumble a beat later (sound travels slower than light).
      if (this.isDownpour) {
        this.nextThunderIn -= dt;
        if (this.nextThunderIn <= 0) {
          this.nextThunderIn = 7 + Math.random() * 10;
          this.flash = 1;
          const rumble = this.onThunder;
          setTimeout(rumble, 450 + Math.random() * 500);
        }
      }
      if (this.flash > 0.01) {
        // Two-peaked flicker: bright, dip, bright again, gone.
        const flicker = this.flash * (0.65 + 0.35 * Math.sin(t * 55));
        this.hemi.intensity = 0.85 + flicker * 1.6;
        this.flash *= Math.pow(0.02, dt); // ~gone in half a second
      } else {
        this.hemi.intensity = 0.85;
      }
    }
  }

  return { Weather };
})();
