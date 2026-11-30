// "Report a problem": copies screen, ids, device, language and version as text (E10). Nothing is sent anywhere.
(function () {
  'use strict';
  if (!window.ECGUI) return;
  const he = () => document.documentElement.lang === 'he';
  const T = (en, hb) => (he() ? hb : en);

  function report() {
    const meta = document.querySelector('meta[name="ecg-version"]');
    let last = null;
    try { const a = window.ECGQuiz && ECGQuiz._db().attempts; last = a && a.length ? a[a.length - 1] : null; } catch (e) { last = null; }
    const stem = document.querySelector('#quizView:not([hidden]) .qstem');
    return [
      'ECG Atlas problem report',
      'screen: #' + (location.hash.slice(1) || 'home'),
      stem ? 'question on screen: ' + stem.textContent.trim().slice(0, 120) : null,
      last ? 'last answered: ' + last.qid + ' (seed ' + (last.seed || '-') + ')' : null,
      'language: ' + (document.documentElement.lang || 'en') + ' · text size: ' + (document.documentElement.dataset.ts || 0),
      'device: ' + innerWidth + '×' + innerHeight + ' @' + (window.devicePixelRatio || 1) + ' · ' + navigator.userAgent,
      'version: ' + (meta ? meta.content : 'unknown'),
      'time: ' + new Date().toISOString(),
      T('What went wrong: ', 'מה השתבש: ')
    ].filter(Boolean).join('\n');
  }

  async function copy() {
    const text = report(), out = box.querySelector('textarea');
    out.hidden = false; out.value = text; out.focus(); out.select();
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } }
    ECGUI.notice(ok ? T('Copied. Paste it into a message and add what went wrong.', 'הועתק. הדביקו בהודעה והוסיפו מה השתבש.')
      : T('The report is selected below: copy it by hand.', 'הדוח מסומן למטה: העתיקו אותו ידנית.'), { kind: 'ok' });
  }

  const box = document.createElement('div');
  box.className = 'reportbox';
  box.setAttribute('data-noi18n', '');
  box.style.cssText = 'margin:24px 16px 96px;text-align:center';
  box.innerHTML = '<button type="button" class="linkbtn" id="bReport" style="min-height:44px;min-width:44px"></button>' +
    '<textarea class="code" rows="8" readonly hidden dir="ltr" style="width:100%;max-width:640px"></textarea>';
  const label = () => {
    box.querySelector('button').textContent = T('Report a problem', 'דיווח על תקלה');
    box.querySelector('textarea').setAttribute('aria-label', T('Problem report', 'דוח תקלה'));
  };
  box.querySelector('button').addEventListener('click', e => { e.stopPropagation(); copy(); });
  addEventListener('hashchange', () => { box.querySelector('textarea').hidden = true; });
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  label();
  (document.querySelector('main') ? document.querySelector('main').parentNode : document.body).appendChild(box);
  ECGUI.reportText = report;
})();
