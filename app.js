(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtDate = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const web = p => p.replace('/posts/', '/posts/web/').replace('.png', '.jpg');
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 1600); }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    toast('Copied');
  }
  function loadScript(src) {
    return new Promise(res => { const s = document.createElement('script'); s.src = src + '?v=' + Date.now(); s.onload = res; s.onerror = res; document.head.appendChild(s); });
  }

  let MONTHS = [];      // ordered month objects
  let current = null;   // selected month id
  const POSTS = {};

  function monthPicker() {
    return `<div class="monthbar"><label for="msel">Month</label><select id="msel">${MONTHS.slice().reverse().map(m => `<option value="${m.id}" ${m.id === current ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select></div>`;
  }
  function bindPicker(el) {
    const s = $('#msel', el); if (!s) return;
    s.onchange = () => { current = s.value; store.set('jd-month', current); renderAll(); };
  }
  const M = () => MONTHS.find(m => m.id === current);

  // ---------- Monthly plan ----------
  function renderPlan() {
    const m = M(), el = $('#plan');
    const nl = m.newsletter;
    el.innerHTML = monthPicker() + `<h2>${esc(m.label)}</h2>
      <p class="sub">${m.posts.length} posts${nl ? ' + 1 newsletter' : ''}${m.theme ? ' · Theme: ' + esc(m.theme) : ''}</p>
      <div class="intro">${esc(m.note || '')}${m.plan_pdf ? ` <a class="btn ghost sm" href="${m.plan_pdf}" download>Download this month's plan (PDF)</a>` : ''}</div>` +
      m.posts.map(p => {
        POSTS[p.id] = p;
        const imgs = p.images.length > 1
          ? `<div class="strip">${p.images.map(i => `<img src="${web(i)}" alt="" loading="lazy">`).join('')}</div><div class="strip-hint">Swipe to see all ${p.images.length} slides</div>`
          : `<img src="${web(p.images[0])}" alt="" loading="lazy">`;
        const dl = p.pdf ? `<a class="btn ghost" href="${p.pdf}" download>Download carousel PDF</a>` : `<a class="btn ghost" href="${p.images[0]}" download>Download image</a>`;
        return `<div class="card post" id="${p.id}">
          <div class="media">${imgs}</div>
          <div class="body">
            <div class="meta"><span class="date">${fmtDate(p.date)}</span><span class="chip n">${esc(p.time)}</span><span class="chip">${esc(p.pillar)}</span><span class="chip n">${esc(p.format)}</span></div>
            <h3>${esc(p.title)}</h3>
            <div class="caption" id="cap-${p.id}">${esc(p.caption)}</div>
            <div class="actions"><button class="btn" data-copy="${p.id}">Copy caption</button>${dl}<button class="btn ghost" data-expand="${p.id}">Show full caption</button></div>
            ${(p.checks || []).map(c => `<div class="check">Before posting: ${esc(c)}</div>`).join('')}
          </div></div>`;
      }).join('') +
      (nl ? `<h2 style="margin-top:34px">Newsletter</h2><p class="sub">${esc(nl.name)} · ${esc(nl.edition)} · LinkedIn newsletter and email, same edition</p>
        <div class="card post" id="newsletter">
          <div class="media"><img src="${nl.coverWeb || nl.cover}" alt=""><div class="actions"><a class="btn ghost" href="${nl.cover}" download>Download cover image</a>${nl.logo ? `<a class="btn ghost" href="${nl.logo}" download>Download newsletter logo</a>` : ''}</div></div>
          <div class="body">
            <div class="meta"><span class="date">${fmtDate(nl.date)}</span><span class="chip n">${esc(nl.time)}</span><span class="chip">Newsletter</span></div>
            <h3>${esc(nl.title)}</h3>
            <div class="caption" id="cap-nl">${esc(nl.body)}</div>
            <div class="actions"><button class="btn" id="nl-copy">Copy newsletter</button><button class="btn ghost" data-expand="nl">Show full newsletter</button></div>
            <div class="check"><b>Email version</b><br>Subject: ${esc(nl.email.subject)}<br>Preview line: ${esc(nl.email.preview)}</div>
            ${nl.sources ? `<div class="check grey">Sources: ${nl.sources.map(x => `<a href="${x.url}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join(' · ')}</div>` : ''}
          </div></div>` : '');
    bindPicker(el);
    el.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copy(POSTS[b.dataset.copy].caption));
    if (nl) $('#nl-copy', el).onclick = () => copy(nl.body);
    el.querySelectorAll('[data-expand]').forEach(b => b.onclick = () => {
      const c = $('#cap-' + b.dataset.expand); c.classList.toggle('open');
      b.textContent = c.classList.contains('open') ? 'Collapse' : (b.dataset.expand === 'nl' ? 'Show full newsletter' : 'Show full caption');
    });
  }

  // ---------- Weekly ideas ----------
  function renderIdeas(idx = 0) {
    const weeks = window.WEEKLY_IDEAS || [], el = $('#ideas');
    if (!weeks.length) { el.innerHTML = '<h2>Ideas for next week</h2><p class="sub">New ideas appear here every Friday.</p>'; return; }
    const w = weeks[idx];
    el.innerHTML = `<h2>Ideas for next week</h2><p class="sub">Fresh ideas every Friday. Swap any scheduled post if one of these fits better.</p>
      <div class="weeksel">${weeks.slice(0, 8).map((x, i) => `<button data-w="${i}" class="${i === idx ? 'on' : ''}">${esc(x.week)}</button>`).join('')}</div>
      <div class="intro"><b>Week of ${esc(w.week)}</b> · published ${esc(w.published)}</div>` +
      w.ideas.map((d, i) => {
        const rp = POSTS[d.replaces];
        return `<div class="card idea">
          <div class="meta"><span class="chip">Idea ${i + 1}</span>${rp ? `<span class="chip n">Could replace: ${fmtDate(rp.date)} post</span>` : ''}</div>
          <div class="trend">${esc(d.trend)}</div><div class="why">${esc(d.why)}</div>
          ${d.source ? `<div class="src">Source: <a href="${d.source.url}" target="_blank" rel="noopener">${esc(d.source.label)}</a></div>` : ''}
          <div class="caption" id="idea-${idx}-${i}">${esc(d.caption)}</div>
          <div class="actions"><button class="btn" data-ic="${i}">Copy caption</button><button class="btn ghost" data-ie="${idx}-${i}">Show full caption</button></div>
        </div>`;
      }).join('');
    el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => renderIdeas(+b.dataset.w));
    el.querySelectorAll('[data-ic]').forEach(b => b.onclick = () => copy(w.ideas[+b.dataset.ic].caption));
    el.querySelectorAll('[data-ie]').forEach(b => b.onclick = () => { const c = $('#idea-' + b.dataset.ie); c.classList.toggle('open'); b.textContent = c.classList.contains('open') ? 'Collapse' : 'Show full caption'; });
  }

  // ---------- People ----------
  const CAT = { owner: 'Business owners', ca: 'Chartered accountants', doctor: 'Doctors', other: 'Others' };
  function renderPeople(filter = 'all') {
    const m = M(), el = $('#people'), L = m.connections || [];
    if (!L.length) { el.innerHTML = monthPicker() + `<h2>People to connect with</h2><p class="sub">${esc(m.label)} · this month's list appears on the 1st.</p>`; bindPicker(el); return; }
    const key = 'jd-connected-' + m.id, done = store.get(key) || {};
    const n = L.filter((_, i) => done[i]).length;
    const cats = ['all', ...Object.keys(CAT).filter(c => L.some(p => p.category === c))];
    el.innerHTML = monthPicker() + `<h2>People to connect with</h2><p class="sub">${esc(m.label)} · ${L.length} people matched to your ideal clients and referral partners</p>
      <div class="progress">${n} of ${L.length} connected<div class="bar"><i style="width:${n / L.length * 100}%"></i></div></div>
      <div class="weeksel">${cats.map(f => `<button data-f="${f}" class="${f === filter ? 'on' : ''}">${f === 'all' ? 'All' : CAT[f]}</button>`).join('')}</div>
      <div class="people">${L.map((p, i) => (filter !== 'all' && p.category !== filter) ? '' : `
        <div class="card person ${done[i] ? 'done' : ''}">
          <span class="chip" style="align-self:flex-start;margin-bottom:8px">${CAT[p.category] || 'Contact'}</span>
          <div class="nm">${esc(p.name)} ${esc(p.initial || '')}</div><div class="tt">${esc(p.title)}</div><div class="co">${esc(p.company)}</div>
          <div class="why">${esc(p.why)}</div><div class="note">${esc(p.note)}</div>
          <div class="actions" style="margin-top:0"><a class="btn" href="${p.linkedin || p.search}" target="_blank" rel="noopener">${p.linkedin ? 'Open LinkedIn profile' : 'Find on LinkedIn'}</a><button class="btn ghost" data-pn="${i}">Copy note</button></div>
          <label><input type="checkbox" data-pc="${i}" ${done[i] ? 'checked' : ''}> Connected</label>
        </div>`).join('')}</div>`;
    bindPicker(el);
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => renderPeople(b.dataset.f));
    el.querySelectorAll('[data-pn]').forEach(b => b.onclick = () => copy(L[+b.dataset.pn].note));
    el.querySelectorAll('[data-pc]').forEach(c => c.onchange = () => { const d = store.get(key) || {}; d[c.dataset.pc] = c.checked; store.set(key, d); renderPeople(filter); });
  }

  // ---------- Share with Roshan ----------
  function renderInbox() {
    const el = $('#inbox'), cfg = window.STUDIO_CONFIG || {};
    el.innerHTML = `<h2>Share with Roshan</h2>
      <p class="sub">Add anything that could become a post: something you learned today, a question a client asked, an experience, or new photos. Every note helps the next month's content sound more like you.</p>
      <div class="share">
        <div class="card sharecard">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#12233F" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>
          <h3>My notes</h3>
          <p>Add a line or two whenever something comes up: a learning, a client question, an experience or a view on the markets. Newest notes on top.</p>
          <a class="btn" href="${cfg.notesUrl}" target="_blank" rel="noopener">Open my notes</a>
        </div>
        <div class="card sharecard">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#12233F" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M21 17l-5-5-8 7"/></svg>
          <h3>Upload photos</h3>
          <p>Office, client meetings, events, travel or casual photos. On your phone, open the folder in the Google Drive app, tap <b>+</b>, then <b>Upload</b>.</p>
          <a class="btn" href="${cfg.photosUrl}" target="_blank" rel="noopener">Open photo folder</a>
        </div>
      </div>
      <p class="hint" style="margin-top:4px">Both open in Google Drive with your Google account. Please don't include client names, phone numbers, account details or exact amounts.</p>`;
  }

  function renderAll() { renderPlan(); renderIdeas(0); renderPeople(); }

  // Tabs
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('main section').forEach(s => s.classList.toggle('on', s.id === b.dataset.t));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  (async function init() {
    await loadScript('config.js');
    await loadScript('data/manifest.js');
    const ids = window.STUDIO_MANIFEST || [];
    for (const id of ids) await loadScript(`data/months/${id}.js`);
    await loadScript('data/weekly-ideas.js');
    MONTHS = ids.map(id => (window.STUDIO_MONTHS || {})[id]).filter(Boolean);
    if (!MONTHS.length) { $('#plan').innerHTML = '<p class="sub">Content is on its way.</p>'; return; }
    MONTHS.forEach(m => m.posts.forEach(p => POSTS[p.id] = p));
    const saved = store.get('jd-month');
    current = MONTHS.some(m => m.id === saved) ? saved : MONTHS[MONTHS.length - 1].id;
    renderAll(); renderInbox();
  })();
})();
