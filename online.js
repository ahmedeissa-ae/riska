// ================= ريسكا أونلاين (المرحلة الأولى) =================
// كل لاعب على موبايله. الحالة كلها في Firebase Realtime Database:
//   rooms/{CODE}/meta     → host, status (lobby|play), settings, seats[]
//   rooms/{CODE}/players  → {uid: {name, seat, online}}
//   rooms/{CODE}/game     → حالة اللعبة (بيكتبها الـ host بس)
//   rooms/{CODE}/actions  → حركات اللاعيبة (كل لاعب بيكتب حركاته، والـ host بينفّذها بالترتيب)
//   lobby/{CODE}          → غرف "العب دلوقتي" المفتوحة
// الـ host هو أول واحد عمل الغرفة. لو فصل، أقل لاعب أونلاين بياخد مكانه (الحالة كلها على السيرفر).
// الوقت كله بتوقيت السيرفر (serverTimeOffset) عشان الجرس والتايمر يبقوا عادلين.

const FB_CONFIG = {
  apiKey: 'AIzaSyBYvM-lUfTPOeI4Ohk_7cUqBkArvYLlndk',
  authDomain: 'riska-game.firebaseapp.com',
  databaseURL: 'https://riska-game-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'riska-game',
  appId: '1:365588579314:web:828a6ccc0d50bcf2aba16b',
  messagingSenderId: '365588579314'
};
const MAX_SEATS = 4, QUICK_WAIT = 20, ROOM_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// ---------- نصوص الأونلاين ----------
const OT_DICT = {
  ar: {
    btn: '🌐 العب أونلاين', title: '🌐 العب أونلاين', quick: '⚡ العب دلوقتي', quickNote: 'نلاقيلك لاعيبة أونلاين ونبدأ على طول',
    create: '🔑 اعمل غرفة لصحابك', join: '🚪 ادخل غرفة بكود', codePh: 'كود الغرفة', enter: 'دخول', nick: 'اسمك في اللعبة', nickPh: 'اكتب اسمك',
    save: 'حفظ', connecting: 'بيتوصّل…', offline: 'مش قادر يتوصّل بالسيرفر. اتأكد من النت وجرّب تاني.', noRoom: 'الغرفة دي مش موجودة',
    full: 'الغرفة مليانة', started: 'الجيم بدأ خلاص', roomCode: 'كود الغرفة', share: '📤 ابعت اللينك لصحابك', copied: 'اللينك اتنسخ ✓',
    shareText: c => `تعالى العب معايا ريسكا 🎯 كود الغرفة: ${c}`, waiting: 'مستنيين اللاعيبة…', you: '(إنت)', host: '👑',
    startBtn: 'ابدأ الجيم 🔥', needTwo: 'محتاجين لاعبين على الأقل', autoStart: s => `الجيم هيبدأ لوحده بعد ${s} ث`,
    searching: 'بندوّرلك على لاعيبة…', leave: '← خروج', rounds: 'عدد الراوندات', hostOnly: 'صاحب الغرفة بيختار الإعدادات',
    turnOf: n => `دور ${n}`, yourTurn: 'دورك! 🎯', waitTurn: n => `مستنيين ${n}…`, answering: n => `🔔 ${n} بيجاوب…`,
    buzzMe: '🔔 أنا عارفه!', buzzQ: n => `🔔 حد عرف اسم ${n}؟`, nextRound: 'الراوند اللي بعده ←', finalBtn: 'النتيجة النهائية 🏆',
    waitHost: 'مستنيين صاحب الغرفة…', again: 'جيم جديد 🔁', hintPaused: n => `💡 ${n} بياخد تلميح…`, disconnected: '⚠️ (فصل)',
    left: n => `${n} خرج`, hostLeft: 'صاحب الغرفة فصل، وغيره كمّل مكانه', yourBoard: 'اسمك', alone: 'إنت لوحدك في الغرفة، استنى حد يدخل'
  },
  en: {
    btn: '🌐 Play online', title: '🌐 Play online', quick: '⚡ Play now', quickNote: 'We find online players and start right away',
    create: '🔑 Create a room for friends', join: '🚪 Join a room with a code', codePh: 'Room code', enter: 'Join', nick: 'Your name in the game', nickPh: 'Type your name',
    save: 'Save', connecting: 'Connecting…', offline: "Can't reach the server. Check your internet and try again.", noRoom: "That room doesn't exist",
    full: 'The room is full', started: 'That game already started', roomCode: 'Room code', share: '📤 Send the link to friends', copied: 'Link copied ✓',
    shareText: c => `Come play Riska with me 🎯 Room code: ${c}`, waiting: 'Waiting for players…', you: '(you)', host: '👑',
    startBtn: 'Start the game 🔥', needTwo: 'Need at least 2 players', autoStart: s => `The game starts in ${s}s`,
    searching: 'Finding players…', leave: '← Leave', rounds: 'Rounds', hostOnly: 'The room owner picks the settings',
    turnOf: n => `${n}'s turn`, yourTurn: 'Your turn! 🎯', waitTurn: n => `Waiting for ${n}…`, answering: n => `🔔 ${n} is answering…`,
    buzzMe: '🔔 I know it!', buzzQ: n => `🔔 Anyone know ${n}'s title?`, nextRound: 'Next round →', finalBtn: 'Final results 🏆',
    waitHost: 'Waiting for the room owner…', again: 'New game 🔁', hintPaused: n => `💡 ${n} is taking a hint…`, disconnected: '⚠️ (offline)',
    left: n => `${n} left`, hostLeft: 'The room owner dropped; someone else took over', yourBoard: 'Your title', alone: "You're alone in the room, wait for someone to join"
  }
};
function ot(k, ...a){ const v = (OT_DICT[LANG] || OT_DICT.ar)[k] ?? OT_DICT.ar[k]; return typeof v === 'function' ? v(...a) : v; }

// ---------- Firebase ----------
const ON = { ready: false, uid: null, db: null, offset: 0, code: null, room: null, meta: null, players: {}, G: null,
  me: -1, isHost: false, listeners: [], hostLoop: null, uiLoop: null, lastMsg: null, lastStatus: null, prevBoards: null, quickTimer: null };
const now = () => Date.now() + ON.offset;

async function onInit(){
  if (ON.ready) return true;
  if (!window.firebase) { toast(ot('offline')); return false; }
  try {
    if (!firebase.apps.length) firebase.initializeApp(FB_CONFIG);
    try { await firebase.auth().setPersistence(firebase.auth.Auth.Persistence.SESSION); } catch(e){ await firebase.auth().setPersistence(firebase.auth.Auth.Persistence.NONE); }
    const cred = await firebase.auth().signInAnonymously();
    ON.uid = cred.user.uid; ON.db = firebase.database();
    ON.db.ref('.info/serverTimeOffset').on('value', s => { ON.offset = s.val() || 0; });
    ON.ready = true; return true;
  } catch(e){ console.error(e); toast(ot('offline')); return false; }
}
const nick = () => { let n = null; try { n = localStorage.getItem('gtn_nick'); } catch(e){} return n || (ON.memNick || ''); };
function setNick(n){ ON.memNick = n; try { localStorage.setItem('gtn_nick', n); } catch(e){} }
function askNick(then){
  modal(`<h2>${ot('nick')}</h2><input id="nk" maxlength="16" placeholder="${ot('nickPh')}" value="${esc(nick())}" onkeydown="if(event.key==='Enter')saveNick()">
    <div class="actions"><button class="btn pri" onclick="saveNick()">${ot('save')}</button></div>`);
  ON.afterNick = then;
}
function saveNick(){ const v = (document.getElementById('nk').value || '').trim().slice(0, 16); if (!v) return; setNick(v); closeModal(); const f = ON.afterNick; ON.afterNick = null; if (f) f(); }
const withNick = f => nick() ? f() : askNick(f);

// ---------- شاشة الأونلاين ----------
async function onlineHome(){
  stopTimer(); closeModal(); onLeave(true);
  S = { mode: 'online' };
  app.innerHTML = `<button class="link" onclick="home()">${t('back')}</button>
    <div class="card center"><h2>${ot('title')}</h2><p class="mut">${ot('connecting')}</p></div>`;
  if (!await onInit()) return home();
  const n = nick();
  app.innerHTML = `<button class="link" onclick="home()">${t('back')}</button>
    <div class="card"><h2>${ot('title')}</h2>
      <p class="mut">${ot('nick')}: <b>${esc(n || '—')}</b> <button class="link" onclick="askNick(onlineHome)">✏️</button></p>
      <button class="btn pri" onclick="withNick(quickMatch)">${ot('quick')}</button>
      <p class="mut center" style="font-size:12px;margin-top:-4px">${ot('quickNote')}</p>
      <button class="btn" onclick="withNick(()=>createRoom(false))">${ot('create')}</button>
      <label>${ot('join')}</label>
      <div class="row"><input id="rc" maxlength="6" placeholder="${ot('codePh')}" style="text-transform:uppercase;letter-spacing:3px" onkeydown="if(event.key==='Enter')joinFromInput()">
        <button class="btn sm" onclick="joinFromInput()">${ot('enter')}</button></div>
    </div>`;
}
function joinFromInput(){ const c = (document.getElementById('rc').value || '').trim().toUpperCase(); if (c.length >= 4) withNick(() => joinRoom(c)); }

// ---------- الغرف ----------
const genCode = () => Array.from({length: 5}, () => ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)]).join('');
async function createRoom(pub){
  if (!await onInit()) return;
  let code = genCode();
  for (let i = 0; i < 5; i++) { const s = await ON.db.ref('rooms/' + code + '/meta').get(); if (!s.exists()) break; code = genCode(); }
  const meta = { host: ON.uid, status: 'lobby', created: firebase.database.ServerValue.TIMESTAMP, public: !!pub,
    seats: [ON.uid], level: 'mix', cat: defaultCat(), rounds: 3, timer: 20 };
  await ON.db.ref('rooms/' + code).set({ meta, players: { [ON.uid]: { name: nick(), seat: 0, online: true } } });
  if (pub) await ON.db.ref('lobby/' + code).set({ created: firebase.database.ServerValue.TIMESTAMP, count: 1 });
  enterRoom(code);
}
async function joinRoom(code){
  if (!await onInit()) return;
  const ref = ON.db.ref('rooms/' + code + '/meta');
  const snap = await ref.get();
  if (!snap.exists()) { toast(ot('noRoom')); return; }
  const res = await ref.transaction(m => {
    if (!m) return m;
    m.seats = m.seats || [];
    if (m.seats.includes(ON.uid)) return m;              // بيرجع لنفس الغرفة
    if (m.status !== 'lobby') return;                    // abort
    if (m.seats.length >= MAX_SEATS) return;             // abort
    m.seats.push(ON.uid); return m;
  });
  if (!res.committed) { const m = snap.val(); toast(m.status !== 'lobby' ? ot('started') : ot('full')); return; }
  const m = res.snapshot.val(), seat = m.seats.indexOf(ON.uid);
  await ON.db.ref('rooms/' + code + '/players/' + ON.uid).update({ name: nick(), seat, online: true });
  if (m.public) ON.db.ref('lobby/' + code + '/count').set(m.seats.length);
  enterRoom(code);
}
async function quickMatch(){
  if (!await onInit()) return;
  app.innerHTML = `<div class="card center" style="margin-top:50px"><div class="big">⚡</div><h2>${ot('searching')}</h2></div>`;
  const s = await ON.db.ref('lobby').orderByChild('created').limitToLast(30).get();
  const open = [];
  s.forEach(c => { const v = c.val(); if (v && v.count < MAX_SEATS && now() - (v.created || 0) < 120000) open.push(c.key); });
  for (const code of open.reverse()) {
    const m = (await ON.db.ref('rooms/' + code + '/meta').get()).val();
    if (m && m.status === 'lobby' && (m.seats || []).length < MAX_SEATS) { await joinRoom(code); if (ON.code) return; }
  }
  createRoom(true);
}

function enterRoom(code){
  onLeave(true);
  ON.code = code; ON.room = ON.db.ref('rooms/' + code); S = { mode: 'online' };
  try { history.replaceState(null, '', location.pathname + '?room=' + code); } catch(e){}
  const pref = ON.room.child('players/' + ON.uid);
  // كل ما النت يرجع: نعلّم نفسنا أونلاين تاني، ونسجّل "لو فصلت علّمني أوفلاين"
  const conn = ON.db.ref('.info/connected'), onConn = s => { if (s.val() === true && ON.room) { pref.child('online').onDisconnect().set(false); pref.child('online').set(true); } };
  conn.on('value', onConn); ON.listeners.push([conn, 'value', onConn]);
  const on = (path, ev, fn) => { const r = ON.room.child(path); r.on(ev, fn); ON.listeners.push([r, ev, fn]); };
  on('meta', 'value', s => { ON.meta = s.val(); onMetaChange(); });
  on('players', 'value', s => { ON.players = s.val() || {}; onRender(); });
  on('game', 'value', s => { const g = s.val(); onGameChange(g); });
  on('actions', 'child_added', s => { if (ON.isHost) hostAction(s.key, s.val()); });
  ON.uiLoop = setInterval(uiTick, 250);
}
function onLeave(silent){
  ON.listeners.forEach(([r, ev, fn]) => r.off(ev, fn)); ON.listeners = [];
  clearInterval(ON.hostLoop); clearInterval(ON.uiLoop); ON.hostLoop = ON.uiLoop = null;
  if (ON.room && ON.uid) { const p = ON.room.child('players/' + ON.uid + '/online'); p.onDisconnect().cancel(); p.set(false); }
  ON.code = ON.room = ON.meta = ON.G = null; ON.players = {}; ON.me = -1; ON.isHost = false; ON.lastMsg = null; ON.prevBoards = null;
  if (!silent) { try { history.replaceState(null, '', location.pathname); } catch(e){} }
}
function leaveRoom(){ cgLeft(); onLeave(); home(); }

function onMetaChange(){
  const m = ON.meta; if (!m) return; cgRoomUpdate();
  ON.me = (m.seats || []).indexOf(ON.uid);
  const wasHost = ON.isHost; ON.isHost = m.host === ON.uid;
  if (ON.isHost && !ON.hostLoop) ON.hostLoop = setInterval(hostTick, 300);
  if (!ON.isHost && ON.hostLoop) { clearInterval(ON.hostLoop); ON.hostLoop = null; }
  if (ON.isHost && !wasHost && m.status === 'play') { // اتسلّمت الغرفة: نفّذ أي حركات متأخرة
    ON.room.child('actions').get().then(s => s.forEach(c => { hostAction(c.key, c.val()); }));
  }
  onRender();
}
function onGameChange(g){
  const prev = ON.G; ON.G = g;
  if (g && g.msg && g.msg.id !== ON.lastMsg) { ON.lastMsg = g.msg.id; if (prev) playMsg(g.msg); }
  if (g && prev && g.round !== prev.round) sfx('turn');
  if (g && g.phase === 'turn' && (!prev || prev.turn !== g.turn || prev.phase !== 'turn')) {
    const b = g.boards[g.turn]; if (b && b.owner === ON.me) { sfx('turn'); banner(ot('yourTurn'), seatColor(ON.me)); }
  }
  onRender();
}
function playMsg(m){
  toast(m.text);
  const k = m.kind;
  if (k === 'win') { sfx('win'); confetti(90); } else if (k === 'riskOk') { sfx('riskOk'); confetti(); }
  else if (k === 'ok') sfx('ok'); else if (k === 'bad') sfx('bad'); else if (k === 'lose') sfx('lose');
  else if (k === 'riskBad') { sfx('riskBad'); shake(); } else if (k === 'timeout') sfx('timeout'); else if (k === 'buzz') sfx('risk');
}

// ---------- مساعدين ----------
const seatUid = i => ON.meta && ON.meta.seats ? ON.meta.seats[i] : null;
const seatName = i => { const p = ON.players[seatUid(i)]; return p ? p.name : '…'; };
const seatOnline = i => { const p = ON.players[seatUid(i)]; return !!(p && p.online); };
const seatColor = i => pColor(i);
function hydrate(b){
  const keys = new Set(); for (const c of b.title) if (isLetter(c)) keys.add(norm(c));
  return { ...b, keys, used: new Set(b.used || []), wrong: b.wrong || [], hint: HINTS[flatKey(b.title)] || null, ar: isAr(b.title) };
}
function sendAction(type, data = {}){
  if (!ON.room) return;
  ON.room.child('actions').push({ uid: ON.uid, type, ...data, ts: firebase.database.ServerValue.TIMESTAMP });
}

// ================= الـ HOST: بينفّذ القواعد =================
let HG = null; // نسخة الـ host من الحالة
function hostSave(){ HG.seq = (HG.seq || 0) + 1; ON.room.child('game').set(HG); }
function gMsg(text, kind){ HG.msg = { id: (HG.msg ? HG.msg.id : 0) + 1, text, kind: kind || '' }; }
function hostStartGame(){
  const m = ON.meta; const n = (m.seats || []).length; if (n < 2) { toast(ot('needTwo')); return; }
  ON.room.child('meta').update({ status: 'play' });
  if (m.public) ON.db.ref('lobby/' + ON.code).remove();
  HG = { seq: 0, round: 0, rounds: m.rounds || 3, n, scores: Array(n).fill(0), usedTitles: [], rlv: null, msg: null };
  hostNewRound(); hostSave();
}
function hostNewRound(){
  const m = ON.meta, n = HG.n;
  const lv = m.level === 'mix' ? [1, 2, 3].filter(l => l !== HG.rlv)[Math.floor(Math.random() * 2)] : m.level;
  HG.rlv = lv;
  const used = new Set(HG.usedTitles || []);
  HG.boards = Array.from({ length: n }, (_, i) => { const tt = pickTitle(m.cat, lv, used); used.add(tt); return { title: splitWaw(strip(tt)), owner: i, used: [], wrong: [], solvePen: 0, hints: 0, status: 'play', fresh: null }; });
  HG.usedTitles = [...used]; HG.delta = Array(n).fill(0);
  HG.turn = HG.round % n; HG.phase = 'turn'; HG.bonus = false; HG.buzzIdx = null; HG.bz = null;
  HG.deadline = m.timer ? now() + m.timer * 1000 : 0;
}
const HB = i => HG.boards[i];
const keysOf = b => { const s = new Set(); for (const c of b.title) if (isLetter(c)) s.add(norm(c)); return s; };
function gGuess(b, k){
  b.used = b.used || []; b.wrong = b.wrong || [];
  if (b.status !== 'play' || b.used.includes(k)) return null;
  b.used.push(k); b.fresh = k;
  const keys = keysOf(b);
  if (keys.has(k)) { if ([...keys].every(x => b.used.includes(x))) b.status = 'won'; return true; }
  b.wrong.push(k); if (b.wrong.length >= MAXW) b.status = 'lost'; return false;
}
function gSolve(b, v){
  b.fresh = null;
  if (flat(v).length && flat(v) === flat(b.title)) { b.status = 'won'; b.used = [...keysOf(b)]; return true; }
  b.solvePen = (b.solvePen || 0) + 10; return false;
}
const gPen = b => (b.status === 'lost' ? -MAXW : -(b.wrong || []).length) - (b.solvePen || 0);
function afterMove(showMs, letterIdx){
  HG.phase = 'show'; HG.until = now() + showMs;
  HG.pendingBuzz = letterIdx != null && HB(letterIdx).status === 'play' ? letterIdx : null;
}
function hostAdvance(){
  HG.buzzIdx = null; HG.bz = null;
  if (!HG.boards.some(b => b.status === 'play')) return hostEndRound();
  const n = HG.boards.length;
  const eligible = i => HB(i).status === 'play' || HG.boards.some((o, j) => j !== i && o.status === 'play');
  for (let j = 1; j <= n; j++) { const i = (HG.turn + j) % n; if (eligible(i)) { HG.turn = i; break; } }
  HG.phase = 'turn'; HG.bonus = false; HG.deadline = ON.meta.timer ? now() + ON.meta.timer * 1000 : 0;
}
function hostEndRound(){
  HG.boards.forEach(b => { HG.delta[b.owner] += gPen(b); b.fresh = null; });
  HG.scores = HG.scores.map((s, i) => s + HG.delta[i]);
  HG.phase = HG.round >= HG.rounds - 1 ? 'final' : 'roundEnd';
}
function hostTick(){
  if (!ON.isHost || !ON.meta || ON.meta.status !== 'play') return;
  if (!HG && ON.G) HG = JSON.parse(JSON.stringify(ON.G));   // اتسلّم الغرفة من host تاني
  if (!HG) return;
  const T = now(); let changed = false;
  if (HG.phase === 'turn') {
    const b = HB(HG.turn), cur = HG.turn;
    const away = !seatOnline(b.owner) && HG.deadline && T > HG.deadline - (ON.meta.timer - 3) * 1000; // فصل: نعدّي بعد 3 ثواني
    if ((HG.deadline && T >= HG.deadline) || away) {
      if (b.status === 'play') { b.wrong = b.wrong || []; b.wrong.push('⏰'); b.fresh = '⏰'; if (b.wrong.length >= MAXW) b.status = 'lost'; gMsg(t('timeUp1'), 'timeout'); }
      else gMsg(t('timeUp'), 'timeout');
      afterMove(SHOW_MS, null); changed = true; void cur;
    }
  } else if (HG.phase === 'show' && T >= HG.until) {
    if (HG.pendingBuzz != null && HB(HG.pendingBuzz).status === 'play') { HG.phase = 'buzz'; HG.buzzIdx = HG.pendingBuzz; HG.until = T + BUZZ_SEC * 1000; }
    else hostAdvance();
    HG.pendingBuzz = null; changed = true;
  } else if (HG.phase === 'buzz' && T >= HG.until) { hostAdvance(); changed = true; }
  else if (HG.phase === 'answer' && T >= HG.bz.deadline) { resolveBuzz(null, true); changed = true; }
  else if (HG.phase === 'hint' && T >= HG.until) { HG.phase = 'turn'; HG.deadline = T + Math.max(HG.remain || 0, 10000); changed = true; }
  if (changed) hostSave();
}
function resolveBuzz(v, timeout){
  const { p, idx } = HG.bz, b = HB(idx), who = seatName(p);
  let ok;
  if (b.owner === p) { if (timeout) { b.solvePen = (b.solvePen || 0) + 10; ok = false; } else ok = gSolve(b, v); }
  else { ok = !timeout && flat(v) === flat(b.title); if (ok) { HG.delta[p] += 5; b.status = 'stolen'; b.fresh = null; } else HG.delta[p] -= 10; }
  gMsg(ok ? t('buzzOk', who, b.owner === p) : t('buzzBad', who), ok ? (b.owner === p ? 'win' : 'riskOk') : 'riskBad');
  HG.bz = null; afterMove(SHOW_MS, null);
}
function hostAction(key, a){
  ON.room.child('actions/' + key).remove();
  if (!a || !ON.meta || ON.meta.status !== 'play') return;
  if (!HG && ON.G) HG = JSON.parse(JSON.stringify(ON.G));
  if (!HG) return;
  const seat = (ON.meta.seats || []).indexOf(a.uid); if (seat < 0) return;
  const T = now(), cur = HB(HG.turn), myTurn = cur && cur.owner === seat;
  let changed = true;
  switch (a.type) {
    case 'tap': {
      if (HG.phase !== 'turn' || !myTurn) return;
      const r = gGuess(cur, String(a.k || '').slice(0, 2)); if (r === null) return;
      gMsg(r ? t('right') : t('notIn'), cur.status === 'won' ? 'win' : cur.status === 'lost' ? 'lose' : r ? 'ok' : 'bad');
      afterMove(SHOW_MS, HG.turn); break;
    }
    case 'solve': {
      if (HG.phase !== 'turn' || !myTurn || cur.status !== 'play') return;
      const r = gSolve(cur, String(a.v || '').slice(0, 60));
      gMsg(r ? t('solveOk') : t('solveBad'), r ? 'win' : 'riskBad'); afterMove(SHOW_MS, null); break;
    }
    case 'risk': {
      if (HG.phase !== 'turn' || !myTurn) return;
      const tb = HB(a.target); if (!tb || tb.owner === seat || tb.status !== 'play') return;
      const ok = flat(String(a.v || '')) === flat(tb.title);
      if (ok) { HG.delta[seat] += 5; tb.status = 'stolen'; tb.fresh = null; } else HG.delta[seat] -= 10;
      gMsg(ok ? t('riskOk') : t('riskBad'), ok ? 'riskOk' : 'riskBad'); afterMove(SHOW_MS, null); break;
    }
    case 'pass': { if (HG.phase !== 'turn' || !myTurn || cur.status === 'play') return; gMsg(t('passed'), ''); afterMove(500, null); break; }
    case 'typing': { if (HG.phase !== 'turn' || !myTurn || HG.bonus || !HG.deadline) return; HG.bonus = true; HG.deadline += TYPE_BONUS * 1000; break; }
    case 'hintStart': { if (HG.phase !== 'turn' || !myTurn || cur.status !== 'play') return; HG.phase = 'hint'; HG.remain = HG.deadline ? HG.deadline - T : 0; HG.until = T + 40000; break; }
    case 'hint': {
      if (HG.phase !== 'hint' || !myTurn) return;
      if ((cur.hints || 0) < 3) cur.hints = (cur.hints || 0) + 1;
      HG.phase = 'turn'; HG.deadline = ON.meta.timer ? T + Math.max(HG.remain || 0, 10000) : 0; break;
    }
    case 'hintCancel': { if (HG.phase !== 'hint' || !myTurn) return; HG.phase = 'turn'; HG.deadline = ON.meta.timer ? T + Math.max(HG.remain || 0, 5000) : 0; break; }
    case 'buzz': {
      if (HG.phase !== 'buzz') return;
      HG.phase = 'answer'; HG.bz = { p: seat, idx: HG.buzzIdx, deadline: T + BUZZ_ANSWER * 1000 };
      gMsg(ot('answering', seatName(seat)), 'buzz'); break;
    }
    case 'buzzAns': { if (HG.phase !== 'answer' || HG.bz.p !== seat) return; resolveBuzz(String(a.v || '').slice(0, 60), false); break; }
    case 'next': {
      if (seat !== (ON.meta.seats || []).indexOf(ON.meta.host)) return;
      if (HG.phase === 'roundEnd') { HG.round++; hostNewRound(); }
      else if (HG.phase === 'final') { HG.round = 0; HG.scores = Array(HG.n).fill(0); hostNewRound(); }
      else return;
      break;
    }
    default: changed = false;
  }
  if (changed) hostSave();
}

// ================= العرض عند كل لاعب =================
function onRender(){
  if (!ON.code || !ON.meta) return;
  if (ON.meta.status === 'lobby') return renderLobby();
  if (!ON.G) return;
  renderOnlineGame();
}
function renderLobby(){
  const m = ON.meta, seats = m.seats || [], host = ON.isHost;
  const link = location.origin + location.pathname + '?room=' + ON.code;
  const list = seats.map((u, i) => { const p = ON.players[u] || {}; return `<div class="row" style="margin:6px 0"><span class="dot" style="--pc:${seatColor(i)}"></span><b>${esc(p.name || '…')}</b> ${u === m.host ? ot('host') : ''} ${u === ON.uid ? `<span class="mut">${ot('you')}</span>` : ''} ${p.online === false ? `<span class="mut">${ot('disconnected')}</span>` : ''}</div>`; }).join('');
  const chip = (k, v, label) => `<button class="chip ${m[k] === v ? 'on' : ''}" ${host ? `onclick="setRoom('${k}',${typeof v === 'number' ? v : `'${v}'`})"` : 'disabled'}>${label}</button>`;
  const settings = `<label>${t('diff')}</label><div class="chips">${[1, 2, 3, 'mix'].map(l => chip('level', l, t('lv')[l])).join('')}</div>
    <label>${ot('rounds')}</label><div class="chips">${[1, 3, 5].map(r => chip('rounds', r, r)).join('')}</div>
    <label>${t('turnTime')}</label><div class="chips">${[15, 20, 30].map(s => chip('timer', s, '⏱ ' + s + ' ' + t('sec'))).join('')}</div>
    <label>${t('catAuto')}</label><div class="chips">${CAT_ORDER[LANG].filter(k => CATS[k]).map(k => chip('cat', k, catName(k))).join('')}</div>
    ${host ? '' : `<p class="mut" style="font-size:12px">${ot('hostOnly')}</p>`}`;
  const auto = m.public && host && seats.length >= 2 ? `<p class="mut center" id="autost"></p>` : '';
  app.innerHTML = `<div class="top"><button class="link" onclick="leaveRoom()">${ot('leave')}</button><span></span><span></span></div>
    <div class="card center"><p class="mut">${ot('roomCode')}</p><div style="font-size:40px;font-weight:900;letter-spacing:8px;color:var(--gold)">${ON.code}</div>
      ${m.public ? '' : `<button class="btn" onclick="shareRoom()">${ot('share')}</button>`}</div>
    <div class="card"><h2>${ot('waiting')} (${seats.length}/${MAX_SEATS})</h2>${list}</div>
    <div class="card">${settings}</div>
    ${host ? `<button class="btn pri" ${seats.length < 2 ? 'disabled style="opacity:.5"' : ''} onclick="hostStartGame()">${ot('startBtn')}</button>
      <p class="mut center" style="font-size:12px">${seats.length < 2 ? ot('needTwo') : ''}</p>${auto}` : `<p class="mut center">${ot('waitHost')}</p>`}`;
  void link;
  if (m.public && host && seats.length >= 2 && !ON.quickAt) ON.quickAt = now() + QUICK_WAIT * 1000;
}
function setRoom(k, v){ if (ON.isHost) { sfx('tap'); ON.room.child('meta/' + k).set(v); } }
async function shareRoom(){
  let link = location.origin + location.pathname + '?room=' + ON.code; const text = ot('shareText', ON.code);
  if (CG()) { try { link = CG().game.inviteLink({ roomId: ON.code }); } catch(e){} }
  try { if (navigator.share) { await navigator.share({ title: 'Riska', text, url: link }); return; } } catch(e){ return; }
  try { await navigator.clipboard.writeText(text + '\n' + link); toast(ot('copied')); } catch(e){ prompt('', link); }
}
function uiTick(){
  if (!ON.meta) return;
  // غرف "العب دلوقتي": تبدأ لوحدها
  if (ON.meta.status === 'lobby' && ON.meta.public && ON.isHost) {
    const n = (ON.meta.seats || []).length, el = document.getElementById('autost');
    if (n >= 2 && ON.quickAt) { const s = Math.ceil((ON.quickAt - now()) / 1000); if (el) el.textContent = ot('autoStart', Math.max(0, s)); if (s <= 0 || n >= MAX_SEATS) { ON.quickAt = null; hostStartGame(); } }
  }
  // نقل الـ host لو فصل
  if (ON.meta.status === 'play' && !ON.isHost) {
    const hostOnline = ON.players[ON.meta.host] && ON.players[ON.meta.host].online;
    if (!hostOnline) {
      ON.hostAway = ON.hostAway || now();
      if (now() - ON.hostAway > 4000) {
        const firstOnline = (ON.meta.seats || []).find(u => ON.players[u] && ON.players[u].online);
        if (firstOnline === ON.uid) { const old = ON.meta.host; ON.room.child('meta/host').transaction(h => h === old ? ON.uid : undefined); toast(ot('hostLeft')); }
        ON.hostAway = null;
      }
    } else ON.hostAway = null;
  }
  // عدّاد الوقت
  const G = ON.G; if (!G) return;
  let dl = 0;
  if (G.phase === 'turn') dl = G.deadline; else if (G.phase === 'buzz') dl = G.until; else if (G.phase === 'answer') dl = G.bz && G.bz.deadline;
  const left = dl ? Math.max(0, Math.ceil((dl - now()) / 1000)) : null;
  const el = document.getElementById('otn'); if (el && left !== null) { el.textContent = left; el.classList.toggle('warn', left <= 5); }
  const bar = document.getElementById('otbar'); if (bar && left !== null && G.phase === 'turn') bar.firstElementChild.style.width = Math.min(100, left / (ON.meta.timer || 20) * 100) + '%';
  const mt = document.getElementById('mtn'); if (mt && left !== null) mt.textContent = left;
  if (left !== null && left <= 5 && left > 0 && left !== ON.lastTick && ((G.phase === 'turn' && HB2(G.turn).owner === ON.me) || (G.phase === 'answer' && G.bz.p === ON.me))) { ON.lastTick = left; sfx('tick'); }
}
const HB2 = i => ON.G.boards[i];
function renderOnlineGame(){
  const G = ON.G, me = ON.me, cur = G.boards[G.turn], curName = seatName(cur.owner), myTurn = cur.owner === me;
  document.documentElement.style.setProperty('--pc', seatColor(cur.owner));
  if (G.phase === 'roundEnd' || G.phase === 'final') return renderOnlineEnd();
  const boards = G.boards.map((b0, i) => {
    const b = hydrate(b0);
    return `<div class="board mini ${i === G.turn ? 'turn' : ''} ${b.status !== 'play' ? 'done' : ''} ${b.status === 'won' ? 'won' : ''}" style="--pc:${seatColor(b.owner)}" ${i === G.turn ? 'id="bd"' : ''}>
      <div class="bhead"><span><span class="dot"></span>${esc(seatName(b.owner))}${b.owner === me ? ' ' + ot('you') : ''}${seatOnline(b.owner) ? '' : ' ' + ot('disconnected')}${i === G.turn ? ' 👈' : ''}</span>${statusBadge(b)}</div>${boardHTML(b)}</div>`;
  }).join('');
  const hc = hydrate(cur), others = G.boards.some((b, i) => i !== G.turn && b.status === 'play');
  let dock = '';
  if (G.phase === 'buzz') {
    const tp = seatName(HB2(G.buzzIdx).owner);
    dock = `<div class="buzzbar"><div>${ot('buzzQ', `<b>${esc(tp)}</b>`)} <b class="tnum" id="otn"></b></div>
      <div class="chips"><button class="chip bz" style="--pc:${seatColor(me)}" onclick="sfx('tap');sendAction('buzz')">${ot('buzzMe')}</button></div></div>`;
  } else if (G.phase === 'answer') {
    dock = G.bz.p === me ? '' : `<p class="center" style="font-weight:800">${ot('answering', esc(seatName(G.bz.p)))} <b class="tnum" id="otn"></b></p>`;
  } else if (G.phase === 'hint') {
    dock = myTurn ? '' : `<p class="center mut">${ot('hintPaused', esc(curName))}</p>`;
  } else if (G.phase === 'turn' && myTurn) {
    dock = cur.status === 'play'
      ? kbHTML(hc).replace(/onclick="tap\('([^']+)'\)"/g, `onclick="oTap('$1')"`) + `<div class="actions"><button class="btn pri" onclick="oSolve()">${t('iKnowMine')}</button>${canHint(hc) ? `<button class="btn hint" onclick="oHint()">${t('hint')} <small>(${3 - (cur.hints || 0)})</small></button>` : ''}${others ? `<button class="btn bad" onclick="oRisk()">${t('risk')}</button>` : ''}</div>`
      : `<p class="mut center">${t('finishedNote')}</p><div class="actions">${others ? `<button class="btn bad" onclick="oRisk()">${t('risk2')}</button>` : ''}<button class="btn" onclick="sfx('tap');sendAction('pass')">${t('pass')}</button></div>`;
  } else if (G.phase === 'turn') {
    dock = `<p class="center mut" style="margin:10px 0">${ot('waitTurn', esc(curName))}</p>`;
  }
  const timerHTML = ON.meta.timer && G.phase === 'turn' ? `<div class="tbar" id="otbar"><i style="width:100%"></i></div>` : '';
  const scores = `<div class="card"><table><tr><th>${t('player')}</th><th>${t('thisRound')}</th><th>${t('total')}</th></tr>${G.scores.map((s, i) => `<tr><td><span class="dot" style="--pc:${seatColor(i)}"></span>${esc(seatName(i))}</td><td>${G.delta[i] > 0 ? '+' : ''}${G.delta[i]}</td><td class="score">${s}</td></tr>`).join('')}</table></div>`;
  const keepModal = document.getElementById('modal');
  app.innerHTML = `<div class="top"><button class="link" onclick="leaveRoom()">${ot('leave')}</button><span>${t('round', G.round + 1, G.rounds)} <span class="lvtag">${t('lv')[G.rlv] || ''}</span></span><span>${ON.code}</span></div>
    ${boards}
    <div class="card dock" style="--pc:${seatColor(cur.owner)}">
      <div class="bhead"><span>${t('turnLbl')} <span class="turnName">${esc(curName)}</span></span>${G.phase === 'turn' && ON.meta.timer ? `<span class="tnum" id="otn"></span>` : ''}</div>
      ${timerHTML}${dock}</div>${scores}`;
  // نافذة الإجابة للي داس الجرس
  if (G.phase === 'answer' && G.bz.p === me && !document.getElementById('obz')) openBuzzAnswer();
  if (!(G.phase === 'answer' && G.bz.p === me) && document.getElementById('obz')) closeModal();
  if (G.phase === 'turn' && !myTurn && keepModal && keepModal.querySelector('#omi')) closeModal();
  if (G.phase === 'turn' && G.turn !== ON.lastTurnScroll) { ON.lastTurnScroll = G.turn; const bd = document.getElementById('bd'); if (bd) bd.scrollIntoView({ block: 'start' }); }
  // مكافأة الكوينز لما اسمك يتحل (على موبايلك)
  const mine = G.boards.find(b => b.owner === me);
  if (mine && mine.status === 'won' && ON.rewarded !== G.round + ':' + mine.title) { ON.rewarded = G.round + ':' + mine.title; rewardSolve(hydrate(mine)); }
}
function renderOnlineEnd(){
  const G = ON.G, fin = G.phase === 'final';
  const reveal = G.boards.map(b0 => { const b = hydrate(b0); return `<div class="board mini done ${b.status === 'won' ? 'won' : ''}" style="--pc:${seatColor(b.owner)}"><div class="bhead"><span><span class="dot"></span>${esc(seatName(b.owner))}</span>${statusBadge(b)}</div>${boardHTML(b)}</div>`; }).join('');
  const order = G.scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]);
  const medals = ['🏆', '🥈', '🥉', '🎬'];
  const rows = order.map(([s, i], r) => `<tr><td>${fin ? medals[r] || '' : ''} <span class="dot" style="--pc:${seatColor(i)}"></span>${esc(seatName(i))}</td><td>${G.delta[i] > 0 ? '+' : ''}${G.delta[i]}</td><td class="score">${s}</td></tr>`).join('');
  if (fin && ON.lastFinal !== G.seq) { ON.lastFinal = G.seq; sfx('fanfare'); confetti(200); }
  const top = fin ? `<div class="card center"><div class="big">🏆</div><h2 style="color:${seatColor(order[0][1])}">${t('won', esc(seatName(order[0][1])))}</h2></div>` : '';
  app.innerHTML = `<div class="top"><button class="link" onclick="leaveRoom()">${ot('leave')}</button><span>${fin ? t('finalRes') : t('endOf', t('round', G.round + 1, G.rounds))}</span><span>${ON.code}</span></div>
    ${top}${reveal}<div class="card"><table><tr><th>${t('player')}</th><th>${t('thisRound')}</th><th>${t('total')}</th></tr>${rows}</table></div>
    ${ON.isHost ? `<button class="btn pri" onclick="sfx('tap');sendAction('next')">${fin ? ot('again') : ot('nextRound')}</button>` : `<p class="mut center">${ot('waitHost')}</p>`}`;
}

// ---------- حركات اللاعب (بتتبعت للـ host) ----------
function oTap(k){ sfx('tap'); sendAction('tap', { k }); }
function oSolve(){
  const b = hydrate(HB2(ON.G.turn)); sendAction('typing');
  modal(`<div class="mtime">⏱ <b id="mtn"></b> ${t('sec')}</div><h2>${t('sayAll')}</h2><p class="mut">${t('sayAllWarn')}</p>
    <input id="omi" dir="${b.ar ? 'rtl' : 'ltr'}" placeholder="${t('typeName')}" onkeydown="if(event.key==='Enter')oSolveGo()">
    <div class="actions"><button class="btn pri" onclick="oSolveGo()">${t('confirm')}</button><button class="btn" onclick="closeModal()">${t('cancel')}</button></div>`);
}
function oSolveGo(){ const v = (document.getElementById('omi') || {}).value || ''; if (!flat(v)) return; closeModal(); sendAction('solve', { v }); }
function oRisk(){
  const G = ON.G, targets = G.boards.map((b, i) => ({ b, i })).filter(x => x.b.owner !== ON.me && x.b.status === 'play');
  if (!targets.length) return;
  ON.rt = targets[0].i; sendAction('typing'); sfx('risk');
  const chips = targets.map(x => `<button class="chip ${x.i === ON.rt ? 'on' : ''}" onclick="ON.rt=${x.i};sfx('tap');document.querySelectorAll('#rtc .chip').forEach(c=>c.classList.remove('on'));this.classList.add('on')">${esc(seatName(x.b.owner))}</button>`).join('');
  modal(`<div class="mtime">⏱ <b id="mtn"></b> ${t('sec')}</div><h2>${t('riskTitle')}</h2><p class="mut">${t('riskNote')}</p>
    <label>${t('onWho')}</label><div class="chips" id="rtc">${chips}</div>
    <label>${t('theTitle')}</label><input id="omi" placeholder="${t('typeName')}" onkeydown="if(event.key==='Enter')oRiskGo()">
    <div class="actions"><button class="btn bad" onclick="oRiskGo()">${t('riskGo')}</button><button class="btn" onclick="closeModal()">${t('cancel')}</button></div>`);
}
function oRiskGo(){ const v = (document.getElementById('omi') || {}).value || ''; if (!flat(v)) return; closeModal(); sendAction('risk', { target: ON.rt, v }); }
function oHint(){
  const have = getCoins(), can = have >= HINT_COST; sendAction('hintStart'); sfx('tap');
  modal(`<h2>${t('adTitle')}</h2><p class="mut">${t('hintChoose')}</p><p class="center coinline">💰 <b>${have}</b></p>
    <div class="actions" style="flex-direction:column">
      <button class="btn pri" ${can ? '' : 'disabled style="opacity:.5"'} onclick="oHintPay('coins')">${t('hintCoins', HINT_COST)}</button>
      <button class="btn hint" onclick="oHintPay('ad')">${t('hintAdFree')}</button>
      <button class="btn ghost" onclick="oHintPay(null)">${t('cancel')}</button></div>`);
}
function oHintPay(how){
  closeModal();
  if (!how) return sendAction('hintCancel');
  const done = ok => { if (!ok) { toast(t('adFail')); return sendAction('hintCancel'); } sendAction('hint'); sfx('ok'); };
  if (how === 'coins') { if (!spendCoins(HINT_COST)) { toast(t('noCoins')); return sendAction('hintCancel'); } return done(true); }
  PF.rewardedAd(done);
}
function openBuzzAnswer(){
  const G = ON.G, b = hydrate(HB2(G.bz.idx)), own = b.owner === ON.me;
  modal(`<span id="obz"></span><div class="mtime">⏱ <b id="mtn"></b> ${t('sec')}</div><h2>🔔 ${own ? t('buzzOwn') : t('buzzRisk', esc(seatName(b.owner)))}</h2>
    <p class="mut">${own ? t('buzzOwnNote') : t('buzzRiskNote')}<br>${t('buzzMust')}</p>
    <input id="omi" dir="${b.ar ? 'rtl' : 'ltr'}" placeholder="${t('typeName')}" onkeydown="if(event.key==='Enter')oBuzzGo()">
    <div class="actions"><button class="btn pri" onclick="oBuzzGo()">${t('confirm')}</button></div>`);
}
function oBuzzGo(){ const v = (document.getElementById('omi') || {}).value || ''; if (!flat(v)) return; closeModal(); sendAction('buzzAns', { v }); }

// ---------- لينك الدعوة ----------
(function(){
  const m = location.search.match(/[?&]room=([A-Za-z0-9]{4,8})/);
  if (m) setTimeout(() => withNick(() => joinRoom(m[1].toUpperCase())), 400);
})();

// ================= CrazyGames: دعوة الأصحاب واللعب الفوري =================
const CG = () => (typeof PF !== 'undefined' && PF.cg) ? window.CrazyGames.SDK : null;
function onCrazyReady(){
  const sdk = CG(); if (!sdk) return;
  let room = null; try { room = sdk.game.getInviteParam('roomId'); } catch(e){}
  if (room) return withNick(() => joinRoom(String(room).toUpperCase()));
  if (sdk.game.isInstantMultiplayer) withNick(() => createRoom(false));
  try { sdk.game.addJoinRoomListener(p => { const r = p && (p.roomId || (p.inviteParams && p.inviteParams.roomId)); if (r) withNick(() => joinRoom(String(r).toUpperCase())); }); } catch(e){}
}
function cgRoomUpdate(){
  const sdk = CG(); if (!sdk || !ON.code || !ON.meta) return;
  const joinable = ON.meta.status === 'lobby' && (ON.meta.seats || []).length < MAX_SEATS;
  const key = ON.code + joinable; if (ON.cgKey === key) return; ON.cgKey = key;
  try { sdk.game.updateRoom({ roomId: ON.code, isJoinable: joinable, inviteParams: { roomId: ON.code } }); }
  catch(e){ try { joinable ? sdk.game.showInviteButton({ roomId: ON.code }) : sdk.game.hideInviteButton(); } catch(e2){} }
  if (ON.meta.status === 'play') PF.gameplay(true);
}
function cgLeft(){ const sdk = CG(); if (!sdk) return; ON.cgKey = null; try { sdk.game.leftRoom(); } catch(e){ try { sdk.game.hideInviteButton(); } catch(e2){} } PF.gameplay(false); }
