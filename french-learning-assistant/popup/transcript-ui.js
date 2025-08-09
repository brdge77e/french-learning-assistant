import { ExplanationGenerator } from '../utils/explanation-generator.js';

export class TranscriptUI {
  constructor(container) {
    this.container = container;
    this.hoverCard = this.createHoverCard();
  }

  createHoverCard() {
    const card = document.createElement('div');
    card.className = 'hover-card hidden';
    document.body.appendChild(card);
    return card;
  }

  renderAnalysis(analysis) {
    const root = document.createElement('div');
    for (const sentence of analysis.sentences || []) {
      const sentenceEl = document.createElement('div');
      sentenceEl.className = 'sentence';
      for (const token of sentence.tokens || []) {
        sentenceEl.appendChild(this.createTokenElement(token, sentence));
      }
      root.appendChild(sentenceEl);
    }
    this.container.appendChild(root);
  }

  createTokenElement(token, sentence) {
    const el = document.createElement('span');
    el.className = `token pos-${(token.pos || 'x').toLowerCase()}`;
    el.textContent = (token.text || '') + ' ';

    el.addEventListener('mouseenter', (e) => this.showTokenInfo(e, token, sentence));
    el.addEventListener('mouseleave', () => this.hideTokenInfo());
    return el;
  }

  showTokenInfo(event, token, sentence) {
    const { text = '', lemma = '', pos = '', feats = null, grammarInfo = null, vocabInfo = null } = token || {};
    const grammar = ExplanationGenerator.generateGrammarExplanation(grammarInfo, sentence?.text || '');
    const vocab = ExplanationGenerator.generateVocabularyExplanation(vocabInfo);

    this.hoverCard.innerHTML = `
      <div><strong>${text}</strong></div>
      <div>Lemme: ${lemma}</div>
      <div>POS: ${pos}</div>
      ${feats ? `<div>Traits: ${JSON.stringify(feats)}</div>` : ''}
      ${grammar ? `<div style="margin-top:6px"><em>${grammar}</em></div>` : ''}
      ${vocab ? `<div style="margin-top:6px">${vocab.replace(/\n/g,'<br/>')}</div>` : ''}
    `;
    this.hoverCard.classList.remove('hidden');
    const rect = event.target.getBoundingClientRect();
    this.hoverCard.style.top = `${rect.bottom + window.scrollY + 6}px`;
    this.hoverCard.style.left = `${rect.left + window.scrollX}px`;
  }

  hideTokenInfo() {
    this.hoverCard.classList.add('hidden');
  }
} 