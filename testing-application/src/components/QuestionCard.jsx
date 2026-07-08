// ============================================================
// QuestionCard.jsx — Renders a single MCQ question
// ============================================================

import React from 'react';

export default function QuestionCard({ question, index, selectedAnswer, onAnswer }) {
  return (
    <div style={styles.card} className="animate-fade-up">
      <div style={styles.header}>
        <span style={styles.number}>Q{index + 1}</span>
        <span style={styles.marks}>1 mark</span>
      </div>
      <p style={styles.questionText}>{question.text}</p>
      <div style={styles.options}>
        {question.options.map((option, optIdx) => {
          const isSelected = selectedAnswer === optIdx;
          return (
            <button
              key={optIdx}
              id={`q${index}-opt${optIdx}`}
              style={{
                ...styles.option,
                ...(isSelected ? styles.optionSelected : {}),
              }}
              onClick={() => onAnswer(index, optIdx)}
              aria-pressed={isSelected}
            >
              <span style={{
                ...styles.optionLetter,
                ...(isSelected ? styles.optionLetterSelected : {}),
              }}>
                {String.fromCharCode(65 + optIdx)}
              </span>
              <span style={styles.optionText}>{option}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  card: {
    background:   'hsl(220, 16%, 13%)',
    border:       '1px solid hsl(220, 16%, 20%)',
    borderRadius: '14px',
    padding:      '24px',
    marginBottom: '16px',
    transition:   'border-color 0.2s',
  },
  header: {
    display:        'flex',
    justifyContent: 'space-between',
    alignItems:     'center',
    marginBottom:   '14px',
  },
  number: {
    fontSize:     '12px',
    fontWeight:   '700',
    color:        'hsl(225, 85%, 65%)',
    background:   'hsla(225, 85%, 60%, 0.12)',
    border:       '1px solid hsla(225, 85%, 60%, 0.25)',
    borderRadius: '6px',
    padding:      '3px 10px',
    letterSpacing: '0.06em',
  },
  marks: {
    fontSize:  '11px',
    color:     'hsl(220, 8%, 50%)',
    fontWeight: '500',
  },
  questionText: {
    fontSize:     '15px',
    fontWeight:   '500',
    color:        'hsl(220, 15%, 92%)',
    lineHeight:   '1.6',
    marginBottom: '16px',
  },
  options: {
    display:       'flex',
    flexDirection: 'column',
    gap:           '8px',
  },
  option: {
    display:       'flex',
    alignItems:    'center',
    gap:           '12px',
    width:         '100%',
    background:    'hsl(220, 18%, 10%)',
    border:        '1.5px solid hsl(220, 16%, 18%)',
    borderRadius:  '10px',
    padding:       '12px 16px',
    cursor:        'pointer',
    textAlign:     'left',
    transition:    'all 0.18s ease',
    fontFamily:    'inherit',
    color:         'hsl(220, 10%, 78%)',
    fontSize:      '14px',
    fontWeight:    '400',
  },
  optionSelected: {
    background:  'hsla(225, 85%, 60%, 0.12)',
    border:      '1.5px solid hsl(225, 85%, 60%)',
    color:       'hsl(220, 15%, 95%)',
  },
  optionLetter: {
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'center',
    width:          '28px',
    height:         '28px',
    flexShrink:     0,
    borderRadius:   '6px',
    background:     'hsl(220, 16%, 18%)',
    fontSize:       '12px',
    fontWeight:     '700',
    color:          'hsl(220, 8%, 55%)',
  },
  optionLetterSelected: {
    background: 'hsl(225, 85%, 60%)',
    color:      '#fff',
  },
  optionText: {
    flex:       1,
    lineHeight: '1.4',
  },
};
