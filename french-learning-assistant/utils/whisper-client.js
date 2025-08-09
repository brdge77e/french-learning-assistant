import { AutoProcessor, AutoModel } from '../lib/whisper/processor.js';

class WhisperClient {
  constructor() {
    this.model = null;
    this.processor = null;
    this.initialized = false;
  }

  async initialize() {
    if (this.initialized) return;

    // Load ONNX Runtime Web script dynamically in the popup/content context
    await this.loadScript(chrome.runtime.getURL('lib/whisper/ort-web/ort.min.js'));

    this.processor = new AutoProcessor();
    this.model = new AutoModel();

    await Promise.all([
      this.processor.initialize(),
      this.model.initialize(
        chrome.runtime.getURL('lib/whisper/distil-whisper-medium-fr-optimized.onnx')
      )
    ]);

    this.initialized = true;
  }

  async transcribe(audioData, sampleRate = 16000) {
    if (!this.initialized) {
      await this.initialize();
    }

    const inputs = await this.processor.process(audioData, sampleRate);
    const outputs = await this.model.run(inputs);

    // Placeholder decoding; integrate tokenizer-based decode later
    return '';
  }

  loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
}

export const whisperClient = new WhisperClient();
