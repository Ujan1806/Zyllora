import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Shield, FileText, AlertTriangle, Scale, ArrowLeft } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';

export const LegalPage = () => {
  const { docType = 'privacy' } = useParams();

  const tabs = [
    { id: 'privacy', label: 'Privacy Policy', icon: Shield },
    { id: 'terms', label: 'Terms of Service', icon: FileText },
    { id: 'ai-disclaimer', label: 'AI Limitations Disclaimer', icon: AlertTriangle },
    { id: 'acceptable-use', label: 'Acceptable Use Policy', icon: Scale },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="space-y-2">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Trust, Legal & Beta Policies</h1>
          <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3.5 py-2">
            Beta Notice: These documents are initial operational policy drafts for Zyllora&apos;s limited public beta and do not constitute formal legal advice without qualified legal counsel review.
          </p>
        </div>

        {/* Policy Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-900 pb-3">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = docType === t.id;
            return (
              <Link
                key={t.id}
                to={`/legal/${t.id}`}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
                    : 'bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </Link>
            );
          })}
        </div>

        <article className="p-6 sm:p-8 rounded-2xl bg-slate-900/50 border border-slate-800 space-y-6 text-sm text-slate-300 leading-relaxed">
          {docType === 'privacy' && (
            <>
              <h2 className="text-xl font-bold text-white">Privacy Policy (Beta Draft)</h2>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">1. What Documents & Data Are Collected</h3>
                <p>
                  Zyllora stores your account identifier, email, study preferences (field of study, preferred explanation mode), uploaded academic PDF files, extracted text chunks, vector embeddings, AI study chat transcripts, and quiz attempt records.
                </p>
              </section>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">2. Where Documents Are Stored</h3>
                <p>
                  Uploaded PDFs are stored in a private, access-controlled Supabase Storage bucket isolated per user ID. Extracted text, embeddings, sessions, and quiz results are stored in PostgreSQL protected by Row Level Security (RLS) so other students cannot access your files.
                </p>
              </section>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">3. How AI Providers Process Submitted Content</h3>
                <p>
                  To answer study questions and generate quizzes, relevant excerpts of your PDF and your question are transmitted securely over HTTPS to the configured AI provider (such as Google Gemini API or OpenAI-compatible endpoints). Do not upload sensitive personal, medical, financial, or confidential records.
                </p>
              </section>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">4. Deletion & Retention</h3>
                <p>
                  You can delete any uploaded PDF, chat session, or quiz directly inside the application. Deleting a PDF cascades deletion across extracted pages, vector chunks, chat sessions, quizzes, and raw storage objects. Account deletion requests can be submitted via support@zyllora.ai.
                </p>
              </section>
            </>
          )}

          {docType === 'terms' && (
            <>
              <h2 className="text-xl font-bold text-white">Terms of Service (Beta Draft)</h2>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">1. Limited Public Beta Service</h3>
                <p>
                  Zyllora is currently provided as a free limited public beta (&quot;as is&quot; and &quot;as available&quot;) for personal university study and self-assessment. Usage quotas (active documents, monthly AI queries, and quiz generations) apply to keep the beta sustainable.
                </p>
              </section>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">2. Intellectual Property & Uploaded Content</h3>
                <p>
                  You retain ownership of notes and materials you upload. You confirm that you hold the right or academic educational permission to upload course documents for private personal study and will not redistribute copyrighted textbooks through the platform.
                </p>
              </section>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">3. Account Responsibility</h3>
                <p>
                  You are responsible for safeguarding your login credentials and respecting free-plan usage boundaries. Automated scraping or quota circumvention may result in rate limiting or suspension.
                </p>
              </section>
            </>
          )}

          {docType === 'ai-disclaimer' && (
            <>
              <h2 className="text-xl font-bold text-white">AI Limitations & Academic Integrity Disclaimer</h2>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">1. AI Outputs May Contain Errors</h3>
                <p>
                  Although Zyllora uses Retrieval-Augmented Generation (RAG), structured verification checks, and source page citations, large language models can misinterpret complex mathematical notation, multi-column diagrams, or nuance. Always verify critical definitions and formulas against the cited PDF page.
                </p>
              </section>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">2. Practice Quizzes Do Not Predict Official Exams</h3>
                <p>
                  Practice questions generated in Exam Prep mode or the Quiz Engine are illustrative study aids derived solely from your uploaded text and never claim to predict actual university exam papers or grading rubrics.
                </p>
              </section>
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-white">3. Academic Integrity</h3>
                <p>
                  Zyllora is designed to assist comprehension and revision. Students remain responsible for adhering to their university&apos;s honor code on graded coursework and exams.
                </p>
              </section>
            </>
          )}

          {docType === 'acceptable-use' && (
            <>
              <h2 className="text-xl font-bold text-white">Acceptable Use Policy (Beta Draft)</h2>
              <ul className="list-disc list-inside space-y-2 text-slate-300">
                <li>Use Zyllora exclusively for lawful educational study, research comprehension, and self-assessment.</li>
                <li>Do not upload malware, malformed scripts, or non-academic confidential/PII datasets.</li>
                <li>Do not attempt prompt injection attacks, cross-tenant data probing, or automated load testing against beta APIs.</li>
                <li>Do not share accounts or bypass free-tier monthly quota controls.</li>
              </ul>
            </>
          )}
        </article>
      </main>

      <Footer />
    </div>
  );
};
