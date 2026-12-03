import React, { useState, useEffect } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  RotateCw,
  Sparkles,
  Award,
  Loader2,
  Send,
  FileText,
  Info,
  Check,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { apiClient } from '../services/api';

export const QuizSessionPage = () => {
  const { quizId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const initialView = searchParams.get('view') === 'results' ? 'results' : 'take';

  const [viewMode, setViewMode] = useState(initialView); // 'take' | 'results'
  const [quiz, setQuiz] = useState(null);
  const [resultsData, setResultsData] = useState(null);
  const [activeResult, setActiveResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Taking Quiz state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load quiz or results
  useEffect(() => {
    if (!quizId || !token) return;
    setLoading(true);
    setErrorMsg('');

    const load = async () => {
      try {
        if (initialView === 'results') {
          const res = await apiClient.getQuizResults(quizId, null, token);
          setResultsData(res);
          if (res.latest_result) {
            setActiveResult(res.latest_result);
            setViewMode('results');
          } else {
            const qData = await apiClient.getQuiz(quizId, token);
            setQuiz(qData);
            setViewMode('take');
          }
        } else {
          const qData = await apiClient.getQuiz(quizId, token);
          setQuiz(qData);
          setViewMode('take');
        }
      } catch (err) {
        setErrorMsg(err.message || 'Failed to load quiz.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [quizId, token, initialView]);

  // Timer when in 'take' mode
  useEffect(() => {
    if (viewMode !== 'take' || loading || !quiz) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [viewMode, loading, quiz]);

  const formatTimer = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleSelectOption = (questionId, optionIndex) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  const handleFinalSubmit = async () => {
    if (!quiz || !token || isSubmitting) return;
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const graded = await apiClient.submitQuiz(quizId, answers, elapsedSeconds, token);
      setActiveResult(graded);
      setConfirmOpen(false);
      setViewMode('results');
      setSearchParams({ view: 'results' });

      // Refresh attempt history list in background
      apiClient
        .getQuizResults(quizId, graded.attempt_id, token)
        .then((res) => setResultsData(res))
        .catch(() => {});
    } catch (err) {
      setConfirmOpen(false);
      setErrorMsg(err.message || 'Failed to submit quiz answers.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetake = async () => {
    setErrorMsg('');
    setAnswers({});
    setCurrentIdx(0);
    setElapsedSeconds(0);
    setSearchParams({});

    if (!quiz) {
      setLoading(true);
      try {
        const qData = await apiClient.getQuiz(quizId, token);
        setQuiz(qData);
      } catch (err) {
        setErrorMsg(err.message || 'Failed to reload quiz questions.');
      } finally {
        setLoading(false);
      }
    }
    setViewMode('take');
  };

  const handleSelectHistoricalAttempt = async (attemptId) => {
    try {
      const res = await apiClient.getQuizResults(quizId, attemptId, token);
      setResultsData(res);
      if (res.latest_result) {
        setActiveResult(res.latest_result);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not load selected attempt.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
        <p className="text-xs text-slate-400">Loading assessment workspace...</p>
      </div>
    );
  }

  if (errorMsg && !quiz && !activeResult) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-400" />
        <h2 className="text-base font-semibold text-white">Unable to Load Quiz</h2>
        <p className="text-xs text-slate-400 max-w-md text-center">{errorMsg}</p>
        <Link
          to="/quizzes"
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
        >
          Back to Quizzes
        </Link>
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: RESULTS & FEEDBACK SCREEN
  // =========================================================================
  if (viewMode === 'results' && activeResult) {
    const scorePct = Math.round(activeResult.percentage);
    const passed = scorePct >= 60;

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 border-b border-slate-900 bg-slate-950/90 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center space-x-3 truncate">
            <Link
              to="/quizzes"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors flex items-center gap-1.5 text-xs font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quizzes</span>
            </Link>
            <span className="text-slate-800">/</span>
            <h1 className="text-sm font-semibold text-white truncate">{activeResult.quiz_title}</h1>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleRetake}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-200 text-xs font-semibold transition-colors"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Retake Quiz</span>
            </button>
            <Link
              to={`/workspace/${activeResult.document_id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Return to Tutor</span>
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-8 max-w-4xl w-full mx-auto space-y-6">
          {/* Score Overview Card */}
          <section className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Award className={`w-5 h-5 ${passed ? 'text-emerald-400' : 'text-amber-400'}`} />
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                    Assessment Complete
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-white">{activeResult.quiz_title}</h2>
                <p className="text-xs text-slate-400 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span>{activeResult.document_title}</span>
                  <span>•</span>
                  <span className="capitalize">{activeResult.difficulty} Difficulty</span>
                </p>
              </div>

              <div className="flex items-center gap-4 bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4">
                <div className="text-center">
                  <p className={`text-3xl font-extrabold ${passed ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {scorePct}%
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {activeResult.score} of {activeResult.max_score} Correct
                  </p>
                </div>
              </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-800/80 text-xs">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <p className="text-slate-400 text-[11px]">Correct</p>
                <p className="text-base font-bold text-emerald-300 mt-0.5">{activeResult.correct_count}</p>
              </div>
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <p className="text-slate-400 text-[11px]">Incorrect</p>
                <p className="text-base font-bold text-rose-300 mt-0.5">{activeResult.incorrect_count}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400 text-[11px]">Time Spent</p>
                <p className="text-base font-bold text-white mt-0.5">
                  {formatTimer(activeResult.time_spent_seconds)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <p className="text-slate-400 text-[11px]">Completed</p>
                <p className="text-sm font-semibold text-slate-200 mt-1">
                  {new Date(activeResult.completed_at).toLocaleDateString()}
                </p>
              </div>
            </div>

            {/* Attempt History Switcher if multiple attempts exist */}
            {resultsData?.attempts && resultsData.attempts.length > 1 && (
              <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs">
                <span className="text-slate-400 font-medium">
                  Viewing Attempt ({resultsData.attempts.length} total recorded):
                </span>
                <select
                  value={activeResult.attempt_id}
                  onChange={(e) => handleSelectHistoricalAttempt(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:border-indigo-500"
                >
                  {resultsData.attempts.map((att, idx) => (
                    <option key={att.id} value={att.id} className="bg-slate-950">
                      Attempt #{resultsData.attempts.length - idx} — {att.score}/{att.max_score} ({Math.round(att.percentage)}%) •{' '}
                      {new Date(att.completed_at).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </section>

          {/* AI Verification Disclaimer */}
          <div className="p-3.5 rounded-xl bg-indigo-950/30 border border-indigo-500/30 text-xs text-indigo-200 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
            <span>{activeResult.disclaimer}</span>
          </div>

          {/* Per-Question Detailed Review */}
          <section className="space-y-4">
            <h3 className="text-base font-semibold text-white">Question-by-Question Review & Explanations</h3>

            {activeResult.questions.map((q, idx) => {
              const wasUnanswered = q.selected_option_index === null || q.selected_option_index === undefined;
              return (
                <div
                  key={q.id}
                  className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${
                    q.is_correct
                      ? 'bg-slate-900/50 border-emerald-500/30'
                      : 'bg-slate-900/50 border-rose-500/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Question {idx + 1}
                      </span>
                      <h4 className="text-sm sm:text-base font-semibold text-white leading-snug">
                        {q.question_text}
                      </h4>
                    </div>

                    {q.is_correct ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex-shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Correct
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/15 border border-rose-500/30 text-rose-300 flex-shrink-0">
                        <XCircle className="w-3.5 h-3.5" />
                        {wasUnanswered ? 'Unanswered' : 'Incorrect'}
                      </span>
                    )}
                  </div>

                  {/* Options List */}
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isCorrectOption = optIdx === q.correct_option_index;
                      const isSelectedOption = optIdx === q.selected_option_index;

                      let optionStyle = 'bg-slate-950/60 border-slate-800 text-slate-300';
                      if (isCorrectOption) {
                        optionStyle = 'bg-emerald-500/15 border-emerald-500/50 text-emerald-100';
                      } else if (isSelectedOption && !isCorrectOption) {
                        optionStyle = 'bg-rose-500/15 border-rose-500/50 text-rose-200';
                      }

                      return (
                        <div
                          key={optIdx}
                          className={`p-3 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${optionStyle}`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="font-bold font-mono">{String.fromCharCode(65 + optIdx)}.</span>
                            <span>{opt}</span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0 text-[11px] font-semibold">
                            {isSelectedOption && (
                              <span className="px-2 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-slate-200">
                                Your Answer
                              </span>
                            )}
                            {isCorrectOption && (
                              <span className="px-2 py-0.5 rounded bg-emerald-600/30 border border-emerald-500/40 text-emerald-200">
                                Correct Answer
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanation & Source Page */}
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5 text-xs">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider font-bold text-indigo-400 block mb-1">
                        Explanation
                      </span>
                      <p className="text-slate-200 leading-relaxed">{q.explanation}</p>
                    </div>

                    {q.source_page && (
                      <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-start gap-2 text-slate-400">
                          <Bookmark className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-indigo-300">Source Page {q.source_page}:</strong>{' '}
                            {q.source_excerpt ? `"${q.source_excerpt}"` : 'Referenced directly in uploaded material.'}
                          </span>
                        </div>
                        <Link
                          to={`/workspace/${activeResult.document_id}`}
                          className="text-indigo-400 hover:text-indigo-300 font-semibold whitespace-nowrap"
                        >
                          Ask Tutor →
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Footer Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-900">
            <button
              onClick={handleRetake}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              <RotateCw className="w-4 h-4" />
              <span>Retake This Quiz</span>
            </button>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Link
                to="/quizzes"
                className="flex-1 sm:flex-initial text-center px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-colors"
              >
                All Quizzes
              </Link>
              <Link
                to={`/workspace/${activeResult.document_id}`}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Return to AI Tutor</span>
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: INTERACTIVE QUIZ-TAKING SCREEN
  // =========================================================================
  const questions = quiz?.questions || [];
  const totalQ = questions.length;
  const currentQuestion = questions[currentIdx];
  const answeredCount = questions.filter(
    (q) => answers[q.id] !== undefined && answers[q.id] !== null
  ).length;
  const progressPercent = totalQ > 0 ? Math.round(((currentIdx + 1) / totalQ) * 100) : 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="h-16 border-b border-slate-900 bg-slate-950/90 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center space-x-3 truncate">
          <Link
            to="/quizzes"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors flex items-center gap-1.5 text-xs font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Exit Quiz</span>
          </Link>
          <span className="text-slate-800">/</span>
          <div className="truncate">
            <h1 className="text-xs sm:text-sm font-semibold text-white truncate">{quiz?.title}</h1>
            <p className="text-[11px] text-slate-400 truncate hidden sm:block">
              {quiz?.document_title} • <span className="capitalize">{quiz?.difficulty}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-indigo-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatTimer(elapsedSeconds)}</span>
          </div>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors shadow-sm"
          >
            Submit Quiz
          </button>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-slate-900">
        <div
          className="h-full bg-indigo-500 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <main className="flex-1 p-4 sm:p-8 max-w-3xl w-full mx-auto flex flex-col justify-between space-y-6">
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {currentQuestion ? (
          <div className="space-y-6">
            {/* Progress & Question Number Header */}
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold text-indigo-300">
                Question {currentIdx + 1} of {totalQ}
              </span>
              <span>
                Answered {answeredCount} / {totalQ}
              </span>
            </div>

            {/* Question Card */}
            <div className="p-6 sm:p-8 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-6 shadow-xl">
              <h2 className="text-base sm:text-lg font-semibold text-white leading-relaxed">
                {currentQuestion.question_text}
              </h2>

              <div className="space-y-3" role="radiogroup" aria-label={`Question ${currentIdx + 1} options`}>
                {currentQuestion.options.map((opt, optIdx) => {
                  const isSelected = answers[currentQuestion.id] === optIdx;
                  const letter = String.fromCharCode(65 + optIdx);

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectOption(currentQuestion.id, optIdx)}
                      role="radio"
                      aria-checked={isSelected}
                      className={`w-full text-left p-4 rounded-xl border transition-all flex items-start gap-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        isSelected
                          ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/70'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-900 border border-slate-800 text-slate-400'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-sm leading-relaxed flex-1">{opt}</span>
                      {isSelected && <Check className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                disabled={currentIdx === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 disabled:opacity-35 text-slate-200 text-xs font-semibold transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              {currentIdx < totalQ - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(totalQ - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors shadow-md"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Finish & Submit</span>
                </button>
              )}
            </div>

            {/* Question Palette Navigator */}
            <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 space-y-2.5">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                Question Navigator
              </p>
              <div className="flex flex-wrap gap-2">
                {questions.map((q, idx) => {
                  const isAnswered = answers[q.id] !== undefined && answers[q.id] !== null;
                  const isCurrent = idx === currentIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`w-8 h-8 rounded-lg text-xs font-semibold border transition-all ${
                        isCurrent
                          ? 'bg-indigo-600 border-indigo-400 text-white ring-2 ring-indigo-500/40'
                          : isAnswered
                          ? 'bg-indigo-950/50 border-indigo-500/40 text-indigo-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-slate-400">No questions available in this quiz.</div>
        )}
      </main>

      {/* Final Submission Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Submit Quiz for Grading?</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                You have answered <strong className="text-white">{answeredCount}</strong> of{' '}
                <strong className="text-white">{totalQ}</strong> questions.
                {answeredCount < totalQ && (
                  <span className="block mt-1.5 text-amber-300">
                    Warning: {totalQ - answeredCount} question(s) are still unanswered and will be marked incorrect.
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              >
                Review Answers
              </button>
              <button
                type="button"
                onClick={handleFinalSubmit}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Grading...</span>
                  </>
                ) : (
                  <span>Confirm Submit</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
