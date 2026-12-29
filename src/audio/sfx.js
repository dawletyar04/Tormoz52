// Тема 1.4.1: Процедурный звуковой движок (Web Audio API, без внешних файлов)

export function createSFX() {
  let ctx = null;
  let enabled = true;
  let ambientEnabled = true;
  let ambientNodes = null;

  function stopAmbient() {
    if (!ambientNodes) return;
    try {
      ambientNodes.gain.gain.setTargetAtTime(0.0001, ctx ? ctx.currentTime : 0, 0.12);
      const nodes = ambientNodes;
      ambientNodes = null;
      setTimeout(() => {
        try { nodes.noise.stop(); } catch {}
        try { nodes.hum.stop(); } catch {}
        try { nodes.gain.disconnect(); } catch {}
      }, 350);
    } catch {
      ambientNodes = null;
    }
  }

  function startAmbient() {
    if (!enabled || !ambientEnabled || ambientNodes) return;
    const ac = ctx;
    if (!ac || ac.state !== 'running') return;
    try {
      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, ac.currentTime);
      master.gain.setTargetAtTime(0.022, ac.currentTime, 0.4);
      master.connect(ac.destination);

      // Мягкий воздух комнаты (отфильтрованный шум)
      const bufLen = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
      const ch = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.025 * white) / 1.025;
        ch[i] = lastOut * 2.2;
      }
      const noise = ac.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 190;
      const noiseGain = ac.createGain();
      noiseGain.gain.value = 0.65;
      noise.connect(lp);
      lp.connect(noiseGain);
      noiseGain.connect(master);
      noise.start();

      // Тихий гул старой лампы (55 Гц)
      const hum = ac.createOscillator();
      hum.type = 'sine';
      hum.frequency.value = 55;
      const humGain = ac.createGain();
      humGain.gain.value = 0.16;
      hum.connect(humGain);
      humGain.connect(master);
      hum.start();

      ambientNodes = { gain: master, noise, hum };
    } catch {
      ambientNodes = null;
    }
  }

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playNoiseBurst(duration = 0.08, freq = 1400, gainPeak = 0.14) {
    const ac = ensureContext();
    if (!ac) return;
    const bufferSize = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const src = ac.createBufferSource();
    src.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.2;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainPeak, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();
  }

  function playTone(freq, duration = 0.12, type = 'sine', gainPeak = 0.1, freqEnd = null) {
    const ac = ensureContext();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), ac.currentTime + duration);
    }
    gain.gain.setValueAtTime(gainPeak, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  }

  return {
    isEnabled() {
      return enabled;
    },
    setEnabled(value) {
      enabled = Boolean(value);
      if (!enabled) stopAmbient();
      else startAmbient();
      return enabled;
    },
    isAmbientEnabled() {
      return ambientEnabled;
    },
    setAmbientEnabled(value) {
      ambientEnabled = Boolean(value);
      if (!ambientEnabled) stopAmbient();
      else if (enabled) {
        ensureContext();
        startAmbient();
      }
      return ambientEnabled;
    },
    unlock() {
      const ac = ensureContext();
      if (ac && ac.state === 'running') startAmbient();
      else if (ac) {
        ac.resume().then(() => startAmbient()).catch(() => {});
      }
    },
    cardSelect() {
      playNoiseBurst(0.045, 2200, 0.08);
      playTone(520, 0.05, 'triangle', 0.04, 680);
    },
    cardSlap() {
      playNoiseBurst(0.09, 1100, 0.2);
      playTone(170, 0.08, 'sine', 0.14, 75);
    },
    cardClear() {
      playNoiseBurst(0.14, 1800, 0.12);
      playTone(380, 0.12, 'triangle', 0.07, 620);
    },
    takeTable() {
      playTone(150, 0.18, 'sawtooth', 0.09, 68);
      playNoiseBurst(0.12, 650, 0.16);
    },
    sniper() {
      playTone(587, 0.12, 'triangle', 0.12, 880);
      setTimeout(() => playTone(880, 0.2, 'sine', 0.12, 1175), 70);
    },
    duelStart() {
      playTone(110, 0.55, 'sawtooth', 0.14, 48);
      setTimeout(() => playTone(220, 0.35, 'triangle', 0.1, 146), 120);
    },
    timerTick() {
      playTone(980, 0.045, 'square', 0.045, 760);
    },
    heartbeat(intensity = 0.6) {
      const vol = 0.06 + Math.min(1, Math.max(0, intensity)) * 0.12;
      playTone(68, 0.11, 'sine', vol, 40);
      setTimeout(() => playTone(56, 0.13, 'sine', vol * 0.72, 34), 140);
    },
    cardHover() {
      playNoiseBurst(0.032, 2900, 0.03);
    },
    penalty() {
      playTone(210, 0.22, 'sawtooth', 0.11, 90);
    },
    reaction(mood = 'laugh') {
      if (mood === 'angry') {
        playTone(190, 0.14, 'sawtooth', 0.09, 115);
      } else if (mood === 'sad') {
        playTone(390, 0.22, 'sine', 0.08, 250);
      } else if (mood === 'shock') {
        playTone(420, 0.16, 'triangle', 0.1, 920);
      } else {
        playTone(520, 0.09, 'sine', 0.09, 860);
        setTimeout(() => playTone(760, 0.11, 'sine', 0.08, 1020), 65);
      }
    },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.24, 'triangle', 0.1), i * 90);
      });
    },
    wipe() {
      playNoiseBurst(0.16, 2600, 0.09);
      setTimeout(() => playNoiseBurst(0.14, 2100, 0.07), 90);
    },
    defeat() {
      [330, 294, 247, 196].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.28, 'sine', 0.09), i * 110);
      });
    },
  };
}
