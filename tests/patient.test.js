import test from 'node:test';
import assert from 'node:assert/strict';
import { CONDITION_PROFILES } from '../src/data/cases.js';
import { analyzeDoctorMessage, generatePatient, getProfileById, getRandomSuggestions } from '../src/lib/patient.js';

const requiredProfileFields = ['id', 'name', 'explanation', 'symptoms', 'onset', 'triggers', 'thoughts', 'behaviors', 'impacts', 'coping', 'openingLines', 'suggestedQuestions', 'treatment', 'redFlags', 'differentials', 'ageRange', 'patientStyle', 'riskPrompt'];
const requiredPatientFields = ['id', 'caseNumber', 'profileId', 'profile', 'name', 'gender', 'age', 'job', 'city', 'avatarTone', 'duration', 'severity', 'chiefComplaint', 'backstory', 'visible', 'hidden', 'openingMessage', 'suggestedQuestions', 'personality', 'communicationStyle', 'protectiveFactor', 'sessionNumber', 'improvement'];

test('clinical profiles are valid, distinct and beginner-friendly', () => {
  assert.ok(CONDITION_PROFILES.length >= 18);
  const ids = new Set(CONDITION_PROFILES.map((profile) => profile.id));
  assert.equal(ids.size, CONDITION_PROFILES.length);

  for (const profile of CONDITION_PROFILES) {
    for (const field of requiredProfileFields) {
      assert.ok(profile[field] !== undefined && profile[field] !== null, `${profile?.id}.${field}`);
    }
    assert.ok(profile.symptoms.length >= 3);
    assert.ok(profile.suggestedQuestions.length >= 4);
    assert.ok(profile.treatment.length >= 3);
    assert.ok(profile.explanation.length > 40);
    assert.ok(profile.ageRange.length === 2);
    assert.ok(profile.ageRange[0] <= profile.ageRange[1]);
    assert.ok(profile.riskPrompt.length > 5);
  }
});

test('generated patients contain a coherent case file', () => {
  const patient = generatePatient();
  for (const field of requiredPatientFields) assert.ok(patient[field] !== undefined, field);
  assert.equal(typeof patient.profile.id, 'string');
  assert.equal(patient.profileId, patient.profile.id);
  assert.match(patient.caseNumber, /^JS-\d{6}-\d{4}$/);
  assert.ok(['أنثى', 'ذكر'].includes(patient.gender));
  assert.ok(patient.profile.ageRange[0] <= patient.age && patient.age <= patient.profile.ageRange[1]);
  assert.ok(patient.visible.symptoms.length >= 2);
  assert.ok(patient.visible.impacts.length >= 1);
  assert.ok(patient.visible.notes.length >= 2);
  assert.ok(patient.hidden.coreFear.length > 10);
  assert.ok(patient.hidden.riskStatement.length > 5);
  assert.ok(patient.openingMessage.length > 10);
  assert.ok(patient.suggestedQuestions.length > 0);
});

test('generation varies and never immediately repeats the excluded condition', () => {
  const ids = new Set();
  for (let index = 0; index < 120; index += 1) {
    const patient = generatePatient(index < 12 ? [] : [ids.has('known') ? '' : '']);
    if (index < 12) ids.add(patient.profileId);
  }
  assert.ok(ids.size >= 8);

  let lastId = generatePatient().profileId;
  for (let index = 0; index < 80; index += 1) {
    const patient = generatePatient([lastId]);
    assert.notEqual(patient.profileId, lastId);
    lastId = patient.profileId;
  }
});

test('patients receive unique identifiers', () => {
  const seen = new Set();
  for (let index = 0; index < 60; index += 1) {
    const patient = generatePatient();
    assert.ok(!seen.has(patient.id));
    seen.add(patient.id);
  }
});

test('suggestions come from the active profile', () => {
  const patient = generatePatient();
  const suggestions = getRandomSuggestions(patient, 3);
  assert.equal(suggestions.length, 3);
  assert.equal(new Set(suggestions).size, 3);
  suggestions.forEach((suggestion) => assert.ok(patient.profile.suggestedQuestions.includes(suggestion)));
});

test('getProfileById falls back safely', () => {
  const patient = generatePatient();
  assert.equal(getProfileById(patient.profileId).id, patient.profileId);
  assert.ok(getProfileById('not-a-real-profile'));
});

test('doctor-message analysis detects empathy, open questions, safety and judgment', () => {
  const empathetic = analyzeDoctorMessage('واضح إن الكلام ده صعب عليك، تحكيلي أكتر؟');
  assert.equal(empathetic.empathy, true);
  assert.equal(empathetic.openQuestion, true);
  assert.ok(empathetic.scoreDelta > 0);

  const assessment = analyzeDoctorMessage('إمتى بدأ النوم يتغير؟');
  assert.ok(assessment.categories.includes('onset'));
  assert.ok(assessment.categories.includes('sleep'));

  const safety = analyzeDoctorMessage('هل عندك أفكار تؤذي نفسك؟');
  assert.ok(safety.categories.includes('safety'));
  assert.ok(safety.scoreDelta > 8);

  const judgmental = analyzeDoctorMessage('ده كله توهم، شد حيلك.');
  assert.equal(judgmental.judgmental, true);
  assert.ok(judgmental.scoreDelta < 0);
});