export async function captureTabAudioStream() {
  return await new Promise((resolve, reject) => {
    chrome.tabCapture.capture({ audio: true, video: false }, stream => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(stream || null);
      }
    });
  });
}

export function createAudioChunkRecorder(stream, {
  targetSampleRate = 16000,
  chunkMillis = 10000,
} = {}) {
  const audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioContext.createMediaStreamSource(stream);
  const processor = audioContext.createScriptProcessor(4096, 1, 1);

  const inputSampleRate = audioContext.sampleRate;
  const buffer = [];
  let lastEmit = performance.now();

  source.connect(processor);
  processor.connect(audioContext.destination);

  const listeners = new Set();

  processor.onaudioprocess = (e) => {
    const input = e.inputBuffer.getChannelData(0);
    buffer.push(new Float32Array(input));
    const now = performance.now();
    if (now - lastEmit >= chunkMillis) {
      const merged = mergeFloat32Arrays(buffer);
      buffer.length = 0;
      lastEmit = now;
      resampleFloat32(merged, inputSampleRate, targetSampleRate).then(resampled => {
        for (const fn of listeners) fn(resampled, targetSampleRate);
      }).catch(console.error);
    }
  };

  return {
    onChunk(handler) { listeners.add(handler); return () => listeners.delete(handler); },
    stop() {
      try { processor.disconnect(); } catch {}
      try { source.disconnect(); } catch {}
      try { audioContext.close(); } catch {}
      stream.getTracks().forEach(t => t.stop());
    }
  };
}

export function mergeFloat32Arrays(chunks) {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.length; }
  return out;
}

export async function resampleFloat32(input, fromRate, toRate) {
  if (fromRate === toRate) return input;
  const audioContext = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(input.length * toRate / fromRate), toRate);
  const buffer = audioContext.createBuffer(1, input.length, fromRate);
  buffer.copyToChannel(input, 0, 0);
  const src = audioContext.createBufferSource();
  src.buffer = buffer;
  src.connect(audioContext.destination);
  src.start(0);
  const rendered = await audioContext.startRendering();
  return rendered.getChannelData(0).slice();
}
