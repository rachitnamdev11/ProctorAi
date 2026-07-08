// ============================================================
// CameraStatus.jsx — Live status badge for the Proctor AI
// ============================================================

import React from 'react';

const CONFIG = {
  SAFE:       { label: 'All Clear',    dotClass: 'safe',    color: 'hsl(145,65%,50%)' },
  SUSPICIOUS: { label: 'Suspicious',   dotClass: 'warning', color: 'hsl(40,95%,55%)'  },
  CHEATING:   { label: 'Alert',        dotClass: 'danger',  color: 'hsl(0,80%,62%)'   },
};

export default function CameraStatus({ status = 'SAFE' }) {
  const cfg = CONFIG[status] || CONFIG.SAFE;

  return (
    <div style={{ ...styles.badge, borderColor: cfg.color + '44', background: cfg.color + '18' }}>
      <span className={`pulse-dot ${cfg.dotClass}`} />
      <span style={{ color: cfg.color, fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em' }}>
        {cfg.label}
      </span>
    </div>
  );
}

const styles = {
  badge: {
    display:        'inline-flex',
    alignItems:     'center',
    gap:            '6px',
    padding:        '3px 10px',
    borderRadius:   '999px',
    border:         '1px solid',
    userSelect:     'none',
  },
};
