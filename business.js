/* Business : réservation de postes, événements & billetterie, ambassadeurs, stats partenaire Pro, billets et reçus PDF. Tout est invisible tant que l'admin n'active pas. */
(function () {
  'use strict';
  const { sb, esc, fmt, state, routes, ACT, FORMS, q, view, LS } = TZ;
  Object.assign(TZ.FEATROUTES, { bookings: 'bookings', book: 'bookings', events: 'events', event: 'events', ambassador: 'ambassadors' });
  const me = () => state.session && state.session.user.id;
  const login = (h) => { LS.set('tz_next', h); TZ.go('#/login'); };
  const sheet = (h) => { const s = TZ.$('#sheet'); s.innerHTML = `<div class="sheet-in tall">${h}<button class="btn block" data-act="sheetClose">Fermer</button></div>`; s.hidden = false; };
  const hm = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const money = (v, c) => (+v || 0).toLocaleString('fr-FR') + ' ' + (c || 'USD');
  TZ.moreLinks = (TZ.moreLinks || []).concat([['bookings', '#/bookings', '🕹️', 'Réserver un poste', 'bookings'], ['events', '#/events', '🎟️', 'Événements', 'events'], ['amb', '#/ambassador', '🤝', 'Ambassadeur', 'ambassadors']]);

  // ---------- PDF minimal (sans bibliothèque) : billets, reçus, relevés ----------
  TZ.pdfDoc = (W = 420, H = 595) => {
    const pages = []; let cur = null;
    const enc = (s) => String(s == null ? '' : s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u20AC/g, 'EUR').replace(/\u00A0/g, ' ').replace(/[^\x20-\xFF]/g, '').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    const api = {
      page() { cur = []; pages.push(cur); return api; },
      text(x, y, s, size = 12, bold = false, c = [0, 0, 0]) { cur.push(`${c.join(' ')} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${H - y} Td (${enc(s)}) Tj ET`); return api; },
      rect(x, y, w, h, c = [0, 0, 0]) { cur.push(`${c.join(' ')} rg ${x} ${H - y - h} ${w} ${h} re f`); return api; },
      qr(x, y, size, text) { if (!window.qrcode) return api; const qr = window.qrcode(0, 'M'); qr.addData(text); qr.make(); const n = qr.getModuleCount(), c = size / (n + 2), ops = ['0 0 0 rg']; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) ops.push(`${(x + (k + 1) * c).toFixed(2)} ${(H - (y + (r + 1) * c) - c).toFixed(2)} ${c.toFixed(2)} ${c.toFixed(2)} re`); ops.push('f'); cur.push(ops.join('\n')); return api; },
      build() {
        const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'], kids = [];
        pages.forEach((ops) => { const s = ops.join('\n'); objs.push(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`); const c = objs.length; objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${c} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`); kids.push(objs.length + ' 0 R'); });
        objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
        let out = '%PDF-1.4\n'; const offs = []; objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
        const xr = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
        const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return new Blob([u], { type: 'application/pdf' });
      },
      save(name) { const a = document.createElement('a'); a.href = URL.createObjectURL(api.build()); a.download = name; a.click(); },
    };
    return api;
  };
  const brandHead = (d, W, title, sub) => { d.rect(0, 0, W, 70, [0.02, 0.04, 0.09]).rect(0, 66, W, 4, [0.13, 0.83, 0.93]).text(24, 34, 'TAMZORYA GAMING', 18, true, [1, 1, 1]).text(24, 54, 'Play - Compete - Win', 9, false, [0.13, 0.83, 0.93]); d.text(24, 105, title, 20, true); if (sub) d.text(24, 125, sub, 10, false, [0.4, 0.4, 0.4]); };
  const needQr = async () => { if (!window.qrcode) { try { await TZ.loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'); } catch (e) { /* ignore */ } } };
  ACT.pdfTicket = async (d) => {
    try {
      await needQr(); const r = (await sb.from('reservations').select('*, competitions(name, starts_at, venue_name, city, fee, currency)').eq('id', d.id).maybeSingle()).data; if (!r) return;
      const c = r.competitions || {}, pdf = TZ.pdfDoc().page(); brandHead(pdf, 420, 'BILLET', TZ.RES[r.status]); pdf.text(24, 165, c.name || '', 16, true).text(24, 188, fmt(c.starts_at), 11).text(24, 206, [c.venue_name, c.city].filter(Boolean).join(', '), 11).text(24, 224, 'Frais : ' + money(c.fee, c.currency) + ' (paiement au guichet)', 10, false, [0.3, 0.3, 0.3]);
      pdf.qr(110, 250, 200, 'TZ:' + r.id).text(24, 480, TZ.code(r.id), 22, true).text(24, 505, 'Présente ce QR code au guichet de la salle.', 10, false, [0.4, 0.4, 0.4]).text(24, 560, 'tamzorya gaming - billet personnel et non cessible', 8, false, [0.5, 0.5, 0.5]);
      pdf.save('billet-' + TZ.code(r.id) + '.pdf');
    } catch (e) { TZ.toast('PDF impossible', true); }
  };
  ACT.pdfReceipt = async (d) => {
    try {
      const r = (await sb.from('reservations').select('*, competitions(name, starts_at, currency)').eq('id', d.id).maybeSingle()).data, p = (await sb.from('payments').select('*').eq('reservation_id', d.id).maybeSingle()).data;
      if (!r || !p) return TZ.toast('Reçu disponible après confirmation du paiement', true);
      const c = r.competitions || {}, pdf = TZ.pdfDoc().page(); brandHead(pdf, 420, 'REÇU DE PAIEMENT', 'N° RC-' + String(p.id).slice(0, 8).toUpperCase());
      pdf.text(24, 165, 'Joueur : ' + ((state.profile && (state.profile.gamer_tag || state.profile.display_name)) || ''), 12).text(24, 188, 'Compétition : ' + (c.name || ''), 12).text(24, 211, 'Date de la compétition : ' + fmt(c.starts_at), 12).text(24, 234, 'Réservation : ' + TZ.code(r.id), 12);
      pdf.rect(24, 262, 372, 60, [0.93, 0.97, 1]).text(36, 288, 'Montant reçu', 11, false, [0.3, 0.3, 0.3]).text(36, 311, money(p.amount, p.currency), 20, true).text(24, 350, 'Paiement confirmé le ' + fmt(p.confirmed_at) + ' au guichet.', 10).text(24, 560, 'Document généré automatiquement par TAMZORYA GAMING', 8, false, [0.5, 0.5, 0.5]);
      pdf.save('recu-' + TZ.code(r.id) + '.pdf');
    } catch (e) { TZ.toast('PDF impossible', true); }
  };
  const oldTicket = routes.ticket;
  routes.ticket = async (id) => {
    await oldTicket(id); if (!TZ.feat('documents')) return; const box = TZ.$('.narrow'); if (!box || !box.insertAdjacentHTML) return;
    box.insertAdjacentHTML('beforeend', `<div class="row" style="margin-top:12px"><button class="btn" data-act="pdfTicket" data-id="${esc(id)}">⬇️ Billet PDF</button><button class="btn" data-act="pdfReceipt" data-id="${esc(id)}">🧾 Reçu PDF</button></div>`);
  };

  // ---------- Réservation de postes ----------
  routes.bookings = async () => {
    if (!state.session) return login('#/bookings');
    const rows = await TZ.rpc('my_bookings'), S = { booked: ['Confirmée', 'cy'], checked_in: ['Sur place ✅', 'cy'], cancelled: ['Annulée', 'red'], no_show: ['Absent', 'red'], waitlist: ["File d'attente", 'gold'] };
    TZ.fview('bookings', `<div class="sec"><h1>🕹️ Mes postes</h1><a class="btn primary sm" href="#/book">＋ Réserver</a></div>${rows.map((b) => `<div class="mrow"><div class="mhead"><b>${esc(b.venue)} • ${esc(b.station)}</b><span class="badge ${S[b.status][1]}">${S[b.status][0]}</span></div><small class="muted">${fmt(b.starts_at)} → ${hm(b.ends_at)}${b.platform ? ' • ' + esc(b.platform) : ''}</small>
      <div class="row">${b.status === 'booked' ? `<button class="btn sm" data-act="bkQr" data-id="${b.id}">📲 QR</button>` : ''}${['booked', 'waitlist'].includes(b.status) ? `<button class="btn sm danger" data-act="bkCancel" data-id="${b.id}">Annuler</button>` : ''}</div></div>`).join('') || '<div class="card center muted">Aucune réservation. Réserve ton poste !</div>'}`);
  };
  ACT.bkQr = (d) => { sheet(`<h2 class="center">QR du poste</h2><div id="bkq" class="qr"></div><p class="muted small center">Montre-le au guichet à ton arrivée</p>`); TZ.qr(TZ.$('#bkq'), 'TB:' + d.id); };
  ACT.bkCancel = (d) => { if (confirm('Annuler cette réservation ?')) TZ.run(() => TZ.rpc('cancel_booking', { p_id: d.id }), 'Réservation annulée'); };
  routes.book = async (pid) => {
    if (!state.session) return login('#/book' + (pid ? '/' + pid : ''));
    const st = (await sb.from('venue_stations').select('*, partners(id,name,city)').eq('active', true).order('name')).data || [];
    if (!pid) { const V = {}; st.forEach((s) => { if (s.partners) V[s.partners.id] = s.partners; }); return TZ.fview('bookings', `<div class="row"><a class="btn sm" href="#/bookings">‹</a><h1 style="margin:0">Choisir une salle</h1></div>${Object.values(V).map((v) => `<a class="conv" href="#/book/${v.id}"><div class="cmid"><b>${esc(v.name)}</b><small>${esc(v.city || '')}</small></div>›</a>`).join('') || '<div class="card center muted">Aucune salle ne propose de réservation pour le moment</div>'}`); }
    const list = st.filter((s) => s.partner_id === pid), today = new Date().toISOString().slice(0, 10), hours = Array.from({ length: 15 }, (_, i) => i + 8);
    TZ.fview('bookings', `<div class="row"><a class="btn sm" href="#/book">‹</a><h1 style="margin:0">${esc(list[0] && list[0].partners ? list[0].partners.name : 'Salle')}</h1></div>
      <form class="card" data-form="book" style="margin-top:12px"><select name="station" required><option value="">Poste…</option>${list.map((s) => `<option value="${s.id}">${esc(s.name)}${s.platform ? ' — ' + esc(s.platform) : ''}${s.game ? ' (' + esc(s.game) + ')' : ''}</option>`).join('')}</select>
        <label class="f">Jour<input type="date" name="day" min="${today}" value="${today}" required></label><div class="row nowrap"><select name="hour" style="flex:1">${hours.map((h) => `<option value="${h}">${String(h).padStart(2, '0')}:00</option>`).join('')}</select><select name="len" style="flex:1"><option value="1">1 h</option><option value="2">2 h</option><option value="3">3 h</option></select></div>
        <button class="btn primary xl block">🕹️ Réserver</button><p class="small muted center">Si le créneau est pris, tu rejoins la file d'attente et tu es prévenu si une place se libère. Paiement sur place.</p></form>`);
  };
  FORMS.book = async (f, d) => { try { const [y, m, dd] = String(d.get('day')).split('-').map(Number); const start = new Date(y, m - 1, dd, +d.get('hour'), 0, 0); const r = await TZ.rpc('book_station', { p_station: d.get('station'), p_start: start.toISOString(), p_hours: +d.get('len') }); TZ.toast(r.status === 'waitlist' ? "Créneau pris : tu es en file d'attente ⏳" : 'Poste réservé ✅'); TZ.go('#/bookings'); } catch (e) { TZ.toast(TZ.errMsg(e), true); } };

  // ---------- Événements & billetterie ----------
  routes.events = async () => {
    const rows = await TZ.rpc('list_events');
    TZ.fview('events', `<h1>🎟️ Événements</h1><div class="grid">${rows.filter((e) => e.status !== 'draft').map((e) => `<a class="card ccard" href="#/event/${e.id}">${e.image_url ? `<img class="cimg" src="${esc(e.image_url)}" alt="" loading="lazy">` : '<div class="cimg ph">🎟️</div>'}<div class="cbody2"><h3>${esc(e.title)}</h3><small class="muted">${fmt(e.starts_at)} • ${esc(e.venue_name || '')} ${esc(e.city || '')}</small><div class="row between"><b>${e.price > 0 ? money(e.price, e.currency) : 'Gratuit'}</b><small class="ok">${Math.max(0, e.capacity - e.sold)} places</small></div></div></a>`).join('')}</div>${rows.length ? '' : '<div class="card center muted">Aucun événement pour le moment</div>'}`);
  };
  routes.event = async (id) => {
    const e = (await TZ.rpc('list_events')).find((x) => x.id === id);
    if (!e) return TZ.fview('events', '<div class="card center">Événement introuvable 🤷</div>');
    const t = e.mine ? (await sb.from('event_tickets').select('*').eq('id', e.mine).maybeSingle()).data : null, left = Math.max(0, e.capacity - e.sold), TS = { reserved: 'Réservé — paiement au guichet', paid: 'Payé ✅', checked_in: 'Entrée validée ✅' };
    TZ.fview('events', `<div class="row"><a class="btn sm" href="#/events">‹</a><h1 style="margin:0">${esc(e.title)}</h1></div>${e.image_url ? `<img class="cimg big" src="${esc(e.image_url)}" alt="">` : ''}<p class="muted">${esc(e.description || '')}</p>
      <div class="chips"><span class="chip">📅 ${fmt(e.starts_at)}</span><span class="chip">📍 ${esc(e.venue_name || '')} ${esc(e.city || '')}</span><span class="chip">💵 ${e.price > 0 ? money(e.price, e.currency) : 'Gratuit'}</span><span class="chip">👥 ${left} places</span></div>
      <div class="card glow">${t ? `<div class="center"><span class="badge cy">${TS[t.status] || t.status}</span><p class="small">${t.qty} billet${t.qty > 1 ? 's' : ''}</p>${['paid', 'reserved'].includes(t.status) ? '<div id="evq" class="qr"></div>' : ''}${TZ.feat('documents') ? '<button class="btn sm" data-act="pdfEvent" data-id="' + t.id + '">⬇️ Billet PDF</button>' : ''}${t.status === 'reserved' ? ` <button class="btn sm danger" data-act="tkCancel" data-id="${t.id}">Annuler</button>` : ''}</div>`
        : e.status === 'published' && left > 0 ? (state.session ? `<form data-form="ticket" data-id="${e.id}" class="row nowrap"><select name="qty" style="flex:1">${[1, 2, 3, 4].filter((n) => n <= left).map((n) => `<option value="${n}">${n} billet${n > 1 ? 's' : ''}</option>`).join('')}</select><button class="btn primary" style="flex:2">🎟️ Réserver</button></form><p class="small muted center">Paiement au guichet pour valider le billet.</p>` : `<button class="btn primary xl block" data-act="evLogin" data-id="${e.id}">Se connecter pour réserver</button>`) : '<p class="center muted">Réservations fermées</p>'}</div>`);
    if (t && TZ.$('#evq')) TZ.qr(TZ.$('#evq'), 'TE:' + t.id);
  };
  ACT.evLogin = (d) => login('#/event/' + d.id);
  FORMS.ticket = async (f, d) => { try { await TZ.rpc('reserve_ticket', { p_event: f.dataset.id, p_qty: +d.get('qty') }); TZ.toast('Billet réservé 🎟️'); TZ.route(); } catch (e) { TZ.toast(TZ.errMsg(e), true); } };
  ACT.tkCancel = (d) => TZ.run(() => TZ.rpc('cancel_ticket', { p_ticket: d.id }), 'Billet annulé');
  ACT.pdfEvent = async (d) => { try { await needQr(); const t = (await sb.from('event_tickets').select('*, events(title, starts_at, venue_name, city)').eq('id', d.id).maybeSingle()).data; if (!t) return; const e = t.events || {}, pdf = TZ.pdfDoc().page(); brandHead(pdf, 420, 'BILLET ÉVÉNEMENT', t.qty + ' place(s)'); pdf.text(24, 165, e.title || '', 16, true).text(24, 188, fmt(e.starts_at), 11).text(24, 206, [e.venue_name, e.city].filter(Boolean).join(', '), 11).qr(110, 250, 200, 'TE:' + t.id).text(24, 480, 'TE-' + String(t.id).slice(0, 6).toUpperCase(), 20, true); pdf.save('billet-evenement.pdf'); } catch (x) { TZ.toast('PDF impossible', true); } };

  // ---------- Ambassadeurs ----------
  routes.ambassador = async () => {
    if (!state.session) return login('#/ambassador');
    const s = await TZ.rpc('ambassador_stats'), pct = s.next ? Math.min(100, Math.round(s.confirmed * 100 / s.next)) : 100;
    TZ.fview('ambassadors', `<h1>🤝 Ambassadeur</h1><div class="card glow center">${!s.status ? '<p>Fais grandir la communauté TAMZORYA GAMING et débloque un titre, des paliers et des avantages.</p><button class="btn primary xl block" data-act="ambApply">Devenir ambassadeur</button>' : s.status === 'pending' ? '<span class="badge gold">Candidature en cours d\'examen</span>' : s.status === 'active' ? `<h2>${s.tier ? 'Ambassadeur ' + esc(s.tier) : 'Ambassadeur'}</h2>` : '<span class="badge red">Programme suspendu</span>'}</div>
      <div class="tiles"><div class="tile"><b>${s.confirmed}</b><span>Amis inscrits</span></div><div class="tile"><b>${esc(s.tier || '—')}</b><span>Palier</span></div></div>
      ${s.next ? `<div class="cond"><div class="row between"><b>Prochain palier</b><small>${s.confirmed} / ${s.next}</small></div><div class="pbar"><i style="width:${pct}%"></i></div></div>` : ''}${s.status === 'active' ? '<button class="btn primary block" data-act="share" data-id="">📣 Partager mon lien</button>' : ''}`);
  };
  ACT.ambApply = () => TZ.run(() => TZ.rpc('apply_ambassador'), 'Candidature envoyée ✅');

  // ---------- Espace partenaire : postes, statistiques Pro, scan ----------
  const oldPartner = routes.partner;
  routes.partner = async (tab, arg) => {
    await oldPartner(tab, arg); const side = TZ.$('.side'), main = TZ.$('.main'), m = state.members[0]; if (!side || !main || !m || !side.insertAdjacentHTML) return;
    if (TZ.features.has('bookings')) side.insertAdjacentHTML('beforeend', `<a href="#/partner/stations" class="${tab === 'stations' ? 'on' : ''}"><span class="i">🕹️</span><span>Postes</span></a>`);
    if (TZ.features.has('partner_pro')) side.insertAdjacentHTML('beforeend', `<a href="#/partner/stats" class="${tab === 'stats' ? 'on' : ''}"><span class="i">📊</span><span>Stats</span></a>`);
    try { if (tab === 'stations' && TZ.features.has('bookings')) main.innerHTML = await stationsHtml(m.partner_id); if (tab === 'stats' && TZ.features.has('partner_pro')) main.innerHTML = await statsHtml(m.partner_id, +arg || 30); } catch (e) { main.innerHTML = `<p class="err center">${esc(TZ.errMsg(e))}</p>`; }
  };
  const stationsHtml = async (pid) => {
    const [st, bk] = await Promise.all([sb.from('venue_stations').select('*').eq('partner_id', pid).order('name').then((r) => r.data || []), TZ.rpc('partner_bookings', { p_partner: pid, p_day: new Date().toISOString().slice(0, 10) })]);
    return `<h1>🕹️ Postes</h1><details class="card"><summary>＋ Ajouter un poste</summary><form data-form="station" data-p="${pid}" style="margin-top:10px"><input name="name" required placeholder="Nom (ex : PS5 #1)"><input name="platform" placeholder="Plateforme (PS5, PC…)"><input name="game" placeholder="Jeu principal"><button class="btn primary block">Ajouter</button></form></details>
      ${st.map((s) => `<div class="conv"><div class="cmid"><b>${esc(s.name)}</b><small>${esc(s.platform || '')} ${esc(s.game || '')}</small></div><button class="btn sm" data-act="stToggle" data-id="${s.id}" data-v="${!s.active}">${s.active ? 'Désactiver' : 'Activer'}</button></div>`).join('') || '<div class="card center muted">Aucun poste</div>'}
      <div class="sec"><h2>Aujourd'hui</h2><button class="btn sm" data-act="noShow" data-p="${pid}">Marquer les absents</button></div>${bk.map((b) => `<div class="conv"><div class="cmid"><b>${esc(b.player)}</b><small>${esc(b.station)} • ${hm(b.starts_at)}–${hm(b.ends_at)} • ${b.status}</small></div>${b.status === 'booked' ? `<button class="btn sm primary" data-act="bkIn" data-id="${b.id}">✅ Arrivé</button>` : ''}</div>`).join('') || '<div class="card center muted">Aucune réservation aujourd\'hui</div>'}`;
  };
  FORMS.station = (f, d) => TZ.run(() => q(sb.from('venue_stations').insert({ partner_id: f.dataset.p, name: d.get('name'), platform: d.get('platform') || null, game: d.get('game') || null })), 'Poste ajouté');
  ACT.stToggle = (d) => TZ.run(() => q(sb.from('venue_stations').update({ active: d.v === 'true' }).eq('id', d.id)), 'Mis à jour');
  ACT.bkIn = (d) => TZ.run(() => TZ.rpc('booking_checkin', { p_id: d.id }), 'Arrivée validée ✅');
  ACT.noShow = async (d) => { try { const n = await TZ.rpc('mark_no_shows', { p_partner: d.p }); TZ.toast(n + ' absent(s) marqué(s)'); TZ.route(); } catch (e) { TZ.toast(TZ.errMsg(e), true); } };
  const statsHtml = async (pid, days) => {
    const s = await TZ.rpc('partner_stats', { p_partner: pid, p_days: days }); TZ._pstats = s;
    const rev = {}; s.competitions.forEach((c) => { rev[c.currency] = (rev[c.currency] || 0) + (+c.revenue || 0); });
    const max = Math.max(1, ...s.daily.map((d) => d.n)), conf = s.competitions.reduce((a, c) => a + c.confirmed, 0), pend = s.competitions.reduce((a, c) => a + c.pending, 0);
    return `<div class="sec"><h1>📊 Statistiques</h1><span class="row">${[7, 30, 90].map((n) => `<a class="chip2 ${n === days ? 'on' : ''}" href="#/partner/stats/${n}">${n} j</a>`).join('')}</span></div>
      <div class="tiles"><div class="tile"><b>${conf}</b><span>Inscrits confirmés</span></div><div class="tile"><b>${pend}</b><span>À encaisser</span></div><div class="tile"><b>${s.unique_players}</b><span>Joueurs uniques</span></div><div class="tile"><b>${s.presence}</b><span>Présences (QR)</span></div></div>
      <div class="card"><h3>💰 Revenus encaissés</h3>${Object.entries(rev).map(([c, v]) => `<div class="row between"><span>${esc(c)}</span><b>${money(v, c)}</b></div>`).join('') || '<span class="muted">Aucun encaissement</span>'}</div>
      <div class="card"><h3>📈 Réservations par jour</h3><div class="bars">${s.daily.map((d) => `<div class="bar" title="${d.day} : ${d.n}"><i style="height:${Math.round(d.n * 100 / max)}%"></i><small>${new Date(d.day).getDate()}</small></div>`).join('') || '<span class="muted">Pas de données</span>'}</div></div>
      <div class="card scroll"><h3>🏆 Compétitions</h3><table><tr><th>Nom</th><th>Inscrits</th><th>Attente</th><th>Revenu</th></tr>${s.competitions.map((c) => `<tr><td>${esc(c.name)}</td><td>${c.confirmed}/${c.max}</td><td>${c.pending}</td><td>${money(c.revenue, c.currency)}</td></tr>`).join('')}</table></div>
      <div class="row"><button class="btn" data-act="statCsv">⬇️ Excel (CSV)</button><button class="btn" data-act="statPdf">⬇️ Relevé PDF</button></div>`;
  };
  ACT.statCsv = () => { const s = TZ._pstats; if (!s) return; TZ.csv('statistiques-salle.csv', [['Compétition', 'Date', 'Statut', 'Places', 'Confirmés', 'En attente', 'Revenu', 'Devise'], ...s.competitions.map((c) => [c.name, c.date, c.status, c.max, c.confirmed, c.pending, c.revenue, c.currency])]); };
  ACT.statPdf = () => { const s = TZ._pstats; if (!s) return; const pdf = TZ.pdfDoc(595, 842).page(); brandHead(pdf, 595, 'RELEVÉ D\'ACTIVITÉ', 'Édité le ' + fmt(new Date())); let y = 160; pdf.text(24, y, 'Compétition', 10, true).text(300, y, 'Confirmés', 10, true).text(380, y, 'Attente', 10, true).text(450, y, 'Revenu', 10, true); y += 18;
    s.competitions.slice(0, 32).forEach((c) => { pdf.text(24, y, String(c.name).slice(0, 38), 10).text(300, y, c.confirmed + '/' + c.max, 10).text(380, y, c.pending, 10).text(450, y, money(c.revenue, c.currency), 10); y += 18; }); pdf.save('releve-activite.pdf'); };

  // ---------- Administration : événements & ambassadeurs ----------
  const names = async (ids) => { const M = {}; if (ids.length) ((await sb.from('profiles').select('id,display_name,gamer_tag').in('id', ids)).data || []).forEach((p) => { M[p.id] = p.gamer_tag || p.display_name; }); return M; };
  TZ.adminEvents = async (arg) => {
    let evs; try { evs = await q(sb.from('events').select('*').order('starts_at', { ascending: false })); } catch (e) { return '<div class="card center muted">Exécute d\'abord la migration 014</div>'; }
    if (arg && arg !== 'new') {
      const e = evs.find((x) => x.id === arg); if (!e) return '<div class="card center">Introuvable</div>'; const ts = (await sb.from('event_tickets').select('*').eq('event_id', arg).order('created_at')).data || [], N = await names(ts.map((t) => t.user_id));
      return `<div class="row"><a class="btn sm" href="#/admin/events">‹</a><h1 style="margin:0">${esc(e.title)}</h1></div><div class="chips"><span class="badge">${e.status}</span><span class="chip">📅 ${fmt(e.starts_at)}</span><span class="chip">🎟️ ${ts.filter((t) => t.status !== 'cancelled').reduce((a, t) => a + t.qty, 0)} / ${e.capacity}</span></div>
        <div class="row">${e.status === 'draft' ? `<button class="btn sm primary" data-act="evStatus" data-id="${e.id}" data-s="published">🚀 Publier</button>` : ''}${e.status === 'published' ? `<button class="btn sm" data-act="evStatus" data-id="${e.id}" data-s="closed">Fermer les ventes</button>` : ''}${e.status !== 'cancelled' ? `<button class="btn sm danger" data-act="evStatus" data-id="${e.id}" data-s="cancelled">Annuler</button>` : ''}</div>
        <h3 class="sechead">Billets</h3>${ts.map((t) => `<div class="conv"><div class="cmid"><b>${esc(N[t.user_id])}</b><small>${t.qty} billet(s) • ${t.status}${t.amount != null ? ' • ' + t.amount : ''}</small></div>${t.status === 'reserved' ? `<button class="btn sm primary" data-act="tkPay" data-id="${t.id}" data-a="${(+e.price || 0) * t.qty}">💵 Encaisser</button>` : ''}${t.status === 'paid' ? `<button class="btn sm" data-act="tkIn" data-id="${t.id}">✅ Entrée</button>` : ''}</div>`).join('') || '<div class="card center muted">Aucun billet</div>'}`;
    }
    if (arg === 'new') { const partners = (await sb.from('partners').select('id,name').eq('kind', 'venue').order('name')).data || []; return `<div class="row"><a class="btn sm" href="#/admin/events">‹</a><h1 style="margin:0">Nouvel événement</h1></div><form class="card" data-form="event"><input name="title" required placeholder="Titre (ex : Finale KING ARENA)"><textarea name="description" rows="3" placeholder="Description"></textarea><label class="f">Image<input type="file" name="image" accept="image/*"></label><input name="venue" placeholder="Lieu"><input name="city" placeholder="Ville"><select name="partner"><option value="">Organisé par TAMZORYA GAMING</option>${partners.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><label class="f">Date<input type="datetime-local" name="at" required></label><div class="row nowrap"><input type="number" name="cap" min="1" placeholder="Places" required style="flex:1"><input type="number" name="price" min="0" step="0.01" placeholder="Prix" value="0" style="flex:1"><input name="cur" value="USD" style="flex:1"></div><button class="btn primary block">Créer</button></form>`; }
    return `<div class="sec"><h1>🎟️ Événements</h1><a class="btn primary sm" href="#/admin/events/new">＋ Nouveau</a></div>${evs.map((e) => `<a class="conv" href="#/admin/events/${e.id}"><div class="cmid"><b>${esc(e.title)}</b><small>${fmt(e.starts_at)} • ${e.capacity} places</small></div><span class="badge">${e.status}</span></a>`).join('') || '<div class="card center muted">Aucun événement</div>'}`;
  };
  FORMS.event = (f, d) => TZ.run(async () => { const img = d.get('image'); const row = await q(sb.from('events').insert({ title: d.get('title'), description: d.get('description') || null, image_url: img && img.size ? await TZ.upload('posters', img) : null, venue_name: d.get('venue') || null, city: d.get('city') || null, partner_id: d.get('partner') || null, starts_at: new Date(d.get('at')).toISOString(), capacity: +d.get('cap'), price: +d.get('price') || 0, currency: d.get('cur') || 'USD', created_by: me() }).select('id').single()); TZ.go('#/admin/events/' + row.id); }, 'Événement créé');
  ACT.evStatus = (d) => { if (d.s === 'cancelled' && !confirm('Annuler cet événement ?')) return; TZ.run(() => q(sb.from('events').update({ status: d.s }).eq('id', d.id)), 'Mis à jour'); };
  ACT.tkPay = (d) => { const a = prompt('Montant encaissé :', d.a); if (a === null) return; TZ.run(() => TZ.rpc('ticket_confirm', { p_ticket: d.id, p_amount: +a }), 'Paiement confirmé ✅'); };
  ACT.tkIn = (d) => TZ.run(() => TZ.rpc('ticket_checkin', { p_ticket: d.id }), 'Entrée validée ✅');
  TZ.adminAmb = async () => {
    let rows; try { rows = await q(sb.from('ambassadors').select('*').order('applied_at', { ascending: false })); } catch (e) { return '<div class="card center muted">Exécute d\'abord la migration 014</div>'; }
    const N = await names(rows.map((r) => r.user_id));
    return `<h1>🤝 Ambassadeurs</h1>${rows.map((r) => `<div class="conv"><div class="cmid"><b>${esc(N[r.user_id])}</b><small>${fmt(r.applied_at)}</small></div><span class="badge ${r.status === 'active' ? 'cy' : 'gold'}">${r.status}</span>${r.status !== 'active' ? `<button class="btn sm primary" data-act="ambSet" data-u="${r.user_id}" data-s="active">Approuver</button>` : ''}${r.status !== 'revoked' ? `<button class="btn sm danger" data-act="ambSet" data-u="${r.user_id}" data-s="revoked">Révoquer</button>` : ''}</div>`).join('') || '<div class="card center muted">Aucune candidature</div>'}`;
  };
  ACT.ambSet = (d) => TZ.run(() => q(sb.from('ambassadors').update({ status: d.s }).eq('user_id', d.u)), 'Mis à jour');

  const prev = TZ.profileExtras;
  TZ.profileExtras = async () => (prev ? await prev() : '') + (TZ.feat('bookings') || TZ.feat('events') || TZ.feat('ambassadors') ? `<div class="uni" style="margin-bottom:18px">${[['bookings', '#/bookings', '🕹️', 'Mes postes'], ['events', '#/events', '🎟️', 'Événements'], ['ambassadors', '#/ambassador', '🤝', 'Ambassadeur']].filter((x) => TZ.feat(x[0])).map((x) => `<a class="uni-i" href="${x[1]}"><span>${x[2]}</span>${x[3]}</a>`).join('')}</div>` : '');
})();
