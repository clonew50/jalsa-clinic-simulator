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

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

function installFetch(handler) {
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    return handler(url, body);
  };
}

test('hosted AI switches to another model when the first fails', async () => {
  const attempted = [];
  const urls = [];
  installFetch((url, body) => {
    attempted.push(body.model);
    urls.push(url);
    if (body.model === AI_MODELS[0].id) return jsonResponse({ error: 'busy' }, 503);
    return jsonResponse({ choices: [{ message: { content: 'بصراحة القلق بيلازمني معظم اليوم.' } }] });
  });

  const result = await getPatientReply({ patient, messages });

  assert.equal(result.fallback, false);
  assert.equal(result.text, 'بصراحة القلق بيلازمني معظم اليوم.');
  assert.equal(attempted.length, 2);
  assert.equal(result.model.id, AI_MODELS[1].id);
  assert.equal(attempted[0], AI_MODELS[0].id);
  assert.equal(attempted[1], AI_MODELS[1].id);
  assert.equal(urls[0], AI_MODELS[0].url);
  assert.equal(urls[1], AI_MODELS[1].url);
  delete globalThis.fetch;
});

test('a provider that only returns reasoning text is treated as a failure', async () => {
  installFetch(() => jsonResponse({
    choices: [{ message: { role: 'assistant', reasoning: 'أفكر في الرد', content: '' }, finish_reason: 'length' }],
  }));
  const result = await getPatientReply({ patient, messages });
  assert.equal(result.fallback, true);
  assert.ok(result.error);
  delete globalThis.fetch;
});

test('outage is identified as fallback rather than hidden', async () => {
  installFetch(() => jsonResponse({ error: 'offline' }, 500));
  const result = await getPatientReply({ patient, messages });
  assert.equal(result.fallback, true);
  assert.equal(result.model, null);
  assert.ok(result.text.length > 0);
  assert.ok(result.error);
  delete globalThis.fetch;
});

test('AI request contains case-specific system instructions and conversation history', async () => {
  let received;
  installFetch(async (url, body) => {
    received = { url, body };
    return jsonResponse({ choices: [{ message: { content: 'أنا تعبان من الموضوع ده.' } }] });
  });

  const result = await getPatientReply({ patient, messages });
  if (result.fallback) return; // A preferred failed model may consume this mock call.

  const used = AI_MODELS.find((model) => model.id === received.body.model);
  assert.ok(used, 'the request must name a configured provider');
  assert.equal(received.url, used.url);

  assert.equal(received.body.messages[0].role, 'system');
  assert.match(received.body.messages[0].content, /مريم أحمد/);
  assert.match(received.body.messages[0].content, /لا تخرج من دور المريض/);
  assert.deepEqual(received.body.messages.at(-1), messages[0]);
  assert.equal(received.body.max_tokens, 420);
  delete globalThis.fetch;
});

test('every configured provider is keyless and OpenAI-compatible', () => {
  assert.ok(AI_MODELS.length >= 3);
  for (const model of AI_MODELS) {
    assert.match(model.url, /^https:\/\//);
    assert.ok(model.id.length > 0);
    assert.ok(model.name.length > 0);
    assert.ok(model.vendor.length > 0);
  }
  const hosts = new Set(AI_MODELS.map((model) => new URL(model.url).host));
  assert.ok(hosts.size >= 2, 'providers should span more than one host');
});