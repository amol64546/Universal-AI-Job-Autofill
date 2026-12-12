import React, { useState } from 'react';
import { User, FileText, Sparkles, DatabaseBackup, BookMarked } from 'lucide-react';
import { ProfileSettings } from './ProfileSettings';
import { ResumeSettings } from './ResumeSettings';
import { AISettings } from './AISettings';
import { BackupSettings } from './BackupSettings';
import { QAMemorySettings } from './QAMemorySettings';

type Tab = 'profile' | 'resume' | 'ai' | 'qa' | 'backup';

export const OptionsApp: React.FC = () => {
  const [tab, setTab] = useState<Tab>('profile');

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Universal AI Job Autofill — Settings</h1>
            <p className="text-xs text-slate-500">Manage your local candidate profile, resumes, and Google Gemini API configuration.</p>
          </div>
          <nav className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                tab === 'profile' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <User className="w-3.5 h-3.5" /> Profile
            </button>
            <button
              type="button"
              onClick={() => setTab('resume')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                tab === 'resume' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Resumes
            </button>
            <button
              type="button"
              onClick={() => setTab('ai')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                tab === 'ai' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> AI Settings
            </button>
            <button
              type="button"
              onClick={() => setTab('qa')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                tab === 'qa' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5" /> Saved Q&amp;As
            </button>
            <button
              type="button"
              onClick={() => setTab('backup')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                tab === 'backup' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <DatabaseBackup className="w-3.5 h-3.5" /> Backup
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6">
        {tab === 'profile' && <ProfileSettings />}
        {tab === 'resume' && <ResumeSettings />}
        {tab === 'ai' && <AISettings />}
        {tab === 'qa' && <QAMemorySettings />}
        {tab === 'backup' && <BackupSettings />}
      </main>
    </div>
  );
};
