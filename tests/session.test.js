import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateReport, getTherapeuticState } from '../src/lib/session.js';

const patient = {
  id: 'patient-1',
  profileId: 'test-profile',
  sessionNumber: 1,
  improvement: 0,
  profile: { treatment: ['التثقيف النفسي وشرح طبيعة الأعراض للمريض'] },
};

const doctorMessage = (content, analysis = {}) => ({ role: 'user', content, analysis });

test('session progresses as assessment categories are collected', () => {
  const messages = [doctorMessage('احكيلي أكتر'), doctorMessage('إمتى بدأ؟')];
  assert.equal(getTherapeuticState(messages, [], patient).stageIndex, 1);
  assert.equal(getTherapeuticState(messages, ['function'], patient).stageIndex, 2);
  assert.equal(getTherapeuticState(messages, ['plan'], patient).stageIndex, 3);
});

test('empathy improves rapport and judgment reduces it', () => {
  const kind = [doctorMessage('واضح إن ده صعب عليك', { empathy: true })];
  const harsh = [doctorMessage('ده توهم', { judgmental: true })];
  assert.ok(getTherapeuticState(kind, [], patient).rapport > getTherapeuticState(harsh, [], patient).rapport);
});

test('report rewards correct diagnosis, safety and a suitable plan', () => {
  const messages = [
    doctorMessage('أنا سامعك', { empathy: true }),
    doctorMessage('هل عندك أفكار لإيذاء نفسك؟', { empathy: true }),
  ];
  const report = calculateReport({
    patient,
    messages,
    categories: ['onset', 'sleep', 'function', 'safety'],
    diagnosisId: 'test-profile',
    interventions: ['التثقيف النفسي وشرح طبيعة الأعراض للمريض'],
  });
  assert.equal(report.correctDiagnosis, true);
  assert.ok(report.score >= 70);
  assert.ok(report.strengths.length >= 3);
  assert.equal(report.nextTime.length, 1);
});

test('report remains constructive with an incorrect diagnosis', () => {
  const report = calculateReport({ patient, messages: [], categories: [], diagnosisId: 'other', interventions: [] });
  assert.equal(report.correctDiagnosis, false);
  assert.ok(report.score >= 0 && report.score <= 100);
  assert.ok(report.strengths.length > 0);
  assert.ok(report.nextTime.length >= 3);
});
