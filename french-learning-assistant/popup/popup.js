import { captureTabAudioStream, createAudioChunkRecorder } from '../utils/audio.js';
import { transcribeAudioFloat32 } from '../utils/whisper-xenova.js';
import { GrammarDatabase } from '../utils/grammar-loader.js';
import { Vocabulary } from '../utils/vocabulary.js';
import { FrenchNLP } from '../utils/nlp-processor.js';
import { TranscriptUI } from './transcript-ui.js';
import { ExplanationGenerator } from '../utils/explanation-generator.js';

let grammarDB, vocab, ui;

document.addEventListener('DOMContentLoaded', async () => {
  const transcriptEl = document.getElementById('transcript');
  const main = document.querySelector('main');

  grammarDB = new GrammarDatabase();
  vocab = new Vocabulary();
  ui = new TranscriptUI(transcriptEl);
  await Promise.all([grammarDB.load(), vocab.load()]);

  const controls = document.createElement('div');
  controls.style.display = 'flex';
  controls.style.gap = '8px';
  controls.style.padding = '12px';

  const startBtn = document.createElement('button');
  startBtn.textContent = 'Start';
  const stopBtn = document.createElement('button');
  stopBtn.textContent = 'Stop';
  stopBtn.disabled = true;

  controls.appendChild(startBtn);
  controls.appendChild(stopBtn);
  main.prepend(controls);

  let recorder = null;

  startBtn.onclick = async () => {
    startBtn.disabled = true;
    transcriptEl.textContent = 'Listening...';

    try {
      const stream = await captureTabAudioStream();
      recorder = createAudioChunkRecorder(stream, { targetSampleRate: 16000, chunkMillis: 10000 });
      recorder.onChunk(async (chunk, sr) => {
        try {
          const text = await transcribeAudioFloat32(chunk, sr);
          if (text) {
            const analysis = await FrenchNLP.analyze(text);

            // Annotate with grammar and vocabulary
            for (const sentence of analysis.sentences) {
              for (const token of sentence.tokens) {
                token.vocabInfo = vocab.lookup(token.lemma);
                if (token.pos === 'VERB') {
                  const forms = grammarDB.getVerbConjugation(token.lemma, 'présent');
                  if (forms) token.grammarInfo = { type: 'conjugation', tense: 'présent', forms };
                }
              }
              const pattern = grammarDB.findGrammarPattern(sentence.text);
              if (pattern) sentence.grammarPattern = pattern;
            }

            ui.renderAnalysis(analysis);
          }
        } catch (e) {
          console.error('ASR or analysis error', e);
        }
      });
      stopBtn.disabled = false;
    } catch (e) {
      console.error('Capture failed', e);
      startBtn.disabled = false;
      transcriptEl.textContent = 'Capture failed. Check tab audio and permissions.';
    }
  };

  stopBtn.onclick = () => {
    stopBtn.disabled = true;
    if (recorder) {
      recorder.stop();
      recorder = null;
    }
    startBtn.disabled = false;
  };
});
