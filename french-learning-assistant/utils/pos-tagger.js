let transformersGlobal = null;
let posPipeline = null;

async function ensureTransformers() {
  if (transformersGlobal) return;
  await new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('lib/transformers/transformers.min.js');
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
  transformersGlobal = globalThis.transformers;
}

export async function loadFrenchPOSModel(modelId = 'french-pos') {
  await ensureTransformers();
  const { pipeline, env } = transformersGlobal;
  env.localModelPath = chrome.runtime.getURL('models/transformers/');
  env.backends ??= {};
  env.backends.onnx ??= { wasm: {} };
  env.backends.onnx.wasm.logLevel = 'debug';

  try {
    posPipeline = await pipeline('token-classification', modelId, {
      quantized: true,
      aggregation_strategy: 'simple',
      progress_callback: (p) => console.log(`POS model load: ${(p * 100).toFixed(1)}%`)
    });
  } catch (e) {
    console.warn('Failed to load POS model; using naive fallback', e);
    posPipeline = null;
  }
  return posPipeline;
}

export async function tagPOS(text) {
  if (!posPipeline) return null;
  try {
    return await posPipeline(text);
  } catch {
    return null;
  }
}

export async function enhancedTag(text, fallbackNaiveTagging) {
  const ents = await tagPOS(text);
  if (!ents) return fallbackNaiveTagging(text);
  return ents.map((t) => ({
    text: t.word,
    pos: t.entity_group || t.label || 'X',
    lemma: (t.word || '').toLowerCase(),
    confidence: t.score
  }));
} 