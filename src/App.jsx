import { useState, useEffect, useMemo, useCallback } from 'react';
import COURSES from './courses.json';
import { loadState, saveState, clearState, storageAvailable, queueForSync, readOutbox, writeOutbox } from './lib/store';
import { submitExam, getRecord, ping, verifyCertificate } from './lib/api';

/* ── WORDEN UNIVERSITY — crew training & certification ──────────────────────
   Three things this build fixes over the previous one:
     1. Progress persists. The old build called window.storage.*, which does
        not exist in a browser, inside empty catch blocks — every record was
        silently lost on refresh.
     2. Exams are graded on the server. The answer key used to ship with the
        questions, so anyone could pass an OSHA exam from devtools.
     3. Training is attached to a named crew member, so the company has a
        roster it can actually show an inspector.
   ────────────────────────────────────────────────────────────────────────── */

const S = {
  bg: '#08090e', sf: '#0c0e15', bd: 'rgba(255,255,255,0.06)',
  am: '#f5a623', amD: 'rgba(245,166,35,0.06)',
  tx: '#c9cdd8', dm: 'rgba(255,255,255,0.30)',
  gn: '#22c55e', rd: '#ef4444', bl: '#60a5fa',
  mn: "'IBM Plex Mono',ui-monospace,monospace", sr: "'Instrument Serif',Georgia,serif",
};
const inp = {
  width: '100%', background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6,
  color: '#e0e2e8', fontFamily: S.mn, fontSize: 14, padding: '10px 14px', outline: 'none',
};
const btn = (bg, fg) => ({
  padding: '12px 18px', borderRadius: 6, border: 'none', background: bg, color: fg,
  fontFamily: S.mn, fontSize: 13, fontWeight: 700, cursor: 'pointer',
});

const fmtDate = (iso) => {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }
  catch { return '—'; }
};
const blank = () => ({ completed: [], score: null, certified: false, cert: null, provisional: false });

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [view, setView] = useState('catalog');
  const [courseId, setCourseId] = useState(null);
  const [modIdx, setModIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [examResult, setExamResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [online, setOnline] = useState(null);
  const [storageOk] = useState(() => storageAvailable());
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);

  const identity = state.identity;
  const course = courseId ? COURSES.find((c) => c.id === courseId) : null;
  const cp = course ? (state.courses[course.id] || blank()) : null;

  // Persist on every change. If storage is unavailable we say so rather than
  // pretending the record was kept.
  useEffect(() => { saveState(state); }, [state]);

  useEffect(() => { ping().then(setOnline); }, []);

  /* Pull the authoritative record from the server whenever we have an identity
     and a connection — the server, not the device, is the system of record.
     The work runs in a cancellable async closure so a fast sign-out or unmount
     can't land a stale record on top of newer state. */
  const mergeServerRecord = (s, rec) => {
    const courses = { ...s.courses };
    for (const c of rec.certifications || []) {
      courses[c.course_id] = {
        ...(courses[c.course_id] || blank()),
        score: c.score,
        certified: !c.expired,
        provisional: false,
        cert: {
          cert_number: c.cert_number, course_title: c.course_title,
          employee_name: c.employee_name, score: c.score,
          issued_at: c.issued_at, expires_at: c.expires_at,
          days_left: c.days_left, expired: c.expired,
        },
      };
    }
    return { ...s, courses };
  };

  const email = identity?.email;
  useEffect(() => {
    if (!email) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const rec = await getRecord(email);
        if (cancelled) return;
        setState((s) => mergeServerRecord(s, rec));
        setOnline(true);
      } catch { /* offline — local state stands in until we reconnect */ }
    })();
    return () => { cancelled = true; };
  }, [email]);

  /* Drain any exams taken while offline. */
  const flushOutbox = useCallback(async () => {
    const items = readOutbox();
    if (!items.length) return;
    const left = [];
    for (const item of items) {
      try {
        const r = await submitExam(item);
        if (r?.certificate) {
          setState((s) => ({
            ...s,
            courses: {
              ...s.courses,
              [item.course_id]: {
                ...(s.courses[item.course_id] || blank()),
                score: r.score, certified: r.passed, provisional: false, cert: r.certificate,
              },
            },
          }));
        }
      } catch (e) {
        if (e.status >= 400 && e.status < 500 && e.status !== 429) continue; // unfixable, drop
        left.push(item);
      }
    }
    writeOutbox(left);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const drain = async () => {
      if (cancelled) return;
      await flushOutbox();
    };
    const onOnline = () => { drain(); ping().then((v) => { if (!cancelled) setOnline(v); }); };
    drain();
    window.addEventListener('online', onOnline);
    return () => { cancelled = true; window.removeEventListener('online', onOnline); };
  }, [flushOutbox]);

  const setCourseState = (id, patch) =>
    setState((s) => ({ ...s, courses: { ...s.courses, [id]: { ...(s.courses[id] || blank()), ...patch } } }));

  const markComplete = (modId) => {
    const cur = state.courses[courseId] || blank();
    if (cur.completed.includes(modId)) return;
    setCourseState(courseId, { completed: [...cur.completed, modId] });
  };

  const handleSubmitExam = async () => {
    if (!course || !identity) return;
    setBusy(true); setError('');
    const payload = {
      course_id: course.id,
      employee_email: identity.email,
      employee_name: identity.name,
      answers: course.quiz.map((_, i) => (answers[i] ?? null)),
    };
    try {
      const r = await submitExam(payload);
      setExamResult(r);
      setCourseState(course.id, {
        score: r.score, certified: r.passed, provisional: false, cert: r.certificate,
      });
      setOnline(true);
    } catch (e) {
      if (e.status === 429) { setError(e.message); setBusy(false); return; }
      if (e.status >= 400 && e.status < 500) { setError(e.message); setBusy(false); return; }
      // Offline: hold the submission. It is NOT a certificate until the server
      // grades it — showing one now would be a fake compliance record.
      queueForSync(payload);
      setExamResult({ offline: true });
      setCourseState(course.id, { provisional: true, certified: false });
      setOnline(false);
    }
    setBusy(false);
  };

  const certs = useMemo(
    () => COURSES.filter((c) => state.courses[c.id]?.certified).map((c) => ({ course: c, ...state.courses[c.id] })),
    [state.courses],
  );
  const expiringSoon = certs.filter((c) => c.cert?.days_left != null && c.cert.days_left <= 30);
  const allModsDone = course && cp ? course.modules.every((m) => cp.completed.includes(m.id)) : false;
  const pendingCount = readOutbox().length;

  /* ── Identity gate ─────────────────────────────────────────────────────── */
  if (!identity) {
    return (
      <Shell online={online} storageOk={storageOk}>
        <div style={{ padding: '60px 0', maxWidth: 460 }}>
          <div style={{ fontFamily: S.sr, fontSize: 'clamp(2rem,5vw,2.75rem)', color: '#e0e2e8', lineHeight: 1.1, marginBottom: 12 }}>
            Worden <span style={{ color: S.am }}>University</span>
          </div>
          <p style={{ fontSize: 14, color: S.tx, lineHeight: 1.8, marginBottom: 14 }}>
            Contractor training for the working man.
          </p>
          <p style={{ fontSize: 13, color: S.dm, lineHeight: 1.8, marginBottom: 18 }}>
            Six courses written inside a paving company that has run crews since 1984 —
            by people who have laid mat and stood in a work zone, not by a compliance
            office. Compaction, work zones, DOT, equipment, OSHA, and how you are
            classified and paid. Real exams. Certificates you can hand an employer.
          </p>
          <p style={{
            fontSize: 12.5, color: S.gn, background: `${S.gn}0d`,
            border: `1px solid ${S.gn}26`, borderRadius: 6,
            padding: '11px 13px', lineHeight: 1.7, marginBottom: 24,
          }}>
            <strong>Free.</strong> Every course, every exam, every certificate.
            No card, no trial, no catch.
          </p>
          <p style={{ fontSize: 12, color: S.dm, lineHeight: 1.7, marginBottom: 22 }}>
            Enter your name and work email so your training is recorded against you and
            verifiable by number.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const name = String(f.get('name') || '').trim();
              const email = String(f.get('email') || '').trim().toLowerCase();
              if (!name || !email.includes('@')) { setError('Enter your full name and a valid work email.'); return; }
              setError('');
              setState((s) => ({ ...s, identity: { name, email } }));
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div>
              <label htmlFor="name" style={{ fontSize: 10, color: S.dm, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Full name</label>
              <input id="name" name="name" style={{ ...inp, marginTop: 6 }} placeholder="First and last name" autoComplete="name" />
            </div>
            <div>
              <label htmlFor="email" style={{ fontSize: 10, color: S.dm, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Work email</label>
              <input id="email" name="email" type="email" style={{ ...inp, marginTop: 6 }} placeholder="you@jworden.com" autoComplete="email" />
            </div>
            {error && <div style={{ fontSize: 12, color: S.rd }}>{error}</div>}
            <button type="submit" style={{ ...btn(S.am, S.bg), marginTop: 6 }}>Start Training →</button>
          </form>
          {!storageOk && (
            <div style={{ marginTop: 20, fontSize: 11, color: S.rd, background: `${S.rd}0d`, border: `1px solid ${S.rd}22`, borderRadius: 6, padding: 12, lineHeight: 1.7 }}>
              This browser is blocking local storage, so progress cannot be saved between
              pages. Turn off private browsing, or finish a course in one sitting.
            </div>
          )}
        </div>
      </Shell>
    );
  }

  /* ── Main app ──────────────────────────────────────────────────────────── */
  return (
    <Shell
      online={online}
      storageOk={storageOk}
      identity={identity}
      certCount={certs.length}
      pending={pendingCount}
      onHome={() => { setView('catalog'); setCourseId(null); }}
      onCerts={() => { setView('certs'); setCourseId(null); }}
      onVerify={() => { setView('verify'); setCourseId(null); }}
      onSignOut={() => { clearState(); setState(loadState()); setView('catalog'); }}
    >
      {view === 'catalog' && (
        <div>
          <div style={{ padding: '40px 0 28px' }}>
            <div style={{ fontFamily: S.sr, fontSize: 'clamp(1.8rem,5vw,2.6rem)', color: '#e0e2e8', lineHeight: 1.1, marginBottom: 8 }}>
              Worden <span style={{ color: S.am }}>University</span>
            </div>
            <div style={{ fontSize: 13, color: S.dm, lineHeight: 1.8, maxWidth: 540, marginBottom: 22 }}>
              {identity.name} — complete every module, then pass the exam at 80% to earn
              a certificate. Certificates are valid for one year and expire for recertification.
              <strong style={{ color: S.gn }}> All courses are free.</strong>
            </div>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              {[
                { v: COURSES.length, l: 'Courses' },
                { v: COURSES.reduce((s, c) => s + c.modules.length, 0), l: 'Modules' },
                { v: certs.length, l: 'Your certs', green: certs.length > 0 },
                { v: expiringSoon.length, l: 'Due soon', red: expiringSoon.length > 0 },
              ].map((m, i) => (
                <div key={i}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: m.red ? S.rd : m.green ? S.gn : S.am }}>{m.v}</div>
                  <div style={{ fontSize: 10, color: S.dm }}>{m.l}</div>
                </div>
              ))}
            </div>
          </div>

          {expiringSoon.length > 0 && (
            <Banner tone={S.rd}>
              {expiringSoon.length} certification{expiringSoon.length > 1 ? 's' : ''} expiring within 30 days — retake the exam to stay current.
            </Banner>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 48 }}>
            {COURSES.map((c) => {
              const p = state.courses[c.id] || blank();
              const pct = Math.round((p.completed.length / c.modules.length) * 100);
              return (
                <button
                  key={c.id}
                  onClick={() => { setCourseId(c.id); setView('course'); setExamResult(null); }}
                  className="wh"
                  style={{
                    textAlign: 'left', background: S.sf, border: `1px solid ${S.bd}`, borderRadius: 8,
                    padding: '16px', cursor: 'pointer', transition: 'all .15s', fontFamily: S.mn, color: S.tx,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: 22 }} aria-hidden="true">{c.icon}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#e0e2e8' }}>{c.title}</div>
                      <div style={{ fontSize: 11, color: S.dm, marginTop: 2 }}>
                        {c.sub} · {c.modules.length} modules · {c.quiz.length} questions
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      {p.certified
                        ? <span style={{ fontSize: 11, fontWeight: 700, color: S.gn }}>✓ Certified</span>
                        : p.provisional
                          ? <span style={{ fontSize: 11, color: S.bl }}>Pending sync</span>
                          : pct > 0
                            ? <span style={{ fontSize: 11, color: S.am }}>{pct}%</span>
                            : <span style={{ fontSize: 11, color: S.dm }}>Not started</span>}
                    </div>
                  </div>
                  {pct > 0 && !p.certified && (
                    <div style={{ marginTop: 10, height: 2, background: 'rgba(255,255,255,0.04)', borderRadius: 1, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: S.am }} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === 'course' && course && (
        <div style={{ padding: '24px 0 48px' }}>
          <Back onClick={() => setView('catalog')}>All courses</Back>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <span style={{ fontSize: 28 }} aria-hidden="true">{course.icon}</span>
            <div>
              <h1 style={{ fontFamily: S.sr, fontSize: 22, color: '#e0e2e8', fontWeight: 400 }}>{course.title}</h1>
              <div style={{ fontSize: 12, color: S.dm, marginTop: 2 }}>{course.sub}</div>
            </div>
            {cp.certified && <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: S.gn, background: `${S.gn}12`, padding: '4px 12px', borderRadius: 5 }}>✓ Certified</span>}
          </div>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.42)', lineHeight: 1.8, marginBottom: 22 }}>{course.desc}</p>

          <div style={{ marginBottom: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: S.dm, marginBottom: 6 }}>
              <span>{cp.completed.length} of {course.modules.length} modules complete</span>
              <span>{Math.round((cp.completed.length / course.modules.length) * 100)}%</span>
            </div>
            <div style={{ height: 3, background: 'rgba(255,255,255,0.04)', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ width: `${(cp.completed.length / course.modules.length) * 100}%`, height: '100%', background: S.am }} />
            </div>
          </div>

          <div style={{ fontSize: 11, fontWeight: 600, color: S.dm, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>Modules</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 22 }}>
            {course.modules.map((m, i) => {
              const done = cp.completed.includes(m.id);
              return (
                <button
                  key={m.id} className="wh"
                  onClick={() => { setModIdx(i); setView('module'); }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 6,
                    cursor: 'pointer', border: 'none', borderLeft: `2px solid ${done ? S.gn : S.am + '40'}`,
                    background: 'transparent', textAlign: 'left', fontFamily: S.mn, width: '100%',
                  }}
                >
                  <span style={{
                    width: 20, height: 20, borderRadius: 4, flexShrink: 0,
                    background: done ? `${S.gn}18` : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${done ? S.gn + '40' : 'rgba(255,255,255,0.08)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 9, color: done ? S.gn : S.dm,
                  }}>{done ? '✓' : String(i + 1).padStart(2, '0')}</span>
                  <span style={{ flex: 1, fontSize: 13, color: done ? 'rgba(255,255,255,0.35)' : '#e0e2e8' }}>{m.title}</span>
                  <span style={{ fontSize: 10, color: S.dm }}>{m.mins} min</span>
                </button>
              );
            })}
          </div>

          {allModsDone ? (
            <button
              onClick={() => { setAnswers({}); setExamResult(null); setError(''); setView('quiz'); }}
              style={{ ...btn(S.am, S.bg), width: '100%' }}
            >
              {cp.certified ? 'Retake Certification Exam' : 'Take Certification Exam →'}
            </button>
          ) : (
            <div style={{ fontSize: 11, color: S.dm, textAlign: 'center', padding: 12 }}>
              Complete all {course.modules.length} modules to unlock the certification exam
            </div>
          )}

          {cp.cert && (
            <div style={{ marginTop: 14 }}>
              <CertCard cert={cp.cert} />
            </div>
          )}
          {cp.provisional && (
            <Banner tone={S.bl}>
              Exam submitted while offline. It will be graded and certified automatically
              when this device reconnects — no certificate is issued until the server grades it.
            </Banner>
          )}
        </div>
      )}

      {view === 'module' && course && (
        <article style={{ padding: '24px 0 48px', maxWidth: 660 }}>
          <Back onClick={() => setView('course')}>{course.title}</Back>
          <div style={{ fontSize: 10, color: S.am, fontWeight: 600, letterSpacing: '0.08em', marginBottom: 6 }}>
            MODULE {String(modIdx + 1).padStart(2, '0')} OF {String(course.modules.length).padStart(2, '0')}
          </div>
          <h1 style={{ fontFamily: S.sr, fontSize: 22, color: '#e0e2e8', marginBottom: 6, fontWeight: 400 }}>{course.modules[modIdx].title}</h1>
          <div style={{ fontSize: 11, color: S.dm, marginBottom: 24 }}>{course.modules[modIdx].mins} minutes</div>
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.52)', lineHeight: 2, whiteSpace: 'pre-wrap', marginBottom: 32 }}>
            {course.modules[modIdx].content}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {modIdx > 0 && (
              <button onClick={() => setModIdx(modIdx - 1)} style={{ ...btn('transparent', S.dm), flex: 1, border: `1px solid ${S.bd}` }}>← Previous</button>
            )}
            <button
              onClick={() => {
                markComplete(course.modules[modIdx].id);
                if (modIdx < course.modules.length - 1) setModIdx(modIdx + 1); else setView('course');
              }}
              style={{ ...btn(S.am, S.bg), flex: 2 }}
            >
              {modIdx < course.modules.length - 1 ? 'Complete & Next →' : 'Complete Module ✓'}
            </button>
          </div>
        </article>
      )}

      {view === 'quiz' && course && (
        <div style={{ padding: '24px 0 48px', maxWidth: 660 }}>
          <Back onClick={() => setView('course')}>{course.title}</Back>
          <h1 style={{ fontFamily: S.sr, fontSize: 22, color: '#e0e2e8', marginBottom: 4, fontWeight: 400 }}>Certification Exam</h1>
          <div style={{ fontSize: 12, color: S.dm, marginBottom: 24 }}>
            {course.title} · {course.quiz.length} questions · 80% to pass · graded on the company server
          </div>

          {!examResult ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {course.quiz.map((q, qi) => (
                <fieldset key={qi} style={{ background: S.sf, border: `1px solid ${S.bd}`, borderRadius: 8, padding: 16 }}>
                  <legend style={{ fontSize: 13, color: '#e0e2e8', lineHeight: 1.7, padding: '0 4px' }}>
                    <span style={{ color: S.am, fontWeight: 700 }}>{qi + 1}.</span> {q.q}
                  </legend>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 10 }}>
                    {q.opts.map((opt, oi) => (
                      <button
                        key={oi} className="wh" type="button"
                        onClick={() => setAnswers((p) => ({ ...p, [qi]: oi }))}
                        aria-pressed={answers[qi] === oi}
                        style={{
                          textAlign: 'left', padding: '10px 12px', borderRadius: 5,
                          border: `1px solid ${answers[qi] === oi ? S.am + '55' : S.bd}`,
                          background: answers[qi] === oi ? S.amD : 'transparent',
                          color: answers[qi] === oi ? '#e0e2e8' : 'rgba(255,255,255,0.45)',
                          fontFamily: S.mn, fontSize: 12, cursor: 'pointer', lineHeight: 1.6,
                        }}
                      >{opt}</button>
                    ))}
                  </div>
                </fieldset>
              ))}
              {error && <div style={{ fontSize: 12, color: S.rd, lineHeight: 1.7 }}>{error}</div>}
              <button
                onClick={handleSubmitExam}
                disabled={busy || Object.keys(answers).length < course.quiz.length}
                style={{
                  ...btn(Object.keys(answers).length < course.quiz.length ? 'rgba(255,255,255,0.04)' : S.am,
                    Object.keys(answers).length < course.quiz.length ? S.dm : S.bg),
                  width: '100%',
                  cursor: busy || Object.keys(answers).length < course.quiz.length ? 'not-allowed' : 'pointer',
                }}
              >
                {busy ? 'Grading…' : `Submit Exam (${Object.keys(answers).length}/${course.quiz.length} answered)`}
              </button>
            </div>
          ) : examResult.offline ? (
            <Banner tone={S.bl}>
              No connection, so your exam could not be graded yet. Your answers are saved on
              this device and will be submitted automatically when you are back online.
              You have not been certified yet — check back once you have signal.
            </Banner>
          ) : (
            <div>
              <div style={{ textAlign: 'center', padding: '24px 0 20px' }}>
                <div style={{ fontSize: 40, fontWeight: 700, color: examResult.passed ? S.gn : S.rd }}>{examResult.score}%</div>
                <div style={{ fontSize: 13, color: examResult.passed ? S.gn : S.rd, marginTop: 4 }}>
                  {examResult.passed ? 'PASSED — certificate issued' : `Below ${examResult.pass_mark}% — review the modules and retake`}
                </div>
                {!examResult.passed && (
                  <div style={{ fontSize: 11, color: S.dm, marginTop: 8 }}>
                    Attempt {examResult.attempts_today} of {examResult.attempts_allowed} today
                  </div>
                )}
              </div>

              {examResult.certificate && <CertCard cert={examResult.certificate} />}

              <div style={{ marginTop: 20 }}>
                {course.quiz.map((q, qi) => {
                  const ok = examResult.results[qi];
                  return (
                    <div key={qi} style={{ background: S.sf, border: `1px solid ${ok ? S.gn + '22' : S.rd + '22'}`, borderRadius: 8, padding: 14, marginBottom: 8 }}>
                      <div style={{ fontSize: 13, color: '#e0e2e8', lineHeight: 1.7 }}>
                        <span style={{ color: ok ? S.gn : S.rd, fontWeight: 700 }}>{ok ? '✓' : '✗'}</span> {q.q}
                      </div>
                      {!ok && examResult.correct && (
                        <div style={{ fontSize: 12, color: S.gn, padding: '6px 10px', background: `${S.gn}0d`, borderRadius: 4, marginTop: 8 }}>
                          Correct: {q.opts[examResult.correct[qi]]}
                        </div>
                      )}
                      {!ok && !examResult.correct && (
                        <div style={{ fontSize: 11, color: S.dm, marginTop: 8 }}>
                          Review this module — correct answers are shown once you pass.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <button onClick={() => { setExamResult(null); setView('course'); }} style={{ ...btn('transparent', S.dm), width: '100%', border: `1px solid ${S.bd}`, marginTop: 12 }}>
                Back to course
              </button>
            </div>
          )}
        </div>
      )}

      {view === 'certs' && (
        <div style={{ padding: '32px 0 48px' }}>
          <h1 style={{ fontFamily: S.sr, fontSize: 22, color: '#e0e2e8', marginBottom: 6, fontWeight: 400 }}>My Certificates</h1>
          <div style={{ fontSize: 12, color: S.dm, marginBottom: 22 }}>{identity.name} · {identity.email}</div>
          {certs.length === 0 ? (
            <div style={{ fontSize: 12, color: S.dm, padding: 40, textAlign: 'center', lineHeight: 1.8 }}>
              No certificates yet. Complete a course and pass the exam at 80% to earn your first.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {certs.map((c) => <CertCard key={c.course.id} cert={c.cert} icon={c.course.icon} title={c.course.title} />)}
            </div>
          )}
          <button onClick={() => window.print()} style={{ ...btn('transparent', S.dm), border: `1px solid ${S.bd}`, marginTop: 20 }}>
            Print / save as PDF
          </button>
        </div>
      )}

      {view === 'verify' && (
        <div style={{ padding: '32px 0 48px', maxWidth: 520 }}>
          <h1 style={{ fontFamily: S.sr, fontSize: 22, color: '#e0e2e8', marginBottom: 6, fontWeight: 400 }}>Verify a Certificate</h1>
          <p style={{ fontSize: 12, color: S.dm, lineHeight: 1.8, marginBottom: 20 }}>
            Enter a certificate number to confirm it is genuine and current. General
            contractors and inspectors can use this without an account.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault(); setVerifyResult(null);
              try { setVerifyResult(await verifyCertificate(verifyInput.trim())); }
              catch { setVerifyResult({ valid: false, reason: 'Could not reach the verification service.' }); }
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input value={verifyInput} onChange={(e) => setVerifyInput(e.target.value)} placeholder="WU-OSHA-2026-XXXXXX" style={inp} aria-label="Certificate number" />
            <button type="submit" style={btn(S.am, S.bg)}>Check</button>
          </form>
          {verifyResult && (
            <div style={{
              marginTop: 18, padding: 16, borderRadius: 8,
              background: verifyResult.valid ? `${S.gn}0d` : `${S.rd}0d`,
              border: `1px solid ${verifyResult.valid ? S.gn + '2a' : S.rd + '2a'}`,
            }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: verifyResult.valid ? S.gn : S.rd, marginBottom: 8 }}>
                {verifyResult.valid ? '✓ Valid certificate' : '✗ Not valid'}
              </div>
              {verifyResult.valid ? (
                <div style={{ fontSize: 12, color: S.tx, lineHeight: 2 }}>
                  <div>Holder: {verifyResult.holder}</div>
                  <div>Course: {verifyResult.course_title}</div>
                  <div>Score: {verifyResult.score}%</div>
                  <div>Issued: {fmtDate(verifyResult.issued_at)}</div>
                  <div>Expires: {fmtDate(verifyResult.expires_at)}</div>
                  <div style={{ color: S.dm, marginTop: 6 }}>{verifyResult.issuer}</div>
                </div>
              ) : (
                <div style={{ fontSize: 12, color: S.dm, lineHeight: 1.8 }}>
                  {verifyResult.reason || (verifyResult.expired ? 'This certificate has expired and needs recertification.' : 'This certificate was revoked.')}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Shell>
  );
}

/* ── Presentational pieces ─────────────────────────────────────────────────── */

function Shell({ children, online, storageOk, identity, certCount = 0, pending = 0, onHome, onCerts, onVerify, onSignOut }) {
  return (
    <div style={{ minHeight: '100vh', background: S.bg, color: S.tx, fontFamily: S.mn }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700;800&family=Instrument+Serif&display=swap');
        *{margin:0;padding:0;box-sizing:border-box}
        ::selection{background:rgba(245,166,35,0.15);color:#f5a623}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.06);border-radius:2px}
        .wh:hover{background:rgba(255,255,255,0.04)!important}
        button:focus-visible,input:focus-visible{outline:2px solid ${S.am};outline-offset:2px}
        fieldset{border:1px solid ${S.bd}}
        @media print{nav,footer,button{display:none!important}body{background:#fff!important}}`}</style>

      <nav style={{
        position: 'sticky', top: 0, zIndex: 100, background: S.bg + 'ee', backdropFilter: 'blur(16px)',
        borderBottom: `1px solid ${S.bd}`, padding: '0 20px', minHeight: 48,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={onHome} style={{ fontFamily: S.mn, fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: S.am, background: 'none', border: 'none', cursor: onHome ? 'pointer' : 'default', padding: '14px 0' }}>
            WORDEN UNIVERSITY
          </button>
          {certCount > 0 && <span style={{ fontSize: 10, color: S.gn, background: `${S.gn}14`, padding: '2px 8px', borderRadius: 10 }}>{certCount} cert{certCount > 1 ? 's' : ''}</span>}
          {pending > 0 && <span style={{ fontSize: 10, color: S.bl, background: `${S.bl}14`, padding: '2px 8px', borderRadius: 10 }}>{pending} pending sync</span>}
          {online === false && <span style={{ fontSize: 10, color: S.rd, background: `${S.rd}14`, padding: '2px 8px', borderRadius: 10 }}>offline</span>}
          {storageOk === false && <span style={{ fontSize: 10, color: S.rd, background: `${S.rd}14`, padding: '2px 8px', borderRadius: 10 }}>storage blocked</span>}
        </div>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          {identity && <button onClick={onCerts} style={navBtn}>My Certificates</button>}
          <button onClick={onVerify} style={navBtn}>Verify</button>
          <a href="https://thewordenstandard.com" style={{ fontSize: 11, color: S.dm, textDecoration: 'none' }}>Worden Standard →</a>
          {identity && <button onClick={onSignOut} style={navBtn} title={identity.email}>Sign out</button>}
        </div>
      </nav>

      <main style={{ maxWidth: 800, margin: '0 auto', padding: '0 20px' }}>{children}</main>

      <footer style={{ borderTop: `1px solid ${S.bd}`, padding: 20, textAlign: 'center', fontSize: 10, color: 'rgba(255,255,255,0.18)', lineHeight: 1.9 }}>
        © {new Date().getFullYear()} Worden University — contractor training for the working man,
        from J. Worden &amp; Sons Paving LLC. Paving since 1984.
        <br />
        Certificates record completion of this training only. They are not a substitute for
        any licence, card or certification required by OSHA, a state DOT, or a project specification.
      </footer>
    </div>
  );
}

const navBtn = { fontFamily: S.mn, fontSize: 11, color: S.dm, background: 'none', border: 'none', cursor: 'pointer' };

function Back({ onClick, children }) {
  return (
    <button onClick={onClick} style={{ fontFamily: S.mn, fontSize: 11, color: S.dm, background: 'none', border: 'none', cursor: 'pointer', marginBottom: 16 }}>
      ← {children}
    </button>
  );
}

function Banner({ tone, children }) {
  return (
    <div style={{ margin: '14px 0', padding: 14, borderRadius: 6, background: `${tone}0d`, border: `1px solid ${tone}26`, fontSize: 12, color: tone, lineHeight: 1.8 }}>
      {children}
    </div>
  );
}

function CertCard({ cert, icon, title }) {
  if (!cert) return null;
  const expired = cert.expired || (cert.days_left != null && cert.days_left < 0);
  const soon = !expired && cert.days_left != null && cert.days_left <= 30;
  const tone = expired ? S.rd : soon ? S.am : S.gn;
  return (
    <div style={{ background: S.sf, border: `1px solid ${tone}2a`, borderRadius: 8, padding: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        {icon && <span style={{ fontSize: 24 }} aria-hidden="true">{icon}</span>}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#e0e2e8' }}>{title || cert.course_title}</div>
          <div style={{ fontSize: 11, color: S.dm, marginTop: 2 }}>{cert.employee_name || ''} · Score {cert.score}%</div>
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, color: tone }}>
          {expired ? 'EXPIRED' : soon ? `${cert.days_left}d LEFT` : '✓ CURRENT'}
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, fontSize: 11, color: S.dm, borderTop: `1px solid ${S.bd}`, paddingTop: 12 }}>
        <div><div style={{ color: 'rgba(255,255,255,0.25)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Certificate no.</div>{cert.cert_number}</div>
        <div><div style={{ color: 'rgba(255,255,255,0.25)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Issued</div>{fmtDate(cert.issued_at)}</div>
        <div><div style={{ color: 'rgba(255,255,255,0.25)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Expires</div>{fmtDate(cert.expires_at)}</div>
      </div>
    </div>
  );
}
