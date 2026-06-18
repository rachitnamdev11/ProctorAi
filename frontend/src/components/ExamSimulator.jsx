/**
 * ==============================================================
 *  ExamSimulator Component
 *  File: src/components/ExamSimulator.jsx
 *
 *  Simulates a real online exam with:
 *   - Multiple choice questions (sample)
 *   - Countdown timer
 *   - Question navigation
 *   - Answer selection
 *
 *  This represents the "host platform" that would integrate
 *  the ProctorAI SDK in a real-world deployment.
 * ==============================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import './ExamSimulator.css';

// ── Sample exam questions ─────────────────────────────────
const EXAM_QUESTIONS = [
  {
    id: 1,
    question: "What does AI stand for?",
    options: ["Automated Intelligence", "Artificial Intelligence", "Autonomous Integration", "Analytical Interface"],
    correct: 1,
  },
  {
    id: 2,
    question: "Which Python library is used for deep learning with YOLOv8?",
    options: ["TensorFlow", "Scikit-Learn", "Ultralytics", "Keras"],
    correct: 2,
  },
  {
    id: 3,
    question: "What does YOLO stand for?",
    options: ["You Only Look Once", "Your Object Label Output", "YOLO Only Learns Objects", "Yellow Orange Light Output"],
    correct: 0,
  },
  {
    id: 4,
    question: "Which Node.js framework is used in this project's backend?",
    options: ["Hapi.js", "Koa.js", "Express.js", "Fastify"],
    correct: 2,
  },
  {
    id: 5,
    question: "What format is the webcam frame sent to the backend in?",
    options: ["Binary", "Base64 string", "Hex encoding", "Blob URL"],
    correct: 1,
  },
];

const EXAM_DURATION_SECONDS = 10 * 60; // 10 minutes

/**
 * @param {object} props
 *  - violationCount  → current violation count (to show warning in exam)
 *  - isCheating      → boolean: is cheating currently detected?
 */
function ExamSimulator({ violationCount, isCheating }) {
  const [answers, setAnswers] = useState({});              // {questionId: selectedOptionIndex}
  const [currentQ, setCurrentQ] = useState(0);             // current question index
  const [timeLeft, setTimeLeft] = useState(EXAM_DURATION_SECONDS);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [score, setScore] = useState(null);

  // ── Countdown Timer ──────────────────────────────────────
  useEffect(() => {
    if (isSubmitted) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isSubmitted]);

  // ── Format seconds → MM:SS ───────────────────────────────
  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const isLowTime = timeLeft < 60;

  // ── Answer handler ───────────────────────────────────────
  const handleAnswer = (questionId, optionIndex) => {
    if (isSubmitted) return;
    setAnswers(prev => ({ ...prev, [questionId]: optionIndex }));
  };

  // ── Submit handler ───────────────────────────────────────
  const handleSubmit = useCallback(() => {
    if (isSubmitted) return;
    let correct = 0;
    EXAM_QUESTIONS.forEach(q => {
      if (answers[q.id] === q.correct) correct++;
    });
    setScore(correct);
    setIsSubmitted(true);
  }, [answers, isSubmitted]);

  const answeredCount = Object.keys(answers).length;
  const currentQuestion = EXAM_QUESTIONS[currentQ];

  // ── Submitted Screen ─────────────────────────────────────
  if (isSubmitted) {
    return (
      <div className="exam-card">
        <div className="exam-result">
          <div className="result-emoji">
            {score >= 3 ? (
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none"
                stroke="var(--safe)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none"
                stroke="var(--warning)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            )}
          </div>
          <h2 className="result-title">Exam Submitted</h2>
          <div className="result-score">
            <span className="score-num">{score}</span>
            <span className="score-denom">/ {EXAM_QUESTIONS.length}</span>
          </div>
          <p className="result-label">
            {score >= 4 ? 'Excellent!' : score >= 3 ? 'Good effort!' : 'Needs improvement'}
          </p>
          {violationCount > 0 && (
            <div className="result-violation-notice">
               {violationCount} proctoring violation{violationCount !== 1 ? 's' : ''} were recorded during this exam.
            </div>
          )}
          <button className="btn-retake" onClick={() => window.location.reload()}>
            Retake Exam
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`exam-card ${isCheating ? 'exam-violation' : ''}`}>
      {/* ── Exam Header ─────────────────────────────────── */}
      <div className="exam-header">
        <div className="exam-title-group">
          <div>
            <h2 className="exam-title">AI &amp; Machine Learning</h2>
            <p className="exam-subtitle">Online Proctored Exam</p>
          </div>
        </div>

        {/* Timer */}
        <div className={`exam-timer ${isLowTime ? 'timer-low' : ''}`}>
          <span className="timer-label">Time</span>
          <span className="timer-value">{formatTime(timeLeft)}</span>
        </div>
      </div>

      {/* ── Violation Warning Bar ────────────────────────── */}
      {isCheating && (
        <div className="exam-violation-bar">
          Violation detected! Your activity is being recorded.
        </div>
      )}

      {/* ── Progress Bar ─────────────────────────────────── */}
      <div className="exam-progress-wrap">
        <div
          className="exam-progress-fill"
          style={{ width: `${(answeredCount / EXAM_QUESTIONS.length) * 100}%` }}
        />
      </div>

      {/* ── Question Navigation Pills ─────────────────────── */}
      <div className="q-nav">
        {EXAM_QUESTIONS.map((q, idx) => (
          <button
            key={q.id}
            className={`q-pill ${idx === currentQ ? 'q-active' : ''} ${answers[q.id] !== undefined ? 'q-answered' : ''}`}
            onClick={() => setCurrentQ(idx)}
            id={`q-pill-${idx + 1}`}
          >
            {idx + 1}
          </button>
        ))}
        <span className="q-count">{answeredCount}/{EXAM_QUESTIONS.length} answered</span>
      </div>

      {/* ── Current Question ─────────────────────────────── */}
      <div className="question-section">
        <p className="question-num">Question {currentQ + 1} of {EXAM_QUESTIONS.length}</p>
        <p className="question-text">{currentQuestion.question}</p>

        <div className="options-list">
          {currentQuestion.options.map((opt, idx) => {
            const isSelected = answers[currentQuestion.id] === idx;
            return (
              <button
                key={idx}
                className={`option-btn ${isSelected ? 'option-selected' : ''}`}
                onClick={() => handleAnswer(currentQuestion.id, idx)}
                id={`option-q${currentQ + 1}-${idx + 1}`}
              >
                <span className="option-letter">{String.fromCharCode(65 + idx)}</span>
                <span className="option-text">{opt}</span>
                {isSelected && <span className="option-check">&#10003;</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Footer Navigation ────────────────────────────── */}
      <div className="exam-footer">
        <button
          className="nav-btn"
          disabled={currentQ === 0}
          onClick={() => setCurrentQ(prev => prev - 1)}
          id="btn-prev-question"
        >
          ← Previous
        </button>

        {currentQ < EXAM_QUESTIONS.length - 1 ? (
          <button
            className="nav-btn nav-btn-next"
            onClick={() => setCurrentQ(prev => prev + 1)}
            id="btn-next-question"
          >
            Next →
          </button>
        ) : (
          <button
            className="nav-btn nav-btn-submit"
            onClick={handleSubmit}
            id="btn-submit-exam"
          >
            Submit Exam
          </button>
        )}
      </div>
    </div>
  );
}

export default ExamSimulator;
