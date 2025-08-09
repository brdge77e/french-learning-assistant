export class AutoProcessor {
  constructor() {
    this.featureExtractor = new WhisperFeatureExtractor();
    this.tokenizer = null;
  }

  async initialize() {
    await this.loadTokenizer();
  }

  async loadTokenizer() {
    try {
      const url = chrome.runtime.getURL('lib/whisper/tokenizer.json');
      const res = await fetch(url);
      this.tokenizer = await res.json();
    } catch (err) {
      console.warn('Tokenizer not found or invalid; proceeding with stub.', err);
      this.tokenizer = { special_tokens: {} };
    }
  }

  async process(audioData, sampleRate) {
    const { data, dims } = await this.featureExtractor.extract(audioData, sampleRate);
    return { input_features: { data, dims } };
  }

  decode(logits, options = {}) {
    // Placeholder decode. Replace with tokenizer-based decoding.
    // logits may be a typed array or nested arrays depending on model output.
    return '';
  }
}

export class AutoModel {
  constructor() {
    this.session = null;
  }

  async initialize(modelUrl) {
    if (!globalThis.ort) {
      throw new Error('ONNX Runtime Web (ort) not loaded');
    }
    try {
      const basePath = chrome.runtime.getURL('lib/whisper/ort-web/');
      if (ort.env && ort.env.wasm) {
        ort.env.wasm.wasmPaths = basePath;
        ort.env.wasm.numThreads = navigator.hardwareConcurrency || 4;
        ort.env.wasm.simd = true;
      }
    } catch (e) {
      console.warn('Could not set ORT WASM env; proceeding with defaults.', e);
    }

    this.session = await ort.InferenceSession.create(modelUrl, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all'
    });
  }

  async run(inputs) {
    if (!this.session) throw new Error('Model not initialized');
    const tensor = new ort.Tensor('float32', inputs.input_features.data, inputs.input_features.dims);
    const feeds = { input_features: tensor };
    const results = await this.session.run(feeds);
    const firstKey = this.session.outputNames?.[0] || Object.keys(results)[0];
    return results[firstKey];
  }

  async freeMemory() {
    // ORT Web manages memory internally; keep method for API compatibility
    return;
  }
}

class WhisperFeatureExtractor {
  constructor() {
    this.nMels = 80;
    this.defaultFrames = 3000;
    this.targetSampleRate = 16000;
  }

  async extract(audioData, sampleRate) {
    // Placeholder implementation: returns zeroed mel spectrogram
    // Shape: [1, n_mels, time_frames]
    const frames = this.defaultFrames;
    const size = this.nMels * frames;
    const data = new Float32Array(size);
    const dims = [1, this.nMels, frames];
    return { data, dims };
  }
}
