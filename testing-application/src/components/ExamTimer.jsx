// ============================================================
// ExamTimer.jsx — Elapsed time counter for the exam
// ============================================================

import React, { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';

function pad(n) { return String(n).padStart(2, '0'); }

function formatElapsed(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0
    ? `${pad(h)}:${pad(m)}:${pad(s)}`
    : `${pad(m)}:${pad(s)}`;
}

const ExamTimer = forwardRef(function ExamTimer({ isRunning }, ref) {
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setElapsed(s => s + 1);
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  // Expose getElapsed() so parent can read elapsed seconds
  useImperativeHandle(ref, () => ({
    getElapsed: () => elapsed,
    getFormatted: () => formatElapsed(elapsed),
  }));

  return (
    <div style={styles.wrapper}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ opacity: 0.6 }}>
        <circle cx="12" cy="12" r="10"/>
        <polyline points="12 6 12 12 16 14"/>
      </svg>
      <span style={styles.time}>{formatElapsed(elapsed)}</span>
    </div>
  );
});

export default ExamTimer;

const styles = {
  wrapper: {
    display:        'flex',
    alignItems:     'center',
    gap:            '6px',
    background:     'hsl(220, 18%, 11%)',
    border:         '1px solid hsl(220, 16%, 20%)',
    borderRadius:   '8px',
    padding:        '6px 14px',
    color:          'hsl(220, 10%, 70%)',
  },
  time: {
    fontFamily:  '"SF Mono", "Roboto Mono", "Consolas", monospace',
    fontSize:    '15px',
    fontWeight:  '600',
    color:       'hsl(220, 15%, 95%)',
    letterSpacing: '0.05em',
  },
};
