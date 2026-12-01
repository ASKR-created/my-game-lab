// ごあいさつ欄のマーモット (GIFアニメ)。押すと最初から再生して、叫ぶところで声を出す
(() => {
  const button = document.getElementById('marmot');
  if (!button) return;
  const image = button.querySelector('img');
  const GIF = 'img/marmot/marmot.gif', STILL = 'img/marmot/still.png';
  const SCREAM_AT = 2100, LENGTH = 8140; // tools/render_marmot.py が表示する時間 (ミリ秒)
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (still.matches) image.src = STILL;

  let timers = [], count = 0;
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

  button.addEventListener('click', () => {
    timers.forEach(clearTimeout);
    // 毎回ちがうアドレスにすると、GIF が最初のコマから始まる
    const next = new Image();
    next.onload = () => {
      image.src = next.src;
      timers = [setTimeout(scream, SCREAM_AT)];
      if (still.matches) timers.push(setTimeout(() => { image.src = STILL; }, LENGTH));
    };
    next.src = `${GIF}?${++count}`;
  });
})();
