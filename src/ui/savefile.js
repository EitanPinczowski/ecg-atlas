// File export that works both offline (plain file) and inside a claude.ai artifact (downloads capability).
window.ECGSave = (function () {
  const inArtifact = !!(window.claude && typeof window.claude.use === 'function');
  const dlP = inArtifact ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
  function anchor(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  return async function save(name, text, type) {
    if (!inArtifact) return anchor(name, text, type);
    const dl = await dlP;
    if (!dl) { alert('Saving files is not available in this view. Open the page in a browser to export.'); return; }
    try { await dl.save({ filename: name, data: new Blob([text], { type }) }); }
    catch (e) {
      const c = e && e.code;
      if (c === 'declined') return;
      if (c === 'rate_limited') { alert('Another save is in progress. Try again in a moment.'); return; }
      alert('Could not save the file' + (e && e.message ? ': ' + e.message : '.'));
    }
  };
})();
