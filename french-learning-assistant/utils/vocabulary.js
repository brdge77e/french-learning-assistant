export class Vocabulary {
  constructor() {
    this.data = new Map();
    this.frequency = {};
    this.userNotes = {};
  }

  async load() {
    try {
      const dict = await fetch(chrome.runtime.getURL('assets/dictionaries/wiktionary_fr_en.json')).then((r) => r.json());
      Object.entries(dict).forEach(([word, entry]) => {
        const lower = word.toLowerCase();
        const optimized = ('p' in entry) || ('d' in entry) || ('f' in entry);
        const normalized = optimized
          ? { word: lower, pos: entry.p, definitions: entry.d, forms: entry.f || [lower] }
          : { word: lower, pos: entry.pos, definitions: entry.definitions, forms: entry.forms || [lower], examples: entry.examples };
        this.data.set(lower, normalized);
      });
    } catch (e) {
      console.warn('Dictionary not found; using empty dictionary', e);
    }
    const savedNotes = await chrome.storage.local.get('vocabularyNotes');
    this.userNotes = savedNotes?.vocabularyNotes || {};
  }

  async lookup(word) {
    if (this.data.size === 0) await this.load();
    const key = (word || '').toLowerCase();
    return this.data.get(key) || this.findByForm(key) || this.userNotes[key] || null;
  }

  findByForm(form) {
    for (const entry of this.data.values()) {
      if (entry.forms?.includes(form)) return entry;
    }
    return null;
  }

  async addUserNote(word, note) {
    this.userNotes[word.toLowerCase()] = note;
    await chrome.storage.local.set({ vocabularyNotes: this.userNotes });
  }

  recordUsage(word) {
    const key = (word || '').toLowerCase();
    this.frequency[key] = (this.frequency[key] || 0) + 1;
  }

  getWordFrequency(word) {
    return this.frequency[(word || '').toLowerCase()] || 0;
  }

  // Backward-compat field for RAG seeding code
  get dictionary() {
    const obj = {};
    for (const [k, v] of this.data.entries()) obj[k] = v;
    return obj;
  }
} 