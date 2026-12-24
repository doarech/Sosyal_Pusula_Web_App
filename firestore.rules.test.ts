import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

test('firestore.rules exists and enforces all Eight Pillars', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');

  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;\s*\}/);
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /function isOwner\(userId\)/);
  assert.match(rules, /function hasParentAccount\(userId\)/);
  assert.match(rules, /function isValidUserAccount\(data, userId\)/);
  assert.match(rules, /function isValidCheckIn\(data, userId\)/);
  assert.match(rules, /function isValidDailyTask\(data, userId\)/);
  assert.match(rules, /function isValidWeeklyPlan\(data, userId\)/);
  assert.match(rules, /function isValidWeeklyTask\(data, userId\)/);
  assert.match(rules, /function isValidWeeklyReview\(data, userId\)/);

  // Dirty Dozen invariants present in rules
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rules, /request\.time/);
  assert.match(rules, /existing\(\)\.status == 'ACTIVE'\s*&&\s*incoming\(\)\.status == 'COMPLETED'/);
  assert.match(rules, /resource\.data\.ownerId == request\.auth\.uid/);
  assert.match(rules, /data\.askedQuestions\.size\(\) <= 40/);
  assert.match(rules, /function isValidLearnedProfile\(lp\)/);
  assert.match(rules, /data\.avoidTopics is string && data\.avoidTopics\.size\(\) <= 600/);
  assert.match(rules, /data\.screenTimeGoalHours is number && data\.screenTimeGoalHours >= 0 && data\.screenTimeGoalHours <= 24/);
  assert.match(rules, /data\.digitalBalanceFocus is string && data\.digitalBalanceFocus\.size\(\) <= 200/);
});

