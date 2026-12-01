// ボタンやリンクを押したときの電子音「カチッ」。素材ファイルは使わず、プログラムで作る
(() => {
  const toggle = document.getElementById('sound');
  let on = true;
  try { on = localStorage.getItem('mintenbo-sound') !== 'off'; } catch (e) {}

  let audio = null, noise = null;
  function tick() {
    try {
      audio ||= new AudioContext();
      audio.resume();
      const t = audio.currentTime;
      // 1. ごく短いノイズ (スイッチが当たる音)
      if (!noise) {
        noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.012), audio.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
      }
      const hit = audio.createBufferSource(), band = audio.createBiquadFilter(), hitVolume = audio.createGain();
      hit.buffer = noise;
      band.type = 'bandpass';
      band.frequency.value = 3200;
      band.Q.value = 1.2;
      hitVolume.gain.value = 0.35;
      hit.connect(band).connect(hitVolume).connect(audio.destination);
      hit.start(t);
      // 2. 高い電子音を一瞬だけ
      const beep = audio.createOscillator(), beepVolume = audio.createGain();
      beep.type = 'square';
      beep.frequency.setValueAtTime(1800, t);
      beep.frequency.exponentialRampToValueAtTime(900, t + 0.025);
      beepVolume.gain.setValueAtTime(0.06, t);
      beepVolume.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      beep.connect(beepVolume).connect(audio.destination);
      beep.start(t);
      beep.stop(t + 0.035);
    } catch (e) {} // 音が出せないブラウザでは何もしない
  }

  // 押せるもの。叫ぶマーモットは声が出るので除く
  const TARGET = 'a[href], button, summary';
  document.addEventListener('click', event => {
    const target = event.target.closest?.(TARGET);
    if (!on || !target || target.disabled || target.id === 'marmot' || target.id === 'sound') return;
    tick();
  }, true);

  if (!toggle) return;
  const label = () => { toggle.textContent = '効果音：' + (on ? 'ON' : 'OFF'); };
  toggle.addEventListener('click', () => {
    on = !on;
    try { localStorage.setItem('mintenbo-sound', on ? 'on' : 'off'); } catch (e) {}
    label();
    if (on) tick(); // ON にしたら、音を聞かせる
  });
  label();
})();
