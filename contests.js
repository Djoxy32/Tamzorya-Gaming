/* Concours à conditions + vitrines de marques / sponsors. Invisibles tant que l'admin n'active pas. */
(function () {
  'use strict';
  const { sb, esc, fmt, state, routes, ACT, FORMS, q, view, LS } = TZ;
  TZ.FEATROUTES.contests = 'contests'; TZ.FEATROUTES.contest = 'contests'; TZ.FEATROUTES.brands = 'brands'; TZ.FEATROUTES.brand = 'brands';
  const login = (h) => { LS.set('tz_next', h); TZ.go('#/login'); };
  const KIND = { raffle: '🎲 Tirage au sort parmi les participants éligibles', ranking: '🏅 Les meilleurs au classement gagnent', first: '⚡ Les premiers à remplir les conditions gagnent' };
  const METRIC = { xp: 'XP gagnés', points: 'Points officiels', wins: 'Victoires', matches: 'Matchs joués', tournaments: 'Tournois joués', invites: 'Amis invités', posts: 'Publications', level: 'Niveau atteint' };
  const LEVELS = ['Débutant', 'Amateur', 'Pro', 'Elite', 'Légende'];
  const ST = { draft: ['Brouillon', 'gold'], open: ['En cours', 'cy'], closed: ['Clôturé', ''], drawn: ['Terminé', ''], cancelled: ['Annulé', 'red'] };
  const left = (d) => { const ms = new Date(d) - Date.now(); if (ms <= 0) return 'Terminé'; const j = Math.floor(ms / 864e5); return j > 0 ? `${j} j ${Math.floor(ms % 864e5 / 36e5)} h` : `${Math.floor(ms / 36e5)} h ${Math.floor(ms % 36e5 / 6e4)} min`; };
  const val = (m, v) => m === 'level' ? (LEVELS[v - 1] || v) : v;
  const safeUrl = (u) => (u && /^https:\/\//i.test(u)) ? esc(u) : '';

  TZ.contestCard = (c) => `<a class="card ccard" href="#/contest/${esc(c.id)}">${c.image_url ? `<img class="cimg" src="${esc(c.image_url)}" alt="" loading="lazy">` : '<div class="cimg ph">🎁</div>'}<div class="cbody2"><h3>${esc(c.title)}</h3><p class="prize">🎁 ${esc(c.prize)}</p>
    ${c.sponsor ? `<small class="muted">🤝 Offert par ${esc(c.sponsor)}</small>` : ''}<div class="row between"><span class="badge ${(ST[c.status] || [])[1] || ''}">${c.joined ? '✅ Inscrit' : (ST[c.status] || [c.status])[0]}</span><small class="ok">${c.status === 'open' ? '⏳ ' + left(c.ends_at) : ''}</small></div></div></a>`;

  routes.contests = async (tab = 'open') => {
    const rows = await TZ.rpc('list_contests'), list = rows.filter((c) => tab === 'open' ? c.status === 'open' : ['closed', 'drawn'].includes(c.status));
    TZ.fview('contests', `<h1>🎁 Concours</h1>${TZ.tabs('contests', [['open', 'En cours'], ['done', 'Terminés']], tab)}<div class="grid">${list.map(TZ.contestCard).join('')}</div>${list.length ? '' : '<div class="card center muted">Aucun concours pour le moment</div>'}`);
  };

  routes.contest = async (id) => {
    const d = await TZ.rpc('contest_detail', { p_id: id });
    if (!d) return TZ.fview('contests', '<div class="card center">Concours introuvable 🤷</div>');
    let prog = []; if (state.session) { try { prog = await TZ.rpc('contest_progress', { p_contest: id }); } catch (e) { /* ignore */ } }
    const open = d.status === 'open' && new Date(d.ends_at) > Date.now(), met = prog.length === 0 || prog.every((p) => p.met);
    let cta;
    if (!state.session) cta = `<button class="btn primary xl block" data-act="ctLogin" data-id="${esc(id)}">Se connecter pour participer</button>`;
    else if (d.entry_status === 'winner') cta = '<div class="notice center">🎉 <b>Tu as gagné !</b> TAMZORYA GAMING te contactera pour la remise du lot.</div>';
    else if (d.entry_status === 'disqualified') cta = '<div class="notice center">Participation non retenue.</div>';
    else if (open && !d.joined) cta = `<button class="btn primary xl block" data-act="ctJoin" data-id="${esc(id)}">🎁 Participer</button>`;
    else if (open && d.entry_status === 'eligible') cta = '<div class="notice center">✅ Conditions remplies — tu es dans le tirage.</div>';
    else if (open && d.joined) cta = met ? `<button class="btn primary xl block" data-act="ctClaim" data-id="${esc(id)}">✅ Valider ma participation</button>` : '<div class="notice center">Continue : remplis toutes les conditions avant la date limite.</div>';
    else if (d.joined) cta = '<div class="notice center">Le tirage est terminé.</div>';
    else cta = '';
    TZ.fview('contests', `<div class="row"><a class="btn sm" href="#/contests">‹</a><span class="badge ${(ST[d.status] || [])[1] || ''}">${(ST[d.status] || [d.status])[0]}</span></div>
      ${d.image ? `<img class="cimg big" src="${esc(d.image)}" alt="">` : ''}<h1>${esc(d.title)}</h1><p class="prize big">🎁 ${esc(d.prize)}</p>${d.sponsor ? `<p class="muted">🤝 Offert par <b>${esc(d.sponsor)}</b></p>` : ''}
      ${d.description ? `<p class="muted">${esc(d.description)}</p>` : ''}
      <div class="chips"><span class="chip">📅 Jusqu'au ${fmt(d.ends_at)}</span>${open ? `<span class="chip">⏳ ${left(d.ends_at)}</span>` : ''}<span class="chip">🏆 ${d.winners_count} gagnant${d.winners_count > 1 ? 's' : ''}</span><span class="chip">👥 ${d.participants} participant${d.participants > 1 ? 's' : ''}</span></div>
      <p class="small muted">${esc(KIND[d.kind])}${d.kind === 'ranking' && d.rank_metric ? ' (' + esc(METRIC[d.rank_metric]) + ')' : ''}</p>
      <div class="card glow">${cta}</div>
      ${prog.length ? `<section class="rsec"><h3 class="sechead">📋 Conditions</h3>${prog.map((p) => { const pct = Math.min(100, Math.round(p.value * 100 / p.target)); return `<div class="cond ${p.met ? 'ok' : ''}"><div class="row between"><b>${p.met ? '✅' : '⬜'} ${esc(p.label)}</b><small>${esc(val(p.metric, p.value))} / ${esc(val(p.metric, p.target))}</small></div><div class="pbar"><i style="width:${pct}%"></i></div></div>`; }).join('')}</section>` : ''}
      ${d.winners && d.winners.length ? `<section class="rsec"><h3 class="sechead">🏆 Gagnants</h3>${d.winners.map((w) => `<div class="conv">${w.avatar ? `<img class="av" src="${esc(w.avatar)}" alt="">` : `<span class="av">${esc(String(w.name).slice(0, 1).toUpperCase())}</span>`}<div class="cmid"><b>${esc(w.name)}</b></div><span class="badge cy">#${w.place}</span></div>`).join('')}</section>` : ''}`);
  };
  ACT.ctLogin = (d) => login('#/contest/' + d.id);
  ACT.ctJoin = (d) => TZ.run(() => TZ.rpc('join_contest', { p_id: d.id }), 'Participation enregistrée 🎁');
  ACT.ctClaim = (d) => TZ.run(() => TZ.rpc('claim_contest', { p_id: d.id }), 'Conditions validées ✅');

  // ---------- Marques ----------
  const offerCard = (o) => `<div class="card ccard">${o.image_url ? `<img class="cimg" src="${esc(o.image_url)}" alt="" loading="lazy">` : '<div class="cimg ph">🏷️</div>'}<div class="cbody2"><small class="muted">${esc(o.partners && o.partners.name)}</small><h3>${esc(o.title)}</h3>${o.description ? `<p class="small muted">${esc(o.description)}</p>` : ''}${safeUrl(o.link_url) ? `<a class="btn sm primary" target="_blank" rel="noopener noreferrer" href="${safeUrl(o.link_url)}">Voir l'offre ›</a>` : ''}</div></div>`;
  routes.brands = async () => {
    const brands = (await sb.from('partners').select('*').eq('kind', 'brand').eq('status', 'active').eq('is_public_validated', true).order('name')).data || [];
    const offers = (await sb.from('brand_offers').select('*, partners(name)').order('created_at', { ascending: false }).limit(12)).data || [];
    TZ.fview('brands', `<h1>🏷️ Marques</h1>${offers.length ? `<div class="sec"><h2>Offres du moment</h2></div><div class="hscroll">${offers.map(offerCard).join('')}</div>` : ''}
      <div class="sec"><h2>Nos marques partenaires</h2></div><div class="grid">${brands.map((b) => `<a class="card row nowrap" href="#/brand/${b.id}">${b.logo_url ? `<img class="av big" src="${esc(b.logo_url)}" alt="">` : '<span class="av big">🏷️</span>'}<div class="cmid"><b>${esc(b.name)}</b><small>${esc(b.description || '')}</small></div></a>`).join('')}</div>
      ${brands.length ? '' : '<div class="card center muted">Les marques partenaires arrivent bientôt</div>'}`);
  };
  routes.brand = async (id) => {
    const b = (await sb.from('partners').select('*').eq('id', id).eq('kind', 'brand').maybeSingle()).data;
    if (!b) return TZ.fview('brands', '<div class="card center">Marque introuvable 🤷</div>');
    const offers = (await sb.from('brand_offers').select('*, partners(name)').eq('partner_id', id).order('created_at', { ascending: false })).data || [];
    TZ.fview('brands', `<div class="row"><a class="btn sm" href="#/brands">‹</a>${b.logo_url ? `<img class="av big" src="${esc(b.logo_url)}" alt="">` : ''}<h1 style="margin:0">${esc(b.name)}</h1></div>${b.description ? `<p class="muted">${esc(b.description)}</p>` : ''}
      ${safeUrl(b.website) ? `<a class="btn" target="_blank" rel="noopener noreferrer" href="${safeUrl(b.website)}">🌐 Site officiel</a>` : ''}<div class="sec"><h2>Offres</h2></div><div class="grid">${offers.map(offerCard).join('') || '<div class="card center muted">Aucune offre pour le moment</div>'}</div>`);
  };

  // ---------- Administration : concours ----------
  const names = async (ids) => { const M = {}; if (ids.length) ((await sb.from('profiles').select('id,display_name,gamer_tag').in('id', ids)).data || []).forEach((p) => { M[p.id] = p.gamer_tag || p.display_name; }); return M; };
  const dt = (d) => d ? new Date(new Date(d) - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '';
  TZ.adminContests = async (arg) => {
    let all; try { all = await q(sb.from('contests').select('*').order('created_at', { ascending: false })); } catch (e) { return '<div class="card center muted">Exécute d\'abord la migration 012</div>'; }
    const partners = (await sb.from('partners').select('id,name,kind').order('name')).data || [];
    if (arg === 'new' || (arg && arg.startsWith('e-'))) {
      const c = arg === 'new' ? { kind: 'raffle', winners_count: 1 } : all.find((x) => x.id === arg.slice(2)) || {}, rules = c.id ? ((await sb.from('contest_rules').select('*').eq('contest_id', c.id)).data || []) : [];
      const rrow = (i) => { const r = rules[i] || {}; return `<div class="row nowrap"><select name="m${i}" style="flex:2"><option value="">— condition ${i + 1} —</option>${Object.entries(METRIC).map(([k, l]) => `<option value="${k}" ${r.metric === k ? 'selected' : ''}>${l}</option>`).join('')}</select><input name="t${i}" type="number" min="1" placeholder="Objectif" value="${r.target ?? ''}" style="flex:1"></div>`; };
      return `<div class="row"><a class="btn sm" href="#/admin/contests">‹</a><h1 style="margin:0">${c.id ? 'Modifier' : 'Nouveau'} concours</h1></div>
        <form class="card" data-form="contest" data-id="${esc(c.id || '')}" data-img="${esc(c.image_url || '')}"><input name="title" required placeholder="Titre (ex : Gagne un iPhone 16)" value="${esc(c.title || '')}"><input name="prize" required placeholder="Lot (ex : iPhone 16 128 Go)" value="${esc(c.prize || '')}">
        <textarea name="description" rows="3" placeholder="Description">${esc(c.description || '')}</textarea><label class="f">Image<input type="file" name="image" accept="image/*"></label>
        <select name="sponsor"><option value="">Organisé par TAMZORYA GAMING</option>${partners.map((p) => `<option value="${p.id}" ${c.sponsor_id === p.id ? 'selected' : ''}>${p.kind === 'brand' ? '🏷️' : '🏢'} ${esc(p.name)}</option>`).join('')}</select>
        <select name="kind"><option value="raffle" ${c.kind === 'raffle' ? 'selected' : ''}>${KIND.raffle}</option><option value="ranking" ${c.kind === 'ranking' ? 'selected' : ''}>${KIND.ranking}</option><option value="first" ${c.kind === 'first' ? 'selected' : ''}>${KIND.first}</option></select>
        <select name="rank_metric"><option value="">Critère de classement (si « meilleurs »)</option>${Object.entries(METRIC).filter(([k]) => k !== 'level').map(([k, l]) => `<option value="${k}" ${c.rank_metric === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <div class="row nowrap"><label class="f" style="flex:1">Début<input type="datetime-local" name="starts" required value="${dt(c.starts_at || new Date())}"></label><label class="f" style="flex:1">Fin<input type="datetime-local" name="ends" required value="${dt(c.ends_at)}"></label></div>
        <label class="f">Nombre de gagnants<input type="number" name="winners" min="1" max="100" value="${c.winners_count || 1}"></label><h3 class="sechead">Conditions (toutes à remplir avant la date de fin)</h3>${[0, 1, 2, 3, 4].map(rrow).join('')}<button class="btn primary block">Enregistrer</button></form>`;
    }
    if (arg) {
      const c = all.find((x) => x.id === arg); if (!c) return '<div class="card center">Introuvable</div>';
      const ents = (await sb.from('contest_entries').select('*').eq('contest_id', arg).order('joined_at')).data || [], N = await names(ents.map((e) => e.user_id));
      const b = (s, l, cls = '') => `<button class="btn sm ${cls}" data-act="cStatus" data-id="${c.id}" data-s="${s}">${l}</button>`;
      return `<div class="row"><a class="btn sm" href="#/admin/contests">‹</a><h1 style="margin:0">${esc(c.title)}</h1></div><div class="chips"><span class="badge ${(ST[c.status] || [])[1] || ''}">${(ST[c.status] || [c.status])[0]}</span><span class="chip">🎁 ${esc(c.prize)}</span><span class="chip">📅 ${fmt(c.ends_at)}</span><span class="chip">👥 ${ents.length}</span></div>
        <div class="card"><div class="row"><a class="btn sm" href="#/admin/contests/e-${c.id}">✏️ Modifier</a><a class="btn sm" href="#/contest/${c.id}">👁️ Aperçu</a>${c.status === 'draft' ? b('open', '🚀 Publier', 'primary') : ''}${c.status === 'open' ? b('closed', '⏸ Clôturer') : ''}${c.status === 'closed' ? b('open', '↩ Rouvrir') : ''}
        ${['open', 'closed'].includes(c.status) ? `<button class="btn sm primary" data-act="cDraw" data-id="${c.id}">🎲 Désigner les gagnants</button>` : ''}${['draft', 'open', 'closed'].includes(c.status) ? b('cancelled', '✖ Annuler', 'danger') : ''}<button class="btn sm danger" data-act="cDel" data-id="${c.id}">🗑️</button></div></div>
        <h3 class="sechead">Participants</h3>${ents.map((e) => `<div class="conv"><div class="cmid"><b>${esc(N[e.user_id] || '?')}</b><small>${{ registered: 'Inscrit', eligible: 'Éligible', winner: '🏆 Gagnant #' + e.place, disqualified: 'Écarté' }[e.status]}${e.delivered ? ' • lot remis ✅' : ''}</small></div>
          ${e.status === 'winner' ? `<button class="btn sm" data-act="cDeliver" data-c="${c.id}" data-u="${e.user_id}" data-v="${!e.delivered}">${e.delivered ? 'Annuler remise' : '📦 Lot remis'}</button>` : ''}${e.status !== 'disqualified' && e.status !== 'winner' ? `<button class="btn sm danger" data-act="cDisq" data-c="${c.id}" data-u="${e.user_id}">Écarter</button>` : ''}</div>`).join('') || '<div class="card center muted">Aucun participant</div>'}`;
    }
    return `<div class="sec"><h1>🎁 Concours</h1><a class="btn primary sm" href="#/admin/contests/new">＋ Nouveau</a></div>${all.map((c) => `<a class="conv" href="#/admin/contests/${c.id}"><div class="cmid"><b>${esc(c.title)}</b><small>${esc(c.prize)} • ${fmt(c.ends_at)}</small></div><span class="badge ${(ST[c.status] || [])[1] || ''}">${(ST[c.status] || [c.status])[0]}</span></a>`).join('') || '<div class="card center muted">Aucun concours. Crée le premier !</div>'}`;
  };
  FORMS.contest = (f, d) => TZ.run(async () => {
    let img = f.dataset.img || null; const file = d.get('image'); if (file && file.size) img = await TZ.upload('posters', file);
    const row = { title: d.get('title'), prize: d.get('prize'), description: d.get('description') || null, image_url: img, sponsor_id: d.get('sponsor') || null, kind: d.get('kind'), rank_metric: d.get('rank_metric') || null, starts_at: new Date(d.get('starts')).toISOString(), ends_at: new Date(d.get('ends')).toISOString(), winners_count: +d.get('winners') || 1 };
    if (row.kind === 'ranking' && !row.rank_metric) throw new Error('Choisis le critère de classement');
    let id = f.dataset.id; if (id) await q(sb.from('contests').update(row).eq('id', id)); else { row.created_by = state.session.user.id; id = (await q(sb.from('contests').insert(row).select('id').single())).id; }
    await q(sb.from('contest_rules').delete().eq('contest_id', id));
    const rules = [0, 1, 2, 3, 4].filter((i) => d.get('m' + i) && +d.get('t' + i) > 0).map((i) => ({ contest_id: id, metric: d.get('m' + i), target: +d.get('t' + i), label: METRIC[d.get('m' + i)] }));
    if (rules.length) await q(sb.from('contest_rules').insert(rules)); TZ.go('#/admin/contests/' + id);
  }, 'Concours enregistré ✅');
  ACT.cStatus = (d) => { if (d.s === 'cancelled' && !confirm('Annuler ce concours ?')) return; TZ.run(() => q(sb.from('contests').update({ status: d.s }).eq('id', d.id)), 'Statut mis à jour'); };
  ACT.cDraw = async (d) => { if (!confirm('Désigner les gagnants maintenant ? Cette action est définitive.')) return;
    try { const n = await TZ.rpc('draw_contest', { p_id: d.id, p_force: false }); TZ.toast(n + ' gagnant(s) désigné(s) 🎉'); TZ.route(); } catch (e) { if (/pas encore terminé/.test(e.message) && confirm('Le concours n\'est pas encore terminé. Tirer quand même ?')) TZ.run(() => TZ.rpc('draw_contest', { p_id: d.id, p_force: true }), 'Gagnants désignés 🎉'); else TZ.toast(TZ.errMsg(e), true); } };
  ACT.cDeliver = (d) => TZ.run(() => q(sb.from('contest_entries').update({ delivered: d.v === 'true' }).eq('contest_id', d.c).eq('user_id', d.u)), 'Mis à jour');
  ACT.cDisq = (d) => { const n = prompt('Motif :'); if (n === null) return; TZ.run(() => q(sb.from('contest_entries').update({ status: 'disqualified', note: n }).eq('contest_id', d.c).eq('user_id', d.u)), 'Participant écarté'); };
  ACT.cDel = (d) => { if (confirm('Supprimer ce concours et ses participations ?')) TZ.run(async () => { await q(sb.from('contests').delete().eq('id', d.id)); TZ.go('#/admin/contests'); }, 'Supprimé'); };

  // ---------- Administration : marques ----------
  TZ.adminBrands = async () => {
    let brands; try { brands = await q(sb.from('partners').select('*').eq('kind', 'brand').order('name')); } catch (e) { return '<div class="card center muted">Exécute d\'abord la migration 012</div>'; }
    const offers = (await sb.from('brand_offers').select('*').order('created_at', { ascending: false })).data || [];
    return `<h1>🏷️ Marques & sponsors</h1><details class="card" open><summary>＋ Nouvelle marque</summary><form data-form="brand" style="margin-top:10px"><input name="name" required placeholder="Nom de la marque"><textarea name="description" rows="2" placeholder="Présentation courte"></textarea><input name="website" placeholder="Site officiel (https://…)"><label class="f">Logo<input type="file" name="logo" accept="image/*"></label><button class="btn primary block">Créer la marque</button></form></details>
      ${brands.map((b) => `<details class="card"><summary>${b.logo_url ? `<img class="av" src="${esc(b.logo_url)}" alt="" style="vertical-align:middle;margin-right:8px">` : '🏷️ '}${esc(b.name)} <span class="badge ${b.status === 'active' ? 'cy' : 'gold'}">${b.status === 'active' ? 'Visible' : 'Masquée'}</span></summary>
        <div class="row" style="margin:10px 0"><button class="btn sm" data-act="brandToggle" data-id="${b.id}" data-v="${b.status === 'active' ? 'suspended' : 'active'}">${b.status === 'active' ? 'Masquer' : 'Afficher'}</button></div>
        ${offers.filter((o) => o.partner_id === b.id).map((o) => `<div class="conv"><div class="cmid"><b>${esc(o.title)}</b><small>${o.active ? '🟢 Active' : '⚪ Inactive'}${o.ends_at ? ' • jusqu\'au ' + fmt(o.ends_at) : ''}</small></div><button class="btn sm" data-act="offerToggle" data-id="${o.id}" data-v="${!o.active}">${o.active ? 'Désactiver' : 'Activer'}</button><button class="btn sm danger" data-act="offerDel" data-id="${o.id}">✕</button></div>`).join('')}
        <form data-form="offer" data-p="${b.id}" style="margin-top:10px"><input name="title" required placeholder="Titre de l'offre"><textarea name="description" rows="2" placeholder="Description"></textarea><input name="link" placeholder="Lien (https://…)"><label class="f">Image<input type="file" name="image" accept="image/*"></label><label class="f">Fin (facultatif)<input type="datetime-local" name="ends"></label><button class="btn primary block">Ajouter l'offre</button></form></details>`).join('') || '<div class="card center muted">Aucune marque pour le moment</div>'}`;
  };
  FORMS.brand = (f, d) => TZ.run(async () => { const logo = d.get('logo'); const w = String(d.get('website') || '').trim(); if (w && !/^https:\/\//i.test(w)) throw new Error('Le site doit commencer par https://');
    await q(sb.from('partners').insert({ name: d.get('name'), slug: d.get('name').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 6), kind: 'brand', status: 'active', is_public_validated: true, description: d.get('description') || null, website: w || null, logo_url: logo && logo.size ? await TZ.upload('posters', logo) : null })); }, 'Marque créée ✅');
  FORMS.offer = (f, d) => TZ.run(async () => { const l = String(d.get('link') || '').trim(); if (l && !/^https:\/\//i.test(l)) throw new Error('Le lien doit commencer par https://'); const img = d.get('image');
    await q(sb.from('brand_offers').insert({ partner_id: f.dataset.p, title: d.get('title'), description: d.get('description') || null, link_url: l || null, ends_at: d.get('ends') ? new Date(d.get('ends')).toISOString() : null, image_url: img && img.size ? await TZ.upload('posters', img) : null })); }, 'Offre ajoutée ✅');
  ACT.brandToggle = (d) => TZ.run(() => q(sb.from('partners').update({ status: d.v }).eq('id', d.id)), 'Mis à jour');
  ACT.offerToggle = (d) => TZ.run(() => q(sb.from('brand_offers').update({ active: d.v === 'true' }).eq('id', d.id)), 'Mis à jour');
  ACT.offerDel = (d) => { if (confirm('Supprimer cette offre ?')) TZ.run(() => q(sb.from('brand_offers').delete().eq('id', d.id)), 'Supprimée'); };
})();
