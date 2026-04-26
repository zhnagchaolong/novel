import type { BlockRule } from './store';

export function isPhraseBlocked(paragraph: string, rules: BlockRule[]): boolean {
  for (const rule of rules) {
    if (!rule.text || rule.mode !== 'phrase') continue;
    if (paragraph.trim() === rule.text.trim()) return true;
  }
  return false;
}

export function removeBlockedKeywords(text: string, rules: BlockRule[]): string {
  if (!rules.length) return text;
  let result = text;
  for (const rule of rules) {
    if (!rule.text || rule.mode !== 'keyword') continue;
    const escaped = rule.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(escaped, 'g'), '');
  }
  return result;
}

export function getActualWordCount(content: string[], rules: BlockRule[]): number {
  return content
    .filter((p) => !isPhraseBlocked(p, rules))
    .map((p) => removeBlockedKeywords(p, rules))
    .reduce((total, text) => {
      // Remove all whitespace so indentation and spaces don't inflate the count
      const cleaned = text.replace(/\s/g, '');
      // Chinese characters (CJK Unified Ideographs + extensions)
      const chinese = (cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
      // English words (sequences of letters)
      const english = (cleaned.match(/[a-zA-Z]+/g) || []).length;
      // Number sequences
      const numbers = (cleaned.match(/\d+/g) || []).length;
      // Punctuation and other symbols are intentionally excluded
      return total + chinese + english + numbers;
    }, 0);
}
