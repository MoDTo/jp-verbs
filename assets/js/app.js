import { conjugators } from "./conjugate.js";
import { toKana } from "./romaji.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

// App state
let verbs = [];
let lessons = {};
let sentences = [];
let i18n = {};
let lang = "en";

try {
  const savedLang = localStorage.getItem("jpverb_lang");
  if (savedLang === "th" || savedLang === "la" || savedLang === "en") {
    lang = savedLang;
  }
} catch (e) {}

// Score persistence in localStorage
let S = { ok: 0, ng: 0, streak: 0, miss: {}, sok: 0, sng: 0 };
try {
  const r = localStorage.getItem("jpverb");
  if (r) S = Object.assign(S, JSON.parse(r));
} catch (e) {}

const save = () => {
  try {
    localStorage.setItem("jpverb", JSON.stringify(S));
  } catch (e) {}
};

// Translation helper with {key} interpolation
function t(key, vars = {}) {
  const dict = i18n[lang] || i18n.th || {};
  let str = dict[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

function grpLabel(g) {
  const dict = i18n[lang] || i18n.th || {};
  return dict.grp ? dict.grp[String(g)] : String(g);
}

// Track last quiz/sentence result so feedback can re-render when language changes
let lastQuizResult = null;
let lastSortResult = null;

// Apply translations to static UI and re-render active views without losing state
function applyLanguage() {
  document.documentElement.lang = lang;
  document.title = t("title");

  for (const btn of $$(".lang")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
  }

  $("#appTitle").textContent = t("title");
  $("#appSub").textContent = t("sub");
  $("#t1").textContent = t("tab1");
  $("#t2").textContent = t("tab2");
  $("#reset").textContent = t("reset");
  $("#hardLabel").textContent = t("hardMode");
  $("#askLabel").textContent = t("ask");
  $("#ans").setAttribute("aria-label", t("ansLabel"));
  $("#skip").textContent = t("skip");
  $("#sortAskLabel").textContent = t("sortAsk");
  $("#slot").setAttribute("aria-label", t("sortSlotLabel"));
  $("#chk").textContent = t("sortCheck");
  $("#shuf").textContent = t("sortShuffle");
  $("#nxt").textContent = t("next");

  if (!Object.keys(lessons).length) return;

  drawChips();
  drawInfo();
  stat();

  if (cur) {
    $("#target").textContent = lessons[Q].to[lang];
    $("#th").textContent = cur.meanings[lang];
    $("#grp").textContent = grpLabel(cur.g);
    $("#go").textContent = done ? t("next") : t("check");
    if ($("#ans").placeholder) $("#ans").placeholder = t("ansHint");
    if (done && lastQuizResult) {
      renderQuizFeedback(lastQuizResult);
    }
  }

  if (sent) {
    $("#sth").textContent = sent[1][lang];
    if (lastSortResult) {
      renderSortFeedback(lastSortResult);
    }
  }
}

for (const btn of $$(".lang")) {
  btn.addEventListener("click", () => {
    const nextLang = btn.dataset.lang;
    if (!nextLang || nextLang === lang) return;
    lang = nextLang;
    try {
      localStorage.setItem("jpverb_lang", lang);
    } catch (e) {}
    applyLanguage();
  });
}

// Tab navigation
function tab(n) {
  $("#p1").classList.toggle("hide", n !== 1);
  $("#p2").classList.toggle("hide", n !== 2);
  $("#t1").setAttribute("aria-selected", n === 1);
  $("#t2").setAttribute("aria-selected", n === 2);
  if (n === 2 && !sent) newSentence();
}
$("#t1").onclick = () => tab(1);
$("#t2").onclick = () => tab(2);

// Conjugation practice mode
let L = "masu";
let Q = "masu";
let cur = null;
let done = false;
let prev = null;
let lock = 0;

function drawChips() {
  $("#chips").innerHTML = "";
  for (const k in lessons) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = lessons[k].t;
    b.setAttribute("aria-pressed", k === L);
    b.onclick = () => {
      L = k;
      drawChips();
      ask();
    };
    $("#chips").appendChild(b);
  }
  const r = document.createElement("button");
  r.type = "button";
  r.className = "chip";
  r.textContent = t("randomChip");
  r.setAttribute("aria-pressed", L === "random");
  r.onclick = () => {
    L = "random";
    drawChips();
    ask();
  };
  $("#chips").appendChild(r);
}

function drawInfo() {
  const l = lessons[Q];
  $("#infoT").textContent = t("infoTitle", { t: l.t });
  $("#infoB").innerHTML = "<p></p><table></table><div></div>";
  $("#infoB p").textContent = l.why[lang];
  $("#infoB table").innerHTML = [1, 2, 3]
    .map((g) => "<tr><td>" + grpLabel(g) + "</td><td>" + l.rule[lang][String(g)] + "</td></tr>")
    .join("");
  $("#infoB div").innerHTML = l.ex
    .map(
      (e) =>
        '<p class="ex"><span class="jp" style="color:var(--ink);font-size:18px">' +
        e[0] +
        "</span><span>" +
        e[1][lang] +
        "</span></p>"
    )
    .join("");
}

const RECENT_VERB_LIMIT = 12;
let recentVerbs = [];

function pick() {
  const sk = lessons[Q].skip;
  const eligible = verbs.filter((v) => !(sk && sk(v)));
  const maxRecent = Math.min(RECENT_VERB_LIMIT, Math.max(0, eligible.length - 1));
  const blocked = new Set(recentVerbs.slice(-maxRecent));

  const w = verbs.map((v) => {
    if (sk && sk(v)) return 0;
    if (blocked.has(v.k)) return 0;
    return 1 + 3 * (S.miss[Q + v.k] || 0);
  });

  const total = w.reduce((a, b) => a + b, 0);
  if (total <= 0) return eligible[0] || verbs[0];

  let r = Math.random() * total;
  for (let i = 0; i < verbs.length; i++) {
    r -= w[i];
    if (r <= 0) return verbs[i];
  }
  return eligible[0] || verbs[0];
}

function ask() {
  const ks = Object.keys(lessons);
  Q = L === "random" ? ks[Math.floor(Math.random() * ks.length)] : L;
  drawInfo();
  cur = pick();
  prev = cur;
  recentVerbs.push(cur.k);
  if (recentVerbs.length > RECENT_VERB_LIMIT) {
    recentVerbs.shift();
  }
  done = false;
  lastQuizResult = null;
  $("#target").textContent = lessons[Q].to[lang];
  $("#big").textContent = cur.j;
  $("#read").textContent = cur.j === cur.k ? "" : cur.k;
  $("#th").textContent = cur.meanings[lang];
  $("#grp").textContent = grpLabel(cur.g);
  $("#grp").classList.toggle("hide", $("#hard").checked);
  const ans = $("#ans");
  ans.value = "";
  ans.readOnly = false;
  ans.setAttribute("enterkeyhint", "go");
  ans.placeholder = "";
  $("#go").textContent = t("check");
  $("#skip").classList.remove("hide");
  $("#fb").className = "fb hide";
  ans.focus({ preventScroll: true });
  stat();
}

function stat() {
  const n = S.ok + S.ng;
  $("#stat").textContent = t("stat1", { ok: S.ok, n, streak: S.streak });
  $("#stat2").textContent = t("stat2", { sok: S.sok, n: S.sok + S.sng });
}

function renderQuizFeedback({ ok, got, want, alt, exIdx, group, lessonKey }) {
  const l = lessons[lessonKey];
  const ex = l.ex[exIdx];
  const fb = $("#fb");
  fb.className = "fb " + (ok ? "ok" : "ng");
  fb.innerHTML =
    "<strong>" +
    (ok ? t("correct") : t("wrong")) +
    "</strong>" +
    (ok || !got ? "" : `<p>${t("yourAns")}: <span class="jp" id="mine"></span></p>`) +
    `<p>${t("solution")}: <b class="jp">` +
    want +
    "</b>" +
    (alt !== want ? ` ${t("or")} <span class="jp">` + alt + "</span>" : "") +
    "</p><p>" +
    grpLabel(group) +
    ": " +
    l.rule[lang][String(group)] +
    "</p>" +
    '<p class="jp">' +
    ex[0] +
    ' <span style="color:var(--muted)">' +
    ex[1][lang] +
    "</span></p>";
  if (!ok && got) $("#mine").textContent = got;
}

function check(skip) {
  if (done) {
    if (Date.now() < lock) return;
    ask();
    return;
  }
  const l = lessons[Q];
  const want = l.f(cur);
  const ans = $("#ans");
  const got = skip === true ? "" : toKana(ans.value, true).replace(/\s/g, "");
  if (!got && skip !== true) {
    ans.placeholder = t("ansHint");
    ans.focus({ preventScroll: true });
    return;
  }
  const alt =
    cur.j === cur.k
      ? want
      : cur.g === 3
        ? want.replace(/^[きこく]/, "来")
        : cur.j.slice(0, -1) + want.slice(cur.k.length - 1);
  const key = Q + cur.k;
  const ok = got === want || got === alt;
  if (ok) {
    S.ok++;
    S.streak++;
    if (S.miss[key]) S.miss[key]--;
  } else {
    S.ng++;
    S.streak = 0;
    S.miss[key] = (S.miss[key] || 0) + 1;
  }
  save();
  done = true;
  lock = Date.now() + 350;
  // Use readOnly instead of disabled so mobile keyboards/focus behave cleanly
  ans.readOnly = true;
  ans.setAttribute("enterkeyhint", "next");
  $("#go").textContent = t("next");
  $("#skip").classList.add("hide");

  lastQuizResult = {
    ok,
    got,
    want,
    alt,
    exIdx: Math.floor(Math.random() * l.ex.length),
    group: cur.g,
    lessonKey: Q,
  };
  renderQuizFeedback(lastQuizResult);
  stat();
  $("#fb").scrollIntoView({ block: "nearest", behavior: "smooth" });
  setTimeout(() => $("#go").focus({ preventScroll: true }), 0);
}

// Form submit handles both desktop Enter and mobile virtual keyboard Go/Done button
$("#qform").addEventListener("submit", (e) => {
  e.preventDefault();
  check();
});

$("#skip").onclick = () => check(true);

// Keyboard handling: IME-safe romaji conversion with cursor preservation
let composing = false;
const ansInput = $("#ans");

function convertInputWithCursor() {
  if (ansInput.readOnly) return;
  const raw = ansInput.value;
  const pos = ansInput.selectionStart ?? raw.length;
  const converted = toKana(raw, false);
  if (converted !== raw) {
    const before = toKana(raw.slice(0, pos), false);
    ansInput.value = converted;
    const nextPos = Math.min(converted.length, before.length);
    try {
      ansInput.setSelectionRange(nextPos, nextPos);
    } catch (e) {}
  }
}

ansInput.addEventListener("compositionstart", () => {
  composing = true;
});

ansInput.addEventListener("compositionend", () => {
  composing = false;
  convertInputWithCursor();
});

ansInput.addEventListener("input", (e) => {
  if (composing || e.isComposing) return;
  convertInputWithCursor();
});

ansInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !composing && !e.isComposing) {
    e.preventDefault();
    check();
  }
});

// Allow Enter to advance when quiz tab is active and question is already answered
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Enter" &&
    done &&
    !$("#p1").classList.contains("hide") &&
    document.activeElement !== $("#go") &&
    document.activeElement !== ansInput
  ) {
    e.preventDefault();
    check();
  }
});

$("#hard").onchange = () => $("#grp").classList.toggle("hide", $("#hard").checked);
$("#reset").onclick = () => {
  S = { ok: 0, ng: 0, streak: 0, miss: {}, sok: 0, sng: 0 };
  save();
  stat();
};

// Sentence ordering game
let sent = null;
let pool = [];
let slot = [];
let sdone = false;

function shuffle(a) {
  const key = (x) => x.map((c) => c.i).join();
  let b;
  let n = 0;
  do {
    b = [...a].sort(() => Math.random() - 0.5);
    n++;
  } while (a.length > 1 && key(b) === key(a) && n < 50);
  return b;
}

let sentenceDeck = [];

function refillSentenceDeck() {
  sentenceDeck = sentences.map((_, i) => i);
  for (let i = sentenceDeck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [sentenceDeck[i], sentenceDeck[j]] = [sentenceDeck[j], sentenceDeck[i]];
  }
  // Prevent immediate repeat across deck boundary
  if (sentenceDeck.length > 1 && sentences[sentenceDeck[sentenceDeck.length - 1]] === sent) {
    [sentenceDeck[0], sentenceDeck[sentenceDeck.length - 1]] = [
      sentenceDeck[sentenceDeck.length - 1],
      sentenceDeck[0],
    ];
  }
}

function newSentence() {
  if (!sentenceDeck.length) refillSentenceDeck();
  const n = sentences[sentenceDeck.pop()];
  sent = n;
  sdone = false;
  lastSortResult = null;
  slot = [];
  pool = shuffle(n[0].map((w, i) => ({ w, i })));
  $("#sth").textContent = n[1][lang];
  $("#sfb").className = "fb hide";
  $("#chk").classList.remove("hide");
  $("#nxt").classList.add("hide");
  $("#shuf").classList.remove("hide");
  drawSort();
}

function drawSort() {
  for (const [el, arr, other] of [
    [$("#pool"), pool, slot],
    [$("#slot"), slot, pool],
  ]) {
    el.innerHTML = "";
    arr.forEach((c, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "w";
      b.textContent = c.w;
      b.onclick = () => {
        if (sdone) return;
        other.push(arr.splice(idx, 1)[0]);
        drawSort();
      };
      el.appendChild(b);
    });
  }
}

function renderSortFeedback({ needAll, ok, userWords, answerWords, meaning }) {
  const fb = $("#sfb");
  if (needAll) {
    fb.className = "fb ng";
    fb.textContent = t("sortNeedAll");
    return;
  }
  fb.className = "fb " + (ok ? "ok" : "ng");
  fb.innerHTML =
    "<strong>" +
    (ok ? t("correct") : t("wrong")) +
    "</strong>" +
    (ok ? "" : `<p>${t("yourSort")}: <span class="jp">` + userWords.join(" ") + "</span></p>") +
    `<p>${t("solution")}: <b class="jp">` +
    answerWords.join(" ") +
    "</b></p><p>" +
    meaning[lang] +
    "</p>";
}

$("#shuf").onclick = () => {
  if (sdone) return;
  pool = shuffle([...pool, ...slot.splice(0)]);
  lastSortResult = null;
  $("#sfb").className = "fb hide";
  drawSort();
};

$("#chk").onclick = () => {
  if (pool.length || !slot.length) {
    lastSortResult = { needAll: true };
    renderSortFeedback(lastSortResult);
    return;
  }
  const ok = slot.every((c, i) => c.i === i);
  sdone = true;
  ok ? S.sok++ : S.sng++;
  save();
  stat();
  lastSortResult = {
    needAll: false,
    ok,
    userWords: slot.map((c) => c.w),
    answerWords: sent[0],
    meaning: sent[1],
  };
  renderSortFeedback(lastSortResult);
  $("#chk").classList.add("hide");
  $("#shuf").classList.add("hide");
  $("#nxt").classList.remove("hide");
};

$("#nxt").onclick = newSentence;

// Bootstrap app by loading JSON data files
async function init() {
  try {
    const [i18nRes, verbsRes, lessonsRes, sentencesRes] = await Promise.all([
      fetch("./data/i18n.json"),
      fetch("./data/verbs.json"),
      fetch("./data/lessons.json"),
      fetch("./data/sentences.json"),
    ]);

    if (!i18nRes.ok || !verbsRes.ok || !lessonsRes.ok || !sentencesRes.ok) {
      throw new Error("Failed to load data files");
    }

    const [rawI18n, rawVerbs, rawLessons, rawSentences] = await Promise.all([
      i18nRes.json(),
      verbsRes.json(),
      lessonsRes.json(),
      sentencesRes.json(),
    ]);

    i18n = rawI18n;
    verbs = rawVerbs.map(([k, j, meanings, g, o]) => ({ k, j, meanings, g, o }));
    sentences = rawSentences;

    // Attach conjugation functions and skip predicates to loaded lesson metadata
    lessons = {};
    for (const [key, data] of Object.entries(rawLessons)) {
      lessons[key] = {
        ...data,
        f: conjugators[key],
        skip: Array.isArray(data.skip) ? (v) => data.skip.includes(v.k) : undefined,
      };
    }

    applyLanguage();
    ask();
  } catch (err) {
    console.error("Initialization error:", err);
    const fb = $("#fb");
    fb.className = "fb ng";
    const msg = t("loadError");
    fb.textContent =
      msg === "loadError"
        ? "Failed to load data. Please open via a web server (e.g., Live Server)."
        : msg;
  }
}

init();
