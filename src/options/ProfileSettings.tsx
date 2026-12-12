import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { EMPTY_PROFILE } from '../shared/constants';
import { CandidateProfile, EducationEntry } from '../shared/types';
import { calculateProfileCompletion, isValidEmail, isValidUrl } from '../shared/validators';
import { getCandidateProfile, saveCandidateProfile } from '../storage/profile-storage';

interface ProfileSettingsProps {
  onProfileSaved?: (profile: CandidateProfile) => void;
}

function arrayToCsv(arr: string[]): string {
  return arr.join(', ');
}

function csvToArray(val: string): string[] {
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({ onProfileSaved }) => {
  const [profile, setProfile] = useState<CandidateProfile>(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    getCandidateProfile()
      .then(setProfile)
      .finally(() => setLoading(false));
  }, []);

  const updateField = <K extends keyof CandidateProfile>(key: K, value: CandidateProfile[K]) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setStatus(null);
  };

  const addEducation = () => {
    const entry: EducationEntry = {
      id: crypto.randomUUID(),
      degree: '',
      university: '',
      graduationYear: '',
    };
    updateField('education', [...profile.education, entry]);
  };

  const updateEducation = (id: string, field: keyof EducationEntry, value: string) => {
    updateField(
      'education',
      profile.education.map((e) => (e.id === id ? { ...e, [field]: value } : e)),
    );
  };

  const removeEducation = (id: string) => {
    updateField(
      'education',
      profile.education.filter((e) => e.id !== id),
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(profile.email)) {
      setStatus({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    for (const url of [profile.linkedinUrl, profile.githubUrl, profile.portfolioUrl]) {
      if (!isValidUrl(url)) {
        setStatus({ type: 'error', text: 'URLs must start with http:// or https://.' });
        return;
      }
    }

    setSaving(true);
    try {
      const saved = await saveCandidateProfile(profile);
      setProfile(saved);
      onProfileSaved?.(saved);
      setStatus({ type: 'success', text: 'Candidate profile saved locally.' });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-4 text-sm text-slate-500">Loading profile...</div>;
  }

  const completion = calculateProfileCompletion(profile);

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center justify-between bg-white p-3 rounded-lg border border-slate-200">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">Candidate Profile</h2>
          <p className="text-xs text-slate-500">Stored locally in chrome.storage.local ({completion}% complete)</p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </div>

      {status && (
        <div
          className={`flex items-center gap-2 rounded-md p-2.5 text-xs ${
            status.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {/* Personal Information */}
      <section className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Personal Information</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <Input label="Full Name" value={profile.fullName} onChange={(v) => updateField('fullName', v)} />
          <Input label="Email" type="email" value={profile.email} onChange={(v) => updateField('email', v)} />
          <Input label="First Name" value={profile.firstName} onChange={(v) => updateField('firstName', v)} />
          <Input label="Last Name" value={profile.lastName} onChange={(v) => updateField('lastName', v)} />
          <Input label="Phone Number" value={profile.phone} onChange={(v) => updateField('phone', v)} />
          <Input label="Current City" value={profile.currentCity} onChange={(v) => updateField('currentCity', v)} />
          <Input label="Current Country" value={profile.currentCountry} onChange={(v) => updateField('currentCountry', v)} />
          <Input label="LinkedIn URL" value={profile.linkedinUrl} onChange={(v) => updateField('linkedinUrl', v)} placeholder="https://linkedin.com/in/..." />
          <Input label="GitHub URL" value={profile.githubUrl} onChange={(v) => updateField('githubUrl', v)} placeholder="https://github.com/..." />
          <Input label="Portfolio URL" value={profile.portfolioUrl} onChange={(v) => updateField('portfolioUrl', v)} placeholder="https://..." />
        </div>
      </section>

      {/* Professional Information */}
      <section className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Professional Information</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <Input label="Current Job Title" value={profile.currentJobTitle} onChange={(v) => updateField('currentJobTitle', v)} />
          <Input label="Total Experience (yrs)" value={profile.totalExperience} onChange={(v) => updateField('totalExperience', v)} />
          <Input label="Current Company" value={profile.currentCompany} onChange={(v) => updateField('currentCompany', v)} />
          <Input label="Previous Company" value={profile.previousCompany} onChange={(v) => updateField('previousCompany', v)} />
          <Input label="Current CTC / Salary" value={profile.currentCTC} onChange={(v) => updateField('currentCTC', v)} />
          <Input label="Expected CTC / Salary" value={profile.expectedCTC} onChange={(v) => updateField('expectedCTC', v)} />
          <Input label="Notice Period" value={profile.noticePeriod} onChange={(v) => updateField('noticePeriod', v)} placeholder="e.g. 30 days / Immediate" />
          <Input label="Availability to Join" value={profile.availabilityToJoin} onChange={(v) => updateField('availabilityToJoin', v)} />
          <Input label="Preferred Employment Type" value={profile.preferredEmploymentType} onChange={(v) => updateField('preferredEmploymentType', v)} placeholder="Full-time, Contract" />
          <Input label="Preferred Work Location" value={profile.preferredWorkLocation} onChange={(v) => updateField('preferredWorkLocation', v)} />
        </div>
      </section>

      {/* Skills */}
      <section className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Skills (comma-separated)</h3>
        <div className="grid grid-cols-1 gap-2">
          <CsvSkillsInput
            label="Programming Languages"
            values={profile.programmingLanguages}
            onChange={(arr) => updateField('programmingLanguages', arr)}
            placeholder="TypeScript, Python, Java"
          />
          <CsvSkillsInput
            label="Frameworks"
            values={profile.frameworks}
            onChange={(arr) => updateField('frameworks', arr)}
            placeholder="React, Node.js, Spring Boot"
          />
          <CsvSkillsInput
            label="Databases"
            values={profile.databases}
            onChange={(arr) => updateField('databases', arr)}
            placeholder="PostgreSQL, Redis, MongoDB"
          />
          <CsvSkillsInput
            label="Cloud Technologies"
            values={profile.cloudTechnologies}
            onChange={(arr) => updateField('cloudTechnologies', arr)}
            placeholder="AWS, Docker, Kubernetes"
          />
          <CsvSkillsInput
            label="Tools & Technologies"
            values={profile.toolsAndTechnologies}
            onChange={(arr) => updateField('toolsAndTechnologies', arr)}
            placeholder="Git, CI/CD, Linux"
          />
        </div>
      </section>

      {/* Education */}
      <section className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Education</h3>
          <button
            type="button"
            onClick={addEducation}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
          >
            <Plus className="w-3.5 h-3.5" /> Add Education
          </button>
        </div>
        {profile.education.length === 0 && (
          <p className="text-xs text-slate-400">No education entries yet.</p>
        )}
        {profile.education.map((edu) => (
          <div key={edu.id} className="grid grid-cols-12 gap-2 items-end border-t border-slate-100 pt-2">
            <div className="col-span-5">
              <Input label="Degree" value={edu.degree} onChange={(v) => updateEducation(edu.id, 'degree', v)} />
            </div>
            <div className="col-span-4">
              <Input label="University" value={edu.university} onChange={(v) => updateEducation(edu.id, 'university', v)} />
            </div>
            <div className="col-span-2">
              <Input label="Year" value={edu.graduationYear} onChange={(v) => updateEducation(edu.id, 'graduationYear', v)} />
            </div>
            <div className="col-span-1 flex justify-end pb-1">
              <button
                type="button"
                onClick={() => removeEducation(edu.id)}
                className="text-slate-400 hover:text-rose-600"
                title="Remove"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Additional Information */}
      <section className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Additional Information</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <Input label="Work Authorization" value={profile.workAuthorization} onChange={(v) => updateField('workAuthorization', v)} placeholder="e.g. US Citizen / Authorized" />
          <Input label="Relocation Preference" value={profile.relocationPreference} onChange={(v) => updateField('relocationPreference', v)} placeholder="Yes / No / Open" />
          <Input label="Remote Work Preference" value={profile.remoteWorkPreference} onChange={(v) => updateField('remoteWorkPreference', v)} placeholder="Remote / Hybrid / Onsite" />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Professional Summary</label>
          <textarea
            rows={3}
            value={profile.summary}
            onChange={(e) => updateField('summary', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
            placeholder="Brief factual summary of your background..."
          />
        </div>
      </section>
    </form>
  );
};

interface InputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}

const Input: React.FC<InputProps> = ({ label, value, onChange, type = 'text', placeholder }) => (
  <div>
    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">{label}</label>
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
    />
  </div>
);

interface CsvSkillsInputProps {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}

const CsvSkillsInput: React.FC<CsvSkillsInputProps> = ({ label, values, onChange, placeholder }) => {
  const [text, setText] = useState(() => arrayToCsv(values));

  useEffect(() => {
    const parsed = csvToArray(text);
    if (parsed.join('\u0000') !== values.join('\u0000')) {
      setText(arrayToCsv(values));
    }
  }, [values]);

  const handleChange = (nextText: string) => {
    setText(nextText);
    onChange(csvToArray(nextText));
  };

  return (
    <div>
      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">{label}</label>
      <input
        type="text"
        value={text}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
      />
    </div>
  );
};
