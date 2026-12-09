import { firebaseConfig } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const DEFAULT_MEDS = ["점심 · 한약, 한방환", "오후 · 신경과약"];
const emptyDay = () => ({ lunch: "", snack: "", meds: [], mn: "", water: 0, urine: [], stool: [], startle: [], note: "" });

let S = emptyDay(), date = "", timer = null, unsub = null, seeding = false;
let fs = null; // { db, doc, setDoc, getDoc, onSnapshot }

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (ds, n) => { const [y, m, d] = ds.split("-").map(Number); return iso(new Date(y, m - 1, d + n)); };
const nowT = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const fit = (el) => { el.style.height = "auto"; el.style.height = el.scrollHeight + (el.offsetHeight - el.clientHeight) + "px"; };
const fitAll = () => document.querySelectorAll("textarea").forEach(fit);
const status = (t) => ($("st").textContent = t);

const lget = (k) => { try { return JSON.parse(localStorage.getItem("dc:" + k)); } catch { return null; } };
const lset = (k, v) => { try { localStorage.setItem("dc:" + k, JSON.stringify(v)); } catch {} };

// 저장된 데이터를 현재 형식으로 변환 (예전 ml/mp 체크박스 기록도 호환)
function normalize(d) {
  const x = { ...emptyDay(), ...d };
  if (!Array.isArray(d.meds)) x.meds = [{ n: DEFAULT_MEDS[0], d: !!d.ml }, { n: DEFAULT_MEDS[1], d: !!d.mp }];
  delete x.ml; delete x.mp;
  return x;
}

// 가장 최근 기록의 약 목록을 체크 해제 상태로 가져오기
async function prevMeds(ds) {
  for (let i = 1; i <= 14; i++) {
    const p = addDays(ds, -i);
    let data = null;
    if (fs) { try { const s = await fs.getDoc(fs.doc(fs.db, "days", p)); if (s.exists()) data = s.data(); } catch {} }
    if (!data) data = lget(p);
    if (data) return normalize(data).meds.map((m) => ({ n: m.n, d: false }));
  }
  return DEFAULT_MEDS.map((n) => ({ n, d: false }));
}

async function seed(ds) {
  if (seeding) return;
  seeding = true;
  const m = await prevMeds(ds);
  seeding = false;
  if (date !== ds || S.meds.length || timer) return;
  S.meds = m; render();
}

function render() {
  const [y, m, d] = date.split("-").map(Number);
  $("dl").textContent = `${y}년 ${String(m).padStart(2, "0")}월 ${String(d).padStart(2, "0")}일 (${DOW[new Date(y, m - 1, d).getDay()]})`;
  $("d").value = date;
  const set = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
  set("lunch", S.lunch); set("snack", S.snack); set("mn", S.mn); set("note", S.note);
  $("wv").textContent = S.water; $("sv").textContent = S.startle.length;
  fitAll();
  meds(); list("u", "urine"); list("s", "stool"); list("n", "startle");
}

function meds() {
  const el = $("meds");
  if (el.contains(document.activeElement) && document.activeElement.tagName === "INPUT" && document.activeElement.type === "text") return;
  el.textContent = "";
  S.meds.forEach((it, i) => {
    const r = document.createElement("div"); r.className = "med";
    const c = document.createElement("input"); c.type = "checkbox"; c.checked = !!it.d;
    c.onchange = () => { it.d = c.checked; save(); };
    const t = document.createElement("input"); t.type = "text"; t.value = it.n || ""; t.placeholder = "예) 점심 · 약 이름";
    t.oninput = () => { it.n = t.value; save(); };
    const x = document.createElement("button"); x.textContent = "✕"; x.className = "noprint"; x.setAttribute("aria-label", "약 삭제");
    x.onclick = () => { S.meds.splice(i, 1); save(); render(); };
    r.append(c, t, x); el.appendChild(r);
  });
}

function list(box, key) {
  const el = $(box);
  if (el.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;
  el.textContent = "";
  S[key].forEach((it, i) => {
    const r = document.createElement("div"); r.className = "row";
    const t = document.createElement("input"); t.type = "time"; t.value = it.t;
    t.onchange = () => { it.t = t.value; save(); };
    const m = document.createElement("input"); m.type = "text"; m.value = it.m || ""; m.placeholder = "메모";
    m.oninput = () => { it.m = m.value; save(); };
    const x = document.createElement("button"); x.textContent = "✕"; x.className = "noprint"; x.setAttribute("aria-label", "삭제");
    x.onclick = () => { S[key].splice(i, 1); save(); render(); };
    r.append(t, m, x); el.appendChild(r);
  });
}

function save() {
  clearTimeout(timer);
  status("저장 중…");
  timer = setTimeout(async () => {
    timer = null;
    lset(date, S);
    if (!fs) return status("이 기기에만 저장됨 (Firebase 미설정)");
    try {
      await fs.setDoc(fs.doc(fs.db, "days", date), S);
      status("✓ 저장됨 · 다른 사람도 볼 수 있어요");
    } catch (e) {
      console.error(e);
      status("이 기기에만 저장됨 (공유 저장 실패)");
    }
  }, 500);
}

function load() {
  if (unsub) { unsub(); unsub = null; }
  const local = lget(date);
  S = local ? normalize(local) : emptyDay();
  render();
  if (!local && !fs) seed(date);
  if (!fs) return status("Firebase 미설정 · 이 기기에만 저장됩니다");
  status("불러오는 중…");
  const ds = date;
  unsub = fs.onSnapshot(
    fs.doc(fs.db, "days", date),
    (snap) => {
      if (ds !== date || timer || snap.metadata.hasPendingWrites) return;
      if (snap.exists()) { S = normalize(snap.data()); render(); }
      else if (!S.meds.length) seed(ds);
      status("✓ 공유 저장소 연결됨");
    },
    (e) => { console.error(e); status("공유 저장소 연결 실패 · 이 기기에 저장됩니다"); }
  );
}

function go(ds) { date = ds; history.replaceState(null, "", "#" + ds); load(); }
const shift = (n) => go(addDays(date, n));

// 입력 이벤트
[["lunch", "lunch"], ["snack", "snack"], ["mn", "mn"], ["note", "note"]].forEach(([id, key]) => {
  $(id).oninput = (e) => { S[key] = e.target.value; if (e.target.tagName === "TEXTAREA") fit(e.target); save(); };
});
$("addMed").onclick = () => { S.meds.push({ n: "", d: false }); save(); render(); };
document.querySelectorAll("[data-w]").forEach((b) => (b.onclick = () => { S.water = Math.max(0, S.water + Number(b.dataset.w)); save(); render(); }));
document.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => { S[b.dataset.add].push({ t: nowT(), m: "" }); save(); render(); }));
$("prev").onclick = () => shift(-1);
$("next").onclick = () => shift(1);
$("today").onclick = () => go(iso(new Date()));
$("d").onchange = (e) => e.target.value && go(e.target.value);

// Firebase 초기화 (설정 전이면 로컬 저장으로 동작)
async function init() {
  if (firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_")) {
    try {
      const V = "10.12.2";
      const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
      const m = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
      fs = { db: m.getFirestore(initializeApp(firebaseConfig)), doc: m.doc, setDoc: m.setDoc, getDoc: m.getDoc, onSnapshot: m.onSnapshot };
    } catch (e) { console.error(e); }
  }
  const h = location.hash.slice(1);
  go(/^\d{4}-\d{2}-\d{2}$/.test(h) ? h : iso(new Date()));
}
window.addEventListener("resize", fitAll);
window.addEventListener("hashchange", () => { const x = location.hash.slice(1); if (/^\d{4}-\d{2}-\d{2}$/.test(x) && x !== date) go(x); });
init();
