// Short, damped tones. Each note has a delay, starting and ending pitch,
// duration and peak gain. Cues are synthesized locally on the first sound gesture.
const interfaceSounds = (() => {
  const cues = {
    dock:  [[0, 690, 465, .050, .040]],
    tap:   [[0, 505, 305, .065, .060]],
    open:  [[0, 340, 320, .100, .078], [.044, 546, 505, .128, .052]],
    back:  [[0, 520, 486, .080, .058], [.038, 343, 290, .105, .060]],
    step:  [[0, 460, 385, .072, .058]],
    ready: [[0, 410, 405, .105, .063], [.052, 615, 602, .137, .042]]
  };
  let context;
  let timbre;
  let lastCue = -Infinity;
  const activeNotes = new Set();

  async function enable() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    if (!context) {
      context = new Audio({latencyHint: 'interactive'});
      const harmonics = new Float32Array([0, 1, .21, .10, .045, .025]);
      timbre = context.createPeriodicWave(new Float32Array(harmonics.length), harmonics);
    }
    await context.resume();
    return context.state === 'running';
  }

  function play(name, pitch = 1) {
    if (context?.state !== 'running') return;
    const now = context.currentTime;
    if (name === 'dock' && now - lastCue < .14) return;
    lastCue = now;
    for (const [delay, from, to, duration, peak] of cues[name]) {
      const start = now + delay;
      const end = start + duration;
      const tone = context.createOscillator();
      const envelope = context.createGain();
      tone.setPeriodicWave(timbre);
      tone.frequency.setValueAtTime(from * pitch, start);
      tone.frequency.exponentialRampToValueAtTime(to * pitch, end);
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(peak, start + .004);
      envelope.gain.exponentialRampToValueAtTime(peak * .17, start + duration * .46);
      envelope.gain.exponentialRampToValueAtTime(.0001, end);
      tone.connect(envelope).connect(context.destination);
      activeNotes.add(tone);
      tone.onended = () => {
        activeNotes.delete(tone);
        tone.disconnect();
        envelope.disconnect();
      };
      tone.start(start);
      tone.stop(end);
    }
  }

  function mute() {
    for (const tone of activeNotes) {
      tone.disconnect();
      tone.stop();
    }
    lastCue = -Infinity;
    if (context) context.suspend().catch(() => {});
  }

  return {enable, play, mute};
})();
