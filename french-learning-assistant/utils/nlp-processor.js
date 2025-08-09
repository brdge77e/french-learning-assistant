import { enhancedTag, loadFrenchPOSModel } from './pos-tagger.js';

let posWorker = null;

async function tagWithWorker(text) {
  if (!posWorker) return null;
  return new Promise((resolve) => {
    const handler = ({ data }) => {
      posWorker.removeEventListener('message', handler);
      resolve(data);
    };
    posWorker.addEventListener('message', handler);
    posWorker.postMessage({ text });
  });
}

export class FrenchNLP {
  static posLoaded = false;
  static useWorker = true;

  static async analyze(text) {
    // Initialize worker or local model on first use
    if (!FrenchNLP.posLoaded) {
      if (FrenchNLP.useWorker) {
        try {
          posWorker = new Worker(chrome.runtime.getURL('workers/pos-worker.js'));
          await new Promise((resolve) => {
            const onmsg = ({ data }) => {
              if (data?.ready) {
                posWorker.removeEventListener('message', onmsg);
                resolve();
              }
            };
            posWorker.addEventListener('message', onmsg);
            posWorker.postMessage({ init: true, modelPath: chrome.runtime.getURL('models/transformers/') });
          });
        } catch (e) {
          console.warn('POS worker init failed; falling back to main-thread', e);
          await loadFrenchPOSModel().catch(() => {});
        }
      } else {
        await loadFrenchPOSModel().catch(() => {});
      }
      FrenchNLP.posLoaded = true;
    }

    // Try worker first
    try {
      if (posWorker) {
        const ents = await tagWithWorker(text);
        if (Array.isArray(ents) && ents.length) {
          const tagged = ents.map((t) => ({ text: t.word, pos: t.entity_group || t.label || 'X', lemma: (t.word || '').toLowerCase(), confidence: t.score }));
          return FrenchNLP.formatTagged(tagged);
        }
      }
    } catch {}

    // Fallback to main-thread pipeline
    try {
      const tagged = await enhancedTag(text, (t) => FrenchNLP.naiveTagAll(t));
      if (tagged) return FrenchNLP.formatTagged(tagged);
    } catch (e) {
      console.warn('POS model failed, falling back', e);
    }

    return FrenchNLP.naiveAnalysis(text);
  }

  static formatTagged(tagged) {
    const sentences = FrenchNLP.splitSentences(tagged.map((t) => t.text).join(' '));
    return {
      sentences: sentences.map((s) => ({
        text: s,
        tokens: FrenchNLP.tokenize(s).map((tok) => FrenchNLP.annotateToken(tok))
      }))
    };
  }

  static naiveTagAll(text) {
    return FrenchNLP.tokenize(text).map((tok) => ({ text: tok, pos: FrenchNLP.guessPOS(tok.toLowerCase()), lemma: FrenchNLP.guessLemma(tok.toLowerCase(), null), confidence: null }));
  }

  static naiveAnalysis(text) {
    const sentences = FrenchNLP.splitSentences(text).map((s) => s.trim()).filter(Boolean);
    return {
      sentences: sentences.map((sentence) => ({
        text: sentence,
        tokens: FrenchNLP.tokenize(sentence).map((tok) => FrenchNLP.annotateToken(tok))
      }))
    };
  }

  static splitSentences(text) {
    return (text || '').split(/[.!?]+\s+/);
  }

  static tokenize(sentence) {
    const tokens = [];
    const re = /[A-Za-zÀ-ÖØ-öø-ÿ'’-]+|[0-9]+|[^\s]/g;
    let m;
    while ((m = re.exec(sentence)) !== null) tokens.push(m[0]);
    return tokens;
  }

  static annotateToken(token) {
    const lower = token.toLowerCase();
    const pos = FrenchNLP.guessPOS(lower);
    const lemma = FrenchNLP.guessLemma(lower, pos);
    return { text: token, lemma, pos, feats: null, confidence: null, dependency: { relation: null, head: null } };
  }

  static guessPOS(word) {
    if (/^[0-9]+$/.test(word)) return 'NUM';
    if (/^(je|tu|il|elle|on|nous|vous|ils|elles|me|te|se|y|en)$/.test(word)) return 'PRON';
    if (/^(le|la|les|un|une|des|du|de|au|aux|ce|cet|cette|ces|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|vos|leur|leurs)$/.test(word)) return 'DET';
    if (/^(et|ou|mais|donc|or|ni|car|que|qui|quand|si|comme|parce|puisque)$/.test(word)) return 'CONJ';
    if (/^(ne|pas|plus|jamais|rien|personne|très|trop|bien|mal|vite|ici|là|hier|aujourd'hui|demain)$/.test(word)) return 'ADV';
    if (/^(être|avoir|aller|faire|dire|pouvoir|vouloir|voir|savoir|venir)$/.test(word)) return 'VERB';
    if (/^[,.!?;:()\[\]"'…-]$/.test(word)) return 'PUNCT';
    if (/(tion|ment|age|ure|ité|eur|euse|esse|ance|ence|teur|trice)$/.test(word)) return 'NOUN';
    if (/(able|ible|if|ive|eux|euse|ais|aise|ien|ienne|al|ale|el|elle)$/.test(word)) return 'ADJ';
    return 'X';
  }

  static guessLemma(word, pos) {
    if (pos === 'VERB') {
      if (word === 'suis' || word === 'es' || word === 'est' || word === 'sommes' || word === 'êtes' || word === 'sont') return 'être';
      if (word === 'ai' || word === 'as' || word === 'a' || word === 'avons' || word === 'avez' || word === 'ont') return 'avoir';
    }
    return word;
  }
} 