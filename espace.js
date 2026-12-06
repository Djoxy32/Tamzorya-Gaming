/* « Mon espace » = mon profil, comme sur un réseau social : tout est visible, tout se modifie sur place. */
(function () {
  'use strict';
  const { sb, esc, fmt, state, routes, ACT, FORMS, q, view, LS } = TZ;
  const me = () => state.session && state.session.user.id;
  const initial = (n) => esc(String(n || '?').slice(0, 1).toUpperCase());

  routes.me = async () => {
    if (!state.session) { LS.set('tz_next', '#/me'); return TZ.go('#/login'); }
    if (!sb) return view(TZ.NOSB);
    const uid = me(), p = state.profile || {}, name = p.gamer_tag || p.display_name || 'Gamer';
    const [res, notes, hist, gen, ms, qual, ss, camps, unread] = await Promise.all([
      q(sb.from('reservations').select('id,status,created_at,competition_id,competitions(name,starts_at)').order('created_at', { ascending: false })),
      TZ.feat('notifications') ? Promise.resolve([]) : q(sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(10)),
      q(sb.from('points_history').select('*').order('created_at', { ascending: false })),
      q(sb.from('rankings_general').select('user_id,points').order('points', { ascending: false }).limit(1000)),
      q(sb.from('matches').select('*, match_results(*)').or(`player1_id.eq.${uid},player2_id.eq.${uid}`)),
      q(sb.from('annual_qualifications').select('*').eq('user_id', uid)),
      TZ.rpc('my_share_stats').catch(() => []), TZ.rpc('my_campaigns').catch(() => []),
      TZ.feat('notifications') ? sb.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false).then((r) => r.count || 0) : Promise.resolve(0)]);
    let rep = null; if (TZ.feat('reputation')) { try { rep = await TZ.rpc('gamer_reputation', { p_user: uid }); } catch (e) { /* ignore */ } }
    const total = hist.reduce((s, h) => s + h.points, 0), rank = gen.findIndex((r) => r.user_id === uid) + 1;
    const fin = ms.map((m) => ({ r: Array.isArray(m.match_results) ? m.match_results[0] : m.match_results })).filter((x) => x.r && x.r.validated_at);
    const wins = rep ? rep.wins : fin.filter((x) => x.r.winner_id === uid).length, losses = rep ? rep.losses : fin.filter((x) => x.r.winner_id && x.r.winner_id !== uid).length;
    const stats = rep ? [[rep.total, 'Matchs'], [rep.wins, 'Victoires'], [rep.losses, 'Défaites'], [rep.winrate == null ? '—' : rep.winrate + '%', 'Réussite']] : [[total, 'Points'], [rank ? '#' + rank : '—', 'Classement'], [wins, 'Victoires'], [losses, 'Défaites']];
    const pct = rep && rep.next_min ? Math.max(0, Math.min(100, Math.round((rep.xp - rep.level_min) * 100 / (rep.next_min - rep.level_min)))) : 100;
    const sh = ss[0] || {};
    const extras = TZ.profileExtras ? await TZ.profileExtras().catch(() => '') : '';
    const cos = TZ.feat('cosmetics'), cosF = cos && p.frame ? 'cos-' + p.frame.replace('frame_', '') : '', cosB = cos && p.banner ? 'cosb-' + p.banner.replace('banner_', '') : '', TT = { rookie: 'Recrue', champion: 'Champion', ambassador: 'Ambassadeur', legend: 'Légende vivante' }, ttl = cos && p.title ? TT[p.title.replace('title_', '')] : '';
    view(`<section class="pf">
      <div class="pf-head ${cosB}"><button class="pf-av ${cosF}" data-act="avatarPick" aria-label="Changer ma photo">${p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : `<span>${initial(name)}</span>`}<i>📷</i></button>
        <h1>${esc(p.display_name || name)}</h1><div class="pf-tag">@${esc(p.gamer_tag || name)}${p.gamer_id && TZ.feat('gamer_card') ? ' • ' + esc(p.gamer_id) : ''}</div>${ttl ? `<div class="pf-title">🏷️ ${ttl}</div>` : ''}
        <p class="pf-bio ${p.bio ? '' : 'muted'}">${p.bio ? esc(p.bio) : 'Ajoute une bio pour te présenter'}</p>
        ${rep ? `<a class="pf-lvl" href="#/rep"><span class="lv-i">${esc(rep.level_icon)}</span><div class="lv-t"><b>${esc(rep.level)}</b> • ${rep.xp} XP<div class="pbar"><i style="width:${pct}%"></i></div></div><span class="muted">›</span></a>` : ''}</div>
      <div class="pf-actions"><button class="btn primary" data-act="editProfile">✏️ Modifier le profil</button>${TZ.feat('gamer_card') ? '<a class="btn" href="#/card">🪪 Ma carte gamer</a>' : ''}</div>
      <div class="pf-stats">${stats.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>${extras}
      ${TZ.feat('notifications') ? `<a class="conv" href="#/notifications"><span class="uni-ico">🔔</span><div class="cmid"><b>Notifications</b><small>${unread ? unread + ' non lue' + (unread > 1 ? 's' : '') : 'Aucune nouvelle'}</small></div>${unread ? `<span class="badge cy">${unread}</span>` : ''}</a>` : ''}
      <div class="sec"><h2>🎟️ Mes réservations</h2></div>${res.length ? res.map((r) => `<div class="conv"><div class="cmid"><a href="#/competition/${r.competition_id}"><b>${esc(r.competitions && r.competitions.name)}</b></a><small>${fmt(r.competitions && r.competitions.starts_at)} • ${TZ.code(r.id)}</small></div><span class="badge cy">${TZ.RES[r.status]}</span>${['payment_pending', 'confirmed'].includes(r.status) ? `<a class="btn sm" href="#/ticket/${r.id}" aria-label="Ticket">🎟️</a>` : ''}</div>`).join('') : '<div class="card center muted">Aucune réservation pour le moment</div>'}
      ${notes.length ? `<details class="card"><summary>🔔 Notifications récentes</summary>${notes.map((n) => `<p class="small"><b>${n.read ? '' : '● '}${esc(n.title)}</b> — ${esc(n.body)} <span class="muted">${fmt(n.created_at)}</span></p>`).join('')}</details>` : ''}
      ${hist.length ? `<details class="card"><summary>📈 Historique des points</summary><div class="scroll"><table>${hist.map((h) => `<tr><td>${h.season}</td><td>${esc(h.game)}</td><td>${esc(h.reason)}</td><td>${h.points > 0 ? '+' : ''}${h.points}</td></tr>`).join('')}</table></div></details>` : ''}
      ${qual.length ? `<details class="card"><summary>👑 Qualifications Grand Tournoi</summary>${qual.map((x) => `<p>Saison ${x.season} : <span class="badge cy">${esc(TZ.QSTAT[x.status] || x.status)}</span></p>`).join('')}</details>` : ''}
      ${sh.code ? `<details class="card"><summary>📣 Partage & gagne</summary><div class="grid2"><div class="stat"><b>${sh.visits || 0}</b>👀 Visites</div><div class="stat"><b>${sh.signups || 0}</b>🙋 Inscrits</div></div><button class="btn primary block" data-act="share" data-id="">📣 Partager mon lien</button>
        ${camps.map((c) => { const pc = Math.min(100, Math.round(c.progress * 100 / c.target)); return `<div class="camp"><div class="row" style="justify-content:space-between"><b>🎁 ${esc(c.title)}</b><span class="muted small">${esc(c.reward)}</span></div><div class="pbar"><i style="width:${pc}%"></i></div><div class="small muted">${c.progress}/${c.target} ${c.metric === 'signups' ? 'inscrits' : 'personnes'} ${c.rewarded ? '• 🎉 Gagné !' : ''}</div></div>`; }).join('')}</details>` : ''}
      ${p.login_phone ? '<details class="card"><summary>🔐 Sécurité</summary><p class="small muted">Ton code de récupération permet de retrouver ton compte si tu oublies ton mot de passe.</p><button class="btn" data-act="newRecovery">Générer un nouveau code</button></details>' : ''}
      <button class="btn block" data-act="logout" style="margin-top:8px">Se déconnecter</button></section>`);
  };

  // Changer la photo en un geste : on touche la photo, on choisit, c'est enregistré
  ACT.avatarPick = () => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => {
      const f = i.files && i.files[0]; if (!f) return; if (f.size > 5 * 1048576) return TZ.toast('Image trop lourde (5 Mo max)', true);
      try { TZ.toast('Envoi de la photo…'); const url = await TZ.upload('social', f); await q(sb.from('profiles').update({ avatar_url: url }).eq('id', me())); await TZ.loadProfile(); TZ.toast('Photo mise à jour ✅'); TZ.route(); } catch (e) { TZ.toast(TZ.errMsg(e), true); }
    };
    i.click();
  };

  // Modifier le profil : une fenêtre sur place, on ne quitte pas la page
  ACT.editProfile = () => {
    const p = state.profile || {}, s = TZ.$('#sheet');
    s.innerHTML = `<div class="sheet-in tall"><h2 class="center">✏️ Modifier mon profil</h2><form data-form="pedit">
      <label class="f">Photo<input type="file" name="avatar" accept="image/*"></label><label class="f">Nom<input name="display_name" value="${esc(p.display_name)}" maxlength="40"></label><label class="f">Pseudonyme<input name="gamer_tag" value="${esc(p.gamer_tag)}" maxlength="24" minlength="3"></label>
      <label class="f">Bio<textarea name="bio" rows="3" maxlength="160">${esc(p.bio)}</textarea></label><label class="f">Téléphone de contact<input name="phone" value="${esc(p.phone)}" inputmode="tel"></label><label class="f">Ville<input name="city" value="${esc(p.city)}"></label>
      <button class="btn primary xl block">Enregistrer</button><button type="button" class="btn block" data-act="sheetClose">Annuler</button></form></div>`;
    s.hidden = false;
  };
  FORMS.pedit = async (f, d) => {
    const btn = f.querySelector('.primary'); btn.disabled = true;
    try {
      const row = { display_name: d.get('display_name'), gamer_tag: String(d.get('gamer_tag') || '').trim() || null, bio: d.get('bio') || null, phone: d.get('phone') || null, city: d.get('city') || null };
      const a = d.get('avatar'); if (a && a.size) { if (a.size > 5 * 1048576) throw new Error('Image trop lourde (5 Mo max)'); row.avatar_url = await TZ.upload('social', a); }
      const { error } = await sb.from('profiles').update(row).eq('id', me());
      if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'Ce pseudonyme est déjà pris' : error.message);
      await TZ.loadProfile(); TZ.$('#sheet').hidden = true; TZ.toast('Profil enregistré ✅'); TZ.route();
    } catch (e) { TZ.toast(TZ.errMsg(e), true); btn.disabled = false; }
  };

  // Mon propre profil public = Mon espace (plus d'aller-retour entre deux pages)
  const oldU = routes.u;
  routes.u = (id) => id === me() ? TZ.go('#/me') : oldU(id);
})();
