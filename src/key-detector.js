const config = require('./config');

class KeyDetector {
  constructor() {
    this.detectedKeys = new Map();
    this.keyHistory = [];
  }

  scan(text) {
    if (!text || typeof text !== 'string') return [];
    const lowerText = text.toLowerCase();
    if (config.excludeWords.some(word => lowerText.includes(word))) return [];

    const results = [];
    const seen = new Set();

    for (const pattern of config.keyPatterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const key = (match[1] || match[0]).trim();
        if (key.length < 10 || seen.has(key) || this.isLikelyFalsePositive(key)) continue;
        seen.add(key);
        results.push({ key, confidence: this.calculateConfidence(key, text, lowerText) });
      }
    }

    return results.sort((a, b) => b.confidence - a.confidence);
  }

  calculateConfidence(key, originalText, lowerText) {
    let score = 50;
    const triggerCount = config.triggerWords.filter(w => lowerText.includes(w)).length;
    score += Math.min(triggerCount * 8, 30);

    const dashes = (key.match(/-/g) || []).length;
    if (dashes >= 2 && dashes <= 4) score += 15;

    const prefixes = ['LCF', 'LUCID', 'LBOX', 'PROP', 'FREE', 'WIN', 'GIFT', 'KEY'];
    if (prefixes.some(p => key.toUpperCase().startsWith(p))) score += 20;

    const phrases = ['first come', 'use this', 'grab it', 'claim now', 'hurry', 'limited'];
    if (phrases.some(p => lowerText.includes(p))) score += 15;

    if (/^\d+$/.test(key)) score -= 30;
    if (key.length <= 10 && /^[a-zA-Z]+$/.test(key)) score -= 20;
    if (/(.)\1{4,}/.test(key)) score -= 25;
    if (key.length >= 12 && key.length <= 24) score += 10;
    if (/[A-Z]/.test(key) && /[0-9]/.test(key)) score += 10;
    if (this.detectedKeys.has(key)) score -= 40;

    return Math.max(0, Math.min(100, score));
  }

  isLikelyFalsePositive(key) {
    const upper = key.toUpperCase();
    const falsePositives = ['ABCDEFGH', 'AAAAAAAA', '00000000', '12345678', 'TESTTEST',
      'XXXXXXXX', 'PASSWORD', 'USERNAME', 'EVALUATION', 'CHALLENGE',
      'CONGRATULATIONS', 'DESCRIPTION', 'INFORMATION', 'NOTIFICATION'];
    if (falsePositives.includes(upper)) return true;
    if (new Set(key.replace(/-/g, '')).size <= 2) return true;
    if (/^[0-9]+$/.test(key) && key.length < 16) return true;
    if (/^\d{10,13}$/.test(key)) return true;
    if (/^\d{17,19}$/.test(key)) return true;
    if (/^[a-z]+$/.test(key) && key.length < 16) return true;
    if (key.replace(/-/g, '').length < 8) return true;
    return false;
  }

  recordKey(key, metadata) {
    const entry = { key, metadata, detectedAt: Date.now(), used: false };
    this.detectedKeys.set(key, entry);
    this.keyHistory.unshift(entry);
    if (this.keyHistory.length > 500) this.keyHistory = this.keyHistory.slice(0, 500);
    return entry;
  }

  getStats() {
    return {
      totalDetected: this.detectedKeys.size,
      unused: [...this.detectedKeys.values()].filter(k => !k.used).length,
      used: [...this.detectedKeys.values()].filter(k => k.used).length,
    };
  }
}

module.exports = KeyDetector;
