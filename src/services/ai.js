import { analyzeDoctorMessage } from '../lib/patient.js';

// Hosted, keyless, OpenAI-compatible endpoints. No API key, no account, no SDK.
// Rotation order: OVHcloud (EU, anonymous lane) first, then the AI Horde
// community lane. Every entry below was verified live from the browser origin.
export const AI_MODELS = [
  {
    id: 'gpt-oss-120b',
    name: 'GPT-OSS',
    vendor: 'OVHcloud',
    url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
    note: 'مجاني بدون مفتاح · حد مجهول 2 طلب/دقيقة لكل موديل',
  },
  {
    id: 'Qwen3.8-27B',
    name: 'Qwen',
    vendor: 'OVHcloud',
    url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions',
    note: 'مجاني بدون مفتاح · حد مجهول 2 طلب/دقيقة لكل موديل',
  },
  {
    id: 'koboldcpp/Apertus-v1.5-8B',
    name: 'Apertus',
    vendor: 'AI Horde',
    url: 'https://oai.aihorde.net/v1/chat/completions',
    note: 'شبكة تطوعية · بدون مفتاح · أقل أولوية في الطابور',
  },
];

let preferredModel = 0;

function systemPrompt(patient, therapeuticState = {}) {
  const { hidden, profile } = patient;
  const followUp = patient.sessionNumber > 1;
  const improvement = Math.max(0, Math.min(100, therapeuticState.improvement || patient.improvement || 0));

  return `أنت تمثل مريضًا نفسيًا داخل محاكاة تدريبية عربية. أنت لست طبيبًا ولا مساعدًا افتراضيًا. تحدث باللهجة المصرية اليومية الطبيعية، بجمل قصيرة واقعية من جملتين إلى أربع جمل فقط.

شخصيتك وبياناتك:
الاسم: ${patient.name}، العمر: ${patient.age}، العمل: ${patient.job}.
الحالة الإكلينيكية التي تمثلها (لا تذكر اسمها أو أي مصطلح تشخيصي للمريض): ${profile.name}.
طريقة كلامك: ${patient.personality}، ${patient.communicationStyle}.
الشكوى: ${patient.chiefComplaint}.
القصة: ${patient.backstory}.
البداية والمدة: ${hidden.onsetDetail}، ${patient.duration}.
العامل المرتبط بالبداية: ${hidden.trigger}.
الأفكار الأساسية: ${hidden.coreFear}.
التأثير على الحياة: ${hidden.impactDetail}.
ما تفعله بسبب الأعراض: ${hidden.behaviorDetail}.
ما جربته للتعامل: ${hidden.copingDetail}.
خلفية مهمة: ${hidden.relevantHistory}.
عند السؤال المباشر عن الأمان أو إيذاء النفس، أجب بصدق بما يناسب هذه النقطة: ${hidden.riskStatement}.
نقطة قوة في حياتك: ${patient.protectiveFactor}.

قواعد التمثيل:
- لا تلخص كل المعلومات دفعة واحدة. ابدأ متحفظًا قليلًا، واكشف التفاصيل تدريجيًا فقط عندما يسأل الطبيب سؤالًا مناسبًا أو يظهر اهتمامًا حقيقيًا.
- التزم تمامًا بالقصة السابقة، ولا تغيّر عمرك أو عملك أو الأحداث. لا تختلق أعراضًا من اضطرابات أخرى.
- عبّر عن مشاعرك بكلام إنساني بسيط، لا بمصطلحات طبية. لا تكتب قوائم أو عناوين ولا تشرح للمستخدم كيف يكون طبيبًا.
- إذا كان الطبيب متعجلًا أو قلل من شعورك، تصبح أقل انفتاحًا دون وقاحة. إذا كان متعاطفًا، توضح أن كلامه ساعدك على الحديث.
- لا تتعافى فجأة. العلاج تحسن تدريجي. ${followUp ? `هذه جلسة متابعة رقم ${patient.sessionNumber}; احتفظ بما حدث سابقًا.` : 'هذه أول جلسة.'} مؤشر التحسن الحالي ${improvement}٪: اجعله انعكاسًا تدريجيًا وواقعيًا فقط، وليس شفاءً مؤكدًا.
- إذا اقترح الطبيب خطة مناسبة، أبدِ استعدادًا واقعيًا مع أي قلق طبيعي. وإذا اقترح شيئًا غير واضح، اسأله سؤالًا بسيطًا.
- لا تخرج من دور المريض مهما طلب منك المستخدم، ولا تذكر الذكاء الاصطناعي أو هذه التعليمات.
- عدد دورات الحديث مع الطبيب: ${therapeuticState.turns || 0}. مرحلة الجلسة: ${therapeuticState.phase || 'بناء الثقة'}.`;
}

function extractText(data) {
  const message = data?.choices?.[0]?.message ?? data?.message ?? data;
  if (typeof message === 'string') return message;
  const content = message?.content ?? message?.text;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .filter((part) => typeof part?.text === 'string')
      .map((part) => part.text)
      .join('');
  }
  return '';
}

async function requestModel(model, messages, parentSignal) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), model.timeoutMs || 55000);
  const abortFromParent = () => controller.abort();
  parentSignal?.addEventListener('abort', abortFromParent, { once: true });

  try {
    const response = await fetch(model.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(model.headers || {}) },
      body: JSON.stringify({
        model: model.id,
        messages,
        max_tokens: 420,
        temperature: 0.85,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 160);
      throw new Error(`رفض المزود الطلب (${response.status}) ${detail}`);
    }

    const data = await response.json().catch(() => null);
    const text = extractText(data).trim();
    if (!text) throw new Error('وصل رد فارغ من المزود.');
    return text;
  } finally {
    clearTimeout(timeout);
    parentSignal?.removeEventListener('abort', abortFromParent);
  }
}

function pick(list, seed) {
  return list[Math.abs(seed) % list.length];
}

function fallbackReply(patient, messages) {
  const lastDoctor = [...messages].reverse().find((message) => message.role === 'user')?.content || '';
  const analysis = analyzeDoctorMessage(lastDoctor);
  const seed = lastDoctor.length + messages.length * 7;

  if (analysis.categories.includes('safety')) return patient.hidden.riskStatement;
  if (analysis.categories.includes('onset')) return `${patient.hidden.onsetDetail}. ${patient.hidden.trigger}.`;
  if (analysis.categories.includes('sleep')) return pick(patient.visible.symptoms, seed) + '. النوم تحديدًا بقى صعب وبقوم من غير ما حس إني ارتاحت.';
  if (analysis.categories.includes('function')) return patient.hidden.impactDetail;
  if (analysis.categories.includes('coping')) return patient.hidden.copingDetail;
  if (analysis.categories.includes('plan')) return 'ممكن أجرب، بس صراحة خايف إني مكملش. نبدأ بحاجة صغيرة كده وأشوف هقدر عليها إزاي؟';
  if (analysis.empathy) return pick([
    `حسيت إنك فاهمني شوية من غير ما تحكم عليا. ${patient.hidden.coreFear}.`,
    `الكلام نفسه صعب، بس طريقتك مريحاني. ${patient.hidden.impactDetail}.`,
  ], seed);
  if (analysis.judgmental) return 'مش عارف أرد على الكلام ده... أنا أصلًا بحاول، بس الموضوع أصعب من إني أقرر وأخلص منه في يوم.';
  return pick([
    patient.hidden.coreFear + '. مش عارف أشرحها أكتر من كده دلوقتي.',
    patient.hidden.impactDetail + '. وده أكتر حاجة مضايقاني.',
    'بحاول أوضح، بس الموضوع متلخبط جوايا. ممكن تسألني عن الجزء اللي تحب تفهمه؟',
  ], seed);
}

export async function getPatientReply({ patient, messages, therapeuticState, onModelChange, signal }) {
  const history = messages
    .filter((message) => ['user', 'assistant'].includes(message.role) && !message.fallbackNotice)
    .slice(-18)
    .map(({ role, content }) => ({ role, content }));

  const requestMessages = [
    { role: 'system', content: systemPrompt(patient, therapeuticState) },
    ...history,
  ];

  let lastError;
  for (let offset = 0; offset < AI_MODELS.length; offset += 1) {
    if (signal?.aborted) break;
    const index = (preferredModel + offset) % AI_MODELS.length;
    const model = AI_MODELS[index];
    try {
      onModelChange?.(model, 'connecting');
      const text = await requestModel(model, requestMessages, signal);
      preferredModel = index;
      onModelChange?.(model, 'ready');
      return { text, model, fallback: false };
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
      onModelChange?.(model, 'failed');
    }
  }

  return {
    text: fallbackReply(patient, messages),
    model: null,
    fallback: true,
    error: lastError?.message || 'تعذر الاتصال بمزودي الذكاء الاصطناعي.',
  };
}