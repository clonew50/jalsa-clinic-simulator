export const SESSION_STAGES = [
  { id: 'rapport', title: 'بناء الثقة', hint: 'ابدأ بسؤال مفتوح واطمئن المريض أنك تسمعه.' },
  { id: 'assessment', title: 'فهم الأعراض', hint: 'اسأل عن البداية والشعور والنوم والتأثير على اليوم.' },
  { id: 'safety', title: 'التقييم والأمان', hint: 'قيّم الأداء اليومي والأمان بلطف ومن غير أحكام.' },
  { id: 'plan', title: 'خطة العلاج', hint: 'لخّص فهمك وابدأ بخطوة صغيرة قابلة للتنفيذ.' },
];

export function getTherapeuticState(messages, categories = [], patient) {
  const doctorMessages = messages.filter((message) => message.role === 'user');
  const turns = doctorMessages.length;
  const empathyCount = doctorMessages.filter((message) => message.analysis?.empathy).length;
  const judgmentCount = doctorMessages.filter((message) => message.analysis?.judgmental).length;
  const rapport = Math.max(8, Math.min(100, 24 + empathyCount * 13 + turns * 3 - judgmentCount * 14));

  let stageIndex = 0;
  if (turns >= 2 || categories.some((item) => ['onset', 'symptoms', 'sleep'].includes(item))) stageIndex = 1;
  if (categories.includes('function') || categories.includes('safety') || turns >= 5) stageIndex = 2;
  if (categories.includes('plan') || turns >= 9) stageIndex = 3;

  const progress = Math.min(100, 10 + categories.length * 10 + turns * 4);
  return {
    turns,
    rapport,
    stageIndex,
    phase: SESSION_STAGES[stageIndex].title,
    progress,
    improvement: Math.min(85, (patient?.improvement || 0) + (stageIndex === 3 ? 12 : stageIndex * 3)),
  };
}

export function calculateReport({ patient, messages, categories, diagnosisId, interventions }) {
  const state = getTherapeuticState(messages, categories, patient);
  const doctorMessages = messages.filter((message) => message.role === 'user');
  const empathyCount = doctorMessages.filter((message) => message.analysis?.empathy).length;
  const correctDiagnosis = diagnosisId === patient.profileId;
  const assessmentCount = ['onset', 'symptoms', 'sleep', 'function', 'coping'].filter((item) => categories.includes(item)).length;
  const suitableInterventions = interventions.filter((item) => patient.profile.treatment.includes(item));

  let score = 15;
  if (correctDiagnosis) score += 30;
  score += Math.min(20, empathyCount * 5);
  score += Math.min(15, assessmentCount * 3);
  if (categories.includes('safety')) score += 10;
  score += Math.min(10, suitableInterventions.length * 4);
  score = Math.min(100, score);

  const strengths = [];
  if (empathyCount > 0) strengths.push('استخدمت التعاطف وخليت المريض يحس إن كلامه مسموع.');
  if (assessmentCount >= 3) strengths.push('جمعت معلومات كافية عن الأعراض وتأثيرها قبل اقتراح الحل.');
  if (categories.includes('safety')) strengths.push('سألت عن الأمان، ودي خطوة أساسية في أي مقابلة نفسية.');
  if (correctDiagnosis) strengths.push('وصلت لتشخيص مبدئي متفق مع الصورة الإكلينيكية للحالة.');
  if (!strengths.length) strengths.push('بدأت المقابلة وحاولت تفهم شكوى المريض، ودي أول خطوة في التدريب.');

  const nextTime = [];
  if (!categories.includes('safety')) nextTime.push('اسأل عن الأمان والأفكار المتعلقة بإيذاء النفس بشكل مباشر وهادئ.');
  if (assessmentCount < 3) nextTime.push('غطّي البداية والنوم والأداء اليومي قبل ما تحدد احتمالًا تشخيصيًا.');
  if (empathyCount < 2) nextTime.push('زوّد عبارات تعكس فهمك لمشاعر المريض بدل الانتقال السريع للأسئلة.');
  if (!correctDiagnosis) nextTime.push('راجع الفروق بين الاحتمالات المختلفة واربط التشخيص بنمط الأعراض ومدتها.');
  if (!interventions.length) nextTime.push('اختم بخطة صغيرة وواضحة بدل ترك المريض من غير خطوة تالية.');
  if (!nextTime.length) nextTime.push('في المتابعة، راجع استجابة المريض للخطة وعدّلها تدريجيًا حسب احتياجه.');

  return {
    id: crypto.randomUUID?.() || `${Date.now()}`,
    patientId: patient.id,
    patientName: patient.name,
    profileId: patient.profileId,
    diagnosisId,
    correctDiagnosis,
    score,
    strengths,
    nextTime,
    suitableInterventions,
    interventions,
    turns: state.turns,
    endedAt: new Date().toISOString(),
    sessionNumber: patient.sessionNumber,
  };
}

export const INTERVENTION_OPTIONS = [
  'التثقيف النفسي وشرح طبيعة الأعراض للمريض',
  'العلاج المعرفي السلوكي وتحديد الأفكار المرتبطة بالمشاعر',
  'التنشيط السلوكي وخطوات يومية صغيرة ومجزية',
  'التعرض التدريجي بخطة آمنة ومتدرجة',
  'تنظيم النوم وروتين هادئ قبل النوم',
  'تمارين تنفس واسترخاء قصيرة عند الحاجة',
  'تقييم طبي نفسي متخصص لبحث الحاجة إلى العلاج الدوائي',
  'إشراك شخص داعم بموافقة المريض',
  'خطة أمان واضحة ومتابعة عاجلة عند وجود خطر',
];
