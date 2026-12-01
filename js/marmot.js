// ごあいさつ欄のマーモット: 岩のうしろから出てきて、叫んで、立ち去る (クリックすると声つきでもう一度)
(() => {
  const stage = document.getElementById('marmot');
  if (!stage) return;
  const body = stage.querySelector('.m-body');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const src = name => `img/marmot/${name}.png`;
  ['stand', 'scream', 'walk1', 'walk2'].forEach(name => { new Image().src = src(name); });

  let timers = [];
  const later = (ms, run) => timers.push(setTimeout(run, ms));
  function clear() {
    timers.forEach(clearTimeout);
    timers = [];
  }
  // state: hidden / stand / scream / walk
  function show(state, picture) {
    stage.dataset.state = state;
    body.src = src(picture);
  }

  let audio = null;
  // 叫び声はプログラムで合成する (素材ファイルは使わない)
  function scream() {
    try {
      audio ||= new AudioContext();
      audio.resume();
      const t = audio.currentTime, length = 1.5;
      const voice = audio.createOscillator(), wobble = audio.createOscillator(), depth = audio.createGain();
      const mouth = audio.createBiquadFilter(), volume = audio.createGain();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(420, t);
      voice.frequency.exponentialRampToValueAtTime(690, t + 0.18);
      voice.frequency.linearRampToValueAtTime(610, t + length);
      wobble.frequency.value = 17;
      depth.gain.value = 28;
      mouth.type = 'bandpass';
      mouth.frequency.value = 1150;
      mouth.Q.value = 1.6;
      volume.gain.setValueAtTime(0.001, t);
      volume.gain.exponentialRampToValueAtTime(0.22, t + 0.08);
      volume.gain.setValueAtTime(0.22, t + length - 0.25);
      volume.gain.exponentialRampToValueAtTime(0.001, t + length);
      wobble.connect(depth).connect(voice.frequency);
      voice.connect(mouth).connect(volume).connect(audio.destination);
      voice.start(t);
      wobble.start(t);
      voice.stop(t + length);
      wobble.stop(t + length);
    } catch (e) {} // 音が出せないブラウザは、絵だけ動かす
  }

  function play(withSound) {
    clear();
    show('hidden', 'stand');
    later(250, () => show('stand', 'stand'));              // 出てくる
    later(1500, () => { show('scream', 'scream'); if (withSound) scream(); });
    later(3100, () => show('stand', 'stand'));
    later(3900, () => {                                    // 立ち去る (足を交互に出す)
      show('walk', 'walk1');
      for (let i = 1; i < 14; i++) later(i * 160, () => { body.src = src(i % 2 ? 'walk2' : 'walk1'); });
    });
    later(6300, () => show('hidden', 'stand'));
    if (!still.matches) later(10000, () => play(false));   // しばらくすると、また出てくる (音なし)
    else later(7000, () => show('stand', 'stand'));
  }

  stage.addEventListener('click', () => play(true));
  if (still.matches) show('stand', 'stand');
  else play(false);
  // 別のタブを見ているあいだは止める
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear();
    else if (!still.matches) play(false);
  });
})();
