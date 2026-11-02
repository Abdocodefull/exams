/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { StudentPortal } from './components/StudentPortal';
import { AdminDashboard } from './components/AdminDashboard';

export default function App() {
  // Check URL query parameters synchronously on initial render
  const [initialQuizId, setInitialQuizId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('quiz') || null;
    } catch {
      return null;
    }
  });

  const [currentView, setCurrentView] = useState<'student' | 'admin'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === 'true' || params.get('openboard') === 'true' || Boolean(params.get('boardQuiz'))) return 'admin';
      return 'student';
    } catch {
      return 'student';
    }
  });

  // Keep synced with browser history & URL changes
  useEffect(() => {
    const handleUrlSync = () => {
      const params = new URLSearchParams(window.location.search);
      const quizParam = params.get('quiz');
      const adminParam = params.get('admin');
      const openboardParam = params.get('openboard');
      const boardQuizParam = params.get('boardQuiz');

      if (adminParam === 'true' || openboardParam === 'true' || Boolean(boardQuizParam)) {
        setCurrentView('admin');
        if (boardQuizParam || quizParam) {
          setInitialQuizId(boardQuizParam || quizParam);
        }
      } else {
        setCurrentView('student');
        if (quizParam) {
          setInitialQuizId(quizParam);
        }
      }
    };

    window.addEventListener('popstate', handleUrlSync);
    return () => window.removeEventListener('popstate', handleUrlSync);
  }, []);

  const handleOpenTeacherLogin = () => {
    setCurrentView('admin');
    const url = new URL(window.location.href);
    url.searchParams.set('admin', 'true');
    url.searchParams.delete('quiz');
    window.history.pushState({}, '', url.toString());
  };

  const handleBackToPortal = () => {
    setCurrentView('student');
    const url = new URL(window.location.href);
    url.searchParams.delete('admin');
    url.searchParams.delete('openboard');
    url.searchParams.delete('boardQuiz');
    window.history.pushState({}, '', url.toString());
  };

  const handleOpenQuizAsStudent = (quizId: string) => {
    setInitialQuizId(quizId);
    setCurrentView('student');
    const url = new URL(window.location.href);
    url.searchParams.delete('admin');
    url.searchParams.delete('openboard');
    url.searchParams.delete('boardQuiz');
    url.searchParams.set('quiz', quizId);
    window.history.pushState({}, '', url.toString());
  };

  return (
    <div className="w-full min-h-screen text-slate-800">
      {currentView === 'student' ? (
        <StudentPortal
          onOpenTeacherLogin={handleOpenTeacherLogin}
          initialQuizId={initialQuizId}
        />
      ) : (
        <AdminDashboard
          onBackToPortal={handleBackToPortal}
          onOpenQuizAsStudent={handleOpenQuizAsStudent}
          initialOpenBoardQuizId={initialQuizId}
        />
      )}
    </div>
  );
}
