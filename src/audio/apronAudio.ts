import { WeatherId } from '../sim/apronSimulation';
import { AudioMixerSettings, DEFAULT_AUDIO_MIXER } from './audioSettings';

export interface AudioLoopSample {
  vehicleSpeedAbs: number;
  vehicleDriving: boolean;
  vehicleEngineOn?: boolean;
  vehicleKind?: string;
  reversing: boolean;
  servicingActive: boolean;
  gpuOn: boolean;
  weather: WeatherId;
  season?: string;
  aircraftActive?: boolean;
}

// Calm winter ambient chord progression (D minor9 -> Bb maj7 -> F maj7 -> C add9)
const WINTER_PAD_CHORDS: number[][] = [
  [146.83, 220.0, 261.63, 329.63], // Dm7
  [116.54, 174.61, 220.0, 293.66], // Bbmaj7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [130.81, 196.0, 261.63, 293.66], // Cadd9
];

const WINTER_PIANO_SCALE = [
  293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 698.46,
];

export class ApronAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private vehicleBus: GainNode | null = null;
  private aircraftBus: GainNode | null = null;
  private announcementBus: GainNode | null = null;
  private weatherBus: GainNode | null = null;
  private uiBus: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private jetGain: GainNode | null = null;
  private jetFilter: BiquadFilterNode | null = null;
  private serviceOsc: OscillatorNode | null = null;
  private serviceGain: GainNode | null = null;

  private padOscs: OscillatorNode[] = [];
  private padGains: GainNode[] = [];
  private musicTimerId: number | null = null;
  private chordIndex = 0;
  private pianoStep = 0;
  private lastAnnouncementTime = 0;
  private lastReverseBeepTime = 0;
  private lastHornTime = 0;

  private mixer: AudioMixerSettings = { ...DEFAULT_AUDIO_MIXER };
  private muted = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = this.muted ? 0 : 0.42;
        master.connect(ctx.destination);

        // 6 Separate Independent Mixer Buses
        const mkBus = (val: number) => {
          const g = ctx.createGain();
          g.gain.value = val;
          g.connect(master);
          return g;
        };
        const musicBus = mkBus(this.mixer.music);
        const vehicleBus = mkBus(this.mixer.vehicleEngines);
        const aircraftBus = mkBus(this.mixer.aircraftEngines);
        const announcementBus = mkBus(this.mixer.announcements);
        const weatherBus = mkBus(this.mixer.weatherAmbience);
        const uiBus = mkBus(this.mixer.uiSounds);

        // Shared seamless pink noise buffer (4 seconds, crossfaded loop ends to prevent clicks)
        const bufferSize = ctx.sampleRate * 4;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.09;
        }
        // Smooth edge crossfade to ensure click-free looping
        const fadeLen = Math.floor(ctx.sampleRate * 0.08);
        for (let i = 0; i < fadeLen; i++) {
          const t = i / fadeLen;
          data[bufferSize - fadeLen + i] =
            data[bufferSize - fadeLen + i] * (1 - t) + data[i] * t;
        }

        // 1. Weather ambience bed (wind / rain / snowstorm)
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = noiseBuffer;
        noiseSrc.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        const ambGain = ctx.createGain();
        ambGain.gain.value = 0.14;
        noiseSrc.connect(filter);
        filter.connect(ambGain);
        ambGain.connect(weatherBus);
        noiseSrc.start();

        // 2. Distant aircraft turbine wash bed
        const jetSrc = ctx.createBufferSource();
        jetSrc.buffer = noiseBuffer;
        jetSrc.loop = true;
        const jetFilter = ctx.createBiquadFilter();
        jetFilter.type = 'bandpass';
        jetFilter.frequency.value = 260;
        jetFilter.Q.value = 0.7;
        const jetGain = ctx.createGain();
        jetGain.gain.value = 0.04;
        jetSrc.connect(jetFilter);
        jetFilter.connect(jetGain);
        jetGain.connect(aircraftBus);
        jetSrc.start();

        // 3. Vehicle drivetrain & diesel sub-rumble
        const engOsc = ctx.createOscillator();
        engOsc.type = 'triangle';
        engOsc.frequency.value = 54;
        const engSubOsc = ctx.createOscillator();
        engSubOsc.type = 'sawtooth';
        engSubOsc.frequency.value = 28;
        const engFilter = ctx.createBiquadFilter();
        engFilter.type = 'lowpass';
        engFilter.frequency.value = 280;
        const engGain = ctx.createGain();
        engGain.gain.value = 0;
        engOsc.connect(engFilter);
        engSubOsc.connect(engFilter);
        engFilter.connect(engGain);
        engGain.connect(vehicleBus);
        engOsc.start();
        engSubOsc.start();

        // 4. Ground Service / 400Hz GPU hum oscillator
        const svcOsc = ctx.createOscillator();
        svcOsc.type = 'sine';
        svcOsc.frequency.value = 120;
        const svcGain = ctx.createGain();
        svcGain.gain.value = 0;
        svcOsc.connect(svcGain);
        svcGain.connect(aircraftBus);
        svcOsc.start();

        // 5. Cold-Weather Ambient Music Pad (4 gentle detuned sine/triangle voices through warm lowpass)
        const padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.value = 720;
        padFilter.Q.value = 0.5;
        const padMaster = ctx.createGain();
        padMaster.gain.value = 0.24;
        padFilter.connect(padMaster);
        padMaster.connect(musicBus);

        const initialChord = WINTER_PAD_CHORDS[0];
        this.padOscs = [];
        this.padGains = [];
        for (let i = 0; i < initialChord.length; i++) {
          const osc = ctx.createOscillator();
          osc.type = i % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.value = initialChord[i];
          osc.detune.value = (i - 1.5) * 4.5;
          const g = ctx.createGain();
          g.gain.value = i === 0 ? 0.34 : 0.2;
          osc.connect(g);
          g.connect(padFilter);
          osc.start();
          this.padOscs.push(osc);
          this.padGains.push(g);
        }

        // Gentle looping ambient winter chord morph & sparse piano motif
        this.musicTimerId = window.setInterval(() => {
          this.tickAmbientMusic();
        }, 2800);

        this.ctx = ctx;
        this.masterGain = master;
        this.musicBus = musicBus;
        this.vehicleBus = vehicleBus;
        this.aircraftBus = aircraftBus;
        this.announcementBus = announcementBus;
        this.weatherBus = weatherBus;
        this.uiBus = uiBus;
        this.ambientFilter = filter;
        this.ambientGain = ambGain;
        this.jetFilter = jetFilter;
        this.jetGain = jetGain;
        this.engineOsc = engOsc;
        this.engineSubOsc = engSubOsc;
        this.engineGain = engGain;
        this.serviceOsc = svcOsc;
        this.serviceGain = svcGain;
        this.lastAnnouncementTime = ctx.currentTime + 12;
      } catch {
        // Ignore WebAudio restrictions in headless environments
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private tickAmbientMusic(): void {
    if (!this.ctx || !this.musicBus || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    this.pianoStep = (this.pianoStep + 1) % 4;

    // Cross-glide pad chord every 4 steps (~11.2s) for seamless click-free looping
    if (this.pianoStep === 0) {
      this.chordIndex = (this.chordIndex + 1) % WINTER_PAD_CHORDS.length;
      const chord = WINTER_PAD_CHORDS[this.chordIndex];
      for (let i = 0; i < this.padOscs.length; i++) {
        this.padOscs[i].frequency.setTargetAtTime(chord[i], now, 1.35);
      }
    }

    // Gentle felt-piano harmonic note every 2.8s on a sparse winter pattern
    const pattern = [0, 4, 2, 5, 1, 3, 6, 4];
    const idx = pattern[(this.chordIndex * 2 + this.pianoStep) % pattern.length];
    const freq = WINTER_PIANO_SCALE[idx];
    this.playSoftPianoNote(freq, now + 0.05);
    if (this.pianoStep === 2) {
      this.playSoftPianoNote(WINTER_PIANO_SCALE[(idx + 2) % WINTER_PIANO_SCALE.length], now + 1.25);
    }
  }

  private playSoftPianoNote(freq: number, startAt: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startAt);

    const harmonic = this.ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, startAt);

    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(1400, startAt);
    lpf.frequency.exponentialRampToValueAtTime(380, startAt + 2.8);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, startAt);
    g.gain.linearRampToValueAtTime(0.085, startAt + 0.045);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + 3.2);

    const hGain = this.ctx.createGain();
    hGain.gain.value = 0.22;

    osc.connect(lpf);
    harmonic.connect(hGain);
    hGain.connect(lpf);
    lpf.connect(g);
    g.connect(this.musicBus);

    osc.start(startAt);
    harmonic.start(startAt);
    osc.stop(startAt + 3.35);
    harmonic.stop(startAt + 3.35);
  }

  public setMixer(mixer: AudioMixerSettings): void {
    this.mixer = { ...mixer };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicBus?.gain.setTargetAtTime(mixer.music, now, 0.08);
    this.vehicleBus?.gain.setTargetAtTime(mixer.vehicleEngines, now, 0.08);
    this.aircraftBus?.gain.setTargetAtTime(mixer.aircraftEngines, now, 0.08);
    this.announcementBus?.gain.setTargetAtTime(mixer.announcements, now, 0.08);
    this.weatherBus?.gain.setTargetAtTime(mixer.weatherAmbience, now, 0.08);
    this.uiBus?.gain.setTargetAtTime(mixer.uiSounds, now, 0.08);
  }

  public getMixer(): AudioMixerSettings {
    return { ...this.mixer };
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.06);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public update(sample: AudioLoopSample): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;

    if (this.ambientFilter && this.ambientGain) {
      const isSnow =
        sample.weather === 'light_snow' ||
        sample.weather === 'heavy_snow' ||
        sample.weather === 'snowstorm' ||
        sample.weather === 'freezing_fog';
      const targetFreq =
        sample.weather === 'snowstorm'
          ? 1120
          : sample.weather === 'rain'
            ? 1480
            : isSnow
              ? 640
              : sample.weather === 'windy'
                ? 880
                : 320;
      const targetGain =
        sample.weather === 'snowstorm'
          ? 0.28
          : sample.weather === 'rain'
            ? 0.24
            : isSnow
              ? 0.16
              : sample.weather === 'windy'
                ? 0.18
                : 0.09;
      this.ambientFilter.frequency.setTargetAtTime(targetFreq, now, 0.35);
      this.ambientGain.gain.setTargetAtTime(targetGain, now, 0.35);
    }

    if (this.jetFilter && this.jetGain) {
      const jetLevel = sample.aircraftActive ? 0.12 : 0.045;
      this.jetFilter.frequency.setTargetAtTime(sample.aircraftActive ? 380 : 220, now, 0.4);
      this.jetGain.gain.setTargetAtTime(jetLevel, now, 0.4);
    }

    if (this.engineOsc && this.engineSubOsc && this.engineGain) {
      const engineRunning = sample.vehicleDriving && sample.vehicleEngineOn !== false;
      if (engineRunning) {
        const heavy =
          sample.vehicleKind === 'fuel_bowser' ||
          sample.vehicleKind === 'pushback_tractor' ||
          sample.vehicleKind === 'snow_plow' ||
          sample.vehicleKind === 'catering_truck';
        const baseFreq = heavy ? 42 : 64;
        const rpmFreq = baseFreq + Math.min(14, sample.vehicleSpeedAbs) * (heavy ? 6.5 : 10.2);
        const gain = (heavy ? 0.095 : 0.068) + Math.min(12, sample.vehicleSpeedAbs) * 0.008;
        this.engineOsc.frequency.setTargetAtTime(rpmFreq, now, 0.09);
        this.engineSubOsc.frequency.setTargetAtTime(rpmFreq * 0.5, now, 0.09);
        this.engineGain.gain.setTargetAtTime(gain, now, 0.09);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      }
    }

    if (this.serviceOsc && this.serviceGain) {
      if (sample.servicingActive) {
        this.serviceOsc.frequency.setTargetAtTime(165, now, 0.15);
        this.serviceGain.gain.setTargetAtTime(0.055, now, 0.15);
      } else if (sample.gpuOn) {
        this.serviceOsc.frequency.setTargetAtTime(108, now, 0.15);
        this.serviceGain.gain.setTargetAtTime(0.03, now, 0.15);
      } else {
        this.serviceGain.gain.setTargetAtTime(0, now, 0.12);
      }
    }

    // Reverse warning beep every 0.58s
    if (
      sample.vehicleDriving &&
      sample.vehicleEngineOn !== false &&
      sample.reversing &&
      now - this.lastReverseBeepTime > 0.58
    ) {
      this.lastReverseBeepTime = now;
      this.playToneOnBus(this.vehicleBus, 980, 0.11, 0.08, 'sine');
    }

    // Subtle terminal PA chime every ~42 seconds
    if (now - this.lastAnnouncementTime > 42) {
      this.lastAnnouncementTime = now;
      this.playAnnouncementChime();
    }
  }

  private playToneOnBus(
    bus: GainNode | null,
    freq: number,
    duration = 0.14,
    volume = 0.12,
    type: OscillatorType = 'sine',
    delay = 0,
  ): void {
    if (!this.ctx || !bus || this.muted || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0008, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  public playTone(
    freq: number,
    duration = 0.14,
    volume = 0.12,
    type: OscillatorType = 'sine',
    delay = 0,
  ): void {
    this.playToneOnBus(this.uiBus, freq, duration, volume, type, delay);
  }

  public playHorn(): void {
    if (!this.ctx || !this.vehicleBus || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHornTime < 0.25) return;
    this.lastHornTime = now;
    this.playToneOnBus(this.vehicleBus, 330, 0.34, 0.14, 'sawtooth', 0);
    this.playToneOnBus(this.vehicleBus, 415, 0.34, 0.12, 'sawtooth', 0);
  }

  public playAnnouncementChime(): void {
    this.playToneOnBus(this.announcementBus, 523.25, 0.45, 0.09, 'sine', 0);
    this.playToneOnBus(this.announcementBus, 659.25, 0.45, 0.09, 'sine', 0.26);
    this.playToneOnBus(this.announcementBus, 783.99, 0.55, 0.08, 'sine', 0.52);
  }

  public playStepChime(): void {
    this.playTone(587.33, 0.16, 0.12, 'triangle', 0);
    this.playTone(880, 0.24, 0.13, 'triangle', 0.09);
  }

  public playMissionComplete(): void {
    this.playTone(523.25, 0.18, 0.14, 'triangle', 0);
    this.playTone(659.25, 0.18, 0.14, 'triangle', 0.1);
    this.playTone(783.99, 0.22, 0.15, 'triangle', 0.2);
    this.playTone(1046.5, 0.36, 0.16, 'triangle', 0.3);
  }

  public playHitchClick(): void {
    this.playTone(220, 0.08, 0.14, 'square', 0);
    this.playTone(330, 0.1, 0.1, 'triangle', 0.04);
  }

  public dispose(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    this.padOscs = [];
    this.padGains = [];
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
