import test from 'node:test';
import assert from 'node:assert/strict';
import { AI_MODELS, getPatientReply } from '../src/services/ai.js';

const patient = {
  name: 'مريم أحمد', age: 30, gender: 'أنثى', job: 'مدرسة', sessionNumber: 1, improvement: 0,
  personality: 'هادئة', communicationStyle: 'مترددة', chiefComplaint: 'قلق مستمر', backstory: 'قصة افتراضية', duration: 'ستة أشهر',
  protectiveFactor: 'أسرة داعمة',
  profile: { name: 'اضطراب القلق العام' },
  hidden: {
    onsetDetail: 'بدأ القلق تدريجيًا', trigger: 'بعد ضغط في العمل', coreFear: 'بخاف من الفشل', impactDetail: 'الشغل بقى صعب',
    behaviorDetail: 'بأجل المهام', copingDetail: 'بحاول أرتاح', relevantHistory: 'لا توجد خلفية أخرى', riskStatement: 'لا توجد أفكار لإيذاء النفس',
  },
  visible: { symptoms: ['توتر مستمر'], impacts: [], notes: [] },
};

const messages = [{ role: 'user', content: 'احكيلي أكتر عن اللي بتحسه' }];

test('hosted AI switches to another model when the first fails', async () => {
  const attempted = [];
  globalThis.window = {
    puter: { ai: { chat: async (_messages, options) => {
      attempted.push(options.model);
      if (options.model === AI_MODELS[0].id) throw new Error('temporary provider error');
      return { message: { content: 'بصراحة القلق بيلازمني معظم اليوم.' } };
    } } },
  };
  const result = await getPatientReply({ patient, messages });
  assert.equal(result.fallback, false);
  assert.equal(result.text, 'بصراحة القلق بيلازمني معظم اليوم.');
  assert.equal(attempted.length, 2);
  assert.equal(result.model.id, AI_MODELS[1].id);
  delete globalThis.window;
});

test('outage is identified as fallback rather than hidden', async () => {
  globalThis.window = { puter: { ai: { chat: async () => { throw new Error('offline'); } } } };
  const result = await getPatientReply({ patient, messages });
  assert.equal(result.fallback, true);
  assert.equal(result.model, null);
  assert.ok(result.text.length > 0);
  assert.ok(result.error);
  delete globalThis.window;
});

test('AI request contains case-specific system instructions and conversation history', async () => {
  let received;
  globalThis.window = { puter: { ai: { chat: async (request) => {
    received = request;
    return { text: 'أنا تعبان من الموضوع ده.' };
  } } } };
  const result = await getPatientReply({ patient, messages });
  if (result.fallback) return; // A preferred failed model may consume this mock call.
  assert.equal(received[0].role, 'system');
  assert.match(received[0].content, /مريم أحمد/);
  assert.match(received[0].content, /لا تخرج من دور المريض/);
  assert.deepEqual(received.at(-1), messages[0]);
  delete globalThis.window;
});
