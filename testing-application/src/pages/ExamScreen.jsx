import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import ProctorMonitor from '../components/ProctorMonitor.jsx';
import { getStream, clearStream } from '../streamStore.js';

const QUESTIONS = [
  { text: 'What does CPU stand for?', options: ['Central Processing Unit', 'Computer Personal Unit', 'Central Program Utility', 'Core Processing Unit'], correct: 0 },
  { text: 'Which data structure operates on a LIFO (Last In, First Out) principle?', options: ['Queue', 'Stack', 'Linked List', 'Tree'], correct: 1 },
  { text: 'What is the time complexity of binary search on a sorted array?', options: ['O(n)', 'O(n²)', 'O(log n)', 'O(n log n)'], correct: 2 },
  { text: 'Which of the following is NOT an object-oriented programming language?', options: ['Java', 'C++', 'Python', 'C'], correct: 3 },
  { text: 'What does HTML stand for?', options: ['HyperText Markup Language', 'HighText Machine Language', 'HyperText and Links', 'Hyper Transfer Markup Language'], correct: 0 },
  { text: 'In networking, what does IP stand for?', options: ['Internal Protocol', 'Internet Provider', 'Internet Protocol', 'Integrated Packet'], correct: 2 },
  { text: 'Which sorting algorithm has an average time complexity of O(n log n)?', options: ['Bubble Sort', 'Insertion Sort', 'Merge Sort', 'Selection Sort'], correct: 2 },
  { text: 'What is a primary key in a relational database?', options: ['A key that can have duplicate values', 'A unique identifier for each record', 'The first column in any table', 'A foreign key reference'], correct: 1 },
  { text: 'Which HTTP status code indicates a "Not Found" error?', options: ['200', '301', '403', '404'], correct: 3 },
  { text: 'What is the role of an operating system?', options: ['Provide internet connectivity', 'Compile and run programs', 'Manage hardware resources and provide services to software', 'Design user interfaces'], correct: 2 },
];

const SESSION_ID = `exam-${Date.now()}`;

export default function ExamScreen() {
  const navigate     = useNavigate();
  const location     = useLocation();
  const studentName  = location.state?.studentName;
  const stream       = getStream();

  const [answers,       setAnswers]       = useState({});
  const [lastStatus,    setLastStatus]    = useState('SAFE');
  const [events,        setEvents]        = useState([]);
  const [monitoring,    setMonitoring]    = useState(true);
  const [modal,         setModal]         = useState(false);
  const [elapsed,       setElapsed]       = useState(0);
  const timerRef = useRef(null);
  const startTime = useRef(new Date());

  useEffect(() => {
    if (!studentName || !stream) { navigate('/'); return; }
  }, [studentName, stream, navigate]);

  // Timer
  useEffect(() => {
    timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, []);

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  }

  const handleEvent = useCallback((result) => {
    if (!result) return;
    setLastStatus(result.status || 'SAFE');
    if (result.status === 'SUSPICIOUS' || result.status === 'CHEATING') {
      setEvents(prev => [...prev, { timestamp: new Date(), ...result }]);
    }
  }, []);

  function handleAnswer(qi, oi) {
    setAnswers(prev => ({ ...prev, [qi]: oi }));
  }

  function confirmSubmit() {
    clearInterval(timerRef.current);
    setMonitoring(false);
    clearStream();
    navigate('/report', {
      state: {
        studentName,
        startTime:  startTime.current.toISOString(),
        endTime:    new Date().toISOString(),
        duration:   elapsed,
        events,
        answers,
        questions:  QUESTIONS,
      },
      replace: true,
    });
  }

  const answered = Object.keys(answers).length;
  const total    = QUESTIONS.length;

  // Status color
  const statusColor =
    lastStatus === 'CHEATING'  ? '#EF4444' :
    lastStatus === 'SUSPICIOUS'? '#F59E0B' : '#10B981';

  return (
    <div style={s.root}>

      {/* ── Top bar ─────────────────────────────────────── */}
      <header style={s.header}>
        <div style={s.headerLeft}>
          <EyeIcon />
          <span style={s.brand}>ProctorAI</span>
          <span style={s.headerDot} />
          <span style={s.studentName}>{studentName}</span>
        </div>

        <div style={s.headerCenter}>
          <span style={s.timer}>{formatTime(elapsed)}</span>
        </div>

        <div style={s.headerRight}>
          {/* Monitoring status dot */}
          <div style={{ ...s.statusDot, background: statusColor }} />
          <span style={{ ...s.statusLabel, color: statusColor }}>
            {lastStatus === 'CHEATING' ? 'Cheating' : lastStatus === 'SUSPICIOUS' ? 'Suspicious' : 'Live'}
          </span>
          {events.length > 0 && (
            <span style={s.eventCount}>{events.length} flag{events.length > 1 ? 's' : ''}</span>
          )}
        </div>
      </header>

      {/* ── Body ────────────────────────────────────────── */}
      <div style={s.body}>

        {/* Left: Questions */}
        <main style={s.questionsCol}>
          <div style={s.questionsHeader}>
            <h2 style={{ fontSize: '15px', fontWeight: 600, color: '#F9FAFB' }}>
              Computer Science — 10 Questions
            </h2>
            <span style={s.progressPill}>{answered}/{total} answered</span>
          </div>

          {/* Progress bar */}
          <div style={s.progressTrack}>
            <div style={{ ...s.progressFill, width: `${(answered / total) * 100}%` }} />
          </div>

          {/* Questions list */}
          <div style={s.questionList}>
            {QUESTIONS.map((q, qi) => (
              <QuestionCard
                key={qi}
                question={q}
                index={qi}
                selected={answers[qi] ?? null}
                onAnswer={handleAnswer}
              />
            ))}
          </div>

          {/* Submit */}
          <div style={s.submitRow}>
            {answered < total && (
              <span style={{ fontSize: '12px', color: '#6B7280' }}>
                {total - answered} question{total - answered > 1 ? 's' : ''} unanswered
              </span>
            )}
            <button
              id="btn-submit"
              className="btn btn-primary"
              style={{ marginLeft: 'auto' }}
              onClick={() => setModal(true)}
            >
              Submit Exam
            </button>
          </div>
        </main>

        {/* Right: Proctor sidebar */}
        <aside style={s.sidebar}>
          {/* Camera monitor */}
          <ProctorMonitor
            stream={stream}
            sessionId={SESSION_ID}
            onEvent={handleEvent}
            isActive={monitoring}
          />

          {/* Question grid */}
          <div className="card" style={s.sideCard}>
            <h4 style={{ marginBottom: '12px' }}>Question Progress</h4>
            <div style={s.qGrid}>
              {QUESTIONS.map((_, i) => (
                <a
                  key={i}
                  href={`#question-${i}`}
                  style={{
                    ...s.qBubble,
                    ...(answers[i] != null ? s.qBubbleAnswered : {}),
                  }}
                >
                  {i + 1}
                </a>
              ))}
            </div>
          </div>

          {/* Flags count */}
          <div className="card" style={{ ...s.sideCard, textAlign: 'center' }}>
            <h4 style={{ marginBottom: '10px' }}>Monitoring</h4>
            <div style={{
              fontSize:   '28px',
              fontWeight: '700',
              color:      events.length === 0 ? '#10B981' : events.length < 5 ? '#F59E0B' : '#EF4444',
              lineHeight: 1,
            }}>
              {events.length}
            </div>
            <p style={{ fontSize: '12px', color: '#6B7280', marginTop: '4px' }}>
              suspicious event{events.length !== 1 ? 's' : ''}
            </p>
          </div>
        </aside>
      </div>

      {/* ── Anchor targets for question grid ────────────── */}
      {QUESTIONS.map((_, i) => (
        <span key={i} id={`question-${i}`} style={{ display: 'none' }} />
      ))}

      {/* ── Submit Modal ─────────────────────────────────── */}
      {modal && (
        <div style={s.overlay}>
          <div className="card fade-in" style={s.modal}>
            <h3 style={{ marginBottom: '8px', fontSize: '16px' }}>Submit Examination?</h3>
            <p style={{ fontSize: '13px', color: '#9CA3AF', lineHeight: 1.6, marginBottom: '20px' }}>
              You answered <strong style={{ color: '#F9FAFB' }}>{answered}</strong> of <strong style={{ color: '#F9FAFB' }}>{total}</strong> questions.
              {answered < total && <span style={{ color: '#F59E0B' }}> {total - answered} will remain unanswered.</span>}
              {' '}Once submitted, you cannot return to the exam.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button className="btn btn-outline" onClick={() => setModal(false)}>Continue</button>
              <button id="btn-confirm-submit" className="btn btn-primary" onClick={confirmSubmit}>Submit Now</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── QuestionCard ──────────────────────────────────────────── */
function QuestionCard({ question, index, selected, onAnswer }) {
  const labels = ['A', 'B', 'C', 'D'];
  return (
    <div id={`question-${index}`} className="card" style={qc.card}>
      <div style={qc.header}>
        <span style={qc.num}>Q{index + 1}</span>
        <span style={qc.mark}>1 mark</span>
      </div>
      <p style={qc.text}>{question.text}</p>
      <div style={qc.options}>
        {question.options.map((opt, oi) => {
          const active = selected === oi;
          return (
            <button
              key={oi}
              id={`q${index}-opt${oi}`}
              onClick={() => onAnswer(index, oi)}
              style={{
                ...qc.option,
                ...(active ? qc.optionActive : {}),
              }}
            >
              <span style={{ ...qc.optLabel, ...(active ? qc.optLabelActive : {}) }}>
                {labels[oi]}
              </span>
              <span style={{ fontSize: '13px', color: active ? '#F9FAFB' : '#D1D5DB' }}>{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── Icons ─────────────────────────────────────────────────── */
function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}

/* ── Styles ─────────────────────────────────────────────────── */
const s = {
  root: { minHeight: '100vh', background: '#0B0F1A', display: 'flex', flexDirection: 'column' },

  header: {
    height:         '52px',
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'space-between',
    padding:        '0 20px',
    borderBottom:   '1px solid #1F2937',
    background:     '#111827',
    position:       'sticky',
    top:            0,
    zIndex:         50,
    flexShrink:     0,
  },
  headerLeft:   { display: 'flex', alignItems: 'center', gap: '8px', flex: 1 },
  brand:        { fontWeight: 600, fontSize: '14px', color: '#F9FAFB' },
  headerDot:    { width: '3px', height: '3px', borderRadius: '50%', background: '#374151' },
  studentName:  { fontSize: '13px', color: '#6B7280' },
  headerCenter: { flex: 1, display: 'flex', justifyContent: 'center' },
  timer:        { fontFamily: '"SF Mono", "Fira Code", monospace', fontSize: '15px', fontWeight: 600, color: '#F9FAFB', letterSpacing: '0.05em' },
  headerRight:  { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' },
  statusDot:    { width: '7px', height: '7px', borderRadius: '50%', transition: 'background 0.3s' },
  statusLabel:  { fontSize: '12px', fontWeight: 600, transition: 'color 0.3s' },
  eventCount:   { fontSize: '11px', color: '#6B7280', background: '#1F2937', padding: '2px 8px', borderRadius: '999px' },

  body: {
    display:  'grid',
    gridTemplateColumns: '1fr 288px',
    gap:      '0',
    flex:     1,
    maxWidth: '1200px',
    margin:   '0 auto',
    width:    '100%',
    padding:  '20px',
    gap:      '20px',
    alignItems: 'start',
  },

  questionsCol: { display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 },
  questionsHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  progressPill: {
    fontSize: '12px', fontWeight: 600, color: '#3B82F6',
    background: 'rgba(59,130,246,0.1)', padding: '3px 10px', borderRadius: '999px',
    border: '1px solid rgba(59,130,246,0.2)',
  },
  progressTrack: { height: '3px', background: '#1F2937', borderRadius: '2px', overflow: 'hidden' },
  progressFill:  { height: '100%', background: '#3B82F6', borderRadius: '2px', transition: 'width 0.3s ease' },
  questionList:  { display: 'flex', flexDirection: 'column', gap: '10px' },
  submitRow:     {
    display:    'flex',
    alignItems: 'center',
    padding:    '16px 20px',
    background: '#111827',
    border:     '1px solid #1F2937',
    borderRadius: '10px',
    marginTop:  '4px',
  },

  sidebar: {
    display:        'flex',
    flexDirection:  'column',
    gap:            '12px',
    position:       'sticky',
    top:            '72px',
    maxHeight:      'calc(100vh - 90px)',
    overflowY:      'auto',
  },
  sideCard: { padding: '16px' },

  qGrid: { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' },
  qBubble: {
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'center',
    width:          '100%',
    aspectRatio:    '1',
    borderRadius:   '6px',
    background:     '#1F2937',
    border:         '1px solid #374151',
    fontSize:       '11px',
    fontWeight:     '600',
    color:          '#6B7280',
    textDecoration: 'none',
    transition:     'all 0.12s',
  },
  qBubbleAnswered: {
    background: 'rgba(59,130,246,0.1)',
    border:     '1px solid rgba(59,130,246,0.3)',
    color:      '#3B82F6',
  },

  overlay: {
    position: 'fixed', inset: 0,
    background: 'rgba(0,0,0,0.7)',
    backdropFilter: 'blur(4px)',
    display:    'flex', alignItems: 'center', justifyContent: 'center',
    zIndex:     200, padding: '20px',
  },
  modal: { width: '100%', maxWidth: '400px', padding: '28px' },
};

const qc = {
  card:   { padding: '18px 20px' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' },
  num:    { fontSize: '11px', fontWeight: 700, color: '#3B82F6', letterSpacing: '0.05em' },
  mark:   { fontSize: '11px', color: '#374151' },
  text:   { fontSize: '14px', color: '#E5E7EB', lineHeight: 1.6, marginBottom: '14px', fontWeight: 500 },
  options: { display: 'flex', flexDirection: 'column', gap: '6px' },
  option: {
    display:       'flex',
    alignItems:    'center',
    gap:           '10px',
    padding:       '9px 12px',
    background:    '#0B0F1A',
    border:        '1px solid #1F2937',
    borderRadius:  '7px',
    cursor:        'pointer',
    textAlign:     'left',
    transition:    'border-color 0.12s, background 0.12s',
    width:         '100%',
  },
  optionActive: {
    background:  'rgba(59,130,246,0.08)',
    border:      '1px solid rgba(59,130,246,0.35)',
  },
  optLabel: {
    minWidth:     '22px',
    height:       '22px',
    display:      'flex',
    alignItems:   'center',
    justifyContent: 'center',
    borderRadius: '4px',
    background:   '#1F2937',
    fontSize:     '11px',
    fontWeight:   '700',
    color:        '#6B7280',
    flexShrink:   0,
  },
  optLabelActive: { background: '#3B82F6', color: '#fff' },
};
