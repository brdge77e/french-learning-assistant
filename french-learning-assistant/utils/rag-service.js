import { queryEmbedding, upsertEmbeddings } from './vector-store.js';

let transformersGlobal = null;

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

async function getEmbedder() {
  await ensureTransformers();
  const { pipeline, env } = transformersGlobal;
  env.localModelPath = chrome.runtime.getURL('models/transformers/');
  env.backends ??= {};
  env.backends.onnx ??= { wasm: {} };
  env.backends.onnx.wasm.logLevel = 'debug';
  const embedder = await pipeline('feature-extraction', 'paraphrase-multilingual-MiniLM-L12-v2', { quantized: true });
  return embedder;
}

export class FrenchRAG {
  constructor() {
    this.embedderPromise = null;
  }

  async initialize() {
    if (!this.embedderPromise) this.embedderPromise = getEmbedder();
    await this.embedderPromise;
  }

  async seedKnowledgeBase(items) {
    const embedder = await this.embedderPromise;
    const texts = items.map((x) => x.text);
    const vectors = await embedder(texts, { normalize: true });
    const records = items.map((x, i) => ({ id: x.id, embedding: Array.from(vectors[i]), metadata: x.metadata || {} }));
    await upsertEmbeddings(records);
  }

  async #seedBatch(items, batchSize = 50) {
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      await this.seedKnowledgeBase(batch);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  async seedFromVocabularyDictionary(vocab, limit = 500) {
    const entries = Object.entries(vocab.dictionary || {});
    const slice = entries.slice(0, limit);
    const items = slice.map(([word, data]) => ({
      id: `vocab:${word}`,
      text: `${word}: ${(data.d || data.definitions || []).join('; ')}`,
      metadata: { type: 'vocabulary', word }
    }));
    await this.#seedBatch(items);
  }

  async seedFromGrammarDB(grammarDB) {
    const items = [];
    const templates = grammarDB?.patterns?.templates || {};
    for (const key of Object.keys(templates)) {
      const def = templates[key];
      items.push({
        id: `grammar:pattern:${key}`,
        text: `Pattern ${key}: ${def.pattern}. Examples: ${(def.examples || []).join(' ; ')}`,
        metadata: { type: 'grammar-pattern', key }
      });
    }
    const rules = grammarDB?.agreements?.rules || [];
    for (const rule of rules) {
      items.push({
        id: `grammar:rule:${rule.id}`,
        text: `Rule ${rule.id}: ${rule.description}`,
        metadata: { type: 'grammar-rule', id: rule.id }
      });
    }
    if (items.length) await this.#seedBatch(items);
  }

  async query(text, topK = 3) {
    const embedder = await this.embedderPromise;
    const vec = await embedder(text, { normalize: true });
    return queryEmbedding(Array.isArray(vec[0]) ? vec[0] : vec, topK);
  }
} 