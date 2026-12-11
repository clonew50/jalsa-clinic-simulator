import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AlertCircle, ArrowLeft, Award, BookOpen, Brain, BriefcaseBusiness,
  CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft, Circle,
  CircleHelp, Clock3, Eye, EyeOff, FileText, HeartHandshake, History,
  Info, Leaf, Lightbulb, MapPin, Menu, MessageCircleMore, MessagesSquare,
  Plus, RotateCcw, Save, SendHorizontal, ShieldCheck, Sparkles, Stethoscope,
  Trash2, UserRound, Wifi, WifiOff, X,
} from 'lucide-react';
import { CONDITION_PROFILES } from './data/cases.js';
import { analyzeDoctorMessage, generatePatient, getRandomSuggestions } from './lib/patient.js';
import { getPatientReply } from './services/ai.js';
import {
  calculateReport, getTherapeuticState, INTERVENTION_OPTIONS, SESSION_STAGES,
} from './lib/session.js';

const WORKSPACE_KEY = 'jalsa_workspace_v1';
const HISTORY_KEY = 'jalsa_history_v1';

function readJSON(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function message(role, content, extra = {}) {
  return {
    id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`,
    role,
    content,
    createdAt: new Date().toISOString(),
    ...extra,
  };
}

function loadWorkspace() {
  const saved = readJSON(WORKSPACE_KEY, null);
  if (saved?.patient?.profile && saved?.messages?.length) return saved;
  const patient = generatePatient();
  return {
    patient,
    messages: [message('assistant', patient.openingMessage)],
    categories: [],
    notes: '',
    startedAt: new Date().toISOString(),
  };
}

const initialWorkspace = loadWorkspace();
const initialHistory = readJSON(HISTORY_KEY, []);

const timeText = (date) => new Intl.DateTimeFormat('ar-EG', {
  hour: '2-digit', minute: '2-digit',
}).format(new Date(date));

const dateText = (date) => new Intl.DateTimeFormat('ar-EG', {
  day: 'numeric', month: 'short', year: 'numeric',
}).format(new Date(date));

function Avatar({ patient, size = 'medium' }) {
  const initials = patient.name.split(' ').slice(0, 2).map((part) => part[0]).join('');
  return (
    <div className={`avatar avatar-${size} tone-${patient.avatarTone}`} aria-hidden="true">
      <span>{initials}</span>
      <i><Leaf size={size === 'large' ? 13 : 10} /></i>
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark"><MessageCircleMore size={25} strokeWidth={1.8} /><Leaf size={13} /></div>
      <div><strong>جلسة</strong><span>عيادتك النفسية التدريبية</span></div>
    </div>
  );
}

function PatientPanel({ patient, notes, setNotes, showDiagnosis, setShowDiagnosis, onClose }) {
  return (
    <aside className="side-panel patient-panel">
      <div className="panel-mobile-head">
        <strong>ملف المريض</strong><button className="icon-button" onClick={onClose} aria-label="إغلاق"><X size={19} /></button>
      </div>
      <div className="patient-identity">
        <Avatar patient={patient} size="large" />
        <div className="patient-name-row"><h2>{patient.name}</h2><span className="visit-badge">جلسة {patient.sessionNumber === 1 ? 'أولى' : 'متابعة'}</span></div>
        <p>{patient.age} سنة · {patient.gender === 'أنثى' ? 'أنثى' : 'ذكر'}</p>
        <span className="case-number">ملف {patient.caseNumber}</span>
      </div>

      <div className="patient-facts">
        <div><BriefcaseBusiness size={16} /><span><small>العمل / الدراسة</small>{patient.job}</span></div>
        <div><MapPin size={16} /><span><small>المدينة</small>{patient.city}</span></div>
        <div><Clock3 size={16} /><span><small>مدة الشكوى</small>{patient.duration}</span></div>
      </div>

      <div className="read-case-tip">
        <div><Lightbulb size={17} /><strong>إزاي تقرأ الحالة؟</strong></div>
        <p>الكلام هنا بيوصف اللي المريض حاسس به، مش تشخيص نهائي. اسأله عن التفاصيل قبل ما تستنتج.</p>
      </div>

      <section className="file-section complaint-section">
        <div className="section-title"><MessageCircleMore size={17} /><h3>الشكوى اللي بدأ بيها</h3></div>
        <blockquote>“{patient.chiefComplaint}”</blockquote>
      </section>

      <details className="file-accordion" open>
        <summary><span><Activity size={16} />الأعراض الظاهرة</span><ChevronDown size={16} /></summary>
        <div className="accordion-content">
          <ul className="symptom-list">
            {patient.profile.symptoms.slice(0, 4).map((symptom) => (
              <li key={symptom.term}>
                <span>{symptom.term}</span>
                <small>{symptom.description}</small>
              </li>
            ))}
          </ul>
        </div>
      </details>

      <details className="file-accordion">
        <summary><span><BriefcaseBusiness size={16} />التأثير على اليوم</span><ChevronDown size={16} /></summary>
        <div className="accordion-content"><ul className="plain-list">{patient.visible.impacts.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </details>

      <details className="file-accordion">
        <summary><span><Eye size={16} />ملاحظات المقابلة</span><ChevronDown size={16} /></summary>
        <div className="accordion-content"><ul className="plain-list">{patient.visible.notes.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </details>

      <div className={`diagnosis-helper ${showDiagnosis ? 'revealed' : ''}`}>
        <button onClick={() => setShowDiagnosis(!showDiagnosis)}>
          <span><CircleHelp size={17} />محتاج مساعدة في التشخيص؟</span>
          {showDiagnosis ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
        {showDiagnosis && (
          <div className="diagnosis-answer">
            <span>الاحتمال الأقرب — للتعلم</span>
            <strong>{patient.profile.name}</strong>
            <p>{patient.profile.explanation}</p>
            <small>اسم الحالة لوحده مش كفاية؛ المدة والتأثير واستبعاد الأسباب الأخرى مهمة.</small>
          </div>
        )}
      </div>

      <div className="doctor-notes">
        <label htmlFor="doctor-notes"><FileText size={16} />ملاحظاتك الخاصة</label>
        <textarea id="doctor-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="اكتب اللي لاحظته أو أسئلة عايز ترجع لها..." rows={3} />
        <span><Check size={12} />بتتحفظ تلقائي على جهازك</span>
      </div>
    </aside>
  );
}

function CoachPanel({ patient, messages, categories, therapeutic, lastFeedback, connection, onSuggestion, onOpenGuide, onClose }) {
  const nextTask = !categories.includes('onset')
    ? { text: 'اسأل عن بداية الأعراض', question: 'إمتى بدأت تحس بالكلام ده، وكان فيه حاجة حصلت وقتها؟' }
    : !categories.includes('sleep')
      ? { text: 'اسأل عن النوم والطاقة', question: 'نومك وطاقتك خلال الفترة دي كانوا عاملين إزاي؟' }
      : !categories.includes('function')
        ? { text: 'افهم تأثير الحالة على يومه', question: 'الكلام ده بيأثر على شغلك وعلاقاتك ويومك إزاي؟' }
        : !categories.includes('safety')
          ? { text: 'قيّم الأمان بهدوء', question: 'في أصعب اللحظات، هل بيجيلك أفكار إنك تؤذي نفسك أو إن الحياة مش عايز تكمل؟' }
          : { text: 'ابدأ خطوة علاجية صغيرة', question: 'إيه رأيك نتفق على خطوة صغيرة تقدر تعملها الأسبوع ده ونتابعها مع بعض؟' };

  return (
    <aside className="side-panel coach-panel">
      <div className="panel-mobile-head">
        <strong>مساعد الجلسة</strong><button className="icon-button" onClick={onClose} aria-label="إغلاق"><X size={19} /></button>
      </div>
      <div className="coach-heading">
        <div><Sparkles size={18} /><h2>معاك خطوة بخطوة</h2></div>
        <button onClick={onOpenGuide} className="text-button">الدليل الكامل <ChevronLeft size={14} /></button>
      </div>

      <section className="journey-card">
        <div className="journey-title"><span>رحلة الجلسة</span><small>{therapeutic.stageIndex + 1} من 4</small></div>
        <div className="stage-list">
          {SESSION_STAGES.map((stage, index) => (
            <div className={`stage-item ${index < therapeutic.stageIndex ? 'done' : ''} ${index === therapeutic.stageIndex ? 'current' : ''}`} key={stage.id}>
              <div className="stage-marker">{index < therapeutic.stageIndex ? <Check size={13} /> : index === therapeutic.stageIndex ? <span /> : <Circle size={12} />}</div>
              <div><strong>{stage.title}</strong>{index === therapeutic.stageIndex && <small>{stage.hint}</small>}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="rapport-card">
        <div><span><HeartHandshake size={17} />التحالف العلاجي</span><strong>{therapeutic.rapport}٪</strong></div>
        <div className="progress-track"><i style={{ width: `${therapeutic.rapport}%` }} /></div>
        <p>{therapeutic.rapport >= 70 ? 'المريض حاسس بالأمان وبيقول تفاصيل أكتر.' : therapeutic.rapport >= 40 ? 'في بداية تواصل كويسة؛ كمّل إصغاء وتعاطف.' : 'ابدأ بالإصغاء قبل الأسئلة التفصيلية أو الحلول.'}</p>
      </section>

      <section className="next-step-card">
        <div className="section-title"><Lightbulb size={17} /><h3>الخطوة المقترحة</h3></div>
        <strong>{nextTask.text}</strong>
        <button onClick={() => onSuggestion(nextTask.question)}>“{nextTask.question}”<SendHorizontal size={14} /></button>
      </section>

      {lastFeedback && (
        <div className="live-feedback"><Sparkles size={16} /><div><strong>ملاحظة على ردك</strong><p>{lastFeedback}</p></div></div>
      )}

      <section className="mini-glossary">
        <div className="section-title"><BookOpen size={17} /><h3>مصطلح ببساطة</h3></div>
        <strong>{patient.profile.symptoms[0].term}</strong>
        <p>{patient.profile.symptoms[0].description}</p>
      </section>

      <section className={`provider-card ${connection.status}`}>
        <div className="provider-top">
          {connection.status === 'fallback' ? <WifiOff size={17} /> : <Wifi size={17} />}
          <strong>{connection.status === 'fallback' ? 'ردود احتياطية مؤقتًا' : 'متصل بالذكاء الاصطناعي'}</strong>
          <span className={`status-dot ${connection.status}`} />
        </div>
        <p>{connection.status === 'fallback' ? 'المزودات غير متاحة؛ أعد المحاولة برسالتك الجاية.' : `${connection.model?.name || 'GPT-OSS'} · ${connection.model?.vendor || 'OVHcloud'} · بدون مفتاح`}</p>
        <small>تبديل تلقائي بين OVHcloud وAI Horde · بدون تسجيل دخول ولا مفاتيح</small>
      </section>
    </aside>
  );
}

function ChatMessage({ item, patient }) {
  if (item.role === 'system') {
    return <div className="session-divider"><span>{item.content}</span></div>;
  }
  const isDoctor = item.role === 'user';
  return (
    <div className={`message-row ${isDoctor ? 'doctor' : 'patient'}`}>
      {!isDoctor && <Avatar patient={patient} size="small" />}
      <div className="message-content">
        <div className="message-meta">
          <strong>{isDoctor ? 'أنت · الطبيب' : patient.name}</strong>
          <time>{timeText(item.createdAt)}</time>
          {item.provider && <span>{item.provider}</span>}
          {item.fallback && <span className="fallback-label">رد احتياطي</span>}
        </div>
        <div className="message-bubble">{item.content}</div>
      </div>
      {isDoctor && <div className="doctor-avatar"><Stethoscope size={17} /></div>}
    </div>
  );
}

function GuideModal({ onClose }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal guide-modal" role="dialog" aria-modal="true" aria-label="دليل المبتدئ">
        <button className="modal-close icon-button" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>
        <div className="modal-eyebrow"><BookOpen size={17} />من غير مصطلحات معقدة</div>
        <h2>أول مرة تاخد جلسة؟ ابدأ من هنا.</h2>
        <p className="modal-intro">مش مطلوب منك تعرف اسم المرض من أول دقيقة. المطلوب تفهم الشخص اللي قدامك وتجمع القصة بطريقة آمنة.</p>
        <div className="guide-steps">
          {[
            ['اسمع قبل ما تسأل كتير', 'ابدأ بـ «احكيلي إيه اللي مضايقك؟» وعلّق على شعور المريض: «واضح إن الفترة دي كانت تقيلة عليك».'],
            ['حوّل الشكوى لقصة واضحة', 'اسأل عن البداية، المدة، النوم، الأكل، الشغل والعلاقات. السؤال الواحد في كل مرة أفضل من مجموعة أسئلة مع بعض.'],
            ['الأمان سؤال عادي ومهم', 'ممكن تسأل بهدوء: «في أصعب اللحظات، هل بيجيلك أفكار تؤذي نفسك؟». السؤال المباشر لا يزرع الفكرة، وبيساعدك تفهم الخطر.'],
            ['لخّص واتفق على خطوة صغيرة', 'قول اللي فهمته بكلام بسيط، ثم اختارا مع بعض خطوة واقعية ومتابعة. التحسن عملية تدريجية، مش جملة سحرية.'],
          ].map(([title, text], index) => (
            <div className="guide-step" key={title}><span>{index + 1}</span><div><strong>{title}</strong><p>{text}</p></div></div>
          ))}
        </div>
        <div className="example-dialogue">
          <div className="section-title"><MessagesSquare size={17} /><h3>مثال سريع</h3></div>
          <p><b>المريض:</b> «مش قادر أعمل أي حاجة الفترة دي.»</p>
          <p><b>رد أقرب للصواب:</b> «واضح إن الإحساس ده مأثر عليك جدًا. إمتى بدأ، وإيه أكتر جزء في يومك بقى صعب؟»</p>
          <p><b>بدل:</b> «لأ ده كله توهم، شد حيلك.» — التقليل ممكن يقفل الكلام.</p>
        </div>
        <div className="guide-footer"><ShieldCheck size={18} /><p>دي محاكاة للتدريب على المقابلة، مش بديل عن الدراسة أو الإشراف الإكلينيكي. الحالات والأسماء مولدة وغير حقيقية.</p></div>
      </div>
    </div>
  );
}

function EndSessionModal({ patient, diagnosisId, setDiagnosisId, interventions, setInterventions, onClose, onSubmit }) {
  const toggleIntervention = (item) => setInterventions((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item]);
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal end-modal" role="dialog" aria-modal="true" aria-label="إنهاء وتقييم الجلسة">
        <button className="modal-close icon-button" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>
        <div className="modal-eyebrow"><FileText size={17} />تلخيص جلسة {patient.name}</div>
        <h2>إيه وصلت له مع المريض؟</h2>
        <p className="modal-intro">دي إجابتك التدريبية. بعدها هتشوف الصورة الأقرب وخطة مناسبة مشروحة.</p>
        <label className="form-label" htmlFor="diagnosis">تشخيصك المبدئي</label>
        <select id="diagnosis" className="form-select" value={diagnosisId} onChange={(event) => setDiagnosisId(event.target.value)}>
          <option value="">اختار الاحتمال الأقرب...</option>
          {CONDITION_PROFILES.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
        </select>
        <div className="form-label">الخطة اللي هتقترحها <span>اختار اللي يناسب فهمك للحالة</span></div>
        <div className="intervention-grid">
          {INTERVENTION_OPTIONS.map((item) => (
            <label className={`check-option ${interventions.includes(item) ? 'selected' : ''}`} key={item}>
              <input type="checkbox" checked={interventions.includes(item)} onChange={() => toggleIntervention(item)} />
              <span className="custom-check">{interventions.includes(item) && <Check size={13} />}</span>
              <span>{item}</span>
            </label>
          ))}
        </div>
        <button className="primary-button full-width" disabled={!diagnosisId} onClick={onSubmit}><Award size={18} />عرض تقييم الجلسة</button>
      </div>
    </div>
  );
}

function ReportModal({ report, patient, onClose, onFollowUp, onNewPatient, readOnly = false }) {
  return (
    <div className="modal-backdrop">
      <div className="modal report-modal" role="dialog" aria-modal="true" aria-label="تقرير الجلسة">
        <button className="modal-close icon-button" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>
        <div className="report-header">
          <div className="score-ring" style={{ '--score': `${report.score * 3.6}deg` }}><div><strong>{report.score}</strong><span>من 100</span></div></div>
          <div><div className="modal-eyebrow"><Award size={17} />تقرير التدريب</div><h2>{report.score >= 75 ? 'جلسة قوية، دكتور.' : report.score >= 50 ? 'أساس كويس، وكمّل تدريب.' : 'كل جلسة خطوة في التعلم.'}</h2><p>{patient.name} · الجلسة {report.sessionNumber}</p></div>
        </div>
        <div className={`diagnosis-result ${report.correctDiagnosis ? 'correct' : ''}`}>
          {report.correctDiagnosis ? <CheckCircle2 size={21} /> : <Info size={21} />}
          <div><span>{report.correctDiagnosis ? 'تشخيصك المبدئي متفق مع الحالة' : 'الصورة الأقرب في هذه الحالة'}</span><strong>{patient.profile.name}</strong><p>{patient.profile.explanation}</p></div>
        </div>
        <div className="report-columns">
          <section><h3><CheckCircle2 size={18} />اللي عملته كويس</h3><ul>{report.strengths.map((item) => <li key={item}>{item}</li>)}</ul></section>
          <section><h3><Lightbulb size={18} />للمرة الجاية</h3><ul>{report.nextTime.map((item) => <li key={item}>{item}</li>)}</ul></section>
        </div>
        <div className="treatment-explanation"><h3><HeartHandshake size={18} />إزاي تفكر في خطة العلاج؟</h3><div>{patient.profile.treatment.map((item) => <span key={item}><Check size={13} />{item}</span>)}</div></div>
        <div className="report-note"><ShieldCheck size={17} /><p>النتيجة هنا لتنمية مهارة المقابلة، وليست حكمًا مهنيًا أو تقييمًا لأهليتك الإكلينيكية.</p></div>
        <div className="report-actions">
          {readOnly ? <button className="primary-button" onClick={onClose}>تم</button> : <>
            <button className="secondary-button" onClick={onFollowUp}><RotateCcw size={17} />جلسة متابعة مع نفس المريض</button>
            <button className="primary-button" onClick={onNewPatient}>مريض جديد <ArrowLeft size={17} /></button>
          </>}
        </div>
      </div>
    </div>
  );
}

function HistoryView({ records, onBack, onClear, onSelect }) {
  const average = records.length ? Math.round(records.reduce((sum, record) => sum + record.score, 0) / records.length) : 0;
  const correct = records.length ? Math.round(records.filter((record) => record.correctDiagnosis).length / records.length * 100) : 0;
  return (
    <main className="history-page page-container">
      <div className="history-top"><div><span className="eyebrow">تعلم من كل مقابلة</span><h1>سجل الحالات</h1><p>كل الجلسات اللي خلصتها محفوظة على جهازك فقط.</p></div><button className="secondary-button" onClick={onBack}><ArrowLeft size={17} />رجوع للعيادة</button></div>
      <div className="history-stats">
        <div><span className="stat-icon sage"><MessagesSquare size={20} /></span><p>جلسات مكتملة<strong>{records.length}</strong></p></div>
        <div><span className="stat-icon sand"><Award size={20} /></span><p>متوسط نقاط التدريب<strong>{average}٪</strong></p></div>
        <div><span className="stat-icon blue"><Brain size={20} /></span><p>تشخيص مبدئي صحيح<strong>{correct}٪</strong></p></div>
      </div>
      {records.length ? <>
        <div className="history-list-head"><h2>آخر الجلسات</h2><button className="danger-text-button" onClick={onClear}><Trash2 size={15} />مسح السجل</button></div>
        <div className="records-grid">{records.map((record) => (
          <button className="record-card" key={record.id} onClick={() => onSelect(record)}>
            <div className="record-card-top"><Avatar patient={record.patient} /><div><strong>{record.patient.name}</strong><span>{record.patient.profile.name}</span></div><span className={`record-score ${record.score >= 70 ? 'high' : ''}`}>{record.score}</span></div>
            <div className="record-card-bottom"><span><CalendarDays size={14} />{dateText(record.endedAt)}</span><span>الجلسة {record.sessionNumber}</span><ChevronLeft size={17} /></div>
          </button>
        ))}</div>
      </> : <div className="empty-history"><span><History size={35} /></span><h2>لسه مفيش جلسات مكتملة</h2><p>ارجع للعيادة، كلم مريضك، ثم اضغط «إنهاء الجلسة» عشان يظهر تقريرك هنا.</p><button className="primary-button" onClick={onBack}>ابدأ أول جلسة <ArrowLeft size={17} /></button></div>}
    </main>
  );
}

export default function App() {
  const [view, setView] = useState('clinic');
  const [patient, setPatient] = useState(initialWorkspace.patient);
  const [messages, setMessages] = useState(initialWorkspace.messages);
  const [categories, setCategories] = useState(initialWorkspace.categories || []);
  const [notes, setNotes] = useState(initialWorkspace.notes || '');
  const [startedAt, setStartedAt] = useState(initialWorkspace.startedAt || new Date().toISOString());
  const [records, setRecords] = useState(initialHistory);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [connection, setConnection] = useState({ status: 'idle', model: null });
  const [showDiagnosis, setShowDiagnosis] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [diagnosisId, setDiagnosisId] = useState('');
  const [interventions, setInterventions] = useState([]);
  const [report, setReport] = useState(null);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [mobilePanel, setMobilePanel] = useState(null);
  const [toast, setToast] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const messagesEndRef = useRef(null);
  const abortRef = useRef(null);
  const requestRef = useRef(0);
  const authHintTimerRef = useRef(null);

  const therapeutic = useMemo(() => getTherapeuticState(messages, categories, patient), [messages, categories, patient]);
  const lastFeedback = useMemo(() => [...messages].reverse().find((item) => item.role === 'user')?.analysis?.feedback, [messages]);
  const suggestions = useMemo(() => getRandomSuggestions(patient, 3), [patient, Math.floor(messages.length / 4)]);

  useEffect(() => {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify({ patient, messages, categories, notes, startedAt }));
  }, [patient, messages, categories, notes, startedAt]);

  useEffect(() => { localStorage.setItem(HISTORY_KEY, JSON.stringify(records)); }, [records]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, isTyping]);
  useEffect(() => {
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setShowGuide(false); setShowEndModal(false); setReport(null); setSelectedRecord(null); setMobilePanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => () => {
    abortRef.current?.abort();
    if (authHintTimerRef.current) window.clearTimeout(authHintTimerRef.current);
  }, []);

  const sendMessage = async (preset) => {
    const text = (typeof preset === 'string' ? preset : input).trim();
    if (!text || isTyping) return;
    const analysis = analyzeDoctorMessage(text);
    const doctorMessage = message('user', text, { analysis });
    const nextMessages = [...messages, doctorMessage];
    const nextCategories = [...new Set([...categories, ...analysis.categories])];
    setMessages(nextMessages);
    setCategories(nextCategories);
    setInput('');
    setIsTyping(true);
    if (authHintTimerRef.current) window.clearTimeout(authHintTimerRef.current);
    authHintTimerRef.current = window.setTimeout(() => {
      setToast({ type: 'warning', text: 'الرد بياخد وقت أطول من المعتاد. المزودات المجانية بتبطّئ أحيانًا أو حدها 2 طلب/دقيقة، جرّب تاني بعد لحظات.' });
    }, 8000);

    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestRef.current;
    const result = await getPatientReply({
      patient,
      messages: nextMessages,
      therapeuticState: getTherapeuticState(nextMessages, nextCategories, patient),
      signal: controller.signal,
      onModelChange: (model, status) => {
        if (requestId !== requestRef.current) return;
        setConnection({ status: status === 'connecting' ? 'connecting' : status === 'failed' ? 'connecting' : status, model });
      },
    });
    if (requestId !== requestRef.current) return;

    const patientMessage = message('assistant', result.text, {
      provider: result.model?.name,
      fallback: result.fallback,
    });
    setMessages((current) => [...current, patientMessage]);
    setIsTyping(false);
    if (authHintTimerRef.current) window.clearTimeout(authHintTimerRef.current);
    if (result.fallback) {
      setConnection({ status: 'fallback', model: null });
      setToast({ type: 'warning', text: 'المزودات مش متاحة دلوقتي، فالمريض بيرد بوضع احتياطي مش ذكاء اصطناعي. استنى لحظة وجرّب تاني برسالتك الجاية.' });
    }
  };

  const startNewPatient = () => {
    requestRef.current += 1;
    abortRef.current?.abort();
    const recentIds = [...records.slice(0, 4).map((record) => record.profileId), patient.profileId];
    const nextPatient = generatePatient(recentIds);
    setPatient(nextPatient);
    setMessages([message('assistant', nextPatient.openingMessage)]);
    setCategories([]); setNotes(''); setInput(''); setIsTyping(false);
    setStartedAt(new Date().toISOString()); setElapsed(0);
    setDiagnosisId(''); setInterventions([]); setReport(null); setSelectedRecord(null);
    setShowDiagnosis(false); setConnection({ status: 'idle', model: null });
    setMobilePanel(null); setView('clinic');
    setToast({ type: 'success', text: `وصل مريض جديد: ${nextPatient.name}. ابدأ ببناء الثقة واسأل سؤال مفتوح.` });
  };

  const requestNewPatient = () => {
    const hasConversation = messages.some((item) => item.role === 'user');
    if (hasConversation && !report && !window.confirm('هتبدأ ملف جديد والمحادثة الحالية مش هتضاف لسجل الحالات. تحب تكمّل؟')) return;
    startNewPatient();
  };

  const finishSession = () => {
    const result = calculateReport({ patient, messages, categories, diagnosisId, interventions });
    const record = { ...result, patient, messages };
    setRecords((current) => [record, ...current].slice(0, 40));
    setReport(result);
    setShowEndModal(false);
    setPatient((current) => ({ ...current, improvement: Math.min(85, current.improvement + Math.round(result.score * 0.12)) }));
  };

  const followUp = () => {
    const nextNumber = patient.sessionNumber + 1;
    setPatient((current) => ({ ...current, sessionNumber: nextNumber }));
    setMessages((current) => [
      ...current,
      message('system', `الجلسة ${nextNumber} · متابعة الخطة والتغيرات منذ الجلسة السابقة`),
      message('assistant', nextNumber === 2 ? 'كنت مستني الجلسة دي علشان أقولك عملت إيه في الخطة. في حاجات حسيتها أسهل شوية، وحاجات لسه واقفة قدامي.' : 'أنا جاي أكمل من حيث وقفنا المرة اللي فاتت. بحاول ألاحظ التغييرات، حتى لو مش كل الأيام زي بعضها.'),
    ]);
    setCategories([]); setStartedAt(new Date().toISOString()); setElapsed(0);
    setDiagnosisId(''); setInterventions([]); setReport(null);
    setToast({ type: 'success', text: 'بدأت جلسة متابعة؛ اسأل عن الخطة والتغيرات، مش كل التحسن بيكون خط مستقيم.' });
  };

  const clearHistory = () => {
    if (window.confirm('متأكد إنك عايز تمسح كل تقارير الجلسات المحفوظة؟')) setRecords([]);
  };

  const elapsedText = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <button className="brand-button" onClick={() => setView('clinic')} aria-label="العيادة"><Brand /></button>
          <nav className="main-nav" aria-label="التنقل الرئيسي">
            <button className={view === 'clinic' ? 'active' : ''} onClick={() => setView('clinic')}><MessagesSquare size={17} />العيادة</button>
            <button className={view === 'history' ? 'active' : ''} onClick={() => setView('history')}><History size={17} />سجل الحالات</button>
            <button onClick={() => setShowGuide(true)}><BookOpen size={17} />دليل المبتدئ</button>
          </nav>
          <div className="header-actions">
            <div className="training-badge"><ShieldCheck size={15} /><span>محاكاة تدريبية آمنة</span></div>
            <button className="new-patient-button" onClick={requestNewPatient}><Plus size={18} /><span>مريض جديد</span></button>
            <button className="mobile-menu icon-button" onClick={() => setShowGuide(true)} aria-label="القائمة"><Menu size={20} /></button>
          </div>
        </div>
      </header>

      {view === 'history' ? (
        <HistoryView records={records} onBack={() => setView('clinic')} onClear={clearHistory} onSelect={setSelectedRecord} />
      ) : (
        <main className="clinic-page page-container">
          <div className="clinic-welcome">
            <div><span className="eyebrow"><span className="live-dot" />عيادتك مفتوحة</span><h1>أهلًا دكتور، <span>مريضك في الانتظار.</span></h1><p>خد وقتك، اسمع للقصة، وابدأ بخطوة بسيطة.</p></div>
            <div className="session-day"><CalendarDays size={18} /><div><strong>{new Intl.DateTimeFormat('ar-EG', { weekday: 'long' }).format(new Date())}</strong><span>{dateText(new Date())}</span></div></div>
          </div>

          <div className="mobile-panel-buttons">
            <button onClick={() => setMobilePanel('patient')}><UserRound size={16} />ملف المريض</button>
            <button onClick={() => setMobilePanel('coach')}><Sparkles size={16} />مساعد الجلسة</button>
          </div>

          <div className="clinic-grid">
            {mobilePanel && <div className="drawer-backdrop" onClick={() => setMobilePanel(null)} />}
            <div className={`panel-wrap patient-wrap ${mobilePanel === 'patient' ? 'mobile-open' : ''}`}>
              <PatientPanel patient={patient} notes={notes} setNotes={setNotes} showDiagnosis={showDiagnosis} setShowDiagnosis={setShowDiagnosis} onClose={() => setMobilePanel(null)} />
            </div>

            <section className="chat-panel">
              <div className="chat-header">
                <div className="chat-patient"><Avatar patient={patient} /><div><h2>{patient.name}<span className="online-dot" /></h2><p>{patient.personality} · الجلسة {patient.sessionNumber}</p></div></div>
                <div className="chat-header-actions"><span className="session-timer"><Clock3 size={15} />{elapsedText}</span><button className="end-session-button" onClick={() => setShowEndModal(true)}>إنهاء الجلسة<CheckCircle2 size={16} /></button></div>
              </div>
              <div className="privacy-strip"><ShieldCheck size={14} /><span>شخصيات افتراضية · المحادثة محفوظة على جهازك</span><span className="api-badge"><Wifi size={13} />AI API</span></div>
              {connection.status === 'fallback' && <div className="connection-banner"><AlertCircle size={15} /><span>الاتصال بالمزودات غير متاح؛ الردود الحالية احتياطية وليست مولدة بالذكاء الاصطناعي.</span></div>}

              <div className="messages-area" aria-live="polite">
                <div className="session-divider"><span>بداية الجلسة · {dateText(startedAt)}</span></div>
                {messages.map((item) => <ChatMessage key={item.id} item={item} patient={patient} />)}
                {isTyping && <div className="message-row patient typing-row"><Avatar patient={patient} size="small" /><div><div className="typing-bubble"><i /><i /><i /></div><span className="typing-label">{patient.name} بيكتب{connection.model ? ` · ${connection.model.name}` : ''}</span></div></div>}
                <div ref={messagesEndRef} />
              </div>

              <div className="composer-zone">
                <div className="suggestion-header"><span><Sparkles size={14} />أسئلة ممكن تساعدك</span><small>اضغط للإرسال</small></div>
                <div className="suggestion-chips">{suggestions.map((suggestion) => <button key={suggestion} disabled={isTyping} onClick={() => sendMessage(suggestion)}>{suggestion}<ChevronLeft size={13} /></button>)}</div>
                <div className={`composer ${input.trim() ? 'has-text' : ''}`}>
                  <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} placeholder="اكتب ردك كطبيب... ابدأ بسؤال مفتوح" rows={2} aria-label="ردك للمريض" />
                  <button className="send-button" onClick={() => sendMessage()} disabled={!input.trim() || isTyping} aria-label="إرسال"><SendHorizontal size={20} /></button>
                </div>
                <div className="composer-foot"><span><kbd>Enter</kbd> للإرسال · <kbd>Shift + Enter</kbd> لسطر جديد</span><span>فكّر في شعور المريض قبل سؤالك الجاي</span></div>
              </div>
            </section>

            <div className={`panel-wrap coach-wrap ${mobilePanel === 'coach' ? 'mobile-open' : ''}`}>
              <CoachPanel patient={patient} messages={messages} categories={categories} therapeutic={therapeutic} lastFeedback={lastFeedback} connection={connection} onSuggestion={sendMessage} onOpenGuide={() => setShowGuide(true)} onClose={() => setMobilePanel(null)} />
            </div>
          </div>
          <footer className="clinic-footer"><span><Brain size={14} />تعلّم بالممارسة، مريض مختلف في كل مرة.</span><span>المحاكاة لا تغني عن التدريب والإشراف المتخصص.</span></footer>
        </main>
      )}

      {showGuide && <GuideModal onClose={() => setShowGuide(false)} />}
      {showEndModal && <EndSessionModal patient={patient} diagnosisId={diagnosisId} setDiagnosisId={setDiagnosisId} interventions={interventions} setInterventions={setInterventions} onClose={() => setShowEndModal(false)} onSubmit={finishSession} />}
      {report && <ReportModal report={report} patient={patient} onClose={() => setReport(null)} onFollowUp={followUp} onNewPatient={startNewPatient} />}
      {selectedRecord && <ReportModal report={selectedRecord} patient={selectedRecord.patient} onClose={() => setSelectedRecord(null)} readOnly />}
      {toast && <div className={`toast ${toast.type}`}>{toast.type === 'success' ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}<span>{toast.text}</span><button onClick={() => setToast(null)} aria-label="إغلاق"><X size={16} /></button></div>}
    </div>
  );
}
