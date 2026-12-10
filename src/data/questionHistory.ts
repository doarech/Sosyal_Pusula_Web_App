const KEY_ASKED_QUESTION_HISTORY = 'sosyal_pusula_asked_question_history';
const MAX_HISTORY_SIZE = 40;

function normalizeText(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export class QuestionHistoryTracker {
  private history: string[] = [];

  constructor() {
    this.load();
  }

  private load() {
    try {
      const raw = localStorage.getItem(KEY_ASKED_QUESTION_HISTORY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.history = parsed
          .map((item) => String(item ?? '').trim())
          .filter(Boolean)
          .slice(-MAX_HISTORY_SIZE);
      }
    } catch {
      this.history = [];
    }
  }

  private save() {
    try {
      localStorage.setItem(KEY_ASKED_QUESTION_HISTORY, JSON.stringify(this.history));
    } catch {
      // Ignore storage quota issues
    }
  }

  getAllQuestions(): string[] {
    return [...this.history];
  }

  getRecentQuestions(limit = 25): string[] {
    if (limit <= 0) return [];
    return this.history.slice(-limit).reverse();
  }

  replaceAll(questions: string[]) {
    this.history = questions
      .map((item) => String(item ?? '').trim())
      .filter(Boolean)
      .slice(-MAX_HISTORY_SIZE);
    this.save();
  }

  recordQuestions(questions: string[]) {
    if (!questions.length) return;
    for (const raw of questions) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const norm = normalizeText(trimmed);
      this.history = this.history.filter((q) => normalizeText(q) !== norm);
      this.history.push(trimmed);
    }
    if (this.history.length > MAX_HISTORY_SIZE) {
      this.history = this.history.slice(-MAX_HISTORY_SIZE);
    }
    this.save();
  }

  clear() {
    this.history = [];
    try {
      localStorage.removeItem(KEY_ASKED_QUESTION_HISTORY);
    } catch {
      // Ignore
    }
  }
}
