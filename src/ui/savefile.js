// File export that works both offline (plain file) and inside a claude.ai artifact (downloads capability).
window.ECGSave = (function () {
  const inArtifact = !!(window.claude && typeof window.claude.use === 'function');
  const dlP = inArtifact ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
const he = () => document.documentElement.lang === 'he';
  const say = (en, hb, kind) => (window.ECGUI ? ECGUI.notice(he() ? hb : en, { kind: kind || 'warn', ms: 12000 }) : console.warn(en));
  const NOFILE = ['Saving files is not available here. Use “Copy progress code” on the home screen instead: it works everywhere.', 'שמירת קבצים לא זמינה כאן. השתמשי ב„העתקת קוד התקדמות” במסך הבית: זה עובד בכל מקום.'];
  function anchor(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  return async function save(name, text, type) {
    if (!inArtifact) return anchor(name, text, type);
    const dl = await dlP;
    if (!dl) { say(...NOFILE); return; }
    try { await dl.save({ filename: name, data: new Blob([text], { type }) }); }
    catch (e) {
      const c = e && e.code;
      if (c === 'declined') return;
      if (c === 'rate_limited') { say('Another save is in progress. Try again in a moment.', 'שמירה אחרת בתהליך. נסי שוב בעוד רגע.'); return; }
      say(NOFILE[0].replace('not available here', 'did not work'), NOFILE[1].replace('לא זמינה כאן', 'לא הצליחה'), 'bad');
    }
  };
})();
