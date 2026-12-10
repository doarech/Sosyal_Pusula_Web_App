import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePlanTaskNovelty,
  areTasksVerySimilar,
  collectRecentCompletedTasks,
} from './taskNovelty.ts';

test('areTasksVerySimilar catches exact, substring, and paraphrased Turkish tasks', () => {
  assert.equal(
    areTasksVerySimilar(
      { title: 'Eski bir arkadaşına kısa bir hal hatır mesajı at' },
      { title: 'Eski bir arkadaşına hal hatır soran mesaj gönder' }
    ),
    true
  );

  assert.equal(
    areTasksVerySimilar(
      { title: 'Telefonunu 1 saat başka odaya bırakıp kitap oku' },
      { title: 'Akşam 1 saat telefonu başka odaya bırak ve kitap oku' }
    ),
    true
  );
});

test('areTasksVerySimilar allows genuinely different tasks even in the same category', () => {
  assert.equal(
    areTasksVerySimilar(
      {
        title: 'Mahalledeki bir kafede baristaya günün nasıl geçtiğini sor',
        description: 'Kısa bir yüz yüze selamlaşma ve tebessüm kur.',
        category: 'Sosyal',
      },
      {
        title: 'Uzun süredir görüşmediğin bir arkadaşına sesli mesaj bırak',
        description: 'WhatsApp üzerinden samimi bir sesli selam gönder.',
        category: 'Sosyal',
      }
    ),
    false
  );
});

test('analyzePlanTaskNovelty identifies repeated history items and internal duplicates', () => {
  const completed = [
    { title: 'Bir arkadaşına içten bir mesaj yaz', category: 'Sosyal' },
    { title: '15 dakika kulaklıksız yürüyüş yap', category: 'Aktivite' },
  ];

  const candidate = [
    { title: 'Yakın bir arkadaşına içten mesaj gönder', category: 'Sosyal' },
    { title: 'Yeni bir yemek tarifi dene', category: 'Aktivite' },
    { title: 'Bir komşuna gülümseyerek günaydın de', category: 'İlk Adım' },
    { title: 'Komşuna gülümseyip günaydın de', category: 'İlk Adım' },
  ];

  const report = analyzePlanTaskNovelty(candidate, completed);
  assert.equal(report.repeatedFromHistory.length, 1);
  assert.equal(report.internalDuplicates.length, 1);
  assert.equal(report.totalOverlapCount, 2);
});

test('collectRecentCompletedTasks deduplicates and sorts newest completed tasks first', () => {
  const tasks = [
    { id: 1, title: 'Eski tamamlanan', category: 'Sosyal', isCompleted: true, completedAt: 100 },
    { id: 2, title: 'Tamamlanmayan görev', category: 'Sosyal', isCompleted: false, completedAt: null },
    { id: 3, title: 'En yeni tamamlanan', category: 'Aktivite', isCompleted: true, completedAt: 500 },
    { id: 4, title: 'En yeni tamamlanan!', category: 'Aktivite', isCompleted: true, completedAt: 600 },
  ];

  const recent = collectRecentCompletedTasks(tasks, 10);
  assert.equal(recent.length, 2);
  assert.equal(recent[0].title, 'En yeni tamamlanan!');
  assert.equal(recent[1].title, 'Eski tamamlanan');
});
