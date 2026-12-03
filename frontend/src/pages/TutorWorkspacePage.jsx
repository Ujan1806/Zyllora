import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Sparkles,
  BookOpen,
  ArrowLeft,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileText,
  Plus,
  Trash2,
  ChevronRight,
  Layers,
  HelpCircle,
  MessageSquare,
  Bookmark,
  X,
  Copy,
  Check,
  RotateCw,
  Edit2,
  Save,
  Columns,
  Maximize2,
  Sliders,
  Search,
  GraduationCap,
  Lightbulb,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { apiClient } from '../services/api';
import { PdfViewer } from '../components/PdfViewer';

// Helper component for rich text / markdown rendering
const FormattedMessage = ({ content }) => {
  if (!content) return null;

  // Split into paragraphs / code blocks
  const lines = content.split('\n');
  const elements = [];
  let inCodeBlock = false;
  let codeBuffer = [];
  let codeLang = '';

  const [copiedCodeIdx, setCopiedCodeIdx] = useState(null);

  const handleCopyCode = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedCodeIdx(idx);
    setTimeout(() => setCopiedCodeIdx(null), 2000);
  };

  const renderInlineFormatted = (text) => {
    // Process bold, inline code, italics
    const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={i}
            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-indigo-300 font-mono text-[12px]"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return (
          <em key={i} className="italic text-slate-300">
            {part.slice(1, -1)}
          </em>
        );
      }
      return part;
    });
  };

  lines.forEach((line, index) => {
    if (line.startsWith('```')) {
      if (inCodeBlock) {
        // End code block
        const codeText = codeBuffer.join('\n');
        const blockIdx = index;
        elements.push(
          <div
            key={`code-${index}`}
            className="my-3 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden text-xs font-mono"
          >
            <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900/80 border-b border-slate-800 text-[11px] text-slate-400">
              <span>{codeLang || 'code'}</span>
              <button
                onClick={() => handleCopyCode(codeText, blockIdx)}
                className="flex items-center gap-1 hover:text-white transition-colors"
              >
                {copiedCodeIdx === blockIdx ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3.5 overflow-x-auto text-slate-200 leading-relaxed">
              <code>{codeText}</code>
            </pre>
          </div>
        );
        codeBuffer = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
        codeLang = line.replace('```', '').trim();
      }
      return;
    }

    if (inCodeBlock) {
      codeBuffer.push(line);
      return;
    }

    // Headers
    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={index} className="text-sm font-bold text-white mt-3 mb-1.5 flex items-center gap-1.5">
          {renderInlineFormatted(line.replace('### ', ''))}
        </h4>
      );
      return;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={index} className="text-base font-bold text-white mt-4 mb-2 flex items-center gap-1.5">
          {renderInlineFormatted(line.replace('## ', ''))}
        </h3>
      );
      return;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={index} className="text-lg font-bold text-white mt-4 mb-2">
          {renderInlineFormatted(line.replace('# ', ''))}
        </h2>
      );
      return;
    }

    // Bullet list
    if (line.match(/^[\*\-]\s+/)) {
      elements.push(
        <li key={index} className="ml-4 list-disc text-slate-200 my-0.5 leading-relaxed">
          {renderInlineFormatted(line.replace(/^[\*\-]\s+/, ''))}
        </li>
      );
      return;
    }

    // Numbered list
    if (line.match(/^\d+\.\s+/)) {
      elements.push(
        <li key={index} className="ml-4 list-decimal text-slate-200 my-0.5 leading-relaxed">
          {renderInlineFormatted(line.replace(/^\d+\.\s+/, ''))}
        </li>
      );
      return;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      elements.push(
        <blockquote
          key={index}
          className="border-l-2 border-indigo-500 pl-3 my-2 text-slate-300 italic text-xs"
        >
          {renderInlineFormatted(line.replace('> ', ''))}
        </blockquote>
      );
      return;
    }

    // Empty lines
    if (!line.trim()) {
      elements.push(<div key={index} className="h-2" />);
      return;
    }

    // Normal paragraph
    elements.push(
      <p key={index} className="my-1 text-slate-200 leading-relaxed">
        {renderInlineFormatted(line)}
      </p>
    );
  });

  return <div className="space-y-0.5 text-xs sm:text-sm font-sans">{elements}</div>;
};

export const TutorWorkspacePage = () => {
  const { documentId, sessionId: routeSessionId } = useParams();
  const navigate = useNavigate();
  const { user, token, profile } = useAuth();

  // Document state
  const [document, setDocument] = useState(null);
  const [loadingDoc, setLoadingDoc] = useState(true);

  // Sessions state
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(routeSessionId || null);
  const [searchSessionQuery, setSearchSessionQuery] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');

  // Chat conversation state
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState(null);

  // Mode state: default to profile's preferred_mode or explanation_level or "detailed"
  const defaultMode = profile?.preferred_mode || (profile?.explanation_level === 'beginner' ? 'beginner' : 'detailed');
  const [selectedMode, setSelectedMode] = useState(defaultMode);

  // Workspace Split / View Layout: 'split' (both), 'chat' (chat only), 'doc' (doc only)
  const [layoutMode, setLayoutMode] = useState('split');
  // Mobile tab: 'chat' or 'doc'
  const [mobileTab, setMobileTab] = useState('chat');

  // PDF Viewer Target Navigation state
  const [pdfTargetPage, setPdfTargetPage] = useState(1);
  const [pdfHighlightExcerpt, setPdfHighlightExcerpt] = useState('');

  // Mobile drawer states
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const messagesEndRef = useRef(null);

  // 1. Load Document details
  useEffect(() => {
    if (!documentId || !token) return;
    setLoadingDoc(true);
    apiClient
      .getDocument(documentId, token)
      .then((doc) => {
        setDocument(doc);
      })
      .catch((err) => {
        setErrorMsg(err.message || 'Failed to load document');
      })
      .finally(() => setLoadingDoc(false));
  }, [documentId, token]);

  // 2. Load or create Study Sessions for this document
  useEffect(() => {
    if (!documentId || !token) return;

    apiClient
      .listTutorSessions(documentId, token)
      .then(async (sessList) => {
        setSessions(sessList);
        if (sessList.length > 0) {
          const matched = routeSessionId ? sessList.find((s) => s.id === routeSessionId) : null;
          const target = matched ? matched : sessList[0];
          setActiveSessionId(target.id);
          setEditedTitle(target.title);
          if (target.mode) setSelectedMode(target.mode);
        } else {
          // Auto-create initial session
          const newSess = await apiClient.createTutorSession(
            documentId,
            'Initial Study Session',
            selectedMode,
            token
          );
          setSessions([newSess]);
          setActiveSessionId(newSess.id);
          setEditedTitle(newSess.title);
        }
      })
      .catch((err) => {
        console.error('Session loading error:', err);
      });
  }, [documentId, token]);

  // 3. Load message history when activeSessionId changes
  useEffect(() => {
    if (!activeSessionId || !token) return;
    setLoadingMessages(true);
    apiClient
      .getTutorSession(activeSessionId, token)
      .then((detail) => {
        setMessages(detail.messages || []);
        if (detail.session?.title) {
          setEditedTitle(detail.session.title);
        }
        if (detail.session?.mode) {
          setSelectedMode(detail.session.mode);
        }
      })
      .catch((err) => {
        console.error('Failed to load session messages:', err);
      })
      .finally(() => setLoadingMessages(false));
  }, [activeSessionId, token]);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  // Handler: Create new session
  const handleCreateNewSession = async () => {
    if (!token || !documentId) return;
    try {
      const newSess = await apiClient.createTutorSession(
        documentId,
        `Session ${sessions.length + 1}`,
        selectedMode,
        token
      );
      setSessions([newSess, ...sessions]);
      setActiveSessionId(newSess.id);
      setEditedTitle(newSess.title);
      setMessages([]);
      setLeftDrawerOpen(false);
    } catch (err) {
      alert(err.message || 'Failed to create session');
    }
  };

  // Handler: Rename active session
  const handleSaveTitle = async () => {
    if (!editedTitle.trim() || !activeSessionId || !token) return;
    try {
      const updated = await apiClient.renameTutorSession(
        activeSessionId,
        editedTitle.trim(),
        selectedMode,
        token
      );
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSessionId ? { ...s, title: updated.title } : s))
      );
      setIsEditingTitle(false);
    } catch (err) {
      alert(err.message || 'Failed to rename session');
    }
  };

  // Handler: Mode Change (updates state and persists to session)
  const handleModeChange = async (newMode) => {
    setSelectedMode(newMode);
    if (activeSessionId && token) {
      try {
        await apiClient.renameTutorSession(activeSessionId, null, newMode, token);
        setSessions((prev) =>
          prev.map((s) => (s.id === activeSessionId ? { ...s, mode: newMode } : s))
        );
      } catch (e) {
        console.warn('Could not sync mode change:', e);
      }
    }
  };

  // Handler: Clear Conversation
  const handleClearConversation = async () => {
    if (!activeSessionId || !token) return;
    try {
      await apiClient.clearTutorSession(activeSessionId, token);
      setMessages([]);
      setConfirmClearOpen(false);
    } catch (err) {
      alert(err.message || 'Failed to clear conversation');
    }
  };

  // Handler: Delete session
  const handleDeleteSession = async (e, sessId) => {
    e.stopPropagation();
    if (!window.confirm('Delete this study session and all associated message history?')) return;
    try {
      await apiClient.deleteTutorSession(sessId, token);
      const remaining = sessions.filter((s) => s.id !== sessId);
      setSessions(remaining);
      if (activeSessionId === sessId) {
        if (remaining.length > 0) {
          setActiveSessionId(remaining[0].id);
          setEditedTitle(remaining[0].title);
        } else {
          handleCreateNewSession();
        }
      }
    } catch (err) {
      alert(err.message || 'Failed to delete session');
    }
  };

  // Handler: Citation clicked -> navigate PDF directly to cited page
  const handleJumpToCitation = (citation) => {
    setPdfTargetPage(citation.page_number);
    setPdfHighlightExcerpt(citation.excerpt || '');
    // If in chat-only mode on desktop, switch to split view so user sees the page
    if (layoutMode === 'chat') {
      setLayoutMode('split');
    }
    // If on mobile, switch to the doc tab
    setMobileTab('doc');
  };

  // Handler: Copy Answer
  const handleCopyAnswer = (text, msgId) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  // Handler: Regenerate / Resend Message
  const handleRegenerate = async () => {
    if (isSending || messages.length === 0) return;
    // Find last user question
    const userMsgs = messages.filter((m) => m.role === 'user');
    if (userMsgs.length === 0) return;
    const lastQuestion = userMsgs[userMsgs.length - 1].content;
    handleSendMessage(lastQuestion);
  };

  // Handler: Send Message
  const handleSendMessage = async (customPrompt = null) => {
    const question = (customPrompt || inputText).trim();
    if (!question || isSending || !activeSessionId || !token) return;

    setInputText('');
    setErrorMsg('');

    // Append optimistic user message
    const tempUserMsg = {
      id: `temp-${Date.now()}`,
      session_id: activeSessionId,
      role: 'user',
      content: question,
      metadata: { mode: selectedMode },
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setIsSending(true);

    try {
      const tutorResp = await apiClient.sendTutorChat(
        documentId,
        activeSessionId,
        question,
        selectedMode,
        token
      );

      const assistantMsg = {
        id: `assist-${Date.now()}`,
        session_id: activeSessionId,
        role: 'assistant',
        content: tutorResp.answer,
        metadata: {
          key_points: tutorResp.key_points,
          example: tutorResp.example,
          citations: tutorResp.citations,
          grounded: tutorResp.grounded,
          practice_questions: tutorResp.practice_questions,
          guiding_questions: tutorResp.guiding_questions,
          mode: selectedMode,
        },
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to receive tutor response. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  // All 6 pedagogical tutor modes with rich descriptions
  const modes = [
    { id: 'beginner', label: 'Beginner', desc: 'Simple language, friendly analogies & definitions' },
    { id: 'detailed', label: 'Detailed', desc: 'Thorough academic depth, theory & nuances' },
    { id: 'step_by_step', label: 'Step-by-Step', desc: 'Numbered logical derivation & reasoning bridges' },
    { id: 'example_based', label: 'Example-Based', desc: 'Practical worked examples & scenarios' },
    { id: 'socratic', label: 'Socratic', desc: 'Guiding inquiry, scaffolds & progressive hints' },
    { id: 'exam_prep', label: 'Exam Prep', desc: 'High-yield definitions, model answers & practice' },
  ];

  const quickPrompts = [
    'Explain the core concept simply',
    'Give a real-world concrete example',
    'Break this problem down step-by-step',
    'What are the key exam scoring points?',
  ];

  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(searchSessionQuery.toLowerCase())
  );

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden font-sans">
      {/* Top Navigation Bar */}
      <header className="h-14 border-b border-slate-900 bg-slate-950/95 px-3 sm:px-6 flex items-center justify-between flex-shrink-0 z-30">
        <div className="flex items-center space-x-3 truncate">
          <Link
            to="/dashboard"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors flex items-center gap-1.5 text-xs font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
          <span className="text-slate-800">/</span>

          {/* Document & Active Session Title */}
          <div className="flex items-center space-x-2 truncate">
            <div className="w-6 h-6 rounded bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 flex-shrink-0">
              <FileText className="w-3.5 h-3.5" />
            </div>

            {isEditingTitle ? (
              <div className="flex items-center space-x-1">
                <input
                  type="text"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveTitle();
                    if (e.key === 'Escape') setIsEditingTitle(false);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-900 border border-indigo-500 text-white text-xs font-semibold focus:outline-none"
                  autoFocus
                />
                <button
                  onClick={handleSaveTitle}
                  className="p-1 text-emerald-400 hover:text-emerald-300"
                  title="Save title"
                >
                  <Save className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setIsEditingTitle(false)}
                  className="p-1 text-slate-400 hover:text-slate-200"
                  title="Cancel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-1.5 truncate">
                <h2 className="text-xs sm:text-sm font-semibold text-white truncate max-w-[140px] sm:max-w-xs">
                  {editedTitle || activeSession?.title || document?.title || 'Study Workspace'}
                </h2>
                <button
                  onClick={() => setIsEditingTitle(true)}
                  className="p-1 text-slate-500 hover:text-slate-300 rounded transition-colors"
                  title="Rename session"
                >
                  <Edit2 className="w-3 h-3" />
                </button>
              </div>
            )}

            {document?.page_count && (
              <span className="hidden md:inline-block text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                {document.page_count} pages
              </span>
            )}
          </div>
        </div>

        {/* Center / Right Controls */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          {/* Desktop Layout Split Toggle */}
          <div className="hidden lg:flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5 text-xs">
            <button
              onClick={() => setLayoutMode('split')}
              className={`px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-all ${
                layoutMode === 'split'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Split View: PDF + Tutor side by side"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>
            <button
              onClick={() => setLayoutMode('chat')}
              className={`px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-all ${
                layoutMode === 'chat'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Chat Only: Focus on discussion"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chat</span>
            </button>
            <button
              onClick={() => setLayoutMode('doc')}
              className={`px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-all ${
                layoutMode === 'doc'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Document Only: Focus on reading"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
          </div>

          {/* Mobile Tab Switcher */}
          <div className="flex lg:hidden items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5 text-xs">
            <button
              onClick={() => setMobileTab('chat')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                mobileTab === 'chat'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Chat
            </button>
            <button
              onClick={() => setMobileTab('doc')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                mobileTab === 'doc'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              PDF
            </button>
          </div>

          {/* Mode Selector Dropdown / Pills */}
          <div className="relative">
            <select
              value={selectedMode}
              onChange={(e) => handleModeChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-indigo-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
              title="Choose how Zyllora explains concepts"
            >
              {modes.map((m) => (
                <option key={m.id} value={m.id} className="bg-slate-950 text-slate-200">
                  {m.label} Mode
                </option>
              ))}
            </select>
          </div>

          {/* Sessions Drawer Toggle */}
          <button
            onClick={() => setLeftDrawerOpen(!leftDrawerOpen)}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white text-xs flex items-center gap-1"
            title="Study Sessions"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="hidden sm:inline">Sessions</span>
          </button>

          {/* Generate Quiz Shortcut */}
          <Link
            to={`/quizzes?documentId=${documentId}`}
            className="px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center gap-1 transition-colors"
            title="Generate an MCQ quiz from this document"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quiz Me</span>
          </Link>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex-1 flex min-h-0 relative">
        {/* ================================================================= */}
        {/* SESSIONS DRAWER / SIDEBAR */}
        {/* ================================================================= */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-72 sm:w-80 bg-slate-950 border-r border-slate-900 flex flex-col transition-transform duration-200 ease-in-out lg:static ${
            leftDrawerOpen ? 'translate-x-0' : '-translate-x-full lg:-translate-x-full lg:hidden'
          }`}
        >
          <div className="p-4 border-b border-slate-900 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-indigo-400" />
              <span>Study Sessions</span>
            </span>
            <div className="flex items-center space-x-1">
              <button
                onClick={handleCreateNewSession}
                className="p-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-medium flex items-center gap-1 transition-colors"
                title="New Session"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
              <button
                onClick={() => setLeftDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search sessions input */}
          <div className="p-3 border-b border-slate-900">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                value={searchSessionQuery}
                onChange={(e) => setSearchSessionQuery(e.target.value)}
                placeholder="Search sessions..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Session List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {filteredSessions.map((sess) => {
              const isActive = sess.id === activeSessionId;
              return (
                <div
                  key={sess.id}
                  onClick={() => {
                    setActiveSessionId(sess.id);
                    setEditedTitle(sess.title);
                    if (sess.mode) setSelectedMode(sess.mode);
                    setLeftDrawerOpen(false);
                  }}
                  className={`group p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                    isActive
                      ? 'bg-indigo-950/40 border-indigo-500/50 text-white shadow-sm'
                      : 'bg-slate-900/40 border-slate-800/70 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <div className="truncate pr-2">
                    <p className="font-semibold truncate">{sess.title}</p>
                    <p className="text-[10px] text-slate-500 capitalize mt-0.5">
                      {sess.mode} mode • {sess.message_count || 0} messages
                    </p>
                  </div>
                  <button
                    onClick={(e) => handleDeleteSession(e, sess.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 rounded transition-opacity"
                    title="Delete session"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="p-3 border-t border-slate-900 text-[11px] text-slate-500 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Layers className="w-3 h-3 text-indigo-400" />
              RAG Retrieval Engine
            </span>
            <span className="text-emerald-400 font-medium">Active</span>
          </div>
        </aside>

        {/* Mobile Backdrop for left drawer */}
        {leftDrawerOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
            onClick={() => setLeftDrawerOpen(false)}
          />
        )}

        {/* ================================================================= */}
        {/* WORKSPACE WORK AREA (PDF VIEWER + CHAT INTERACTION) */}
        {/* ================================================================= */}
        <div className="flex-1 flex min-w-0 h-full overflow-hidden">
          {/* PDF VIEWER COLUMN (Visible in split mode or doc mode on desktop, or when mobileTab === 'doc') */}
          <div
            className={`h-full p-2 sm:p-3 transition-all duration-200 ${
              layoutMode === 'split'
                ? 'w-full lg:w-1/2 flex-shrink-0'
                : layoutMode === 'doc'
                ? 'w-full'
                : 'hidden'
            } ${mobileTab === 'doc' ? 'block w-full' : 'hidden lg:block'}`}
          >
            <PdfViewer
              documentId={documentId}
              documentTitle={document?.title || 'Academic Document'}
              totalPages={document?.page_count || 1}
              targetPage={pdfTargetPage}
              highlightExcerpt={pdfHighlightExcerpt}
              token={token}
              onPageChange={(page) => setPdfTargetPage(page)}
            />
          </div>

          {/* AI TUTOR CHAT COLUMN (Visible in split mode or chat mode on desktop, or when mobileTab === 'chat') */}
          <main
            className={`h-full flex flex-col min-w-0 bg-slate-950 transition-all duration-200 border-l border-slate-900/50 ${
              layoutMode === 'split'
                ? 'w-full lg:w-1/2'
                : layoutMode === 'chat'
                ? 'w-full'
                : 'hidden'
            } ${mobileTab === 'chat' ? 'flex w-full' : 'hidden lg:flex'}`}
          >
            {/* Chat Header Actions Strip */}
            <div className="h-10 border-b border-slate-900/80 bg-slate-950/60 px-4 flex items-center justify-between flex-shrink-0 text-xs">
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-slate-400 text-[11px] font-medium">
                  Tutor Mode: <span className="text-indigo-400 capitalize">{selectedMode}</span>
                </span>
              </div>

              <div className="flex items-center space-x-2">
                {messages.length > 0 && (
                  <>
                    <button
                      onClick={handleRegenerate}
                      disabled={isSending}
                      className="p-1 text-slate-400 hover:text-indigo-300 disabled:opacity-40 transition-colors flex items-center gap-1 text-[11px]"
                      title="Regenerate last tutor answer"
                    >
                      <RotateCw className="w-3 h-3" />
                      <span className="hidden sm:inline">Regenerate</span>
                    </button>
                    <span className="text-slate-800">|</span>
                    <button
                      onClick={() => setConfirmClearOpen(true)}
                      className="p-1 text-slate-400 hover:text-rose-400 transition-colors flex items-center gap-1 text-[11px]"
                      title="Clear session messages"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span className="hidden sm:inline">Clear Chat</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Messages Stream */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {loadingMessages ? (
                <div className="h-full flex flex-col items-center justify-center space-y-2 text-slate-400 text-xs">
                  <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                  <p>Loading session conversation...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 max-w-md mx-auto space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shadow-inner">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">Ask your personal AI Tutor</h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      Interact with your uploaded PDF in <span className="text-indigo-300 font-semibold">{selectedMode}</span> mode.
                      Zyllora analyzes source passages, provides pedagogical reasoning, and references genuine page numbers.
                    </p>
                  </div>

                  {/* Mode Description Card */}
                  <div className="w-full p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 text-left text-xs space-y-1">
                    <div className="flex items-center gap-1.5 text-indigo-400 font-semibold text-[11px]">
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>{modes.find((m) => m.id === selectedMode)?.label} Mode Active</span>
                    </div>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      {modes.find((m) => m.id === selectedMode)?.desc}
                    </p>
                  </div>

                  {/* Quick Suggested Prompts */}
                  <div className="w-full space-y-2 pt-2">
                    <p className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                      Suggested Questions
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {quickPrompts.map((qp) => (
                        <button
                          key={qp}
                          onClick={() => handleSendMessage(qp)}
                          className="p-2.5 text-xs text-left text-slate-300 bg-slate-900/60 border border-slate-800 rounded-xl hover:border-indigo-500/40 hover:bg-slate-900 transition-colors flex items-center justify-between"
                        >
                          <span>{qp}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const meta = msg.metadata || {};
                  const timestamp = msg.created_at
                    ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '';

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'} w-full group`}
                    >
                      <div
                        className={`max-w-2xl w-full rounded-2xl p-4 sm:p-5 text-sm transition-all ${
                          isUser
                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/15 ml-6'
                            : 'bg-slate-900/80 border border-slate-800/90 text-slate-100 shadow-md mr-6'
                        }`}
                      >
                        {/* Header: Identity, Mode Badge, Timestamp & Action Buttons */}
                        <div className="flex items-center justify-between mb-2 text-xs border-b border-slate-800/60 pb-2">
                          <div className="flex items-center space-x-2">
                            <span className="font-semibold flex items-center gap-1.5">
                              {isUser ? (
                                'You'
                              ) : (
                                <>
                                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                                  <span className="text-indigo-300 font-medium">Zyllora Tutor</span>
                                </>
                              )}
                            </span>

                            {meta.mode && (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-950/60 border border-slate-800 text-slate-400 capitalize">
                                {meta.mode}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center space-x-2">
                            {timestamp && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {timestamp}
                              </span>
                            )}

                            {!isUser && (
                              <button
                                onClick={() => handleCopyAnswer(msg.content, msg.id)}
                                className="p-1 rounded text-slate-400 hover:text-white transition-colors"
                                title="Copy answer"
                              >
                                {copiedMsgId === msg.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Grounding Status Pill */}
                        {!isUser && meta.grounded !== undefined && (
                          <div className="mb-2">
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-medium inline-flex items-center gap-1 ${
                                meta.grounded
                                  ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
                                  : 'bg-amber-500/10 border border-amber-500/30 text-amber-300'
                              }`}
                            >
                              {meta.grounded ? '✓ Grounded in Course Material' : 'General Academic Context'}
                            </span>
                          </div>
                        )}

                        {/* Main Answer Text with Rich Markdown Formatting */}
                        <FormattedMessage content={msg.content} />

                        {/* Socratic Guiding Questions */}
                        {meta.guiding_questions && meta.guiding_questions.length > 0 && (
                          <div className="mt-4 p-3.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 space-y-2">
                            <div className="flex items-center gap-1.5 text-indigo-300 font-semibold text-xs">
                              <Lightbulb className="w-3.5 h-3.5 text-indigo-400" />
                              <span>Socratic Reflection Prompts</span>
                            </div>
                            <ul className="space-y-1.5 text-xs text-indigo-200">
                              {meta.guiding_questions.map((gq, gidx) => (
                                <li key={gidx} className="flex items-start gap-2">
                                  <span className="text-indigo-400 font-bold">•</span>
                                  <span>{gq}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Exam Prep Practice Questions */}
                        {meta.practice_questions && meta.practice_questions.length > 0 && (
                          <div className="mt-4 p-3.5 rounded-xl bg-purple-950/40 border border-purple-500/30 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5 text-purple-300 font-semibold text-xs">
                                <GraduationCap className="w-3.5 h-3.5 text-purple-400" />
                                <span>Exam Review Practice Questions</span>
                              </div>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-purple-900/60 border border-purple-500/30 text-purple-300">
                                Self-Test
                              </span>
                            </div>
                            <ol className="space-y-1.5 text-xs text-purple-200 list-decimal list-inside">
                              {meta.practice_questions.map((pq, pidx) => (
                                <li key={pidx} className="leading-relaxed">
                                  {pq}
                                </li>
                              ))}
                            </ol>
                            <p className="text-[10px] text-purple-300/80 italic pt-1 border-t border-purple-900/60">
                              * Practice questions are illustrative review aids derived from your document and do not predict official university exam questions.
                            </p>
                          </div>
                        )}

                        {/* Key Points Callout */}
                        {meta.key_points && meta.key_points.length > 0 && (
                          <div className="mt-4 pt-3 border-t border-slate-800 space-y-1.5">
                            <p className="text-[11px] uppercase tracking-wider font-semibold text-indigo-400">
                              Key Takeaways
                            </p>
                            <ul className="list-disc list-inside space-y-1 text-xs text-slate-300">
                              {meta.key_points.map((pt, idx) => (
                                <li key={idx} className="leading-relaxed">
                                  {pt}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Worked Example Callout */}
                        {meta.example && (
                          <div className="mt-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs space-y-1">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                              Worked Example / Analogy
                            </span>
                            <p className="text-slate-300 leading-relaxed">{meta.example}</p>
                          </div>
                        )}

                        {/* Verified Page Citations (Clickable -> navigates PDF directly) */}
                        {meta.citations && meta.citations.length > 0 && (
                          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] text-slate-400 font-medium">Source Citations:</span>
                            {meta.citations.map((cite, i) => (
                              <button
                                key={i}
                                onClick={() => handleJumpToCitation(cite)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-950/60 border border-indigo-500/40 hover:border-indigo-400 hover:bg-indigo-900/60 text-indigo-300 text-xs font-semibold transition-all shadow-sm"
                                title={`Open Page ${cite.page_number} in document viewer`}
                              >
                                <Bookmark className="w-3 h-3 text-indigo-400" />
                                <span>Page {cite.page_number}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Live Formulating Indicator */}
              {isSending && (
                <div className="flex justify-start w-full">
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex items-center space-x-3 text-xs text-indigo-300 shadow-md">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-400 flex-shrink-0" />
                    <span>Searching relevant document chunks & formulating {selectedMode} explanation...</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Chat Input Form */}
            <div className="p-3 sm:p-4 border-t border-slate-900 bg-slate-950/90 backdrop-blur-md">
              {errorMsg && (
                <div className="mb-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSendMessage()}
                      className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-medium text-[11px]"
                    >
                      Retry
                    </button>
                    <button onClick={() => setErrorMsg('')} className="text-rose-400 hover:text-white">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-end gap-2 max-w-4xl mx-auto"
              >
                <div className="flex-1 relative">
                  <textarea
                    rows={2}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder={`Ask a question about ${document?.title || 'this PDF'} in ${selectedMode} mode...`}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white placeholder-slate-500 text-xs sm:text-sm focus:outline-none focus:border-indigo-500 resize-none transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!inputText.trim() || isSending}
                  className="h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-md"
                >
                  {isSending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Send</span>
                      <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </main>
        </div>
      </div>

      {/* Confirmation Modal: Clear Conversation */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Clear Study Conversation?</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                This will permanently delete all messages in this study session. The session title and document link will be preserved.
              </p>
            </div>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setConfirmClearOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleClearConversation}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors"
              >
                Clear History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
