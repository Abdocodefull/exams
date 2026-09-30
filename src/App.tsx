/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { StudentPortal } from './components/StudentPortal';
import { AdminDashboard } from './components/AdminDashboard';

export default function App() {
  const [currentView, setCurrentView] = useState<'student' | 'admin'>('student');
  const [initialQuizId, setInitialQuizId] = useState<string | null>(null);

  // Check URL query parameters on initial load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const quizParam = params.get('quiz');
    const adminParam = params.get('admin');

    if (adminParam === 'true') {
      setCurrentView('admin');
    } else if (quizParam) {
      setInitialQuizId(quizParam);
      setCurrentView('student');
    }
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
    window.history.pushState({}, '', url.toString());
  };

  const handleOpenQuizAsStudent = (quizId: string) => {
    setInitialQuizId(quizId);
    setCurrentView('student');
    const url = new URL(window.location.href);
    url.searchParams.delete('admin');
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
        />
      )}
    </div>
  );
}
