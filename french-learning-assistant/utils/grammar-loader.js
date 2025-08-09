export class GrammarDatabase {
  constructor() {
    this.conjugations = null;
    this.agreements = null;
    this.patterns = null;
    this.exceptions = null;
  }

  async load() {
    const [conjugations, agreements, patterns, exceptions] = await Promise.all([
      this.loadResource('conjugations'),
      this.loadResource('agreements'),
      this.loadResource('sentence_patterns'),
      this.loadResource('exceptions')
    ]);

    this.conjugations = conjugations;
    this.agreements = agreements;
    this.patterns = patterns;
    this.exceptions = exceptions;
  }

  async loadResource(name) {
    const response = await fetch(chrome.runtime.getURL(`assets/grammar/${name}.json`));
    return response.json();
  }

  getVerbConjugation(verb, tense, mood = 'indicatif') {
    const verbData = this.conjugations?.verbs?.[verb];
    return verbData?.[mood]?.[tense] || null;
  }

  findGrammarPattern(sentence) {
    const templates = this.patterns?.templates || {};
    for (const key of Object.keys(templates)) {
      const def = templates[key];
      try {
        const re = new RegExp(def.pattern, 'i');
        if (re.test(sentence)) return { key, ...def };
      } catch {}
    }
    return null;
  }
} 