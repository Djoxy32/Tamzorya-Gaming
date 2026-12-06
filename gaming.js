/* Gaming : équipes, missions & saisons, personnalisation, pronostics, mur des champions, direct. Tout est invisible tant que l'admin n'active pas. */
(function () {
  'use strict';
  const { sb, esc, fmt, state, routes, ACT, FORMS, q, view, LS } = TZ;
  Object.assign(TZ.FEATROUTES, { teams: 'teams', team: 'teams', missions: 'missions', season: 'missions', pronos: 'predictions', hall: 'hall', live: 'live' });
  const me = () => state.session && state.session.user.id;
  const login = (h) => { LS.set('tz_next', h); TZ.go('#/login'); };
  const av = (u, n) => u ? `<img class="av" src="${esc(u)}" alt="">` : `<span class="av">${esc(String(n || '?').slice(0, 1).toUpperCase())}</span>`;
  const sheet = (h) => { const s = TZ.$('#sheet'); s.innerHTML = `<div class="sheet-in tall">${h}<button class="btn block" data-act="sheetClose">Fermer</button></div>`; s.hidden = false; };
  TZ.moreLinks = (TZ.moreLinks || []).concat([['teams', '#/teams', '👥', 'Équipes', 'teams'], ['missions', '#/missions', '🎯', 'Missions', 'missions'], ['live', '#/live', '🔴', 'En direct', 'live'], ['pronos', '#/pronos', '🔮', 'Pronostics', 'predictions'], ['hall', '#/hall', '🏆', 'Mur des champions', 'hall']]);

  // ---------- Équipes ----------
  routes.teams = async () => {
    if (!state.session) return login('#/teams');
    const [rank, mine, inv] = await Promise.all([sb.from('team_ranking').select('*').order('xp', { ascending: false }).limit(50).then((r) => r.data || []), TZ.rpc('my_team').catch(() => null), TZ.rpc('my_team_invites').catch(() => [])]);
    TZ.fview('teams', `<div class="sec"><h1>👥 Équipes</h1>${mine ? `<a class="btn sm primary" href="#/team/${mine}">Mon équipe</a>` : '<button class="btn sm primary" data-act="teamNew">＋ Créer</button>'}</div>
      ${inv.map((i) => `<div class="notice row between"><span>Invitation : <b>${esc(i.team_name)}</b></span><span class="row"><button class="btn sm primary" data-act="teamAnswer" data-id="${i.id}" data-ok="1">Rejoindre</button><button class="btn sm" data-act="teamAnswer" data-id="${i.id}" data-ok="">Refuser</button></span></div>`).join('')}
      <h3 class="sechead">🏅 Classement des équipes</h3>${rank.map((t, i) => `<a class="conv" href="#/team/${t.id}"><b style="width:28px">${['🥇', '🥈', '🥉'][i] || i + 1}</b>${av(t.logo_url, t.name)}<div class="cmid"><b>${esc(t.name)} <span class="muted">[${esc(t.tag)}]</span></b><small>${t.members} membre${t.members > 1 ? 's' : ''} • ${t.points} pts</small></div><span class="badge cy">${t.xp} XP</span></a>`).join('') || '<div class="card center muted">Aucune équipe pour le moment. Crée la première !</div>'}`);
  };
  ACT.teamNew = () => sheet('<h2 class="center">＋ Créer une équipe</h2><form data-form="teamNew"><input name="name" required minlength="3" maxlength="30" placeholder="Nom de l\'équipe"><input name="tag" required minlength="2" maxlength="5" placeholder="Tag (2 à 5 lettres)"><textarea name="desc" rows="2" maxlength="200" placeholder="Présentation (facultatif)"></textarea><button class="btn primary block">Créer</button></form>');
  FORMS.teamNew = async (f, d) => { try { const id = await TZ.rpc('create_team', { p_name: d.get('name'), p_tag: d.get('tag'), p_desc: d.get('desc') || null }); TZ.$('#sheet').hidden = true; TZ.toast('Équipe créée 🎉'); TZ.go('#/team/' + id); } catch (e) { TZ.toast(TZ.errMsg(e), true); } };
  ACT.teamAnswer = (d) => TZ.run(() => TZ.rpc('team_respond', { p_req: d.id, p_accept: !!d.ok }), 'Réponse envoyée');
  routes.team = async (id) => {
    const t = await TZ.rpc('team_detail', { p_id: id });
    if (!t) return TZ.fview('teams', '<div class="card center">Équipe introuvable 🤷</div>');
    const lead = t.leader === me();
    TZ.fview('teams', `<div class="row"><a class="btn sm" href="#/teams">‹</a>${av(t.logo, t.name)}<h1 style="margin:0">${esc(t.name)} <span class="muted">[${esc(t.tag)}]</span></h1></div>${t.description ? `<p class="muted">${esc(t.description)}</p>` : ''}
      ${t.stats ? `<div class="tiles"><div class="tile"><b>${t.stats.members}</b><span>Membres</span></div><div class="tile"><b>${t.stats.points}</b><span>Points</span></div><div class="tile"><b>${t.stats.xp}</b><span>XP</span></div></div>` : ''}
      <div class="row" style="margin:14px 0">${!t.mine && !t.pending && me() ? `<button class="btn primary" data-act="teamAsk" data-id="${t.id}">🙋 Demander à rejoindre</button>` : ''}${t.pending ? '<span class="badge gold">Demande envoyée</span>' : ''}${t.mine ? `<button class="btn danger sm" data-act="teamLeave">Quitter l'équipe</button>` : ''}${lead ? '<button class="btn sm" data-act="teamInviteBox">＋ Inviter un gamer</button>' : ''}</div>
      ${t.requests && t.requests.length ? `<div class="card glow"><h3>📥 Demandes</h3>${t.requests.map((r) => `<div class="row between"><span>${esc(r.name)} • ${r.kind === 'request' ? 'veut rejoindre' : 'invité'}</span>${r.kind === 'request' ? `<span class="row"><button class="btn sm primary" data-act="teamAnswer" data-id="${r.id}" data-ok="1">Accepter</button><button class="btn sm" data-act="teamAnswer" data-id="${r.id}" data-ok="">Refuser</button></span>` : ''}</div>`).join('')}</div>` : ''}
      <h3 class="sechead">Membres</h3>${t.members.map((m) => `<div class="conv"><a class="row nowrap" href="#/u/${m.id}">${av(m.avatar, m.name)}<b>${esc(m.name)}</b></a>${m.role === 'leader' ? '<span class="badge gold">Chef</span>' : ''}${lead && m.role !== 'leader' ? `<button class="btn sm" data-act="teamTransfer" data-u="${m.id}">👑</button><button class="btn sm danger" data-act="teamKick" data-u="${m.id}">✕</button>` : ''}</div>`).join('')}`);
  };
  ACT.teamAsk = (d) => TZ.run(() => TZ.rpc('team_ask', { p_team: d.id }), 'Demande envoyée ✅');
  ACT.teamLeave = () => { if (confirm('Quitter cette équipe ?')) TZ.run(() => TZ.rpc('team_leave'), 'Tu as quitté l\'équipe'); };
  ACT.teamKick = (d) => { if (confirm('Retirer ce membre ?')) TZ.run(() => TZ.rpc('team_kick', { p_user: d.u }), 'Membre retiré'); };
  ACT.teamTransfer = (d) => { if (confirm('Passer le rôle de chef à ce membre ?')) TZ.run(() => TZ.rpc('team_transfer', { p_user: d.u }), 'Chef changé'); };
  ACT.teamInviteBox = () => { sheet('<h2 class="center">Inviter un gamer</h2><input id="tq" placeholder="Pseudonyme…" oninput="TZ.playerPick(this.value,\'tqr\',\'teamInvite\')" autocomplete="off"><div id="tqr"></div>'); };
  ACT.teamInvite = async (d) => { try { await TZ.rpc('team_invite', { p_user: d.id }); TZ.$('#sheet').hidden = true; TZ.toast('Invitation envoyée ✅'); } catch (e) { TZ.toast(TZ.errMsg(e), true); } };

  // ---------- Missions, séries, saisons ----------
  const mTitle = { daily: '📅 Aujourd\'hui', weekly: '🗓️ Cette semaine' };
  routes.missions = async () => {
    if (!state.session) return login('#/missions');
    const [ms, st, ses] = await Promise.all([TZ.rpc('my_missions'), TZ.rpc('my_streak').then((r) => r[0] || {}).catch(() => ({})), sb.from('seasons').select('*').order('starts_at', { ascending: false }).limit(3).then((r) => r.data || [])]);
    const grp = (p) => ms.filter((m) => m.period === p).map((m) => { const pct = Math.min(100, Math.round(m.value * 100 / m.target)); return `<div class="cond ${m.claimed ? 'ok' : ''}"><div class="row between"><b>${m.claimed ? '✅' : '🎯'} ${esc(m.title)}</b><span class="badge ${m.claimed ? '' : 'cy'}">+${m.xp} XP</span></div><small class="muted">${esc(m.description || '')}</small><div class="pbar"><i style="width:${pct}%"></i></div>
      <div class="row between"><small>${Math.min(m.value, m.target)} / ${m.target}</small>${!m.claimed && m.value >= m.target ? `<button class="btn sm primary" data-act="mClaim" data-k="${esc(m.key)}">🎁 Récupérer</button>` : ''}</div></div>`; }).join('');
    TZ.fview('missions', `<h1>🎯 Missions</h1><div class="tiles"><div class="tile"><b>🔥 ${st.current || 0}</b><span>Série en cours</span></div><div class="tile"><b>${st.best || 0}</b><span>Meilleure série</span></div></div>
      ${['daily', 'weekly'].map((p) => `<h3 class="sechead">${mTitle[p]}</h3>${grp(p) || '<div class="card center muted">Aucune mission</div>'}`).join('')}
      ${ses.length ? `<h3 class="sechead">🏁 Saisons</h3>${ses.map((s) => `<a class="conv" href="#/season/${s.id}"><div class="cmid"><b>${esc(s.name)}</b><small>${fmt(s.starts_at)} → ${fmt(s.ends_at)}</small></div><span class="badge ${s.status === 'active' ? 'cy' : ''}">${{ active: 'En cours', ended: 'Terminée', upcoming: 'À venir' }[s.status]}</span></a>`).join('')}` : ''}`);
  };
  ACT.mClaim = async (d) => { try { const xp = await TZ.rpc('claim_mission', { p_key: d.k }); TZ.toast('+' + xp + ' XP 🎉'); TZ.route(); } catch (e) { TZ.toast(TZ.errMsg(e), true); } };
  routes.season = async (id) => {
    const [s, rows] = await Promise.all([sb.from('seasons').select('*').eq('id', id).maybeSingle().then((r) => r.data), TZ.rpc('season_ranking', { p_season: id })]);
    if (!s) return TZ.fview('missions', '<div class="card center">Saison introuvable</div>');
    TZ.fview('missions', `<div class="row"><a class="btn sm" href="#/missions">‹</a><h1 style="margin:0">🏁 ${esc(s.name)}</h1></div><p class="muted small">${fmt(s.starts_at)} → ${fmt(s.ends_at)} • classement par XP gagnés</p>${rows.map((r) => `<a class="conv" href="#/u/${r.user_id}"><b style="width:28px">${['🥇', '🥈', '🥉'][r.pos - 1] || r.pos}</b>${av(r.avatar, r.name)}<div class="cmid"><b>${esc(r.name)}</b></div><span class="badge cy">${r.xp} XP</span></a>`).join('') || '<div class="card center muted">Pas encore de classement</div>'}`);
  };

  // ---------- Pronostics ----------
  routes.pronos = async (tab = 'matches') => {
    if (!state.session) return login('#/pronos');
    let body;
    if (tab === 'rank') { const r = (await sb.from('prediction_ranking').select('*').order('ok', { ascending: false }).limit(30)).data || []; body = r.map((x, i) => `<a class="conv" href="#/u/${x.user_id}"><b style="width:28px">${['🥇', '🥈', '🥉'][i] || i + 1}</b>${av(x.avatar_url, x.name)}<div class="cmid"><b>${esc(x.name)}</b><small>${x.ok} / ${x.total} corrects</small></div><span class="badge cy">${Math.round(x.ok * 100 / x.total)}%</span></a>`).join('') || '<div class="card center muted">Le classement apparaît après quelques pronostics</div>'; }
    else {
      const [ms, mine] = await Promise.all([sb.from('public_matches').select('*').eq('match_type', 'competitive').eq('validated', false).gt('scheduled_at', new Date(Date.now() + 5 * 6e4).toISOString()).order('scheduled_at').limit(30).then((r) => (r.data || []).filter((m) => m.player1_id && m.player2_id && m.status === 'scheduled')),
        sb.from('predictions').select('*').then((r) => Object.fromEntries((r.data || []).map((p) => [p.match_id, p])))]);
      body = ms.map((m) => { const p = mine[m.id], B = (k, l) => `<button class="btn sm ${p && p.pick === k ? 'primary' : ''}" data-act="predict" data-m="${m.id}" data-p="${k}">${esc(l)}</button>`;
        return `<div class="mrow"><small class="muted">${esc(m.competition)} • ${fmt(m.scheduled_at)}</small><div class="row">${B('p1', m.player1)}${B('draw', 'Nul')}${B('p2', m.player2)}</div></div>`; }).join('') || '<div class="card center muted">Aucun match à pronostiquer pour le moment</div>';
    }
    TZ.fview('predictions', `<h1>🔮 Pronostics</h1><p class="muted small">Pour le fun : un pronostic correct rapporte des XP. Jamais d'argent.</p>${TZ.tabs('pronos', [['matches', 'Matchs'], ['rank', 'Classement']], tab)}${body}`);
  };
  ACT.predict = (d) => TZ.run(() => TZ.rpc('predict', { p_match: d.m, p_pick: d.p }), 'Pronostic enregistré 🔮');

  // ---------- Mur des champions ----------
  routes.hall = async () => {
    const [rows, rec] = await Promise.all([TZ.rpc('hall_list'), TZ.rpc('hall_records').catch(() => null)]);
    const R = (t, l) => rec && rec[l] && rec[l].length ? `<div class="card"><h3>${t}</h3>${rec[l].map((x, i) => `<div class="row between"><span>${['🥇', '🥈', '🥉'][i] || i + 1} ${esc(x.name)}</span><b>${x.value}</b></div>`).join('')}</div>` : '';
    TZ.fview('hall', `<h1>🏆 Mur des champions</h1>${R('⚔️ Plus de victoires', 'wins')}${R('🏆 Plus de titres', 'trophies')}${R('⭐ Plus d\'XP', 'xp')}
      <h3 class="sechead">Palmarès</h3>${rows.map((h) => `<a class="conv" href="#/u/${h.user_id}">${av(h.avatar, h.name)}<div class="cmid"><b>${esc(h.name)}</b><small>${esc(h.title)} • ${h.year}${h.note ? ' • ' + esc(h.note) : ''}</small></div><span class="badge gold">${h.kind === 'season' ? '#' + h.rank : '🏆'}</span></a>`).join('') || '<div class="card center muted">Le palmarès se remplit à chaque tournoi terminé</div>'}`);
  };

  // ---------- En direct ----------
  const embed = (s) => { try { const u = new URL(s.url); if (s.platform === 'youtube') { const id = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop(); return `https://www.youtube.com/embed/${encodeURIComponent(id)}`; } if (s.platform === 'twitch') return `https://player.twitch.tv/?channel=${encodeURIComponent(u.pathname.split('/').filter(Boolean)[0])}&parent=${location.hostname}`; } catch (e) { /* ignore */ } return ''; };
  routes.live = async (id) => {
    const lives = (await sb.from('live_streams').select('*').order('starts_at', { ascending: false }).limit(20)).data || [], now = lives.filter((l) => l.status === 'live'), cur = lives.find((l) => l.id === id) || now[0];
    const sc = cur && cur.match_id ? (await sb.from('public_matches').select('player1,player2,live_score1,live_score2').eq('id', cur.match_id).maybeSingle()).data : null;
    TZ.fview('live', `<h1>🔴 En direct</h1>${cur ? `<div class="card glow"><h3>${esc(cur.title)}</h3>${sc ? `<p class="vs">${esc(sc.player1)} <i>${sc.live_score1 ?? 0} : ${sc.live_score2 ?? 0}</i> ${esc(sc.player2)}</p>` : ''}${embed(cur) ? `<iframe class="mapf" style="height:230px" src="${esc(embed(cur))}" allowfullscreen title="Direct"></iframe>` : ''}<a class="btn block" target="_blank" rel="noopener noreferrer" href="${esc(cur.url)}">▶ Ouvrir sur ${esc(cur.platform)}</a></div>` : '<div class="card center muted">Aucun direct en ce moment</div>'}
      <h3 class="sechead">Programme</h3>${lives.map((l) => `<a class="conv" href="#/live/${l.id}"><div class="cmid"><b>${esc(l.title)}</b><small>${fmt(l.starts_at)} • ${esc(l.platform)}</small></div><span class="badge ${l.status === 'live' ? 'red' : ''}">${{ live: '🔴 Direct', scheduled: 'À venir', ended: 'Terminé' }[l.status]}</span></a>`).join('') || '<p class="muted">Rien de prévu</p>'}`);
  };

  // ---------- Personnalisation (cadres, bannières, titres) ----------
  ACT.customize = async () => {
    const rows = await TZ.rpc('my_cosmetics'), p = state.profile || {}, eq = { frame: p.frame, banner: p.banner, title: p.title }, K = { frame: '🖼️ Cadres', banner: '🌄 Bannières', title: '🏷️ Titres' };
    sheet(`<h2 class="center">🎨 Personnaliser</h2>${['frame', 'banner', 'title'].map((k) => `<h3 class="sechead">${K[k]}</h3><div class="bgrid">${rows.filter((c) => c.kind === k).map((c) => `<button class="bdg ${c.owned ? '' : 'locked'}" ${c.owned ? `data-act="equip" data-k="${k}" data-v="${esc(c.key)}"` : 'disabled'}><span class="cos-prev cos-${esc(c.style)}">${k === 'title' ? '🏷️' : k === 'banner' ? '🌄' : '🖼️'}</span><b>${esc(c.name)}</b><small>${c.owned ? (eq[k] === c.key ? '✅ Équipé' : esc(c.rarity)) : '🔒 ' + esc(c.unlock)}</small></button>`).join('')}</div>`).join('')}`);
  };
  ACT.equip = async (d) => { try { await q(sb.from('profiles').update({ [d.k]: d.v }).eq('id', me())); await TZ.loadProfile(); TZ.$('#sheet').hidden = true; TZ.toast('Équipé ✅'); TZ.route(); } catch (e) { TZ.toast(TZ.errMsg(e), true); } };

  // ---------- Accroches : tableau de bord et profil ----------
  TZ.dashHooks = (TZ.dashHooks || []).concat([async () => {
    let h = '';
    if (TZ.feat('live')) { const l = ((await sb.from('live_streams').select('id,title').eq('status', 'live').limit(1)).data || [])[0]; if (l) h += `<a class="card glow dalert" href="#/live/${l.id}"><div>🔴 <b>En direct :</b> ${esc(l.title)}</div></a>`; }
    if (TZ.feat('missions')) { try { sb.rpc('touch_login').then(() => {}, () => {}); const ms = await TZ.rpc('my_missions'), todo = ms.filter((m) => m.period === 'daily' && !m.claimed), claimable = todo.filter((m) => m.value >= m.target).length; if (ms.length) h += `<a class="card dalert" href="#/missions"><div>🎯 Missions du jour : <b>${ms.filter((m) => m.period === 'daily' && m.claimed).length}/${ms.filter((m) => m.period === 'daily').length}</b>${claimable ? ` • <span class="ok">${claimable} à récupérer</span>` : ''}</div></a>`; } catch (e) { /* ignore */ } }
    return h;
  }]);
  TZ.profileExtras = async () => {
    const L = [['teams', '#/teams', '👥', 'Équipes'], ['missions', '#/missions', '🎯', 'Missions'], ['hall', '#/hall', '🏆', 'Champions']].filter((x) => TZ.feat(x[0]));
    return (L.length ? `<div class="uni" style="margin-bottom:18px">${L.map((x) => `<a class="uni-i" href="${x[1]}"><span>${x[2]}</span>${x[3]}</a>`).join('')}${TZ.feat('cosmetics') ? '<button class="uni-i" data-act="customize" style="background:none;cursor:pointer"><span>🎨</span>Personnaliser</button>' : ''}</div>` : (TZ.feat('cosmetics') ? '<button class="btn block" data-act="customize" style="margin-bottom:18px">🎨 Personnaliser mon profil</button>' : ''));
  };

  // ---------- Administration : direct, missions & saisons ----------
  TZ.adminLive = async () => {
    let lives; try { lives = await q(sb.from('live_streams').select('*').order('starts_at', { ascending: false }).limit(30)); } catch (e) { return '<div class="card center muted">Exécute d\'abord la migration 013</div>'; }
    const comps = (await sb.from('competitions').select('id,name').order('starts_at', { ascending: false }).limit(30)).data || [], ms = (await sb.from('matches').select('id,round,competition_id').not('competition_id', 'is', null).order('created_at', { ascending: false }).limit(60)).data || [];
    return `<h1>🔴 Direct</h1><details class="card" open><summary>＋ Nouveau direct</summary><form data-form="live" style="margin-top:10px"><input name="title" required placeholder="Titre (ex : Finale KING ARENA)"><select name="platform"><option value="youtube">YouTube</option><option value="twitch">Twitch</option><option value="tiktok">TikTok Live</option><option value="facebook">Facebook</option><option value="other">Autre</option></select><input name="url" required placeholder="Lien https://…"><select name="match"><option value="">Match lié (facultatif)</option>${ms.map((m) => `<option value="${m.id}">${esc(m.round || m.id.slice(0, 6))}</option>`).join('')}</select><label class="f">Début<input type="datetime-local" name="at" required></label><button class="btn primary block">Créer</button></form></details>
      ${lives.map((l) => `<div class="card"><div class="row between"><b>${esc(l.title)}</b><span class="badge ${l.status === 'live' ? 'red' : ''}">${l.status}</span></div><div class="row" style="margin-top:8px">${['scheduled', 'ended'].includes(l.status) ? `<button class="btn sm primary" data-act="liveSet" data-id="${l.id}" data-s="live">🔴 Passer en direct</button>` : ''}${l.status === 'live' ? `<button class="btn sm" data-act="liveSet" data-id="${l.id}" data-s="ended">⏹ Terminer</button>` : ''}${l.match_id ? `<button class="btn sm" data-act="liveScore" data-m="${l.match_id}">⚽ Score en direct</button>` : ''}<button class="btn sm danger" data-act="liveDel" data-id="${l.id}">✕</button></div></div>`).join('') || '<div class="card center muted">Aucun direct</div>'}`;
  };
  FORMS.live = (f, d) => TZ.run(() => q(sb.from('live_streams').insert({ title: d.get('title'), platform: d.get('platform'), url: d.get('url'), match_id: d.get('match') || null, starts_at: new Date(d.get('at')).toISOString(), created_by: me() })), 'Direct créé');
  ACT.liveSet = (d) => TZ.run(() => q(sb.from('live_streams').update({ status: d.s }).eq('id', d.id)), 'Mis à jour');
  ACT.liveDel = (d) => { if (confirm('Supprimer ?')) TZ.run(() => q(sb.from('live_streams').delete().eq('id', d.id)), 'Supprimé'); };
  ACT.liveScore = (d) => { const s = prompt('Score en direct (ex : 2-1) :'); const m = s && s.match(/^\s*(\d+)\s*[-:]\s*(\d+)\s*$/); if (!m) return; TZ.run(() => TZ.rpc('set_live_score', { p_match: d.m, s1: +m[1], s2: +m[2] }), 'Score mis à jour'); };

  TZ.adminMissions = async () => {
    let ms; try { ms = await q(sb.from('missions').select('*').order('period').order('sort')); } catch (e) { return '<div class="card center muted">Exécute d\'abord la migration 013</div>'; }
    const ses = (await sb.from('seasons').select('*').order('starts_at', { ascending: false })).data || [];
    return `<h1>🎯 Missions & saisons</h1><details class="card"><summary>Missions (XP et objectifs)</summary><form data-form="missioncfg" style="margin-top:10px">${ms.map((m) => `<div class="row nowrap"><label class="f" style="flex:3">${esc(m.title)} (${m.period === 'daily' ? 'jour' : 'semaine'})<input type="number" name="x_${esc(m.key)}" min="0" value="${m.xp}"></label><label class="f" style="flex:1">Objectif<input type="number" name="t_${esc(m.key)}" min="1" value="${m.target}"></label></div>`).join('')}<button class="btn primary">Enregistrer</button></form></details>
      <details class="card" open><summary>＋ Nouvelle saison</summary><form data-form="season" style="margin-top:10px"><input name="name" required placeholder="Nom (ex : Saison 1 — Hiver 2026)"><div class="row nowrap"><input type="datetime-local" name="s" required style="flex:1"><input type="datetime-local" name="e" required style="flex:1"></div><button class="btn primary block">Créer</button></form></details>
      ${ses.map((s) => `<div class="card row between"><div><b>${esc(s.name)}</b><br><small class="muted">${fmt(s.starts_at)} → ${fmt(s.ends_at)}</small></div>${s.status !== 'ended' ? `<button class="btn sm primary" data-act="seasonEnd" data-id="${s.id}">🏁 Clôturer</button>` : '<span class="badge">Terminée</span>'}</div>`).join('')}`;
  };
  FORMS.missioncfg = (f, d) => TZ.run(async () => { for (const [k, v] of d.entries()) { if (k.startsWith('x_')) await q(sb.from('missions').update({ xp: +v }).eq('key', k.slice(2))); if (k.startsWith('t_')) await q(sb.from('missions').update({ target: +v }).eq('key', k.slice(2))); } }, 'Missions enregistrées');
  FORMS.season = (f, d) => TZ.run(() => q(sb.from('seasons').insert({ name: d.get('name'), starts_at: new Date(d.get('s')).toISOString(), ends_at: new Date(d.get('e')).toISOString() })), 'Saison créée');
  ACT.seasonEnd = (d) => { if (confirm('Clôturer la saison et inscrire le top 3 au mur des champions ?')) TZ.run(() => TZ.rpc('end_season', { p_id: d.id }), 'Saison clôturée 🏁'); };
})();
