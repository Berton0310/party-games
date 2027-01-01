// 聲音的最底層：全部用程式合成，不用音檔。瀏覽器規定要先按一下才能出聲，wake() 就是在那時候叫的。電視和手機共用
export function makeSynth(volume = .5) {
  let ac = null, out = null, hiss = null;
  const S = {
    get on() { return ac?.state === 'running'; },
    get now() { return ac ? ac.currentTime : 0; },
    wake() {
      try {
        if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = volume; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination); const b = hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
        if (ac.state !== 'running') ac.resume().catch(() => {});
      } catch {}
    },
    bus(v = 1) { if (!ac) return null; const g = ac.createGain(); g.gain.value = v; g.connect(out); return g; },
    fade(bus, sec = .05) { if (bus) { bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(0, ac.currentTime, sec / 3); setTimeout(() => bus.disconnect(), sec * 1000 + 300); } },
    // f 音高、to 滑到哪、at 幾秒後、len 多長
    tone(f, { at = 0, len = .15, type = 'sine', vol = .3, to, attack = .004, bus } = {}) {
      if (!S.on) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(bus || out); o.start(t); o.stop(t + len + .03);
    },
    noise({ at = 0, len = .2, f = 1500, to, q = 1, type = 'bandpass', vol = .3, attack = .003, bus } = {}) {
      if (!S.on) return; const t = ac.currentTime + at, n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = hiss; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + len); n.connect(b); b.connect(g); g.connect(bus || out); n.start(t, Math.random() * .5); n.stop(t + len + .03);
    }
  };
  return S;
}
export const note = n => 440 * 2 ** ((n - 69) / 12);      // 音符編號 → 音高，60 是中央 Do
