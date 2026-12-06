/* Plateforme : notifications push, langues, surveillance des erreurs, santé et exports (administration). */
(function () {
  'use strict';
  const { sb, esc, fmt, state, ACT, q, LS } = TZ;

  // ---------- Surveillance : les erreurs de l'application sont enregistrées pour l'administration ----------
  let lastErr = 0;
  TZ.logError = (e) => { try { if (!sb || Date.now() - lastErr < 5000) return; lastErr = Date.now(); sb.rpc('log_client_error', { p_route: location.hash.slice(0, 100), p_message: String((e && e.message) || e), p_stack: e && e.stack, p_ua: navigator.userAgent }).then(() => {}, () => {}); } catch (x) { /* ignore */ } };
  addEventListener('error', (e) => TZ.logError(e.error || e.message));
  addEventListener('unhandledrejection', (e) => TZ.logError(e.reason));

  // ---------- Notifications push ----------
  const vapid = () => (window.TZ_CONFIG || {}).VAPID_PUBLIC_KEY;
  const b64 = (s) => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
  const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const pushCard = async () => {
    if (!TZ.feat('push') || !state.session) return '';
    if (!vapid()) return TZ.isAdmin() ? '<div class="notice">🔔 Push : ajoute VAPID_PUBLIC_KEY dans config.js</div>' : '';
    if (!pushOk()) return '<details class="card"><summary>🔔 Alertes sur le téléphone</summary><p class="small muted">Sur iPhone : ajoute d\'abord l\'application à l\'écran d\'accueil (Partager → Sur l\'écran d\'accueil), puis reviens ici.</p></details>';
    let on = false; try { const reg = await navigator.serviceWorker.ready; on = !!(await reg.pushManager.getSubscription()); } catch (e) { /* ignore */ }
    return `<div class="card row between"><div><b>🔔 Alertes sur le téléphone</b><br><small class="muted">Invitations, résultats, rappels de tournoi</small></div><button class="btn ${on ? '' : 'primary'}" data-act="${on ? 'pushOff' : 'pushOn'}">${on ? 'Désactiver' : 'Activer'}</button></div>`;
  };
  ACT.pushOn = async () => {
    try {
      if ((await Notification.requestPermission()) !== 'granted') return TZ.toast('Autorisation refusée', true);
      const reg = await navigator.serviceWorker.ready, sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(vapid()) }), j = sub.toJSON();
      await TZ.rpc('save_push', { p_endpoint: sub.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent }); TZ.toast('Alertes activées ✅'); TZ.route();
    } catch (e) { TZ.toast(TZ.errMsg(e), true); }
  };
  ACT.pushOff = async () => { try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) { await TZ.rpc('remove_push', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); } TZ.toast('Alertes désactivées'); TZ.route(); } catch (e) { TZ.toast(TZ.errMsg(e), true); } };
  const prevExtras = TZ.profileExtras;
  TZ.profileExtras = async () => (prevExtras ? await prevExtras() : '') + await pushCard().catch(() => '');

  // ---------- Langues (FR / EN / Kiswahili / Lingála) ----------
  // Traduction des libellés de l'interface. Les textes saisis par les utilisateurs ne sont jamais modifiés.
  // ⚠️ Les versions Kiswahili et Lingála sont à faire relire par des locuteurs natifs avant usage officiel.
  const D = {
    en: { 'Accueil': 'Home', 'Tournois': 'Tournaments', 'Classement': 'Ranking', 'Classements': 'Rankings', 'Compte': 'Account', 'Connexion': 'Sign in', 'Se connecter': 'Sign in', "S'inscrire": 'Sign up', 'Créer un compte': 'Create an account', 'Mot de passe': 'Password', 'Mot de passe oublié ?': 'Forgot password?', 'Bienvenue': 'Welcome',
      'Notifications': 'Notifications', 'Messages': 'Messages', 'Recherche': 'Search', 'Salles': 'Venues', 'Salles partenaires': 'Partner venues', 'Communauté': 'Community', 'Feed': 'Feed', 'VS': 'VS', 'Mon espace': 'My space', 'Modifier le profil': 'Edit profile', 'Ma carte gamer': 'My gamer card', 'Enregistrer': 'Save', 'Annuler': 'Cancel', 'Fermer': 'Close', 'Voir': 'View', 'Tout voir': 'See all',
      'Se déconnecter': 'Sign out', 'Victoires': 'Wins', 'Défaites': 'Losses', 'Points': 'Points', 'Matchs': 'Matches', 'Mes matchs': 'My matches', 'Mes réservations': 'My reservations', 'Réserver ma place': 'Book my spot', 'Jouer maintenant': 'Play now', 'Rejoindre un tournoi': 'Join a tournament', 'Tournois disponibles': 'Available tournaments', 'Mes performances': 'My performance',
      'Concours': 'Contests', 'Marques': 'Brands', 'Équipes': 'Teams', 'Missions': 'Missions', 'En direct': 'Live', 'Pronostics': 'Predictions', 'Mur des champions': 'Hall of fame', 'Réputation': 'Reputation', 'Défis': 'Challenges', 'Statistiques': 'Statistics', 'Historique': 'History', 'Trophées': 'Trophies', 'Badges': 'Badges', 'Participer': 'Join', 'Gagnants': 'Winners', 'Conditions': 'Requirements',
      'Plus de fonctionnalités': 'More features', 'Tout marquer lu': 'Mark all as read', 'Aucune notification pour le moment': 'No notifications yet', 'Aucune réservation pour le moment': 'No reservations yet', 'Pseudonyme': 'Username', 'Téléphone': 'Phone', 'Photo': 'Photo', 'Ville': 'City', 'Nom': 'Name', 'Bio': 'Bio', 'Paiement en attente': 'Payment pending', 'Confirmé': 'Confirmed', 'Règlement': 'Rules', 'Confidentialité': 'Privacy', 'Devenir partenaire': 'Become a partner', 'Chargement': 'Loading',
      'La plateforme qui rassemble les gamers, organise les compétitions et valorise les talents du gaming.': 'The platform that brings gamers together, organizes competitions and showcases gaming talent.', 'Participe et gagne': 'Compete and win', "Affronte d'autres gamers": 'Face other gamers', 'Suis ta progression': 'Track your progress', 'Découvre les salles partenaires': 'Discover partner venues', 'Construis ton niveau': 'Build your level' },
    sw: { 'Accueil': 'Nyumbani', 'Tournois': 'Mashindano', 'Classement': 'Msimamo', 'Classements': 'Misimamo', 'Compte': 'Akaunti', 'Connexion': 'Ingia', 'Se connecter': 'Ingia', "S'inscrire": 'Jisajili', 'Créer un compte': 'Fungua akaunti', 'Mot de passe': 'Nenosiri', 'Bienvenue': 'Karibu', 'Notifications': 'Arifa', 'Messages': 'Ujumbe', 'Recherche': 'Tafuta', 'Salles': 'Kumbi', 'Communauté': 'Jamii', 'Mon espace': 'Nafasi yangu',
      'Modifier le profil': 'Hariri wasifu', 'Enregistrer': 'Hifadhi', 'Annuler': 'Ghairi', 'Fermer': 'Funga', 'Voir': 'Tazama', 'Tout voir': 'Tazama yote', 'Se déconnecter': 'Toka', 'Victoires': 'Ushindi', 'Défaites': 'Kushindwa', 'Points': 'Pointi', 'Matchs': 'Mechi', 'Mes matchs': 'Mechi zangu', 'Réserver ma place': 'Hifadhi nafasi yangu', 'Jouer maintenant': 'Cheza sasa', 'Rejoindre un tournoi': 'Jiunge na mashindano', 'Concours': 'Mashindano ya zawadi', 'Équipes': 'Timu', 'Missions': 'Majukumu', 'En direct': 'Moja kwa moja', 'Participer': 'Shiriki', 'Gagnants': 'Washindi', 'Pseudonyme': 'Jina la utani', 'Téléphone': 'Simu', 'Ville': 'Jiji' },
    ln: { 'Connexion': 'Kokota', 'Se connecter': 'Kokota', "S'inscrire": 'Komikomisa', 'Créer un compte': 'Kosala compte', 'Bienvenue': 'Boyei malamu', 'Notifications': 'Bansango', 'Messages': 'Mbila', 'Enregistrer': 'Kobomba', 'Annuler': 'Kolongola', 'Fermer': 'Kokanga', 'Victoires': 'Bolonga', 'Mot de passe': 'Mot de passe', 'Compte': 'Compte' },
  };
  const NAMES = { fr: 'Français', en: 'English', sw: 'Kiswahili', ln: 'Lingála' };
  TZ.lang = LS.get('tz_lang') || 'fr';
  const orig = new WeakMap(), split = (s) => { const m = s.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}?]*)$/u); return m ? [m[1], m[2], m[3]] : ['', s, '']; };
  const tr = (s) => { const d = D[TZ.lang]; return d && d[s] ? d[s] : null; };
  const doNode = (n) => {
    const base = orig.has(n) ? orig.get(n) : n.nodeValue; if (!base || !base.trim()) return;
    const [a, core, b] = split(base.trim()), lead = base.match(/^\s*/)[0], trail = base.match(/\s*$/)[0], t = TZ.lang === 'fr' ? null : (tr(core) || tr(base.trim()));
    if (t) { if (!orig.has(n)) orig.set(n, n.nodeValue); n.nodeValue = lead + (tr(base.trim()) ? t : a + t + b) + trail; } else if (orig.has(n) && n.nodeValue !== orig.get(n)) n.nodeValue = orig.get(n);
  };
  const apply = (root) => {
    if (typeof document.createTreeWalker !== 'function') return; const w = document.createTreeWalker(root, 4); let n; while ((n = w.nextNode())) doNode(n);
    if (root.querySelectorAll) root.querySelectorAll('[placeholder]').forEach((el) => { const o = el.dataset.ph || el.getAttribute('placeholder'); el.dataset.ph = o; const t = TZ.lang === 'fr' ? null : tr(o); el.setAttribute('placeholder', t || o); });
  };
  TZ.setLang = (l) => { TZ.lang = D[l] || l === 'fr' ? l : 'fr'; LS.set('tz_lang', TZ.lang); document.documentElement.lang = TZ.lang; apply(document.body); };
  ACT.langBox = () => { const s = TZ.$('#sheet'); s.innerHTML = `<div class="sheet-in"><h2 class="center">🌐 Langue</h2>${Object.entries(NAMES).map(([k, n]) => `<button class="btn block ${TZ.lang === k ? 'primary' : ''}" data-act="langSet" data-l="${k}">${n}</button>`).join('')}<p class="small muted center">Kiswahili et Lingála : traduction partielle, en cours de relecture.</p></div>`; s.hidden = false; };
  ACT.langSet = (d) => { TZ.setLang(d.l); TZ.$('#sheet').hidden = true; };
  if (typeof MutationObserver !== 'undefined' && typeof document.createTreeWalker === 'function') {
    let t = null;
    new MutationObserver((ms) => { clearTimeout(t); t = setTimeout(() => {
      if (!TZ.feat('languages')) { if (TZ.lang !== 'fr') TZ.setLang('fr'); const b = document.getElementById('langbtn'); if (b) b.remove(); return; }
      const f = document.querySelector('.foot .wrap'); if (f && !document.getElementById('langbtn')) f.insertAdjacentHTML('beforeend', '<br><button id="langbtn" class="btn sm" data-act="langBox">🌐 Langue</button>');
      if (TZ.lang !== 'fr') ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) apply(n); else if (n.nodeType === 3) doNode(n); }));
    }, 30); }).observe(document.body, { childList: true, subtree: true });
  }

  // ---------- Administration : santé, erreurs, exports ----------
  const TABLES = { profiles: 'id,display_name,gamer_tag,city,role,is_suspended,created_at', competitions: '*', reservations: '*', payments: '*', matches: '*', match_results: '*', xp_events: '*', points_history: '*' };
  TZ.adminHealth = async () => {
    let h; try { h = await TZ.rpc('db_health'); } catch (e) { return '<div class="card center muted">Exécute d\'abord la migration 014</div>'; }
    const errs = (await sb.from('client_errors').select('*').order('created_at', { ascending: false }).limit(200)).data || [], G = {}; errs.forEach((e) => { const k = e.message; (G[k] = G[k] || { n: 0, last: e.created_at, route: e.route }).n++; });
    return `<h1>🩺 Santé</h1><div class="tiles"><div class="tile"><b>${h.db_mb} Mo</b><span>Base de données</span></div><div class="tile"><b>${h.errors_24h}</b><span>Erreurs (24 h)</span></div><div class="tile"><b>${h.audit_24h}</b><span>Actions (24 h)</span></div></div>
      <div class="card"><h3>📦 Contenu</h3>${Object.entries(h.counts).map(([k, v]) => `<div class="row between"><span>${esc(k)}</span><b>${v}</b></div>`).join('')}</div>
      <div class="card"><h3>🐞 Erreurs récentes</h3>${Object.entries(G).slice(0, 15).map(([m, g]) => `<p class="small"><b>${g.n}×</b> ${esc(m)}<br><span class="muted">${esc(g.route || '')} • ${fmt(g.last)}</span></p>`).join('') || '<p class="muted">Aucune erreur enregistrée 🎉</p>'}</div>
      <div class="card"><h3>💾 Sauvegardes</h3><p class="small muted">Exporte régulièrement tes données (CSV, ouvrable dans Excel). En plus : Supabase fait des sauvegardes automatiques selon ton offre (Pro : quotidiennes) — vérifie dans Supabase → Database → Backups.</p><div class="row">${Object.keys(TABLES).map((t) => `<button class="btn sm" data-act="exportTable" data-t="${t}">⬇️ ${t}</button>`).join('')}</div></div>`;
  };
  ACT.exportTable = async (d) => {
    try { let rows = [], from = 0; for (;;) { const { data, error } = await sb.from(d.t).select(TABLES[d.t]).range(from, from + 999); if (error) throw error; rows = rows.concat(data || []); if (!data || data.length < 1000) break; from += 1000; }
      if (!rows.length) return TZ.toast('Table vide'); const cols = Object.keys(rows[0]); TZ.csv(d.t + '-' + new Date().toISOString().slice(0, 10) + '.csv', [cols, ...rows.map((r) => cols.map((c) => typeof r[c] === 'object' && r[c] !== null ? JSON.stringify(r[c]) : r[c]))]); TZ.toast(rows.length + ' lignes exportées ✅'); } catch (e) { TZ.toast(TZ.errMsg(e), true); }
  };
})();
