export class ExplanationGenerator {
  static generateGrammarExplanation(rule, sentence) {
    if (!rule) return null;
    if (rule.type === 'conjugation') {
      return `Conjugaison (${rule.tense}): ${rule.forms.join(', ')}`;
    }
    if (rule.type === 'negation') {
      return `Négation: suit le motif "${rule.pattern}". Ex: ${rule.examples?.[0] || ''}`;
    }
    if (rule.type === 'agreement') {
      return `Accord: ${rule.element} avec ${rule.with}.`;
    }
    return `Règle: ${JSON.stringify(rule)}`;
  }

  static generateVocabularyExplanation(info) {
    if (!info) return null;
    return `
      <strong>${info.word}</strong> (${info.pos || ''})<br>
      <em>${(info.definitions || []).slice(0, 2).join('; ')}</em><br>
      ${info.examples?.length ? `Ex: "${info.examples[0]}"` : ''}
    `;
  }
} 