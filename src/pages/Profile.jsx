import { useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Upload, FileText, Trash2, Save, X, Plus, Check, Sparkles, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../components/layout/AppLayout.jsx';
import { JOB_ROLES, CAREER_INTERESTS } from '../data/constants.js';

export default function Profile() {
  const { user, updateProfile, uploadCv } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const onboarding = params.get('onboarding') === '1';
  const fileRef = useRef();
  const [form, setForm] = useState({
    name: user.name, headline: user.headline || '', university: user.university || '', bio: user.bio || '',
    targetRole: user.targetRole || 'software-engineer', interests: user.interests || [], skills: user.skills || [], cv: user.cv,
  });
  const [skillInput, setSkillInput] = useState('');
  const [drag, setDrag] = useState(false);
  const [saved, setSaved] = useState(false);
  const [cvMsg, setCvMsg] = useState('');
  const [saveError, setSaveError] = useState('');

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleInterest = (i) =>
    setForm((f) => ({ ...f, interests: f.interests.includes(i) ? f.interests.filter((x) => x !== i) : [...f.interests, i] }));
  const addSkill = (s) => {
    const v = s.trim();
    if (v && !form.skills.includes(v)) setForm((f) => ({ ...f, skills: [...f.skills, v] }));
    setSkillInput('');
  };

  const handleFile = async (file) => {
    if (!file) return;
    const ok = /\.(pdf|docx?|txt)$/i.test(file.name);
    if (!ok) return setCvMsg('Please upload a PDF, DOC, DOCX or TXT file.');
    if (file.size > 5 * 1024 * 1024) return setCvMsg('File must be smaller than 5 MB.');
    setCvMsg('Uploading and reading your CV…');
    try {
      // The server extracts the text (PDF/DOCX/TXT) and detects skills; the text stays server-side.
      const { cv, detectedSkills } = await uploadCv(file);
      const added = detectedSkills.filter((s) => !form.skills.includes(s));
      setForm((f) => ({ ...f, cv, skills: [...new Set([...f.skills, ...detectedSkills])] }));
      setCvMsg(!cv.parsed
        ? 'CV uploaded, but its text could not be read (try PDF or DOCX). Add your key skills below.'
        : added.length
          ? `Detected ${detectedSkills.length} skills from your CV (${added.length} new). Save to keep them.`
          : 'CV uploaded. Add your key skills below so the AI can personalise questions.');
    } catch (err) {
      setCvMsg(err.message);
    }
  };

  const save = async () => {
    setSaveError('');
    try {
      await updateProfile(form);
    } catch (err) {
      return setSaveError(err.message);
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    if (onboarding) navigate('/dashboard');
  };

  return (
    <div className="page fade-in">
      <div className="page-header">
        <div>
          <h1>{onboarding ? `Welcome, ${user.name.split(' ')[0]}! 👋` : 'My Profile'}</h1>
          <p>{onboarding ? 'Tell us a bit about yourself so the AI interviewer can tailor your questions.' : 'Manage your personal details, CV and career interests.'}</p>
        </div>
        <button className="btn btn-primary" onClick={save}>
          {saved ? <><Check size={16} /> Saved</> : <><Save size={16} /> {onboarding ? 'Save & continue' : 'Save changes'}</>}
        </button>
      </div>

      {saveError && <div className="error-box">Could not save your profile: {saveError}</div>}

      <div className="grid grid-3">
        <div className="stack">
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="avatar avatar-lg" style={{ margin: '0 auto 14px' }}>{initials(form.name)}</div>
            <h2>{form.name}</h2>
            <p className="muted" style={{ fontSize: '.9rem' }}>{form.headline || 'Add a headline'}</p>
            <p className="subtle" style={{ marginTop: 4 }}>{user.email}</p>
            <div className="chips" style={{ justifyContent: 'center', marginTop: 16 }}>
              <span className="badge badge-primary">{JOB_ROLES.find((r) => r.id === form.targetRole)?.title}</span>
              {form.cv && <span className="badge badge-success"><Check size={12} /> CV uploaded</span>}
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3><FileText size={18} /> Curriculum Vitae</h3><span className="subtle">Optional</span></div>
            {form.cv ? (
              <div className="file-pill">
                <div className="stat-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary-2)', width: 40, height: 40 }}><FileText size={20} /></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{form.cv.name}</div>
                  <div className="subtle">{(form.cv.size / 1024).toFixed(0)} KB · {new Date(form.cv.uploadedAt).toLocaleDateString()}</div>
                </div>
                <button className="btn btn-ghost btn-icon" onClick={() => setForm({ ...form, cv: null })} aria-label="Remove CV"><Trash2 size={16} /></button>
              </div>
            ) : (
              <div
                className={`dropzone ${drag ? 'drag' : ''}`}
                onClick={() => fileRef.current.click()}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files[0]); }}
              >
                <Upload size={28} color="var(--primary-2)" />
                <p style={{ fontWeight: 600, marginTop: 10 }}>Drop your CV here</p>
                <p className="subtle">or click to browse · PDF, DOCX, TXT · max 5 MB</p>
              </div>
            )}
            <input ref={fileRef} type="file" hidden accept=".pdf,.doc,.docx,.txt" onChange={(e) => handleFile(e.target.files[0])} />
            {cvMsg && <div className="notice" style={{ marginTop: 12 }}><Sparkles size={16} style={{ flexShrink: 0 }} /> {cvMsg}</div>}
          </div>
        </div>

        <div className="span-2 stack">
          <div className="card">
            <div className="card-header"><h3>Personal details</h3></div>
            <div className="grid grid-2" style={{ gap: 14 }}>
              <div className="field"><label>Full name</label><input className="input" value={form.name} onChange={set('name')} /></div>
              <div className="field"><label>University / Institute</label><input className="input" value={form.university} onChange={set('university')} /></div>
            </div>
            <div className="field"><label>Headline</label><input className="input" placeholder="e.g. Final-year Software Engineering undergraduate" value={form.headline} onChange={set('headline')} /></div>
            <div className="field" style={{ marginBottom: 0 }}><label>Short bio</label><textarea className="textarea" placeholder="A few lines about your experience and goals…" value={form.bio} onChange={set('bio')} /></div>
          </div>

          <div className="card">
            <div className="card-header"><h3>Target job role</h3></div>
            <div className="grid grid-4" style={{ gap: 10 }}>
              {JOB_ROLES.map(({ id, title, icon: Icon, color }) => (
                <button key={id} className={`select-card ${form.targetRole === id ? 'active' : ''}`} style={{ padding: 14 }} onClick={() => setForm({ ...form, targetRole: id })}>
                  <div className="role-icon" style={{ background: `${color}22`, color, width: 34, height: 34 }}><Icon size={18} /></div>
                  <span style={{ fontSize: '.85rem', fontWeight: 600 }}>{title}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3>Career interests</h3><span className="subtle">{form.interests.length} selected</span></div>
            <div className="chips">
              {CAREER_INTERESTS.map((i) => (
                <button key={i} className={`chip ${form.interests.includes(i) ? 'active' : ''}`} onClick={() => toggleInterest(i)}>
                  {form.interests.includes(i) && <Check size={13} />} {i}
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3>Skills</h3></div>
            <div className="row" style={{ marginBottom: 14 }}>
              <input className="input" placeholder="Add a skill and press Enter (e.g. React)" value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(skillInput); } }} />
              <button className="btn btn-secondary" onClick={() => addSkill(skillInput)}><Plus size={16} /> Add</button>
            </div>
            <div className="chips">
              {form.skills.length === 0 && <span className="subtle">No skills yet.</span>}
              {form.skills.map((s) => (
                <span key={s} className="chip active">{s}
                  <button onClick={() => setForm({ ...form, skills: form.skills.filter((x) => x !== s) })} aria-label={`Remove ${s}`}><X size={13} /></button>
                </span>
              ))}
            </div>
            <div className="notice" style={{ marginTop: 16 }}><Info size={16} style={{ flexShrink: 0 }} /> Skills from your CV/profile are used by the AI to ask personalised questions.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
