import React, { useState } from 'react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { DashboardModule } from './modules/DashboardModule';
import { LoginModule } from './modules/LoginModule';
import { MockTestModule } from './modules/MockTestModule';
import { PracticeModule } from './modules/PracticeModule';
import { PyqTrackerModule } from './modules/PyqTrackerModule';
import { SettingsModule } from './modules/SettingsModule';
import { SharedLibraryModule } from './modules/SharedLibraryModule';
import { SyllabusModule } from './modules/SyllabusModule';
import { TimerModule } from './modules/TimerModule';
import { TogetherModule } from './modules/TogetherModule';
import { SubjectKey } from './types';

const WorkspaceRouter: React.FC = () => {
  const { currentStudentId, activeNav, setActiveNav } = useApp();
  const [syllabusInitialSubject, setSyllabusInitialSubject] = useState<SubjectKey | 'All'>('All');

  if (!currentStudentId) {
    return <LoginModule />;
  }

  return (
    <AppShell>
      {activeNav === 'dashboard' && (
        <DashboardModule
          onSelectSubjectInSyllabus={(sub) => {
            setSyllabusInitialSubject(sub);
            setActiveNav('syllabus');
          }}
        />
      )}
      {activeNav === 'timer' && <TimerModule />}
      {activeNav === 'syllabus' && <SyllabusModule key={syllabusInitialSubject} initialSubject={syllabusInitialSubject} />}
      {activeNav === 'pyq' && <PyqTrackerModule />}
      {activeNav === 'practice' && <PracticeModule />}
      {activeNav === 'mock' && <MockTestModule />}
      {activeNav === 'library' && <SharedLibraryModule />}
      {activeNav === 'together' && <TogetherModule />}
      {activeNav === 'settings' && <SettingsModule />}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
