import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  HelpCircle,
  Settings,
  LogOut,
  Sparkles,
  BarChart3,
  User,
  X,
  MessageSquarePlus,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { apiClient } from '../services/api';
import { BetaFeedbackModal } from './BetaFeedbackModal';

export const Sidebar = ({ isOpen, onClose }) => {
  const { user, token, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [usage, setUsage] = useState(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  useEffect(() => {
    if (!token) return;
    apiClient.getMyUsage(token).then((data) => {
      if (data) setUsage(data);
    });
  }, [token]);

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Study Sessions', path: '/dashboard#sessions', icon: BookOpen },
    { label: 'Quizzes & Practice', path: '/quizzes', icon: HelpCircle },
    { label: 'Settings', path: '/settings', icon: Settings },
  ];

  const docUsed = usage?.documents?.used ?? 0;
  const docLimit = usage?.documents?.limit ?? 5;
  const msgUsed = usage?.messages?.used ?? 0;
  const msgLimit = usage?.messages?.limit ?? 50;
  const quizUsed = usage?.quizzes?.used ?? 0;
  const quizLimit = usage?.quizzes?.limit ?? 10;

  const pct = (u, l) => Math.min(100, Math.round(((u || 0) / Math.max(1, l || 1)) * 100));

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-950 border-r border-slate-900 flex flex-col transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-slate-900">
          <NavLink to="/dashboard" className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold text-white tracking-tight">Zyllora</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-semibold uppercase">
                Beta
              </span>
            </div>
          </NavLink>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-900"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.label}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                  }`
                }
              >
                <div className="flex items-center space-x-3">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:text-indigo-300 hover:bg-slate-900/60 transition-all duration-150"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>Feedback & Bugs</span>
          </button>
        </nav>

        {/* Live Usage Quota Indicator */}
        <div className="mx-4 mb-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
          <div className="flex items-center justify-between text-xs font-medium text-slate-300 mb-2.5">
            <span className="flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-indigo-400" />
              Beta Quotas
            </span>
            <span className="text-indigo-400 font-semibold">Free Plan</span>
          </div>
          <div className="space-y-2.5 text-xs">
            <div>
              <div className="flex justify-between text-slate-400 text-[11px] mb-1">
                <span>PDF Documents</span>
                <span>{docUsed} / {docLimit}</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all"
                  style={{ width: `${pct(docUsed, docLimit)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-slate-400 text-[11px] mb-1">
                <span>Tutor Queries</span>
                <span>{msgUsed} / {msgLimit}</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all"
                  style={{ width: `${pct(msgUsed, msgLimit)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-slate-400 text-[11px] mb-1">
                <span>Quizzes Generated</span>
                <span>{quizUsed} / {quizLimit}</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all"
                  style={{ width: `${pct(quizUsed, quizLimit)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* User Profile & Sign Out Footer */}
        <div className="p-4 border-t border-slate-900 flex items-center justify-between">
          <div className="flex items-center space-x-3 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-indigo-950 border border-indigo-700/50 flex items-center justify-center flex-shrink-0 text-indigo-300">
              <User className="w-4 h-4" />
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-white truncate">
                {profile?.full_name || user?.user_metadata?.full_name || 'Student'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {user?.email || 'student@university.edu'}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <BetaFeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </>
  );
};
