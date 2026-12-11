import { CONDITION_PROFILES } from '../data/cases.js';

const FEMALE_NAMES = ['منى صلاح', 'سلمى حمدي', 'هاجر فؤاد', 'نورا جمال', 'ياسمين إمام', 'روان شاكر', 'فاطمة زكي', 'مريم عادل'];
const MALE_NAMES = ['محمود سمير', 'يوسف ناصر', 'كريم رشاد', 'أحمد جابر', 'كريم فتحي', 'زياد عصام', 'طه مصطفى', 'عمر الحسيني'];
const CITIES = ['القاهرة', 'الإسكندرية', 'المنصورة', 'الزقازيق', 'أسيوط', 'طنطا', 'بورسعيد', 'المنيا', 'شرم الشيخ', 'سوهاج'];
const JOBS = [
  'معلمة', 'محاسبة', 'صيدلي', 'مهندس', 'ممرض', 'موظف بنك', 'طالب دراسات عليا', 'مصمم', 'عامل بقطاع خاص', 'صاحب مشروع صغير', 'طالبة كلية', 'طالب كلية',
];
const STUDENT_JOBS = ['طالبة كلية', 'طالب كلية', 'طالبة ثانوي', 'طالب ثانوي'];
const SEVERITY_LEVELS = ['خفيفة', 'متوسطة', 'واضحة التأثير'];
const AVATAR_TONES = ['sage', 'sand', 'clay', 'blue', 'lavender'];
const PERSONALITIES = [
  'هادئ ومتردد', 'متكلم وبيشرح بسرعة', 'متحفظ في البداية', 'حساس ومهتم بالتفاصيل', 'عملي ومختصر في الردود', 'متوتر بس مهتم يتعالج',
];
const COMMUNICATION_STYLES = [
  'يرد بإجابات قصيرة قبل ما يحس بالأمان', 'يشرح في شعوره لما تحس إنك مستمع', 'بيتجنب النظر في الجزء المؤلم من القصة', 'يسألك أسئلة كتير وهو متوتر', 'بيعبر عن الإرهاق أكتر من الأفكار', 'بيحاول يبدي قوي وهو متعب جواه',
];
const PROTECTIVE_FACTORS = [
  'بيتكلم مع أخوه القريب لما القلب يخف', 'عنده صديقة قديمة بتسمعه', 'رياضة خفيفة بتعمل فرق معاه', 'علاقته بأمه مصدر أمان', 'عنديه قطة جانبه بتحسسه إنه مش لوحده', 'جوانب دعم ديني وروحي بيسندوه', 'شغل يحبه بيرجعه لنفسه شوية',
];
const DURATIONS = ['حوالي أسبوعين', 'من شهر', 'من أربعة شهور', 'من ستة شهور', 'من عشرة شهور', 'من أكثر من سنة'];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const sample = (list, count) => [...list].sort(() => Math.random() - 0.5).slice(0, count);

function uniqueId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `case-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function makeCaseNumber() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const random = String(Math.floor(Math.random() * 9000) + 1000);
  return `JS-${yy}${mm}${dd}-${random}`;
}

function chooseProfile(previousProfileIds) {
  const previous = Array.isArray(previousProfileIds) ? previousProfileIds.map(String) : [];
  const candidates = CONDITION_PROFILES.filter((profile) => !previous.includes(profile.id));
  return candidates.length ? pick(candidates) : pick(CONDITION_PROFILES);
}

export function getProfileById(id) {
  return CONDITION_PROFILES.find((profile) => profile.id === id) || CONDITION_PROFILES[0];
}

export function generatePatient(previousProfileIds = []) {
  const profile = chooseProfile(previousProfileIds);
  const gender = profile.gender === 'female' ? 'أنثى' : profile.gender === 'male' ? 'ذكر' : (Math.random() < 0.5 ? 'أنثى' : 'ذكر');
  const name = pick(gender === 'أنثى' ? FEMALE_NAMES : MALE_NAMES);
  const age = profile.ageRange[0] + Math.floor(Math.random() * (Math.max(profile.ageRange[1] - profile.ageRange[0], 1) + 1));
  const job = age <= 16 ? (gender === 'أنثى' ? STUDENT_JOBS[2] : STUDENT_JOBS[3]) : age <= 22 ? pick(STUDENT_JOBS) : pick(JOBS);
  const city = pick(CITIES);
  const duration = profile.id.includes('acute') || profile.id.includes('adjustment')
    ? pick(DURATIONS.slice(0, 2))
    : pick(DURATIONS.slice(2));
  const severity = pick(SEVERITY_LEVELS);
  const personality = pick(PERSONALITIES);
  const communicationStyle = pick(COMMUNICATION_STYLES);
  const protectiveFactor = pick(PROTECTIVE_FACTORS);

  const symptomDetail = profile.symptoms.slice(0, 3);
  const impactDetail = pick(profile.impacts);
  const chiefComplaint = `${pick([
    `من ${duration} بحس إن ${symptomDetail[0].term}`,
    `مش قادر أكمل يومي عشان ${symptomDetail[0].term}`,
    `تعبان من ${symptomDetail[0].term} من ${duration}`,
  ])}، وده ${severity} على حياتي.`;

  const visibleSymptoms = symptomDetail.map((symptom) => symptom.term);
  const visibleImpacts = sample(profile.impacts, 2);
  const visibleNotes = [
    `${personality} في الكلام خلال المقابلة.`,
    `${communicationStyle}.`,
    pick([
      'لما تحس إن فيه جزء مؤلم في القصة، اسأل عنه بهدوء مش بضغط.', 'اسأله عن النوم والطاقة قبل تفاصيل الأعراض.', 'لاحظ رد فعله على التعاطف قبل ما تكمل بقية الأسئلة.',
    ]),
  ];
  const hiddenRelevantHistory = pick(profile.relevantHistory || profile.differentials || ['خلفية حياتية عادية مع ضغوط متكررة.']);

  return {
    id: uniqueId(),
    caseNumber: makeCaseNumber(),
    createdAt: new Date().toISOString(),
    profileId: profile.id,
    profile,
    name,
    gender,
    age,
    job,
    city,
    avatarTone: pick(AVATAR_TONES),
    duration,
    severity,
    chiefComplaint,
    backstory: `${pick(profile.onset)}. التفاصيل اللي بتحكي عنها: ${pick(profile.triggers)}. من ${duration} المرض بيحاول يتعامل لوحده: ${pick(profile.coping)}.`,
    visible: { symptoms: visibleSymptoms, impacts: visibleImpacts, notes: visibleNotes },
    hidden: {
      coreFear: pick(profile.thoughts),
      onsetDetail: pick(profile.onset),
      trigger: pick(profile.triggers),
      impactDetail,
      behaviorDetail: pick(profile.behaviors),
      copingDetail: pick(profile.coping),
      relevantHistory: hiddenRelevantHistory,
      riskStatement: profile.riskPrompt,
    },
    openingMessage: pick(profile.openingLines),
    suggestedQuestions: sample(profile.suggestedQuestions, Math.min(4, profile.suggestedQuestions.length)),
    personality,
    communicationStyle,
    protectiveFactor,
    sessionNumber: 1,
    improvement: 0,
  };
}

export function getRandomSuggestions(patient, count = 3) {
  const source = patient?.profile?.suggestedQuestions || [];
  return sample(source, Math.max(0, Math.min(count, source.length)));
}

const EMPATHY_TERMS = ['فاهم', 'سامع', 'محسس', 'أنا معاك', 'تحت ضغط', 'تقيلة', 'صعب عليك', 'ماشي جنبك', 'مهم اللي حاسس بيه'];
const OPEN_TERMS = ['احكيلي', 'تحكيلي', 'تحكيلى', 'تحكي', 'قولي', 'قوللي', 'احكي', 'إمتى', 'امتى', 'إزاي', 'ازاي', 'ليه', 'هل', 'كيف', 'اشرح', 'اشرحلي', 'حدثني', 'أخبرني', 'اخبرني'];
const JUDGMENT_TERMS = ['توهم', 'مفيش حاجه', 'مفيش حاجة', 'شد حيلك', 'عندك نفسك', 'مبالغ', 'كلام فارغ', 'متكثرش'];
const SAFETY_TERMS = ['تؤذي نفسك', 'إيذاء نفسك', 'انتحار', 'الموت', 'تموت', 'تؤذي روحك', 'الموتة'];
const TOPIC_TERMS = {
  onset: ['إمتى بدأ', 'امتى بدأ', 'بدأت إمتى', 'من زمان', 'منذ', 'من فترة', 'كام يوم'],
  symptoms: ['أعراض', 'شعور', 'حاسس', 'تعبان', 'جسمك', 'راسك'],
  sleep: ['النوم', 'نومك', 'نمت', 'أرق', 'قبل النوم', 'بتنام'],
  function: ['شغلك', 'الشغل', 'الدراسة', 'دراستك', 'علاقاتك', 'علاقتك', 'يومك', 'الحياة اليومية', 'بيتك'],
  coping: ['جربت', 'بتعمل', 'بتتعامل', 'استراتيجية', 'بتقابل الموقف'],
  plan: ['خطة', 'نبدأ', 'نتفق', 'العلاج', 'الاسبوع ده', 'الأسبوع ده', 'تمرين'],
};

export function analyzeDoctorMessage(text = '') {
  const value = String(text).toLowerCase();
  const categories = new Set();

  if (EMPATHY_TERMS.some((term) => value.includes(term))) categories.add('rapport');
  if (OPEN_TERMS.some((term) => value.includes(term))) categories.add('open-question');
  Object.entries(TOPIC_TERMS).forEach(([category, terms]) => {
    if (terms.some((term) => value.includes(term))) categories.add(category);
  });
  if (SAFETY_TERMS.some((term) => value.includes(term))) categories.add('safety');

  const empathy = categories.has('rapport');
  const openQuestion = categories.has('open-question');
  const judgmental = JUDGMENT_TERMS.some((term) => value.includes(term));

  const scoreDelta = Math.max(-25, Math.min(25,
    (empathy ? 12 : 0)
    + (openQuestion ? 6 : 0)
    + (categories.has('safety') ? 8 : 0)
    + (categories.has('plan') ? 7 : 0)
    + (categories.has('onset') ? 3 : 0)
    + (categories.has('sleep') ? 2 : 0)
    + (categories.has('function') ? 3 : 0)
    - (judgmental ? 22 : 0),
  ));

  let feedback = 'الرسالة اتسجلت؛ خلّي السؤال الجاي مفتوح ومركّز على تفصيلة واحدة.';
  if (judgmental) feedback = 'قلل المريض ممكن يقفل الكلام؛ جرّب تتعاطف مع شعوره قبل أي اقتراح.';
  else if (categories.has('safety') && empathy) feedback = 'ممتاز: سألت عن الأمان بطريقة واضحة ومتعاطفة.';
  else if (categories.has('safety')) feedback = 'سؤال الأمان مهم؛ ادخله بهدوء وتعاطف أكتر.';
  else if (empathy && openQuestion) feedback = 'سؤال مفتوح مع تعاطف؛ ده بيساعد على بناء الثقة.';
  else if (empathy) feedback = 'التعاطف ظاهر؛ كمّل بسؤال مفتوح بدل الاستنتاج السريع.';
  else if (openQuestion) feedback = 'السؤال مفتوح، وجرب تحسسه إن كلامه مفهوم.';

  return {
    categories: [...categories].filter((category) => category !== 'open-question'),
    empathy,
    openQuestion,
    judgmental,
    scoreDelta,
    feedback,
  };
}