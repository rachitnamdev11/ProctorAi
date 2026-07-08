/**
 * ==============================================================
 *  ProctorAI SDK — Next.js Integration Example
 *  File: examples/nextjs-app/pages/exam.js
 *
 *  Demonstrates proper SSR-safe integration with Next.js.
 *
 *  Key points:
 *   1. Camera APIs don't exist on the server — use dynamic import
 *      with { ssr: false } to load the SDK only in the browser.
 *   2. The ProctorProvider wraps only the client-rendered part.
 *   3. sessionId can come from server-side props (e.g. JWT / DB).
 *
 *  How to use:
 *    npm install next react react-dom
 *    # Copy sdk/ into your Next.js project as /lib/proctor-sdk/
 *    # Then import from '/lib/proctor-sdk/react/useProctorSDK'
 * ==============================================================
 */

import dynamic from "next/dynamic";
import Head from "next/head";
import { useRouter } from "next/router";

// ── SSR-safe import ───────────────────────────────────────────
// The SDK uses browser APIs (getUserMedia, document, etc.)
// Next.js would crash if it tried to run this on the server.
// dynamic({ ssr: false }) ensures it only loads in the browser.
const ProctorExam = dynamic(
  () => import("../components/ProctorExam"),
  {
    ssr: false,
    loading: () => (
      <div style={styles.loading}>
        <p>Loading proctoring module…</p>
      </div>
    ),
  }
);


// ── Page Component ────────────────────────────────────────────
export default function ExamPage({ examId, studentName }) {
  return (
    <>
      <Head>
        <title>Online Exam — ProctorAI</title>
        <meta name="description" content="Proctored online exam powered by ProctorAI." />
        <meta name="robots" content="noindex" />
      </Head>

      <main style={styles.page}>
        {/* SSR-rendered header (safe — no browser APIs) */}
        <header style={styles.header}>
          <h1 style={styles.h1}>Proctored Exam</h1>
          <p style={styles.studentInfo}>
            Student: <strong>{studentName}</strong> · Exam ID: <code>{examId}</code>
          </p>
        </header>

        {/* Client-only proctoring component */}
        <ProctorExam
          examId={examId}
          studentName={studentName}
        />
      </main>
    </>
  );
}


// ── getServerSideProps ────────────────────────────────────────
// Fetch exam data server-side.
// In production: validate JWT, fetch from DB, etc.
export async function getServerSideProps(context) {
  const { examId } = context.query;

  // In production: fetch from your database / LMS
  const examData = {
    examId:      examId || "exam-demo-001",
    studentName: "Demo Student",
  };

  return { props: examData };
}


// ── Inline styles ─────────────────────────────────────────────
const styles = {
  page: {
    fontFamily: "'Inter', -apple-system, sans-serif",
    background: "#0a0a12",
    color: "#e2e8f0",
    minHeight: "100vh",
    padding: "0 20px 40px",
  },
  header: {
    padding: "32px 0 24px",
    borderBottom: "1px solid rgba(255,255,255,0.07)",
    marginBottom: 32,
  },
  h1: {
    fontSize: 24,
    fontWeight: 800,
    background: "linear-gradient(135deg, #a78bfa, #60a5fa)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
  },
  studentInfo: {
    fontSize: 13,
    color: "rgba(255,255,255,0.4)",
    marginTop: 4,
  },
  loading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 300,
    color: "rgba(255,255,255,0.4)",
    fontSize: 14,
  },
};
