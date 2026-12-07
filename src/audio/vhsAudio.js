export class VHSAudioSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseGain = null;
    this.filter = null;
    this.enabled = false;
  }

  toggle() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0;
      this.master.connect(this.ctx.destination);
      if (this.ctx.createMediaStreamDestination) {
        this.streamDest = this.ctx.createMediaStreamDestination();
        this.master.connect(this.streamDest);
      }

      // Analog VHS tape hiss / static noise
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.5;

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;

      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'bandpass';
      this.filter.frequency.value = 1600;
      this.filter.Q.value = 1.1;

      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0.11;

      noise.connect(this.filter);
      this.filter.connect(this.noiseGain);
      this.noiseGain.connect(this.master);
      noise.start();

      // Subtle 60Hz CRT studio transformer hum
      const hum = this.ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 59.94;
      const humFilter = this.ctx.createBiquadFilter();
      humFilter.type = 'lowpass';
      humFilter.frequency.value = 140;
      const humGain = this.ctx.createGain();
      humGain.gain.value = 0.085;
      hum.connect(humFilter);
      humFilter.connect(humGain);
      humGain.connect(this.master);
      hum.start();
    }

    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.34 : 0.0, now, 0.08);
    return this.enabled;
  }

  triggerBurst() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setValueAtTime(4800, now);
    this.filter.frequency.exponentialRampToValueAtTime(1600, now + 0.32);

    this.noiseGain.gain.cancelScheduledValues(now);
    this.noiseGain.gain.setValueAtTime(0.42, now);
    this.noiseGain.gain.exponentialRampToValueAtTime(0.11, now + 0.36);
  }

  getStreamTrack() {
    if (!this.enabled || !this.streamDest) return null;
    const tracks = this.streamDest.stream.getAudioTracks();
    return tracks.length > 0 ? tracks[0] : null;
  }
}
