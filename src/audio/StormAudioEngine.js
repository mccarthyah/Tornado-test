import { clamp, lerp } from '../utils/math.js';

/**
 * Real-time Procedural Spatial Soundscape & Orchestral Score Engine (100% Web Audio API, zero external MP3s).
 *
 * Layers:
 * 1. Golden Wheat Rustle: Stereo high-bandpass pink/white noise modulated by traveling gust LFOs
 * 2. Storm Outflow Howl & Mesocyclone Sub-Bass Rumble: Resonant sweeping bandpass + 38Hz/52Hz sub-drone
 * 3. Valley Rain Curtain: Warm filtered rain wash that swells in Acts III/V and hush-drops to silence inside the Eye!
 * 4. Speed-of-Sound Delayed Thunder Engine: Sharp lightning crack + rolling multi-second stereo low-pass thunder
 * 5. Ethereal "Cathedral of the Eye" Choir Pad & Cello/Warm Brass Drone:
 *    - Warm pastoral D-major/add9 cello drone in Act I
 *    - Tense D-minor/sus2 dark brass pulse in Acts II–III
 *    - Luminous shimmering celestial harmonic chord (Dmaj9 / Lydian shimmer) blooming when the Eye opens overhead in Act IV!
 *    - Hopeful warm resolution + distant village church bell & evening birdsong in Act V!
 */
export class StormAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.initialized = false;

    this.masterGain = null;
    this.wheatGain = null;
    this.wheatFilter = null;

    this.windGain = null;
    this.windFilter = null;
    this.subRumbleGain = null;

    this.rainGain = null;
    this.rainFilter = null;

    this.eyePadGain = null;
    this.pastoralPadGain = null;
    this.tensionDroneGain = null;

    this.reverbNode = null;
    this.lastChurchBellAct = -1;
    this.birdTimer = 1.5;
  }

  async start() {
    if (!this.initialized) {
      this._initGraph();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.enabled = true;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.35);
    }
  }

  mute() {
    this.enabled = false;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.2);
    }
  }

  toggle() {
    if (this.enabled) {
      this.mute();
      return false;
    } else {
      this.start();
      return true;
    }
  }

  _initGraph() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master compressor + master gain so thunder & choir never clip
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(comp);
    comp.connect(ctx.destination);

    // Lush stereo cathedral convolution impulse (3.4s) for thunder tails, church bells & Eye choir!
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = this._createReverbImpulse(3.4, 2.3);
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.45;
    this.reverbNode.connect(reverbSend);
    reverbSend.connect(this.masterGain);

    // Shared 4-second seamless pink & white noise buffers
    const pinkBuf = this._createNoiseBuffer(4.0, true);
    const whiteBuf = this._createNoiseBuffer(4.0, false);

    // 1. Golden Wheat Rustle (high-mid airy swish)
    const wheatSrc = ctx.createBufferSource();
    wheatSrc.buffer = whiteBuf;
    wheatSrc.loop = true;
    this.wheatFilter = ctx.createBiquadFilter();
    this.wheatFilter.type = 'bandpass';
    this.wheatFilter.frequency.value = 2600;
    this.wheatFilter.Q.value = 0.85;
    this.wheatGain = ctx.createGain();
    this.wheatGain.gain.value = 0.04;
    wheatSrc.connect(this.wheatFilter);
    this.wheatFilter.connect(this.wheatGain);
    this.wheatGain.connect(this.masterGain);
    wheatSrc.start();

    // 2. Storm Wind Howl (resonant sweeping bandpass pink noise)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 2.4;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.02;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    this.windGain.connect(this.reverbNode);
    windSrc.start();

    // 3. Mesocyclone Sub-Bass Atmospheric Rumble (low-passed pink noise + 42Hz sine)
    const subNoise = ctx.createBufferSource();
    subNoise.buffer = pinkBuf;
    subNoise.loop = true;
    const subLp = ctx.createBiquadFilter();
    subLp.type = 'lowpass';
    subLp.frequency.value = 82;
    this.subRumbleGain = ctx.createGain();
    this.subRumbleGain.gain.value = 0.0;

    const subSine = ctx.createOscillator();
    subSine.type = 'sine';
    subSine.frequency.value = 41.2; // Deep E1 sub
    const subSineGain = ctx.createGain();
    subSineGain.gain.value = 0.35;
    subSine.connect(subSineGain);
    subSineGain.connect(this.subRumbleGain);

    subNoise.connect(subLp);
    subLp.connect(this.subRumbleGain);
    this.subRumbleGain.connect(this.masterGain);
    subNoise.start();
    subSine.start();

    // 4. Distant Valley Rain Wash
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = whiteBuf;
    rainSrc.loop = true;
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 1850;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 320;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.0;
    rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(rainHp);
    rainHp.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // 5. Musical Score Pads:
    // A) Warm Pastoral Dusk Cello/Horn Pad (D2, A2, F#3, E4) — Act I & Act V
    this.pastoralPadGain = this._createWarmPad(
      [73.42, 110.0, 185.0, 329.63],
      'sawtooth',
      420
    );

    // B) Dark Approaching Storm Tension Pad (D2, A2, Bb2, F3) — Acts II & III
    this.tensionDroneGain = this._createWarmPad(
      [73.42, 110.0, 116.54, 174.61],
      'sawtooth',
      260
    );

    // C) Luminous "Inside The Eye" Celestial Choir / Glass Shimmer (D3, A3,E4, F#4, A4, C#5) — Act IV!
    this.eyePadGain = this._createWarmPad(
      [146.83, 220.0, 329.63, 369.99, 440.0, 554.37],
      'triangle',
      1650
    );

    this.initialized = true;
  }

  _createWarmPad(freqs, waveType, cutoffHz) {
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0.0;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = cutoffHz;
    lp.Q.value = 0.7;

    freqs.forEach((f, idx) => {
      // Slightly detuned stereo unison pair per note for rich cinematic strings/choir warmth
      for (const detune of [-5.5, 5.5]) {
        const osc = ctx.createOscillator();
        osc.type = waveType;
        osc.frequency.value = f;
        osc.detune.value = detune + idx * 1.1;

        const vGain = ctx.createGain();
        vGain.gain.value = 0.055 / Math.sqrt(freqs.length);
        osc.connect(vGain);
        vGain.connect(lp);
        osc.start();
      }
    });

    lp.connect(bus);
    bus.connect(this.masterGain);
    bus.connect(this.reverbNode);
    return bus;
  }

  update(state, elapsed, dt) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Wheat rustle breathes with traveling wind waves
    const gustMod = 0.7 + 0.3 * Math.sin(elapsed * 1.7);
    const calmEyeQuieting = 1.0 - state.eyeFactor * 0.82;
    const wheatVol = clamp((0.022 + state.windStrength * 0.055) * gustMod * calmEyeQuieting, 0.006, 0.09);
    this.wheatGain.gain.setTargetAtTime(wheatVol, now, 0.12);
    this.wheatFilter.frequency.setTargetAtTime(2100 + state.windStrength * 1400, now, 0.15);

    // 2. Wind howl & mesocyclone sub-bass rumble (scales live with user's Wind Speed control, quiet inside the Eye!)
    const windMul = state.windMultiplier ?? 1.0;
    const windHowlVol = clamp(
      (state.stormPresence * 0.11 + state.wallFury * 0.14) *
        (0.4 + 0.6 * windMul) *
        (1.0 - state.eyeFactor * 0.90),
      0.008,
      0.34
    );
    const howlFreq = 220 + state.windStrength * 240 + Math.sin(elapsed * 0.85) * 65;
    this.windGain.gain.setTargetAtTime(windHowlVol, now, 0.18);
    this.windFilter.frequency.setTargetAtTime(howlFreq, now, 0.2);

    const rumbleVol = clamp(
      (state.stormPresence * 0.20 + state.wallFury * 0.22) *
        (0.55 + 0.45 * windMul) *
        (1.0 - state.eyeFactor * 0.86),
      0.0,
      0.44
    );
    this.subRumbleGain.gain.setTargetAtTime(rumbleVol, now, 0.25);

    // 3. Valley rain wash
    const rainVol = clamp(state.rainIntensity * 0.11, 0.0, 0.14);
    this.rainGain.gain.setTargetAtTime(rainVol, now, 0.25);

    // 4. Musical Score Crossfades across the 5 Acts!
    const pastoralLevel =
      clamp((1.0 - state.stormPresence * 1.25) + state.clearingGlow * 0.95, 0.0, 1.0) * 0.38;
    const tensionLevel =
      clamp(state.stormPresence * (1.0 - state.eyeFactor * 0.95) * (1.0 - state.clearingGlow), 0.0, 1.0) * 0.34;
    const eyeChoirLevel = state.eyeFactor * 0.56;

    this.pastoralPadGain.gain.setTargetAtTime(pastoralLevel, now, 0.45);
    this.tensionDroneGain.gain.setTargetAtTime(tensionLevel, now, 0.45);
    this.eyePadGain.gain.setTargetAtTime(eyeChoirLevel, now, 0.55);

    // 5. Distant Village Church Bell tolling softly as the storm approaches (Act II) and when the rainbow clears (Act V)
    const chapterId = state.chapter.id;
    if (chapterId !== this.lastChurchBellAct) {
      this.lastChurchBellAct = chapterId;
      if (chapterId === 2 || chapterId === 5) {
        this._triggerVillageBell(chapterId === 5 ? 587.33 : 440.0); // D5 in clearing, A4 warning toll
      }
    }

    // 6. Gentle pastoral evening birdsong chirps in calm Act I, calm Eye Act IV, and clearing Act V
    this.birdTimer -= dt;
    const birdChance = (1.0 - state.stormPresence) * 0.7 + state.eyeFactor * 0.5 + state.clearingGlow * 0.9;
    if (this.birdTimer <= 0) {
      if (birdChance > 0.35 && Math.random() < birdChance) {
        this._triggerBirdsong();
      }
      this.birdTimer = 2.4 + Math.random() * 3.8;
    }
  }

  /**
   * Called by StormSystem whenever lightning strikes. Schedules speed-of-sound delayed stereo thunder!
   */
  triggerThunder({ isCloudToGround = true, distanceNorm = 0.5, pan = 0 }) {
    if (!this.initialized || !this.enabled || !this.ctx) return;

    const ctx = this.ctx;
    // Speed of sound acoustic delay (0.15s for closer eyewall bolts up to 1.6s for far horizon anvil flashes)
    const delaySec = 0.12 + distanceNorm * 1.35;
    const startAt = ctx.currentTime + delaySec;

    const dur = isCloudToGround ? 4.2 : 3.0;
    const buf = this._createNoiseBuffer(dur, true);
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const peakCutoff = lerp(1450, 260, distanceNorm) * (isCloudToGround ? 1.25 : 0.7);
    lp.frequency.setValueAtTime(peakCutoff, startAt);
    lp.frequency.exponentialRampToValueAtTime(75, startAt + dur * 0.92);

    const env = ctx.createGain();
    const peakGain = lerp(0.52, 0.16, distanceNorm) * (isCloudToGround ? 1.0 : 0.65);
    env.gain.setValueAtTime(0.001, startAt);
    env.gain.linearRampToValueAtTime(peakGain, startAt + 0.04);
    // Secondary rolling echo swell
    env.gain.exponentialRampToValueAtTime(peakGain * 0.42, startAt + 0.45);
    env.gain.linearRampToValueAtTime(peakGain * 0.58, startAt + 0.85);
    env.gain.exponentialRampToValueAtTime(0.0008, startAt + dur);

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(lp);
    lp.connect(env);
    if (panner) {
      panner.pan.setValueAtTime(pan, startAt);
      env.connect(panner);
      panner.connect(this.masterGain);
      panner.connect(this.reverbNode);
    } else {
      env.connect(this.masterGain);
      env.connect(this.reverbNode);
    }

    src.start(startAt);
    src.stop(startAt + dur + 0.05);
  }

  _triggerVillageBell(baseFreq = 440) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.2;

    // Metallic bronze bell partials
    const partials = [1.0, 2.0, 2.4, 3.0, 4.18];
    partials.forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * mult, t0);

      const g = ctx.createGain();
      const amp = (0.045 / (idx + 1)) * 0.7;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(amp, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.6 / (1 + idx * 0.45));

      osc.connect(g);
      g.connect(this.reverbNode);
      osc.start(t0);
      osc.stop(t0 + 3.8);
    });
  }

  _triggerBirdsong() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const notes = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notes; i++) {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const fStart = 2400 + Math.random() * 900;
      const fEnd = fStart + (Math.random() > 0.4 ? 550 : -420);
      osc.frequency.setValueAtTime(fStart, t);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t + 0.09);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.016, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);

      osc.connect(g);
      g.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 0.13);
    }
  }

  _createNoiseBuffer(seconds, pink = true) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const out = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (pink) {
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
        } else {
          out[i] = white * 0.35;
        }
      }
    }
    return buf;
  }

  _createReverbImpulse(duration, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return impulse;
  }
}
