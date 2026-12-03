import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  HelpCircle,
  Sparkles,
  FileText,
  Menu,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Award,
  Play,
  Eye,
  Trash2,
  BookOpen,
  Search,
  Sliders,
  Info,
  ArrowRight,
  RotateCw,
} from 'lucide-react';
import { Sidebar } from '../components/Sidebar';
import { useAuth } from '../hooks/useAuth';
import { apiClient } from '../services/api';

export const QuizzesPage = () => {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedDocId = searchParams.get('documentId') || '';

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Documents & Quiz History state
  const [documents, setDocuments] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [historySearch, setHistorySearch] = useState('');

  // Quiz Generator Form State
  const [selectedDocId, setSelectedDocId] = useState(preselectedDocId);
  const [numQuestions, setNumQuestions] = useState(5);
  const [difficulty, setDifficulty] = useState('medium');
  const [questionType] = useState('mcq');
  const [scope, setScope] = useState('entire_document');
  const [topic, setTopic] = useState('');
  const [candidateTopics, setCandidateTopics] = useState([]);
  const [loadingTopics, setLoadingTopics] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  // Load processed documents and quiz history
  const loadInitialData = async () => {
    if (!token) return;
    setLoadingData(true);
    try {
      const [docsData, quizzesData] = await Promise.all([
        apiClient.listDocuments(token),
        apiClient.listQuizzes(null, token),
      ]);
      setDocuments(docsData);
      setQuizzes(quizzesData);

      const readyDocs = docsData.filter((d) => d.status === 'ready');
      if (preselectedDocId && readyDocs.some((d) => d.id === preselectedDocId)) {
        setSelectedDocId(preselectedDocId);
      } else if (!selectedDocId && readyDocs.length > 0) {
        setSelectedDocId(readyDocs[0].id);
      }
    } catch (err) {
      console.warn('Error loading quizzes data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [token]);

  // Load extracted topics when selectedDocId changes and scope === 'topic'
  useEffect(() => {
    if (!selectedDocId || !token || scope !== 'topic') return;
    setLoadingTopics(true);
    apiClient
      .getDocumentTopics(selectedDocId, token)
      .then((res) => {
        setCandidateTopics(res.topics || []);
      })
      .catch(() => setCandidateTopics([]))
      .finally(() => setLoadingTopics(false));
  }, [selectedDocId, scope, token]);

  const readyDocuments = documents.filter((d) => d.status === 'ready');

  const handleGenerateQuiz = async (e) => {
    e.preventDefault();
    setGenError('');

    if (!selectedDocId) {
      setGenError('Please select a processed document before generating a quiz.');
      return;
    }
    if (scope === 'topic' && !topic.trim()) {
      setGenError('Please enter or choose a topic when Topic Focus scope is selected.');
      return;
    }

    setIsGenerating(true);
    try {
      const created = await apiClient.generateQuiz(
        {
          document_id: selectedDocId,
          num_questions: numQuestions,
          difficulty,
          question_type: questionType,
          scope,
          topic: scope === 'topic' ? topic.trim() : null,
        },
        token
      );
      navigate(`/quizzes/${created.id}`);
    } catch (err) {
      setGenError(err.message || 'Unable to generate quiz. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteQuiz = async (quizId) => {
    if (!window.confirm('Delete this quiz and its attempt history?')) return;
    try {
      await apiClient.deleteQuiz(quizId, token);
      setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
    } catch (err) {
      alert(err.message || 'Failed to delete quiz.');
    }
  };

  const difficultyBadgeClass = (diff) => {
    if (diff === 'easy') return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300';
    if (diff === 'hard') return 'bg-rose-500/10 border-rose-500/30 text-rose-300';
    return 'bg-amber-500/10 border-amber-500/30 text-amber-300';
  };

  const filteredQuizzes = quizzes.filter(
    (q) =>
      q.title.toLowerCase().includes(historySearch.toLowerCase()) ||
      q.document_title.toLowerCase().includes(historySearch.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Top Header */}
        <header className="h-16 border-b border-slate-900 bg-slate-950/80 backdrop-blur-md px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-900"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center space-x-2">
              <HelpCircle className="w-5 h-5 text-indigo-400" />
              <h1 className="text-base font-semibold text-white">Quizzes & Assessment</h1>
            </div>
          </div>

          <Link
            to="/dashboard"
            className="text-xs font-medium text-slate-400 hover:text-white transition-colors"
          >
            Back to Dashboard
          </Link>
        </header>

        <main className="p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-8">
          {/* Quiz Generation Panel */}
          <section className="rounded-2xl bg-slate-900/50 border border-slate-800/90 p-5 sm:p-7 space-y-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                  <span>Generate Custom Practice Quiz</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Create verified Multiple Choice Questions directly from your processed academic PDFs.
                </p>
              </div>
              <span className="self-start sm:self-center text-[11px] font-semibold px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                MCQ Format • Source Cited
              </span>
            </div>

            {genError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>{genError}</span>
              </div>
            )}

            {loadingData ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                <span>Loading your study materials...</span>
              </div>
            ) : readyDocuments.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-950/60 border border-slate-800 text-center space-y-3">
                <FileText className="w-8 h-8 text-slate-500 mx-auto" />
                <h3 className="text-sm font-semibold text-white">No Processed PDFs Available</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Quizzes can only be generated from documents that have finished processing (`ready` status). Upload a PDF on your dashboard first.
                </p>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleGenerateQuiz} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Document Selector */}
                  <div>
                    <label
                      htmlFor="quiz-document-select"
                      className="block text-xs font-medium text-slate-300 mb-2"
                    >
                      Source Study Material
                    </label>
                    <select
                      id="quiz-document-select"
                      value={selectedDocId}
                      onChange={(e) => {
                        setSelectedDocId(e.target.value);
                        setTopic('');
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-indigo-500"
                    >
                      {readyDocuments.map((doc) => (
                        <option key={doc.id} value={doc.id} className="bg-slate-950 text-slate-100">
                          {doc.title} ({doc.page_count} {doc.page_count === 1 ? 'page' : 'pages'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Question Type (Fixed MCQ for release 1) */}
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Question Format
                    </label>
                    <div className="px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-300 text-sm flex items-center justify-between">
                      <span>Multiple Choice Questions (MCQ)</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-indigo-300">
                        4 Options
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Number of Questions */}
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Number of Questions
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[5, 10, 15].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setNumQuestions(count)}
                          className={`py-2 rounded-xl border text-xs font-semibold transition-all ${
                            numQuestions === count
                              ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                          }`}
                        >
                          {count} Qs
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Difficulty Selector */}
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Difficulty Level
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'easy', label: 'Easy' },
                        { id: 'medium', label: 'Medium' },
                        { id: 'hard', label: 'Hard' },
                      ].map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setDifficulty(d.id)}
                          className={`py-2 rounded-xl border text-xs font-semibold transition-all ${
                            difficulty === d.id
                              ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Scope Selector */}
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Coverage Scope
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setScope('entire_document')}
                        className={`py-2 px-2 rounded-xl border text-xs font-semibold transition-all ${
                          scope === 'entire_document'
                            ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        Entire PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => setScope('topic')}
                        className={`py-2 px-2 rounded-xl border text-xs font-semibold transition-all ${
                          scope === 'topic'
                            ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        Selected Topic
                      </button>
                    </div>
                  </div>
                </div>

                {/* Topic Selector / Input when scope === 'topic' */}
                {scope === 'topic' && (
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <label htmlFor="quiz-topic-input" className="text-xs font-semibold text-indigo-300">
                        Focus Topic or Concept
                      </label>
                      {loadingTopics && (
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Detecting topics...
                        </span>
                      )}
                    </div>

                    <input
                      id="quiz-topic-input"
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="Type a chapter, theorem, or concept (e.g., Thermodynamics, Neural Networks)..."
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />

                    {candidateTopics.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] text-slate-400">Extracted from document:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {candidateTopics.map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setTopic(t)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                                topic === t
                                  ? 'bg-indigo-600/30 border-indigo-500 text-indigo-200'
                                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Quality Control Notice & Submit */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
                  <p className="text-[11px] text-slate-400 flex items-start gap-2 max-w-xl">
                    <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
                    <span>
                      Every question passes Zyllora&apos;s citation, option-uniqueness, and duplicate checks. AI-generated quizzes are study practice aids—verify key facts against cited pages.
                    </span>
                  </p>

                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-all shadow-md flex-shrink-0"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Generating & Verifying Quiz...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate {numQuestions}-Question Quiz</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Quiz History Section */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-white">Quiz & Learning History</h2>
                <p className="text-xs text-slate-400">
                  Reopen completed results, review detailed explanations, or retake quizzes.
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <div className="relative w-full sm:w-60">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Filter quiz history..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  onClick={loadInitialData}
                  className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                  title="Refresh quiz history"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {loadingData ? (
              <div className="p-10 rounded-2xl bg-slate-900/30 border border-slate-800 text-center text-xs text-slate-400">
                Loading quiz history...
              </div>
            ) : filteredQuizzes.length === 0 ? (
              <div className="p-10 rounded-2xl bg-slate-900/30 border border-slate-800/80 text-center space-y-2">
                <Award className="w-8 h-8 text-slate-500 mx-auto opacity-60" />
                <h3 className="text-sm font-semibold text-slate-300">
                  {quizzes.length === 0 ? 'No quizzes generated yet' : 'No matching quizzes found'}
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {quizzes.length === 0
                    ? 'Generate your first practice quiz above to test comprehension and track progress.'
                    : `No quizzes matched "${historySearch}".`}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredQuizzes.map((quiz) => {
                  const hasAttempts = quiz.attempt_count > 0;
                  return (
                    <div
                      key={quiz.id}
                      className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-slate-700/80 transition-all flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-white truncate" title={quiz.title}>
                              {quiz.title}
                            </h3>
                            <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-1 truncate">
                              <FileText className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                              <span className="truncate">{quiz.document_title}</span>
                            </p>
                          </div>

                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border capitalize flex-shrink-0 ${difficultyBadgeClass(
                              quiz.difficulty
                            )}`}
                          >
                            {quiz.difficulty}
                          </span>
                        </div>

                        <div className="flex items-center flex-wrap gap-2 text-[11px] text-slate-400">
                          <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">
                            {quiz.num_questions} Questions
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-500" />
                            {new Date(quiz.created_at).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                          {hasAttempts ? (
                            <span className="px-2 py-0.5 rounded bg-indigo-950/60 border border-indigo-500/30 text-indigo-300 font-semibold">
                              Score: {quiz.latest_score}/{quiz.latest_max_score} ({Math.round(quiz.latest_percentage)}%)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-500">
                              Not attempted yet
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            to={`/quizzes/${quiz.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{hasAttempts ? 'Retake Quiz' : 'Start Quiz'}</span>
                          </Link>

                          {hasAttempts && (
                            <Link
                              to={`/quizzes/${quiz.id}?view=results`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-200 text-xs font-medium transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5 text-indigo-400" />
                              <span>View Results</span>
                            </Link>
                          )}
                        </div>

                        <button
                          onClick={() => handleDeleteQuiz(quiz.id)}
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                          title="Delete quiz"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
};
