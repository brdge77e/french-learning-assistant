// Wrapper around transformers.js (Xenova)
// Include transformers.min.js in your extension at lib/transformers/transformers.min.js

let asrPipeline = null;
let transformersGlobal = null;

async function loadTransformers() {
  if (transformersGlobal) return;

  await new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('lib/transformers/transformers.min.js');
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
  transformersGlobal = globalThis.transformers;
  if (!transformersGlobal) throw new Error('transformers.js not found. Place it under lib/transformers/transformers.min.js');
}

async function resolveLocalModelDir(subpath) {
  const base = chrome.runtime.getURL('models/transformers/');
  const dir = base + subpath.replace(/^\/+/, '') + '/';
  try {
    const res = await fetch(dir + 'config.json', { cache: 'no-store' });
    if (res.ok) return dir;
  } catch {}
  return null;
}

export async function getASRPipeline({ offlinePreferred = true } = {}) {
  if (asrPipeline) return asrPipeline;
  await loadTransformers();
  const { pipeline, env } = transformersGlobal;

  // Configure environment
  env.backends ??= {};
  env.backends.onnx ??= { wasm: {} };
  env.backends.onnx.wasm.logLevel = 'debug';

  // Point to local models if available
  env.localModelPath = chrome.runtime.getURL('models/transformers/');
  env.allowRemoteModels = !offlinePreferred; // if offlinePreferred, try to avoid remote; we'll still fallback manually

  // Prefer local model directory when present
  const localDir = offlinePreferred ? await resolveLocalModelDir('distil-whisper-medium-fr') : null;
  const modelId = localDir || 'distil-whisper/distil-medium.fr';

  asrPipeline = await pipeline('automatic-speech-recognition', modelId, {
    quantized: true,
  });
  return asrPipeline;
}

export async function transcribeAudioFloat32(samples, sampleRate = 16000) {
  const pipe = await getASRPipeline({ offlinePreferred: true });
  const result = await pipe(samples, {
    sampling_rate: sampleRate,
    chunk_length_s: 15,
    stride_length_s: 5,
    language: 'fr',
    task: 'transcribe',
  });
  return result?.text || '';
} 