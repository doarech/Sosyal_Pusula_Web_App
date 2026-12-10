import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mapFirebaseAuthError,
  normalizeUsername,
  usernameToAuthEmail,
  validatePassword,
  validatePasswordConfirm,
  validateUsername,
} from './accountValidation';

test('normalizeUsername and usernameToAuthEmail handle Turkish characters deterministically', () => {
  assert.equal(normalizeUsername('  Çağrı_12 '), 'çağrı_12');
  const emailA = usernameToAuthEmail('Çağrı');
  const emailB = usernameToAuthEmail('çağrı');
  const emailC = usernameToAuthEmail('cagri');
  assert.equal(emailA, emailB);
  assert.notEqual(emailA, emailC);
  assert.match(emailA, /^u_[0-9a-f]+@users\.sosyalpusula\.app$/);
});

test('validateUsername enforces length and character rules', () => {
  assert.ok(validateUsername(''));
  assert.ok(validateUsername('ab'));
  assert.ok(validateUsername('bad name'));
  assert.ok(validateUsername('bad@name'));
  assert.equal(validateUsername('ahmet_yilmaz.1'), null);
  assert.equal(validateUsername('çağrı-01'), null);
});

test('validatePassword and validatePasswordConfirm enforce min length and match', () => {
  assert.ok(validatePassword('12345'));
  assert.equal(validatePassword('123456'), null);
  assert.ok(validatePasswordConfirm('123456', '654321'));
  assert.equal(validatePasswordConfirm('123456', '123456'), null);
});

test('mapFirebaseAuthError translates common Firebase Auth errors to Turkish', () => {
  const disabled = mapFirebaseAuthError({ code: 'auth/operation-not-allowed' });
  assert.equal(disabled.isProviderDisabled, true);
  assert.match(disabled.message, /Firebase Console/);

  const dup = mapFirebaseAuthError({ code: 'auth/email-already-in-use' });
  assert.equal(dup.isProviderDisabled, false);
  assert.match(dup.message, /kayıtlı/);

  const badCreds = mapFirebaseAuthError({ code: 'auth/invalid-credential' });
  assert.match(badCreds.message, /hatalı/);
});
