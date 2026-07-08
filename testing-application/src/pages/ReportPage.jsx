import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/* ── Helpers ─────────────────────────────────────────────────── */
function formatDuration(s) {
  const m = Math.floor(s / 60), sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}
function formatDT(iso) {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function formatTime(d) {
  return new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function eventLabel(ev) {
  if (ev.phone_detected)              return 'Mobile Phone Detected';
  if (ev.face_count === 0)            return 'Face Not Visible';
  if (ev.face_count >= 2)             return `Multiple Faces (${ev.face_count})`;
  if (ev.head_direction === 'left')   return 'Looking Left';
  if (ev.head_direction === 'right')  return 'Looking Right';
  if (ev.head_direction === 'up')     return 'Looking Up';
  return ev.message?.replace(/[^\w\s]/g, '').trim() || 'Suspicious Activity';
}

function getRisk(count) {
  if (count === 0) return { label: 'No Issues', color: '#10B981', dim: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)' };
  if (count <= 3)  return { label: 'Low',       color: '#10B981', dim: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)' };
  if (count <= 7)  return { label: 'Medium',    color: '#F59E0B', dim: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.2)' };
  return               { label: 'High',        color: '#EF4444', dim: 'rgba(239,68,68,0.08)',  border: 'rgba(239,68,68,0.2)' };
}

function narrative(name, count, risk, duration) {
  if (count === 0) return `${name} completed the exam without any detected violations over ${formatDuration(duration)}. No integrity concerns were identified.`;
  if (risk.label === 'Low') return `${name} completed the exam with ${count} minor suspicious event${count > 1 ? 's' : ''} over ${formatDuration(duration)}. These may be due to natural movement. Risk is low.`;
  if (risk.label === 'Medium') return `${name}'s session flagged ${count} suspicious events over ${formatDuration(duration)}. The pattern warrants manual review. See the event log below.`;
  return `${name}'s session raised ${count} suspicious events over ${formatDuration(duration)}, including potentially serious violations. A thorough review is recommended.`;
}

/* ── Component ──────────────────────────────────────────────── */
export default function ReportPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { studentName = '—', startTime, endTime, duration = 0, events = [], answers = {}, questions = [] } = location.state || {};

  const freq = useMemo(() => {
    const map = {};
    events.forEach(ev => { const l = eventLabel(ev); map[l] = (map[l] || 0) + 1; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [events]);

  const risk     = getRisk(events.length);
  const score    = questions.reduce((acc, q, i) => acc + (answers[i] === q.correct ? 1 : 0), 0);
  const maxFreq  = freq[0]?.[1] || 1;

  return (
    <div style={s.root}>

      {/* ── Header ─────────────────────────────────────── */}
      <header style={s.header} className="no-print">
        <div style={s.logo}>
          <EyeIcon />
          <span style={s.logoText}>ProctorAI</span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-outline btn-sm" onClick={() => window.print()}>
            <PrintIcon /> Print Report
          </button>
          <button id="btn-new-exam" className="btn btn-primary btn-sm" onClick={() => navigate('/', { replace: true })}>
            New Exam
          </button>
        </div>
      </header>

      <div style={s.content}>

        {/* ── Page heading ───────────────────────────────── */}
        <div style={s.pageHeading}>
          <div>
            <h1 style={s.title}>Proctoring Report</h1>
            <p style={{ fontSize: '13px', color: '#6B7280', marginTop: '2px' }}>
              {formatDT(endTime || new Date().toISOString())}
            </p>
          </div>
          {/* Risk badge */}
          <div style={{ ...s.riskBadge, background: risk.dim, border: `1px solid ${risk.border}` }}>
            <span style={{ ...s.riskDot, background: risk.color }} />
            <span style={{ fontWeight: 700, color: risk.color, fontSize: '14px' }}>{risk.label}</span>
            <span style={{ fontSize: '13px', color: '#6B7280' }}>risk</span>
          </div>
        </div>

        {/* ── Stats row ──────────────────────────────────── */}
        <div style={s.statsRow}>
          {[
            { label: 'Student',         value: studentName },
            { label: 'Exam Duration',   value: formatDuration(duration) },
            { label: 'Answered',        value: `${Object.keys(answers).length} / ${questions.length}` },
            { label: 'Score',           value: `${score} / ${questions.length}` },
            { label: 'Events Flagged',  value: String(events.length) },
          ].map(({ label, value }) => (
            <div key={label} className="card" style={s.statCard}>
              <div style={s.statLabel}>{label}</div>
              <div style={s.statValue}>{value}</div>
            </div>
          ))}
        </div>

        {/* ── Two columns ────────────────────────────────── */}
        <div style={s.twoCol}>

          {/* Left: Info + Summary */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

            <div className="card" style={s.section}>
              <h3 style={s.sectionTitle}>Session Details</h3>
              {[
                { label: 'Student Name', value: studentName },
                { label: 'Start Time',   value: startTime ? formatDT(startTime) : '—' },
                { label: 'End Time',     value: endTime   ? formatDT(endTime)   : '—' },
                { label: 'Duration',     value: formatDuration(duration) },
              ].map(r => (
                <div key={r.label} style={s.infoRow}>
                  <span style={s.infoLabel}>{r.label}</span>
                  <span style={s.infoValue}>{r.value}</span>
                </div>
              ))}
            </div>

            <div className="card" style={s.section}>
              <h3 style={s.sectionTitle}>Summary</h3>
              <p style={{ fontSize: '13px', color: '#9CA3AF', lineHeight: 1.7 }}>
                {narrative(studentName, events.length, risk, duration)}
              </p>
            </div>

          </div>

          {/* Right: Event frequency */}
          <div className="card" style={s.section}>
            <h3 style={s.sectionTitle}>Event Frequency</h3>
            {freq.length === 0 ? (
              <div style={s.empty}>
                <span style={{ fontSize: '13px', color: '#10B981' }}>No suspicious events recorded</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {freq.map(([label, count]) => (
                  <div key={label}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                      <span style={{ fontSize: '13px', color: '#D1D5DB' }}>{label}</span>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#3B82F6' }}>{count}×</span>
                    </div>
                    <div style={{ height: '4px', background: '#1F2937', borderRadius: '2px', overflow: 'hidden' }}>
                      <div style={{
                        height: '100%',
                        width: `${(count / maxFreq) * 100}%`,
                        background: '#3B82F6',
                        borderRadius: '2px',
                        transition: 'width 0.5s ease',
                        minWidth: '4px',
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Event log ──────────────────────────────────── */}
        <div className="card" style={s.section}>
          <h3 style={s.sectionTitle}>Event Log</h3>
          {events.length === 0 ? (
            <div style={s.empty}>
              <span style={{ fontSize: '13px', color: '#6B7280' }}>No flagged events during this session.</span>
            </div>
          ) : (
            <table style={s.table}>
              <thead>
                <tr>
                  {['Time', 'Status', 'Event'].map(h => (
                    <th key={h} style={s.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {events.map((ev, i) => {
                  const isCheating = ev.status === 'CHEATING';
                  const c = isCheating ? '#EF4444' : '#F59E0B';
                  const bg = isCheating ? 'rgba(239,68,68,0.07)' : 'rgba(245,158,11,0.07)';
                  const br = isCheating ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)';
                  return (
                    <tr key={i}>
                      <td style={s.td}>
                        <span style={{ fontFamily: 'monospace', fontSize: '12px', color: '#6B7280' }}>
                          {formatTime(ev.timestamp)}
                        </span>
                      </td>
                      <td style={s.td}>
                        <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 700, color: c, background: bg, border: `1px solid ${br}`, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                          {ev.status}
                        </span>
                      </td>
                      <td style={{ ...s.td, color: '#D1D5DB' }}>{eventLabel(ev)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Footer ─────────────────────────────────────── */}
        <p style={s.footer}>
          ProctorAI · No video was recorded or stored · Auto-generated report
        </p>

      </div>
    </div>
  );
}

/* ── Icons ──────────────────────────────────────────────────── */
function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}
function PrintIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 6 2 18 2 18 9"/>
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
      <rect x="6" y="14" width="12" height="8"/>
    </svg>
  );
}

/* ── Styles ──────────────────────────────────────────────────── */
const s = {
  root:    { minHeight: '100vh', background: '#0B0F1A' },
  header:  {
    height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0 24px', borderBottom: '1px solid #1F2937', background: '#111827',
    position: 'sticky', top: 0, zIndex: 100,
  },
  logo:    { display: 'flex', alignItems: 'center', gap: '8px' },
  logoText:{ fontWeight: 600, fontSize: '15px', color: '#F9FAFB', letterSpacing: '-0.01em' },

  content: { maxWidth: '960px', margin: '0 auto', padding: '32px 24px 56px', display: 'flex', flexDirection: 'column', gap: '20px' },

  pageHeading: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' },
  title: { fontSize: '22px', fontWeight: 700, color: '#F9FAFB' },
  riskBadge: { display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '8px' },
  riskDot: { width: '8px', height: '8px', borderRadius: '50%' },

  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px' },
  statCard: { padding: '14px 16px' },
  statLabel: { fontSize: '11px', color: '#6B7280', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' },
  statValue: { fontSize: '17px', fontWeight: 700, color: '#F9FAFB' },

  twoCol: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' },
  section: { padding: '20px' },
  sectionTitle: { fontSize: '13px', fontWeight: 600, color: '#9CA3AF', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.06em' },

  infoRow: { display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #1F2937' },
  infoLabel: { fontSize: '13px', color: '#6B7280' },
  infoValue: { fontSize: '13px', fontWeight: 500, color: '#E5E7EB' },

  empty: { display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px', textAlign: 'center' },

  table: { width: '100%', borderCollapse: 'collapse' },
  th: { textAlign: 'left', fontSize: '11px', fontWeight: 600, color: '#6B7280', padding: '0 0 10px', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid #1F2937' },
  td: { padding: '10px 0', borderBottom: '1px solid #1A2235', fontSize: '13px', paddingRight: '16px' },

  footer: { fontSize: '12px', color: '#374151', textAlign: 'center', paddingTop: '8px' },
};
