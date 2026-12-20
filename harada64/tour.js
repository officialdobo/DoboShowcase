/* =========================================================
   Harada64 walkthrough
   A small working copy of the app (left) driven by a guide
   (right). Each chapter plays an animated demo with a ghost
   cursor, then asks the visitor to try one thing themselves.
   ========================================================= */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DAY = 86400000;
  const dayIdx = (d = Date.now()) => Math.floor((d - new Date().getTimezoneOffset() * 60000) / DAY);
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const fmt = (t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase();

  /* ---------- Board geometry (same model as the app) ---------- */
  const K = (s, c) => `${s}_${c}`;
  const rowOf = (s, c) => Math.floor(s / 3) * 3 + Math.floor(c / 3);
  const colOf = (s, c) => (s % 3) * 3 + (c % 3);
  const fromRC = (r, c) => K(Math.floor(r / 3) * 3 + Math.floor(c / 3), (r % 3) * 3 + (c % 3));
  const role = (s, c) => (s === 4 && c === 4 ? "core" : s === 4 ? "pillar-center" : c === 4 ? "pillar-outer" : "action");
  const SLOTS = [0, 1, 2, 3, 5, 6, 7, 8];
  const CLOCKWISE = [0, 1, 2, 5, 8, 7, 6, 3];                    // P1..P8 → sub-grid
  const KEYMAP = { 0: 4, 1: 0, 2: 1, 3: 2, 4: 5, 5: 8, 6: 7, 7: 6, 8: 3 }; // number key → sub-grid
  const pillarNo = (s) => CLOCKWISE.indexOf(s) + 1;
  const pillarOf = (s, c) => (s === 4 ? c : s);                   // which pillar a cell belongs to

  /* ---------- Seed data ---------- */
  const STARTER = [
    [0, "Body & Vitality", ["Sleep 8 hours", "Mobility 15 min", "Strength 4x / wk", "Hydrate 3L daily", "Zone 2 cardio", "Whole-food meals", "Evening stretch", "Weekly recovery"], [0, 1]],
    [1, "Deep Craft", ["90m deep work", "Study masters", "Ship weekly", "Refine fundamentals", "Write clear specs", "Audit weak spots", "Sharpen tools", "Review output"], [0]],
    [2, "Mental Poise", ["Morning stillness", "Single-task focus", "Breathe on stress", "Protect quiet hours", "Detach from ego", "Visualise execution", "Zero doomscroll", "Evening shutdown"], [0, 6]],
    [3, "Daily Systems", ["Plan night prior", "First-hour priority", "Timebox calendar", "Clean workspace", "Inbox zero daily", "Track daily reps", "Weekly audit", "Prune commitments"], [0, 5]],
    [5, "Character", ["Keep every promise", "Express gratitude", "Listen completely", "Own mistakes fast", "Respect all time", "Stay humble", "Act with grace", "Lead by example"], [1]],
    [6, "Learning", ["Read 20 pages", "Distill field notes", "Ask sharper Qs", "Study first principles", "Seek direct critique", "Teach to clarify", "Log weekly lessons", "Cross-pollinate"], [0]],
    [7, "Relationships", ["Call family weekly", "Be fully present", "Give credit freely", "Mentor a peer", "Celebrate wins", "Honest dialogue", "Follow up promptly", "Guard trust"], []],
    [8, "Luck & Stewardship", ["Pick up litter", "Greet everyone", "Care for gear", "Read the room", "Bring calm energy", "Arrive 5m early", "Leave it better", "Help quietly"], [0, 1]],
  ];
  const SAMPLE_REPLY = `GOAL
Run a sub-3:30 marathon
${iso(Date.now() + 180 * DAY)}
P1
Aerobic Base
Easy run 3x/wk
Long run Sunday
Zone 2 heart rate
Add 10% weekly
Run by feel
Log every run
Hill repeats
Cut-back week
P2
Speed
Tempo Tuesday
800m repeats
Strides 4x20s
Race-pace miles
Track session
Fartlek fun
Negative splits
Time trial monthly
P3
Strength
Squats 2x/wk
Single-leg work
Core 10 min
Calf raises
Glute bridges
Hip mobility
Plank daily
Foot drills
P4
Fuel
Carbs before long run
Gel every 40m
Protein each meal
Hydrate daily
Test race food
Limit alcohol
Iron-rich foods
Race-week carbs
P5
Recovery
Sleep 8 hours
Foam roll
Rest day weekly
Ice bath post-long
Easy means easy
Track HRV
Massage monthly
Listen to pain
P6
Mindset
Visualise finish
Mantra for mile 20
Embrace discomfort
Race-day script
Celebrate small wins
No comparison
Journal runs
Trust the plan
P7
Gear
Fitted shoes
Rotate two pairs
Anti-chafe
Race kit tested
GPS watch
Weather plan
Lay out night before
Replace at 500km
P8
Race Craft
Study the course
Pace band
Start slower
Run tangents
Group with pacer
Bathroom plan
Warm up 10m
Finish strong`;

  let uid = 1;
  function blankGrid(title, core, target, created = Date.now()) {
    const g = { id: uid++, title, why: "", created, target, cells: {} };
    for (let s = 0; s < 9; s++) for (let c = 0; c < 9; c++) {
      if (role(s, c) === "pillar-outer") continue; // mirrors 4_s
      g.cells[K(s, c)] = { t: "", status: "idle", date: "", notes: "", routine: false, reps: [], img: false };
    }
    g.cells["4_4"].t = core;
    return g;
  }
  function seed() {
    const now = Date.now();
    const g = blankGrid("Mastery Blueprint — Open Window 64", "Master My Craft", now + 60 * DAY, now - 30 * DAY);
    g.why = "Become someone whose work speaks for itself.";
    const today = dayIdx();
    STARTER.forEach(([s, title, acts, routines]) => {
      g.cells[K(4, s)].t = title;
      acts.forEach((a, i) => {
        const cell = g.cells[K(s, SLOTS[i])];
        cell.t = a;
        if (routines.includes(i)) { cell.routine = true; cell.reps = [today - 3, today - 2, today - 1]; }
      });
    });
    // A believable month of progress
    ["0_0", "0_3", "1_1", "2_0", "3_0", "3_1", "5_0", "6_0", "8_5"].forEach((k) => (g.cells[k].status = "completed"));
    ["0_1", "1_0", "6_1", "7_0"].forEach((k) => (g.cells[k].status = "in_progress"));
    g.cells["1_2"].date = iso(now + 4 * DAY);
    g.cells["1_2"].notes = "Ship the landing page update before Friday.";

    const g2 = blankGrid("Pass JLPT N3", "Pass JLPT N3", now + 200 * DAY, now - 5 * DAY);
    ["Kanji", "Vocabulary", "Grammar", "Listening", "Reading", "Speaking", "Immersion", "Review"].forEach((t, i) => (g2.cells[K(4, CLOCKWISE[i])].t = t));
    return {
      grids: [g, g2], active: 0, links: [], lens: null, reticle: "4_4", selected: null,
      theme: "paper", accent: "sumi", name: "Alex Rivera", northStar: "Do the small things nobody sees.",
      journal: [
        { at: now - 2 * DAY, type: "milestone", pillar: 3, grid: g.id, text: "Completed: Plan night prior" },
        { at: now - 4 * DAY, type: "note", pillar: 1, grid: g.id, text: "Note on Ship weekly — Ship the landing page update before Friday." },
        { at: now - 9 * DAY, type: "milestone", pillar: 0, grid: g.id, text: "Completed: Sleep 8 hours" },
      ],
      jFilter: "all", jPillar: "all", graph: false, linkPick: null,
    };
  }
  let S = seed();
  const G = () => S.grids[S.active];
  const cellOf = (g, s, c) => (role(s, c) === "pillar-outer" ? g.cells[K(4, s)] : g.cells[K(s, c)]);
  const doneIn = (g, s) => SLOTS.filter((c) => g.cells[K(s, c)].status === "completed").length;
  const doneAll = (g) => CLOCKWISE.reduce((n, s) => n + doneIn(g, s), 0);
  const filledAll = (g) => CLOCKWISE.reduce((n, s) => n + SLOTS.filter((c) => g.cells[K(s, c)].t).length, 0);

  /* ---------- Elements ---------- */
  const app = $("#app"), stage = $("#stage"), board = $("#board"), frame = $("#boardFrame"), workspace = $("#workspace");
  const ghost = $("#ghost"), ghostLabel = $("#ghostLabel"), scrim = $("#scrim");

  /* ---------- Board ---------- */
  const cellEls = {};
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
    const key = fromRC(r, c); const [s, cc] = key.split("_").map(Number);
    const el = document.createElement("div");
    el.className = `cell role-${role(s, cc)}`;
    el.dataset.key = key; el.dataset.r = r; el.dataset.c = c;
    el.innerHTML = `<span class="cell__t"></span>` +
      (role(s, cc) === "action" ? `<button class="cell__status" type="button" aria-label="Cycle status"></button><i class="cell__rep"></i>` : "") +
      (role(s, cc).startsWith("pillar") ? `<span class="cell__bar"><i></i></span>` : "") +
      (role(s, cc) === "core" ? `<svg class="ring" viewBox="0 0 100 100"><circle class="ring__bg" cx="50" cy="50" r="46"/><circle class="ring__fg" cx="50" cy="50" r="46" stroke-dasharray="289" stroke-dashoffset="289" transform="rotate(-90 50 50)"/></svg>` : "");
    board.appendChild(el); cellEls[key] = el;
  }

  function renderBoard() {
    const g = G(); const today = dayIdx();
    for (const key in cellEls) {
      const el = cellEls[key]; const [s, c] = key.split("_").map(Number); const rl = role(s, c); const d = cellOf(g, s, c);
      const t = $(".cell__t", el);
      let html = "", empty = !d.t;
      if (rl === "core") html = `${esc(d.t || "Core goal")}<span class="cell__sub">${doneAll(g)}/64</span>`;
      else if (rl !== "action") html = `${esc(d.t || "Pillar " + pillarNo(pillarOf(s, c)))}<span class="cell__sub">${doneIn(g, pillarOf(s, c))}/8</span>`;
      else html = esc(d.t || "+");
      if (t.innerHTML !== html) t.innerHTML = html;
      el.classList.toggle("is-empty", empty);
      el.classList.remove("st-idle", "st-in_progress", "st-completed");
      if (rl === "action") {
        el.classList.add("st-" + d.status);
        el.classList.toggle("has-routine", !!d.routine);
        $(".cell__rep", el).classList.toggle("is-on", d.reps.includes(today));
        const soon = d.date && new Date(d.date) - Date.now() < 7 * DAY && d.status !== "completed";
        let dot = $(".cell__date", el);
        if (soon && !dot) { dot = document.createElement("i"); dot.className = "cell__date"; el.appendChild(dot); }
        if (!soon && dot) dot.remove();
      }
      if (rl.startsWith("pillar")) $(".cell__bar i", el).style.transform = `scaleX(${doneIn(g, pillarOf(s, c)) / 8})`;
      if (rl === "core") $(".ring__fg", el).style.strokeDashoffset = 289 * (1 - doneAll(g) / 64);
      el.classList.toggle("is-dim", S.lens !== null && s !== S.lens);
      el.classList.toggle("is-reticle", key === S.reticle && kbUsed);
      el.classList.toggle("is-selected", key === S.selected);
    }
    renderHorizon(); renderTabs(); renderMinimap();
  }

  function renderHorizon() {
    const g = G(); const done = doneAll(g);
    const days = Math.max(0, Math.ceil((g.target - Date.now()) / DAY));
    const elapsed = Math.min(1, Math.max(0, (Date.now() - g.created) / (g.target - g.created)));
    const pc = done / 64; const diff = Math.round((pc - elapsed) * 100);
    $("#horizonText").textContent = `TARGET ${fmt(g.target)} · T-${days}D · ${done}/64`;
    $("#horizonPace").textContent = `${Math.round(pc * 100)}% complete · ${Math.round(elapsed * 100)}% elapsed · ${diff > 0 ? "+" + diff + "% ahead of pace" : diff < 0 ? Math.abs(diff) + "% behind pace" : "On pace"}`;
    $("#horizonFill").style.transform = `scaleX(${pc})`;
    $("#horizonTick").style.left = `${elapsed * 100}%`;
  }

  function renderTabs() {
    $("#tabs").innerHTML = S.grids.map((g, i) => `<button class="tab${i === S.active ? " is-on" : ""}" type="button" data-i="${i}"><span>${esc(g.title)}</span><b>${doneAll(g)}/64</b></button>`).join("");
  }
  $("#tabs").addEventListener("click", (e) => { const b = e.target.closest(".tab"); if (b) switchGrid(+b.dataset.i); });
  function switchGrid(i) {
    if (i === S.active) return;
    S.active = i; S.lens = null; S.selected = null; applyLens(); renderBoard();
    gsap.fromTo(board, { opacity: 0 }, { opacity: 1, duration: reduce ? 0 : 0.45 });
    if (S.graph) renderGraph();
    emit("tab");
  }

  /* ---------- Sizing ---------- */
  let cellPx = 40;
  function fit() {
    const r = workspace.getBoundingClientRect();
    const size = Math.max(180, Math.floor(Math.min(r.width - 24, r.height - 24) / 9) * 9);
    cellPx = size / 9;
    frame.style.width = frame.style.height = size + "px";
    board.style.setProperty("--cell", cellPx + "px");
    applyLens(true); placeSpots();
  }
  new ResizeObserver(fit).observe(workspace);

  /* ---------- Focus-Lens ---------- */
  function applyLens(instant) {
    const size = cellPx * 9;
    const v = S.lens === null ? { x: 0, y: 0, scale: 1 } : { x: -(S.lens % 3) * size, y: -Math.floor(S.lens / 3) * size, scale: 3 };
    gsap.to(board, { ...v, duration: instant || reduce ? 0 : 0.7, ease: "power3.inOut" });
    app.classList.toggle("lens-on", S.lens !== null);
  }
  function setLens(s) {
    S.lens = s; $("#minimap").hidden = s === null;
    if (s !== null && !S.reticle.startsWith(s + "_")) S.reticle = K(s, 4);
    applyLens(); renderBoard();
    if (s !== null) emit("lens", s);
  }
  function renderMinimap() {
    if (S.lens === null) return;
    const g = G(); const s = S.lens;
    $("#minimapLabel").textContent = s === 4 ? "CORE · 8 PILLARS" : `PILLAR ${pillarNo(s)} · ${(g.cells[K(4, s)].t || "").toUpperCase()}`;
    $("#minimapGrid").innerHTML = [...Array(9)].map((_, i) => `<button type="button" data-s="${i}" class="${i === s ? "is-on" : ""}" aria-label="Zoom to block ${i}"><i style="width:${i === 4 ? (doneAll(g) / 64) * 100 : (doneIn(g, i) / 8) * 100}%"></i></button>`).join("");
  }
  $("#minimapGrid").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setLens(+b.dataset.s); });
  $("#btnOverview").addEventListener("click", () => setLens(null));

  /* ---------- Cell interactions ---------- */
  const STATUS = ["idle", "in_progress", "completed"];
  function setStatus(key, st) {
    const g = G(); const d = g.cells[key]; if (!d || !d.t) return;
    const [s] = key.split("_").map(Number);
    const before = doneIn(g, s);
    d.status = st;
    const el = cellEls[key]; const rp = document.createElement("i"); rp.className = "ripple"; el.appendChild(rp); setTimeout(() => rp.remove(), 700);
    if (st === "completed") {
      addJournal("milestone", s, `Completed: ${d.t}`);
      if (before === 7 && doneIn(g, s) === 8) { addJournal("milestone", s, `Pillar complete: ${g.cells[K(4, s)].t} — all 8 actions finished`); toast(`Pillar complete · ${g.cells[K(4, s)].t}`); }
    }
    renderBoard(); if (openId === "inspector" && S.selected === key) renderInspector();
    emit("status", st);
  }
  function cycle(key, shift) {
    const d = G().cells[key]; if (!d) return;
    setStatus(key, shift ? "completed" : STATUS[(STATUS.indexOf(d.status) + 1) % 3]);
  }
  board.addEventListener("click", (e) => {
    const el = e.target.closest(".cell"); if (!el) return;
    const key = el.dataset.key; const [s, c] = key.split("_").map(Number);
    S.reticle = key;
    if (e.target.closest(".cell__status")) { e.stopPropagation(); cycle(key, e.shiftKey); return; }
    if (role(s, c) === "action") openInspector(key);
    else { S.selected = key; renderBoard(); }
  });
  board.addEventListener("dblclick", (e) => {
    const el = e.target.closest(".cell"); if (!el) return;
    const [s, c] = el.dataset.key.split("_").map(Number); const rl = role(s, c);
    if (rl === "core") setLens(S.lens === 4 ? null : 4);
    else if (rl !== "action") setLens(pillarOf(s, c));
  });
  // Hovering a pillar lights up its mirrored twin
  function twins(s) { return [cellEls[K(4, s)], cellEls[K(s, 4)]]; }
  function showTwin(s, on) { twins(s).forEach((el) => el.classList.toggle("is-twin", on)); }
  board.addEventListener("mouseover", (e) => {
    const el = e.target.closest(".cell"); $$(".is-twin", board).forEach((x) => x.classList.remove("is-twin"));
    if (!el) return; const [s, c] = el.dataset.key.split("_").map(Number); const rl = role(s, c);
    if (rl === "pillar-center" || rl === "pillar-outer") { showTwin(pillarOf(s, c), true); emit("twin"); }
  });
  board.addEventListener("mouseleave", () => $$(".is-twin", board).forEach((x) => x.classList.remove("is-twin")));

  /* ---------- Overlays ---------- */
  let openId = null;
  function openOverlay(id) {
    if (openId && openId !== id) closeOverlay(true);
    openId = id; const el = $("#" + id); el.hidden = false;
    if (id !== "palette") { scrim.hidden = false; gsap.fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: reduce ? 0 : 0.3 }); }
    else { scrim.hidden = false; gsap.set(scrim, { opacity: 0.6 }); }
    const from = el.classList.contains("drawer--left") ? { x: "-100%" } : el.classList.contains("drawer") ? { x: "100%" } : { opacity: 0, scale: 0.96 };
    gsap.fromTo(el, from, { x: 0, opacity: 1, scale: 1, duration: reduce ? 0 : 0.45, ease: "power3.out", clearProps: "transform" });
  }
  function closeOverlay(quick) {
    if (!openId) return; const el = $("#" + openId); openId = null;
    if (quick || reduce) { el.hidden = true; scrim.hidden = true; return; }
    gsap.to(scrim, { opacity: 0, duration: 0.25, onComplete: () => (scrim.hidden = true) });
    gsap.to(el, { opacity: 0, duration: 0.2, onComplete: () => { el.hidden = true; gsap.set(el, { clearProps: "opacity" }); } });
    $$(".ab-btn.is-on").forEach((b) => b.classList.remove("is-on"));
  }
  scrim.addEventListener("click", () => closeOverlay());
  app.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeOverlay(); });

  let toastT;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    gsap.fromTo(t, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3 });
    clearTimeout(toastT); toastT = setTimeout(() => gsap.to(t, { opacity: 0, duration: 0.3, onComplete: () => (t.hidden = true) }), 2400);
  }

  /* ---------- Inspector ---------- */
  function openInspector(key) { S.selected = key; S.reticle = key; renderBoard(); renderInspector(); openOverlay("inspector"); emit("inspect"); }
  function streak(reps) { const set = new Set(reps); let n = 0, d = dayIdx(); if (!set.has(d)) d--; while (set.has(d)) { n++; d--; } return n; }
  function best(reps) { const a = [...new Set(reps)].sort((x, y) => x - y); let b = 0, r = 0; a.forEach((v, i) => { r = i && v === a[i - 1] + 1 ? r + 1 : 1; b = Math.max(b, r); }); return b; }
  function renderInspector() {
    const g = G(); const key = S.selected; const [s, c] = key.split("_").map(Number); const rl = role(s, c);
    const d = cellOf(g, s, c); const p = pillarOf(s, c);
    const eyebrow = rl === "core" ? "CORE GOAL" : rl === "action" ? `ACTION · PILLAR ${pillarNo(p)} (${Math.floor(s / 3)},${s % 3})` : `PILLAR ${pillarNo(p)}`;
    const label = rl === "core" ? "Core Goal Statement" : rl === "action" ? "Action Commitment" : "Pillar Title";
    const today = dayIdx(); const soon = d.date && new Date(d.date) - Date.now() < 7 * DAY;
    const week = [...Array(7)].map((_, i) => { const day = today - 6 + i; return `<span class="${d.reps.includes(day) ? "on" : ""} ${day === today ? "today" : ""}"></span>`; }).join("");
    const wk = [...Array(7)].map((_, i) => `<small>${"SMTWTFS"[new Date(Date.now() - (6 - i) * DAY).getDay()]}</small>`).join("");
    $("#inspector").innerHTML = `
      <div class="d-head"><div><p class="d-eyebrow">${eyebrow}</p><p class="d-title">${esc(d.t || "Untitled")}</p></div><button class="x" type="button" data-close aria-label="Close">✕</button></div>
      <label class="field"><span class="lab">${label}</span><input class="input" id="inTitle" value="${esc(d.t)}" placeholder="Name it in a few words" /></label>
      ${rl === "action" ? `<div class="field"><span class="lab">Execution status</span><div class="seg" id="inStatus">${["idle", "in_progress", "completed"].map((x) => `<button type="button" data-st="${x}" class="${d.status === x ? "is-on" : ""}">${{ idle: "Idle", in_progress: "In Progress", completed: "Completed" }[x]}</button>`).join("")}</div></div>` : ""}
      <label class="field"><span class="lab">I plan to complete this by ${soon ? '<b style="color:#c0392b">SOON</b>' : ""}</span><input class="input" id="inDate" type="date" value="${d.date}" /></label>
      <label class="field"><span class="lab">Notes &amp; Reflections</span><textarea class="area" id="inNotes" placeholder="Jot down execution steps, obstacles, lessons learned, or daily reflections…">${esc(d.notes)}</textarea></label>
      <button class="dashed" type="button" id="inImg">${d.img ? "✓ Image attached (WebP)" : "＋ Attach private image (auto WebP)"}</button>
      ${rl === "action" ? `<div class="box" id="inCadence">
        <div class="row"><span class="d-eyebrow">Daily cadence</span><span class="row" style="gap:8px;font-size:11px">Track Daily Rep <button type="button" class="switch${d.routine ? " is-on" : ""}" id="inRoutine" aria-label="Track daily rep"><i></i></button></span></div>
        ${d.routine ? `<div class="week">${week}</div><div class="week" style="margin-top:-4px">${wk}</div>
        <div class="row"><span class="stats">Streak <b>${streak(d.reps)}</b> · Best <b>${best(d.reps)}</b> · Total <b>${new Set(d.reps).size}</b></span>
        <button type="button" class="btn-s${d.reps.includes(today) ? "" : " solid"}" id="inLog">${d.reps.includes(today) ? "✓ Logged Today" : "Log Today"}</button></div>` : `<p class="d-sub">Turn this on for habits you repeat every day. You’ll get a 7-day strip and a streak.</p>`}
      </div>` : ""}
      ${rl !== "action" && rl !== "core" ? `<p class="d-sub">Edits here also update this pillar’s twin cell — they’re the same pillar.</p>` : ""}`;
    $("#inTitle").addEventListener("input", (e) => { d.t = e.target.value; $(".d-title", $("#inspector")).textContent = d.t || "Untitled"; renderBoard(); });
    $("#inStatus")?.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setStatus(key, b.dataset.st); });
    $("#inDate").addEventListener("change", (e) => { d.date = e.target.value; renderBoard(); renderInspector(); emit("date"); });
    $("#inNotes").addEventListener("change", (e) => { d.notes = e.target.value; if (d.notes.trim()) addJournal("note", p, `Note on ${d.t} — ${d.notes.trim()}`); emit("note"); });
    $("#inImg").addEventListener("click", () => { d.img = true; addJournal("media", p, `Attached image to ${d.t}`); renderInspector(); toast("Image compressed to WebP · stored privately"); });
    $("#inRoutine")?.addEventListener("click", () => toggleRoutine(key));
    $("#inLog")?.addEventListener("click", () => logToday(key));
  }
  function toggleRoutine(key) { const d = G().cells[key]; d.routine = !d.routine; renderBoard(); renderInspector(); emit("routine"); }
  function logToday(key) {
    const d = G().cells[key]; if (!d.routine) return; const t = dayIdx();
    d.reps = d.reps.includes(t) ? d.reps.filter((x) => x !== t) : [...d.reps, t];
    renderBoard(); if (openId === "inspector") renderInspector();
    if (d.reps.includes(t)) { toast(`Rep logged · ${streak(d.reps)}-day streak`); emit("rep"); }
  }

  /* ---------- Journal ---------- */
  function addJournal(type, pillar, text) { S.journal.unshift({ at: Date.now(), type, pillar, grid: G().id, text }); if (openId === "journal") renderJournal(); }
  function renderJournal() {
    const g = G();
    const list = S.journal.filter((j) => j.grid === g.id && (S.jFilter === "all" || j.type === S.jFilter) && (S.jPillar === "all" || j.pillar === +S.jPillar));
    const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "JUST NOW" : m < 60 ? m + "M AGO" : m < 1440 ? Math.round(m / 60) + "H AGO" : Math.round(m / 1440) + "D AGO"; };
    $("#journal").innerHTML = `
      <div class="d-head"><div><p class="d-eyebrow">${esc(g.title)}</p><p class="d-title">Reflection Journal</p><p class="d-sub">Writes itself as you work — milestones, notes and images.</p></div><button class="x" type="button" data-close aria-label="Close">✕</button></div>
      <div class="filters" id="jFilters">${[["all", "All"], ["milestone", "Milestones"], ["note", "Notes"], ["media", "Media"]].map(([v, l]) => `<button type="button" data-f="${v}" class="${S.jFilter === v ? "is-on" : ""}">${l}</button>`).join("")}</div>
      <select class="input" id="jPillar"><option value="all">All pillars</option>${CLOCKWISE.map((s) => `<option value="${s}" ${String(S.jPillar) === String(s) ? "selected" : ""}>P${pillarNo(s)} · ${esc(g.cells[K(4, s)].t || "Untitled")}</option>`).join("")}</select>
      ${list.length ? list.map((j) => `<div class="entry"><p class="d-eyebrow">${{ milestone: "◆ Milestone", note: "✎ Note", media: "▣ Media" }[j.type]} · ${ago(j.at)}</p><p>${esc(j.text)}</p></div>`).join("") : `<p class="empty">Nothing here yet. Complete an action or write a note and it appears automatically.</p>`}`;
    $("#jFilters").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { S.jFilter = b.dataset.f; renderJournal(); emit("jfilter"); } });
    $("#jPillar").addEventListener("change", (e) => { S.jPillar = e.target.value; renderJournal(); emit("jfilter"); });
  }
  function openJournal() { renderJournal(); openOverlay("journal"); $("#btnJournal").classList.add("is-on"); emit("journal"); }
  $("#btnJournal").addEventListener("click", () => (openId === "journal" ? closeOverlay() : openJournal()));

  /* ---------- AI import ---------- */
  const AI = { goal: "", date: "", reply: "" };
  function parseReply(txt) {
    const L = txt.split("\n").map((l) => l.trim()).filter(Boolean);
    const out = { goal: "", date: "", pillars: [] }; let cur = null;
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      if (/^GOAL$/i.test(l)) { out.goal = L[i + 1] || ""; if (/^\d{4}-\d{2}-\d{2}$/.test(L[i + 2] || "")) { out.date = L[i + 2]; i++; } i++; continue; }
      const m = l.match(/^P([1-8])$/i);
      if (m) { cur = { n: +m[1], title: L[i + 1] || "", tasks: [] }; out.pillars.push(cur); i++; continue; }
      if (cur && cur.tasks.length < 8) cur.tasks.push(l);
    }
    out.tasks = out.pillars.reduce((n, p) => n + p.tasks.length, 0);
    return out;
  }
  function promptText() {
    return `You are a Harada Method coach. Break my main goal into 8 pillars with 8 concrete daily actions each.
Main goal: ${AI.goal || "<your goal>"}${AI.date ? "\nDeadline: " + AI.date : ""}
Reply ONLY in this format:
GOAL
<Main Goal>
<YYYY-MM-DD>
P1
<Pillar>
<8 tasks, one per line>
… through P8`;
  }
  function renderAi() {
    const p = parseReply(AI.reply); const ok = p.pillars.length === 8 && p.tasks === 64;
    $("#aiModal").innerHTML = `
      <div class="d-head"><div><p class="d-eyebrow">Zero-API · Bring Your Own AI</p><p class="d-title">Build a full grid with any AI chat</p></div><button class="x" type="button" data-close aria-label="Close">✕</button></div>
      <div class="field"><span class="lab"><span><i class="step-pill">1</i>Your main goal</span></span>
        <input class="input" id="aiGoal" placeholder="e.g. Run a sub-3:30 marathon" value="${esc(AI.goal)}" />
        <input class="input" id="aiDate" type="date" value="${AI.date}" aria-label="Optional deadline" /></div>
      <div class="row"><span class="d-sub">Works with ChatGPT, Gemini, Claude or Qwen — no API key.</span><button type="button" class="btn-s solid" id="aiCopy">Copy AI Prompt</button></div>
      <div class="field"><span class="lab"><span><i class="step-pill">2</i>Paste the AI’s reply</span><button type="button" class="btn-s" id="aiSample" style="padding:3px 8px;font-size:9px">Tour: use a sample reply</button></span>
        <textarea class="area code" id="aiReply" placeholder="GOAL&#10;Main Goal&#10;YYYY-MM-DD&#10;P1&#10;Pillar&#10;…8 tasks">${esc(AI.reply)}</textarea></div>
      <div class="parsed"><span class="d-sub">${p.goal ? "Goal: <b>" + esc(p.goal) + "</b>" : "Waiting for a reply…"}</span><span class="tag" style="${ok ? "border-color:var(--acc);color:var(--ink)" : ""}">${p.pillars.length}/8 Pillars · ${p.tasks}/64 Tasks${ok ? " Ready" : ""}</span></div>
      <div class="actions"><button type="button" class="btn-s" id="aiOver" ${ok ? "" : "disabled"}>Overwrite Current Grid</button><button type="button" class="btn-s solid" id="aiCreate" ${ok ? "" : "disabled"}>Create New Grid</button></div>`;
    $("#aiGoal").addEventListener("input", (e) => (AI.goal = e.target.value));
    $("#aiDate").addEventListener("change", (e) => (AI.date = e.target.value));
    $("#aiCopy").addEventListener("click", () => { navigator.clipboard?.writeText(promptText()).catch(() => {}); toast("Prompt copied — paste it into your AI chat"); emit("aicopy"); });
    $("#aiReply").addEventListener("input", (e) => { AI.reply = e.target.value; const pos = e.target.selectionStart; renderAi(); const r = $("#aiReply"); r.focus(); r.setSelectionRange(pos, pos); });
    $("#aiSample").addEventListener("click", () => { AI.reply = SAMPLE_REPLY; if (!AI.goal) AI.goal = "Run a sub-3:30 marathon"; renderAi(); });
    $("#aiCreate").addEventListener("click", () => importGrid(p, true));
    $("#aiOver").addEventListener("click", () => importGrid(p, false));
  }
  function importGrid(p, asNew) {
    const target = p.date ? new Date(p.date).getTime() : Date.now() + 90 * DAY;
    const g = blankGrid(p.goal, p.goal, target);
    p.pillars.forEach((pl) => { const s = CLOCKWISE[pl.n - 1]; g.cells[K(4, s)].t = pl.title; pl.tasks.forEach((t, i) => (g.cells[K(s, SLOTS[i])].t = t)); });
    if (asNew) { S.grids.push(g); S.active = S.grids.length - 1; } else { g.id = G().id; S.grids[S.active] = g; }
    closeOverlay(); AI.reply = ""; AI.goal = ""; S.lens = null; $("#minimap").hidden = true; applyLens(); renderBoard();
    animateBuild(); toast(`${asNew ? "New grid created" : "Grid overwritten"} · 64 actions ready`); emit("aicreate");
  }
  function openAi() { renderAi(); openOverlay("aiModal"); $("#btnAi").classList.add("is-on"); emit("ai"); }
  $("#btnAi").addEventListener("click", openAi);

  /* ---------- New grid ---------- */
  function renderNewGrid() {
    $("#newGridModal").innerHTML = `
      <div class="d-head"><div><p class="d-eyebrow">New Grid</p><p class="d-title">Start a new 64</p></div><button class="x" type="button" data-close aria-label="Close">✕</button></div>
      <label class="field"><span class="lab">Grid title</span><input class="input" id="ngTitle" placeholder="e.g. Launch my studio" /></label>
      <label class="field"><span class="lab">Why it matters</span><textarea class="area" id="ngWhy" placeholder="Clarify why this goal matters…"></textarea></label>
      <label class="field"><span class="lab">Target date</span><input class="input" id="ngDate" type="date" value="${iso(Date.now() + 90 * DAY)}" /></label>
      <button class="dashed" type="button">＋ Cover photo (optional)</button>
      <div class="actions"><button type="button" class="btn-s" data-close>Cancel</button><button type="button" class="btn-s solid" id="ngCreate">Create Grid</button></div>
      <p class="d-sub">Grid settings (the ⚙ on a tab) is where you rename, reorder or delete a grid.</p>`;
    $("#ngCreate").addEventListener("click", () => {
      const title = $("#ngTitle").value.trim() || "Untitled Grid";
      const g = blankGrid(title, title, new Date($("#ngDate").value).getTime() || Date.now() + 90 * DAY); g.why = $("#ngWhy").value;
      S.grids.push(g); S.active = S.grids.length - 1; S.lens = null; $("#minimap").hidden = true; closeOverlay(); applyLens(); renderBoard(); animateBuild();
      toast("Grid created · double-click the centre to start"); emit("newgrid");
    });
  }
  $("#btnNewGrid").addEventListener("click", () => { renderNewGrid(); openOverlay("newGridModal"); });

  /* ---------- Graph ---------- */
  function nodePos(i, n) {
    const w = workspace.clientWidth, h = workspace.clientHeight;
    if (n === 1) return [w / 2, h * 0.38];
    const a = Math.PI + (Math.PI * (i + 0.5)) / n; // spread along an upper arc
    return [w / 2 + Math.cos(a) * w * 0.34, h * 0.56 + Math.sin(a) * h * 0.36];
  }
  function renderGraph() {
    const n = S.grids.length;
    $("#graphCount").textContent = n; $("#graphNoun").textContent = n === 1 ? "node" : "nodes"; $("#graphHub").textContent = `${n} HARADA64`;
    $("#graphNodes").innerHTML = S.grids.map((g, i) => {
      const [x, y] = nodePos(i, n);
      const mini = [...Array(81)].map((_, j) => { const key = fromRC(Math.floor(j / 9), j % 9); const [s, c] = key.split("_").map(Number); const d = cellOf(g, s, c); return `<i class="${role(s, c) !== "action" ? "k" : d.status === "completed" ? "d" : ""}"></i>`; }).join("");
      return `<button type="button" class="gnode${S.linkPick === i ? " is-pick" : ""}" data-i="${i}" style="left:${x}px;top:${y}px"><b>${esc(g.title)}</b><span class="gmini">${mini}</span><small>${doneAll(g)}/64 · ${Math.round((doneAll(g) / 64) * 100)}%</small></button>`;
    }).join("");
    const hub = [workspace.clientWidth / 2, workspace.clientHeight * 0.86 - 40];
    $("#graphLinks").innerHTML = S.grids.map((_, i) => { const [x, y] = nodePos(i, n); return `<line x1="${x}" y1="${y}" x2="${hub[0]}" y2="${hub[1]}" style="opacity:.25;animation:none;stroke-dasharray:2 3"/>`; }).join("") +
      S.links.map(([a, b]) => { const [x1, y1] = nodePos(a, n), [x2, y2] = nodePos(b, n); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join("");
    $("#btnLink").classList.toggle("is-on", S.linkPick !== null);
  }
  function setGraph(on) {
    S.graph = on; $("#graph").hidden = !on; $("#graphLbl").textContent = on ? "Grid" : "Graph"; $("#btnGraph").classList.toggle("is-on", on);
    S.linkPick = null;
    if (on) { renderGraph(); gsap.from(".gnode", { scale: 0.6, opacity: 0, duration: reduce ? 0 : 0.6, stagger: 0.08, ease: "back.out(1.6)" }); emit("graph"); }
  }
  $("#btnGraph").addEventListener("click", () => setGraph(!S.graph));
  $("#btnLink").addEventListener("click", () => { S.linkPick = S.linkPick === null ? -1 : null; renderGraph(); toast(S.linkPick === null ? "Link mode off" : "Link mode · click two grids"); });
  $("#graphNodes").addEventListener("click", (e) => {
    const b = e.target.closest(".gnode"); if (!b) return; const i = +b.dataset.i;
    if (S.linkPick === null) { setGraph(false); switchGrid(i); return; }
    if (S.linkPick === -1) { S.linkPick = i; renderGraph(); return; }
    if (S.linkPick !== i && !S.links.some(([a, c]) => (a === S.linkPick && c === i) || (a === i && c === S.linkPick))) { S.links.push([S.linkPick, i]); toast("Grids linked"); emit("link"); }
    S.linkPick = null; renderGraph();
  });

  /* ---------- Palette ---------- */
  let palIdx = 0, palItems = [];
  function paletteItems(q) {
    const g = G(); const items = [];
    S.grids.forEach((gr, i) => items.push({ label: gr.title, tag: "GRID", run: () => { setGraph(false); switchGrid(i); } }));
    CLOCKWISE.forEach((s) => items.push({ label: g.cells[K(4, s)].t || "Pillar " + pillarNo(s), tag: `PILLAR · ${Object.keys(KEYMAP).find((k) => KEYMAP[k] === s)}`, run: () => setLens(s) }));
    CLOCKWISE.forEach((s) => SLOTS.forEach((c) => { const d = g.cells[K(s, c)]; if (d.t) items.push({ label: d.t, tag: "ACTION", run: () => { setLens(s); S.reticle = K(s, c); setTimeout(() => openInspector(K(s, c)), reduce ? 0 : 650); } }); }));
    [["Toggle graph view", () => setGraph(!S.graph)], ["Open journal", openJournal], ["AI import", openAi], ["New grid", () => $("#btnNewGrid").click()], ["Keyboard shortcuts", openHelp], ["Overview (exit Focus-Lens)", () => setLens(null)]]
      .forEach(([label, run]) => items.push({ label, tag: "COMMAND", run }));
    q = q.trim().toLowerCase();
    return (q ? items.filter((it) => it.label.toLowerCase().includes(q)) : items).slice(0, 40);
  }
  function renderPalette(q = "") {
    palItems = paletteItems(q); palIdx = Math.min(palIdx, Math.max(0, palItems.length - 1));
    $("#palList").innerHTML = palItems.map((it, i) => `<li><button type="button" data-i="${i}" class="${i === palIdx ? "is-on" : ""}">${esc(it.label)}<small>${it.tag}</small></button></li>`).join("") || `<li class="empty" style="margin:6px">No matches</li>`;
    $("#palList .is-on")?.scrollIntoView({ block: "nearest" });
  }
  function openPalette() {
    $("#palette").innerHTML = `<input id="palInput" placeholder="Jump to grid, pillar, action, or command…" autocomplete="off" /><ul id="palList"></ul><footer>↑↓ navigate · ↵ open · esc close</footer>`;
    palIdx = 0; openOverlay("palette"); renderPalette();
    const inp = $("#palInput"); if (!demoActive) inp.focus();
    inp.addEventListener("input", () => { palIdx = 0; renderPalette(inp.value); });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { palIdx = Math.min(palItems.length - 1, palIdx + 1); renderPalette(inp.value); e.preventDefault(); }
      if (e.key === "ArrowUp") { palIdx = Math.max(0, palIdx - 1); renderPalette(inp.value); e.preventDefault(); }
      if (e.key === "Enter") runPalette(palIdx);
    });
    $("#palList").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) runPalette(+b.dataset.i); });
    emit("palette");
  }
  function runPalette(i) { const it = palItems[i]; if (!it) return; closeOverlay(true); it.run(); emit("paljump"); }
  $("#btnSearch").addEventListener("click", openPalette);

  /* ---------- Help ---------- */
  function openHelp() {
    const r = (a, k) => `<div class="row"><span>${a}</span><span>${k.map((x) => `<kbd>${x}</kbd>`).join("")}</span></div>`;
    $("#helpModal").innerHTML = `<div class="d-head"><div><p class="d-eyebrow">Keyboard</p><p class="d-title">Shortcuts</p></div><button class="x" type="button" data-close aria-label="Close">✕</button></div>
      <div class="kbd-grid"><h4>Move</h4>${r("Move the reticle", ["←", "↑", "↓", "→"])}${r("Vim keys", ["h", "j", "k", "l"])}${r("Zoom into pillar 1–8 · core", ["1–8", "0"])}${r("Back to overview / close", ["Esc"])}
      <h4>Act</h4>${r("Cycle status", ["Space"])}${r("Complete instantly", ["Shift", "Click"])}${r("Toggle today’s rep", ["c"])}${r("Open the inspector", ["Enter"])}
      <h4>Find</h4>${r("Command palette", ["⌘", "K"])}${r("This sheet", ["?"])}</div>`;
    openOverlay("helpModal"); emit("help");
  }
  $("#btnHelp").addEventListener("click", openHelp);

  /* ---------- Profile ---------- */
  function renderProfile() {
    $("#profile").innerHTML = `
      <div class="d-head"><div><p class="d-eyebrow">Profile &amp; data</p><p class="d-title">${esc(S.name)}</p></div><button class="x" type="button" data-close aria-label="Close">✕</button></div>
      <div class="box"><div class="row"><b style="font-size:12px">◉ Local Vault</b><span class="tag mono" style="font-size:8px">ACTIVE</span></div><p class="d-sub">Everything lives in this browser (IndexedDB). No account, nothing leaves your device.</p></div>
      <div class="box"><b style="font-size:12px">☁ Sign in with Google</b><p class="d-sub">Cloud Synced — the same grids on every device. Or “Link Email for Private Backup”.</p></div>
      <div class="field"><span class="lab">Theme</span><div class="swatches" id="pfTheme">${[["paper", "Paper", "#faf9f6"], ["ink", "Ink", "#0a0a0b"], ["washi", "Washi", "#f4efe6"]].map(([v, l, c]) => `<button type="button" data-v="${v}" class="${S.theme === v ? "is-on" : ""}"><i style="background:${c}"></i>${l}</button>`).join("")}</div></div>
      <div class="field"><span class="lab">Accent</span><div class="dots" id="pfAccent">${[["sumi", "#1a1a18"], ["indigo", "#274060"], ["vermilion", "#c0392b"], ["pine", "#2d5a47"]].map(([v, c]) => `<button type="button" data-v="${v}" class="${S.accent === v ? "is-on" : ""}" style="background:${c}" aria-label="${v}"></button>`).join("")}</div></div>
      <label class="field"><span class="lab">Name</span><input class="input" id="pfName" value="${esc(S.name)}" /></label>
      <label class="field"><span class="lab">North Star principle</span><input class="input" id="pfStar" value="${esc(S.northStar)}" /></label>`;
    $("#pfTheme").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setTheme(b.dataset.v); });
    $("#pfAccent").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setAccent(b.dataset.v); });
    $("#pfName").addEventListener("input", (e) => { S.name = e.target.value; $("#btnProfile").textContent = (S.name.match(/\b\w/g) || ["?"]).slice(0, 2).join("").toUpperCase(); });
  }
  function setTheme(v) { S.theme = v; app.dataset.theme = v; renderProfile(); emit("theme"); }
  function setAccent(v) { S.accent = v; app.dataset.accent = v; renderProfile(); emit("theme"); }
  $("#btnProfile").addEventListener("click", () => { renderProfile(); openOverlay("profile"); emit("profile"); });

  /* ---------- Keyboard ---------- */
  let kbUsed = false;
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (e.isTrusted && demoActive) cancelDemo();
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openId === "palette" ? closeOverlay() : openPalette(); return; }
    if (e.key === "Escape") { if (openId) closeOverlay(); else if (S.graph) setGraph(false); else if (S.lens !== null) setLens(null); return; }
    if (typing || openId || S.graph || e.metaKey || e.ctrlKey || e.altKey) return;
    const [r, c] = [+cellEls[S.reticle].dataset.r, +cellEls[S.reticle].dataset.c];
    const mv = { ArrowUp: [-1, 0], k: [-1, 0], ArrowDown: [1, 0], j: [1, 0], ArrowLeft: [0, -1], h: [0, -1], ArrowRight: [0, 1], l: [0, 1] }[e.key];
    if (mv) {
      e.preventDefault(); kbUsed = true;
      let nr = Math.min(8, Math.max(0, r + mv[0])), nc = Math.min(8, Math.max(0, c + mv[1]));
      if (S.lens !== null) { const br = Math.floor(S.lens / 3) * 3, bc = (S.lens % 3) * 3; nr = Math.min(br + 2, Math.max(br, nr)); nc = Math.min(bc + 2, Math.max(bc, nc)); }
      S.reticle = fromRC(nr, nc); renderBoard(); emit("move"); return;
    }
    if (/^[0-8]$/.test(e.key)) { kbUsed = true; setLens(KEYMAP[e.key]); return; }
    const [s, cc] = S.reticle.split("_").map(Number);
    if (e.key === " ") { e.preventDefault(); if (role(s, cc) === "action") cycle(S.reticle, false); return; }
    if (e.key === "Enter") { openInspector(role(s, cc) === "pillar-outer" ? K(4, s) : S.reticle); return; }
    if (e.key === "c" && role(s, cc) === "action") { if (!G().cells[S.reticle].routine) { toast("Turn on Track Daily Rep for this action first"); return; } logToday(S.reticle); return; }
    if (e.key === "?") { openHelp(); }
  });

  /* ---------- Build animation ---------- */
  let buildTl = null;
  function animateBuild() {
    if (buildTl) buildTl.progress(1).kill();
    if (reduce) return null;
    const by = (rl) => Object.values(cellEls).filter((el) => el.classList.contains("role-" + rl));
    const end = { opacity: 1, scale: 1 };
    app.classList.add("is-building");
    buildTl = gsap.timeline({ onComplete: () => { gsap.set(Object.values(cellEls), { clearProps: "opacity,transform" }); app.classList.remove("is-building"); } })
      .fromTo(by("core"), { scale: 0.3, opacity: 0 }, { ...end, duration: 0.5, ease: "back.out(2)" })
      .fromTo(by("pillar-center"), { scale: 0.5, opacity: 0 }, { ...end, duration: 0.4, stagger: 0.06, ease: "back.out(2)" })
      .fromTo(by("pillar-outer"), { scale: 0.5, opacity: 0 }, { ...end, duration: 0.45, stagger: 0.06, ease: "back.out(2)" }, "+=.1")
      .fromTo(by("action"), { scale: 0.7, opacity: 0 }, { ...end, duration: 0.3, stagger: 0.008 }, "-=.1");
    gsap.set([...by("pillar-center"), ...by("pillar-outer"), ...by("action")], { opacity: 0 });
    return buildTl;
  }

  /* =========================================================
     Ghost cursor + demo runner
     ========================================================= */
  const CANCEL = Symbol("cancel");
  let demoActive = false, demoTok = null;
  const sleep = (ms, tok) => new Promise((res, rej) => setTimeout(() => (tok.dead ? rej(CANCEL) : res()), reduce ? Math.min(ms, 120) : ms));
  function pointOf(target, ox = 0.5, oy = 0.5) {
    const sr = stage.getBoundingClientRect(); const r = (typeof target === "string" ? $(target) : target).getBoundingClientRect();
    return [r.left - sr.left + r.width * ox, r.top - sr.top + r.height * oy];
  }
  async function ghostTo(target, tok, { label = "", dur = 0.8, ox, oy } = {}) {
    if (tok.dead) throw CANCEL;
    const [x, y] = pointOf(target, ox, oy);
    ghostLabel.textContent = label; ghostLabel.classList.toggle("is-on", !!label);
    gsap.to(ghost, { opacity: 1, duration: 0.25 });
    await new Promise((res) => gsap.to(ghost, { x, y, duration: reduce ? 0 : dur, ease: "power2.inOut", onComplete: res }));
    if (tok.dead) throw CANCEL;
  }
  async function ghostClick(tok, fn, { label } = {}) {
    if (label !== undefined) { ghostLabel.textContent = label; ghostLabel.classList.toggle("is-on", !!label); }
    ghost.classList.remove("is-click"); void ghost.offsetWidth; ghost.classList.add("is-click");
    await sleep(160, tok); fn && fn();
  }
  async function typeInto(el, text, tok, per = 38) {
    el = typeof el === "string" ? $(el) : el;
    for (const ch of text) { el.value += ch; el.dispatchEvent(new Event("input", { bubbles: true })); await sleep(per, tok); }
  }
  function hideGhost() { gsap.to(ghost, { opacity: 0, duration: 0.3 }); ghostLabel.classList.remove("is-on"); }
  function cancelDemo() { if (buildTl) buildTl.progress(1); if (demoTok) demoTok.dead = true; demoTok = null; demoActive = false; hideGhost(); }
  async function runDemo() {
    cancelDemo(); prepChapter();
    const ch = CH[cur]; if (!ch.demo) return;
    const tok = { dead: false }; demoTok = tok; demoActive = true;
    const [sx, sy] = [stage.clientWidth * 0.62, stage.clientHeight * 0.78]; gsap.set(ghost, { x: sx, y: sy, opacity: 0 });
    try { await sleep(350, tok); await ch.demo(tok); await sleep(500, tok); } catch (e) { if (e !== CANCEL) console.error(e); }
    if (demoTok === tok) { demoTok = null; demoActive = false; hideGhost(); }
  }
  // The visitor takes over as soon as they touch the preview
  stage.addEventListener("pointerdown", (e) => { if (e.isTrusted && demoActive) { cancelDemo(); } }, true);

  // Reset the preview's view (not its data) so each chapter starts clean
  function prepChapter() {
    closeOverlay(true); if (S.graph) setGraph(false);
    if (S.lens !== null) { S.lens = null; $("#minimap").hidden = true; applyLens(true); }
    S.selected = null; $$(".is-twin", board).forEach((x) => x.classList.remove("is-twin")); renderBoard();
  }
  const firstAction = (pred) => { for (const s of CLOCKWISE) for (const c of SLOTS) { const d = G().cells[K(s, c)]; if (d.t && pred(d)) return K(s, c); } return null; };
  const ensureStarter = () => { if (S.active !== 0) switchGrid(0); };

  /* =========================================================
     Chapters
     ========================================================= */
  const CH = [
    {
      t: "One goal. 8 pillars. 64 actions.",
      b: `<p>Harada64 turns one big goal into a chart you can actually live by. It’s built on the <b>Harada method</b> — the same 9×9 sheet Shohei Ohtani filled in at 16. His centre goal was to be the <b>#1 draft pick for 8 teams</b>, and two of his pillars were <b>Luck</b> and <b>Character</b>, not just pitching.</p>
          <div class="diagram"><div><b>1</b>core goal</div><div><b>8</b>pillars</div><div><b>64</b>actions</div></div>
          <p>Watch the preview: the goal goes in the middle, 8 pillars surround it, and each pillar breaks into 8 small, doable actions.</p>
          <p class="note">The preview on the left is a working copy of the app. Click anything. You can’t break it — <b>Reset preview</b> puts it back.</p>`,
      demo: async (tok) => {
        ensureStarter(); const tl = animateBuild(); if (tl) await sleep(tl.duration() * 1000, tok);
        await ghostTo(cellEls["4_4"], tok, { label: "Core goal" }); await sleep(900, tok);
        await ghostTo(cellEls["4_1"], tok, { label: "A pillar" }); await sleep(800, tok);
        await ghostTo(cellEls["1_0"], tok, { label: "An action" }); await sleep(900, tok);
      },
    },
    {
      t: "Reading the board",
      b: `<p>The board is 9 blocks of 3×3. Read it from the inside out:</p>
          <ul><li>The <b>centre cell</b> is your core goal. It counts every finished action out of <b>64</b>.</li>
          <li>The 8 cells around it are your <b>pillars</b> — the areas that make the goal happen.</li>
          <li>Each pillar is <b>copied out</b> to the middle of its own outer block. Same pillar, two places. Hover one and its twin lights up.</li>
          <li>The 8 cells around each copy are that pillar’s <b>actions</b>. A pillar shows how many of its 8 are done.</li></ul>`,
      task: "Hover over any pillar and watch its twin light up.", on: "twin",
      demo: async (tok) => {
        ensureStarter();
        for (const s of [1, 5]) {
          await ghostTo(cellEls[K(4, s)], tok, { label: "Pillar" }); showTwin(s, true); await sleep(700, tok);
          await ghostTo(cellEls[K(s, 4)], tok, { label: "…and its twin" }); await sleep(900, tok); showTwin(s, false);
        }
        await ghostTo(cellEls["4_4"], tok, { label: "Progress out of 64" }); await sleep(900, tok);
      },
    },
    {
      t: "Zoom in with Focus-Lens",
      b: `<p>64 cells at once is a lot. <b>Focus-Lens</b> zooms into one block so you only see one pillar and its 8 actions.</p>
          <ul><li><b>Double-click</b> a pillar (either copy) to zoom into it. Double-click the core to see all 8 pillars.</li>
          <li>Or press <kbd>1</kbd>–<kbd>8</kbd> for a pillar (clockwise from top-left), <kbd>0</kbd> for the core.</li>
          <li>The <b>minimap</b> in the corner shows where you are — click a square to jump.</li>
          <li><b>Overview</b> or <kbd>Esc</kbd> zooms back out.</li></ul>`,
      task: "Double-click a pillar to zoom in (or press 1–8).", on: "lens",
      demo: async (tok) => {
        ensureStarter();
        await ghostTo(cellEls["4_0"], tok, { label: "Double-click" }); await ghostClick(tok, () => setLens(0)); await sleep(1600, tok);
        await ghostTo("#minimapGrid button[data-s='2']", tok, { label: "Minimap" }); await ghostClick(tok, () => setLens(2)); await sleep(1500, tok);
        await ghostTo("#btnOverview", tok, { label: "Esc" }); await ghostClick(tok, () => setLens(null)); await sleep(800, tok);
      },
    },
    {
      t: "Marking progress",
      b: `<p>Every action has a small <b>status dot</b> in its corner. Click it to move through three states:</p>
          <div class="diagram"><div>○<br>Idle</div><div>▶<br>In Progress</div><div>✓<br>Completed</div></div>
          <ul><li><b>Shift + click</b> the dot to complete it straight away.</li>
          <li>Finished actions get struck through, and the pillar and core counters go up immediately.</li>
          <li>Finish all 8 actions in a pillar and the journal logs a <b>Pillar complete</b> milestone.</li></ul>`,
      task: "Click a status dot until an action shows ✓ Completed.", on: (ev, st) => ev === "status" && st === "completed",
      demo: async (tok) => {
        ensureStarter(); const key = firstAction((d) => d.status === "idle"); if (!key) return;
        await ghostTo($(".cell__status", cellEls[key]), tok, { label: "Click the dot" });
        await ghostClick(tok, () => cycle(key)); await sleep(800, tok);
        await ghostClick(tok, () => cycle(key), { label: "Again" }); await sleep(900, tok);
        const k2 = firstAction((d) => d.status === "idle"); if (!k2) return;
        await ghostTo($(".cell__status", cellEls[k2]), tok, { label: "Shift + click" }); await ghostClick(tok, () => cycle(k2, true)); await sleep(900, tok);
        await ghostTo(cellEls["4_4"], tok, { label: "Counter goes up" }); await sleep(900, tok);
      },
    },
    {
      t: "The Cell Inspector",
      b: `<p>Click on an action (not its dot) to open the <b>Inspector</b>. It holds everything about that one cell:</p>
          <ul><li><b>Action Commitment</b> — the wording. Keep it short and concrete.</li>
          <li><b>Execution status</b> — the same three states as the dot.</li>
          <li><b>“I plan to complete this by”</b> — a date. Within 7 days, the cell gets a red dot and the inspector says <b>soon</b>.</li>
          <li><b>Notes &amp; Reflections</b> — steps, obstacles, lessons.</li>
          <li><b>Private image</b> — shrunk to WebP automatically.</li></ul>
          <p class="note">On a pillar or the core, press <kbd>Enter</kbd> to open it. Editing a pillar updates both of its copies.</p>`,
      task: "Click an action’s text to open its inspector.", on: "inspect",
      demo: async (tok) => {
        ensureStarter(); const key = firstAction((d) => d.status !== "completed" && !d.notes) || "2_1";
        await ghostTo(cellEls[key], tok, { label: "Click the cell" }); await ghostClick(tok, () => openInspector(key)); await sleep(700, tok);
        await ghostTo("#inNotes", tok, { label: "Notes" }); await typeInto("#inNotes", "Phone in another room before 9pm.", tok);
        $("#inNotes").dispatchEvent(new Event("change")); await sleep(400, tok);
        await ghostTo("#inDate", tok, { label: "Plan a date" }); await ghostClick(tok, () => { const i = $("#inDate"); i.value = iso(Date.now() + 3 * DAY); i.dispatchEvent(new Event("change")); }); await sleep(700, tok);
        await ghostTo("#inStatus button[data-st='in_progress']", tok, { label: "Status" }); await ghostClick(tok, () => setStatus(key, "in_progress")); await sleep(1100, tok);
      },
    },
    {
      t: "Daily reps & streaks",
      b: `<p>Some actions are habits — “Sleep 8 hours” isn’t done once, it’s done every day. For those, turn on <b>Track Daily Rep</b> in the inspector.</p>
          <ul><li>You get a <b>7-day strip</b> and a <b>Log Today</b> button.</li>
          <li>Harada64 counts your <b>streak</b>, your <b>best</b> streak and your <b>total</b> reps.</li>
          <li>Shortcut: put the reticle on the action and press <kbd>c</kbd> to log today.</li>
          <li>In Focus-Lens, habit cells show a small ring in the corner — filled once today’s rep is logged.</li></ul>`,
      task: "Open a habit (try “Sleep 8 hours”) and press Log Today.", on: "rep",
      demo: async (tok) => {
        ensureStarter(); const key = "0_0"; const d = G().cells[key];
        if (d.reps.includes(dayIdx())) d.reps = d.reps.filter((x) => x !== dayIdx());
        setLens(0); await sleep(900, tok);
        await ghostTo(cellEls[key], tok, { label: "A habit" }); await ghostClick(tok, () => openInspector(key)); await sleep(600, tok);
        if (!d.routine) { await ghostTo("#inRoutine", tok, { label: "Track Daily Rep" }); await ghostClick(tok, () => toggleRoutine(key)); await sleep(500, tok); }
        await ghostTo("#inCadence .week", tok, { label: "Last 7 days" }); await sleep(800, tok);
        await ghostTo("#inLog", tok, { label: "Log Today" }); await ghostClick(tok, () => logToday(key)); await sleep(900, tok);
        closeOverlay(); await sleep(400, tok);
        await ghostTo($(".cell__rep", cellEls[key]), tok, { label: "Logged today" }); await sleep(1000, tok);
      },
    },
    {
      t: "The horizon: are you on pace?",
      b: `<p>The thin bar under the top bar is your <b>horizon</b>. It answers one question: <b>will I make it in time?</b></p>
          <ul><li>Left: your <b>target date</b>, days left (<b>T-xD</b>) and actions done out of 64.</li>
          <li>The <b>filled line</b> is how much you’ve completed. The <b>tick mark</b> is how much time has passed.</li>
          <li>Fill ahead of the tick = <b>ahead of pace</b>. Behind it = <b>behind pace</b>, and the text tells you by how much.</li></ul>
          <p class="note">The starter grid is 30 days into a 90-day plan, so 33% of the time is gone. Complete a few actions and watch it catch up.</p>`,
      task: "Complete another action and watch the horizon move.", on: (ev, st) => ev === "status" && st === "completed",
      demo: async (tok) => {
        ensureStarter();
        await ghostTo("#horizonText", tok, { label: "Target · days left · done" }); await sleep(1200, tok);
        await ghostTo("#horizonTick", tok, { label: "Time elapsed" }); await sleep(1000, tok);
        for (let i = 0; i < 4; i++) { const k = firstAction((d) => d.status !== "completed"); if (!k) break; await ghostTo($(".cell__status", cellEls[k]), tok, { dur: 0.45, label: "Shift + click" }); await ghostClick(tok, () => cycle(k, true)); await sleep(250, tok); }
        await ghostTo("#horizonFill", tok, { label: "Progress", ox: 0.1 }); await sleep(800, tok);
        if (getComputedStyle($("#horizonPace")).display !== "none") { await ghostTo("#horizonPace", tok, { label: "Pace" }); await sleep(1200, tok); }
      },
    },
    {
      t: "The journal writes itself",
      b: `<p>Open <b>Journal</b> in the top bar. You never have to “keep” it — it fills itself as you work:</p>
          <ul><li><b>Milestones</b> — every completed action, and every pillar you finish.</li>
          <li><b>Notes</b> — anything you write in an inspector.</li>
          <li><b>Media</b> — images you attach.</li></ul>
          <p>Filter by type, or pick one pillar to see its whole story.</p>`,
      task: "Open the Journal and try a filter.", on: "jfilter",
      demo: async (tok) => {
        ensureStarter();
        await ghostTo("#btnJournal", tok, { label: "Journal" }); await ghostClick(tok, openJournal); await sleep(900, tok);
        await ghostTo("#jFilters button[data-f='milestone']", tok, { label: "Milestones" }); await ghostClick(tok, () => { S.jFilter = "milestone"; renderJournal(); }); await sleep(1000, tok);
        await ghostTo("#jFilters button[data-f='note']", tok, { label: "Notes" }); await ghostClick(tok, () => { S.jFilter = "note"; renderJournal(); }); await sleep(1000, tok);
        await ghostTo("#jFilters button[data-f='all']", tok, { label: "All" }); await ghostClick(tok, () => { S.jFilter = "all"; renderJournal(); }); await sleep(800, tok);
      },
    },
    {
      t: "Fill all 64 cells with any AI",
      b: `<p>Coming up with 64 actions is the hard part. <b>AI Import</b> does it with the AI chat you already use — no API key, no account:</p>
          <ul><li><b>1.</b> Type your main goal (and an optional deadline), then <b>Copy AI Prompt</b>.</li>
          <li><b>2.</b> Paste it into ChatGPT, Gemini, Claude or Qwen.</li>
          <li><b>3.</b> Paste the reply back. Harada64 checks it: <b>8/8 Pillars · 64/64 Tasks Ready</b>.</li>
          <li><b>4.</b> <b>Create New Grid</b>, or <b>Overwrite Current Grid</b>.</li></ul>
          <p class="note">In the tour there’s a <b>Tour: use a sample reply</b> button so you can skip the AI chat.</p>`,
      task: "Open AI Import, use the sample reply and create a new grid.", on: "aicreate",
      demo: async (tok) => {
        ensureStarter();
        await ghostTo("#btnAi", tok, { label: "AI Import" }); await ghostClick(tok, openAi); await sleep(600, tok);
        await ghostTo("#aiGoal", tok, { label: "Your goal" }); await typeInto("#aiGoal", "Run a sub-3:30 marathon", tok, 32); await sleep(300, tok);
        await ghostTo("#aiCopy", tok, { label: "Copy prompt" }); await ghostClick(tok, () => toast("Prompt copied — paste it into your AI chat")); await sleep(900, tok);
        await ghostTo("#aiReply", tok, { label: "Paste the reply" });
        const ta = $("#aiReply"); for (let i = 0; i < SAMPLE_REPLY.length; i += 22) { ta.value = SAMPLE_REPLY.slice(0, i + 22); AI.reply = ta.value; ta.scrollTop = ta.scrollHeight; await sleep(16, tok); }
        AI.reply = SAMPLE_REPLY; renderAi(); $("#aiReply").scrollTop = 9999; await sleep(300, tok);
        await ghostTo(".parsed .tag", tok, { label: "Checked" }); await sleep(1100, tok);
        await ghostTo("#aiCreate", tok, { label: "Create New Grid" }); await ghostClick(tok, () => importGrid(parseReply(SAMPLE_REPLY), true)); await sleep(2600, tok);
      },
    },
    {
      t: "More than one goal",
      b: `<p>You can keep several grids — one per big goal. Each one is a <b>tab</b> in the top bar showing its progress out of 64.</p>
          <ul><li>Click a tab to switch grids.</li>
          <li><b>+ New Grid</b> asks for a title, <b>why it matters</b>, a target date and an optional cover photo.</li>
          <li>Each tab’s settings let you rename it, move it left or right, or delete the grid.</li></ul>`,
      task: "Switch to another tab, or create a grid with + New Grid.", on: (ev) => ev === "tab" || ev === "newgrid",
      demo: async (tok) => {
        const tabs = $$("#tabs .tab"); const other = tabs.findIndex((_, i) => i !== S.active);
        if (other >= 0) { await ghostTo(tabs[other], tok, { label: "Switch grid" }); await ghostClick(tok, () => switchGrid(other)); await sleep(1300, tok); }
        await ghostTo("#btnNewGrid", tok, { label: "+ New Grid" }); await ghostClick(tok, () => $("#btnNewGrid").click()); await sleep(600, tok);
        await ghostTo("#ngTitle", tok, { label: "Title" }); await typeInto("#ngTitle", "Launch my studio", tok); await sleep(200, tok);
        await ghostTo("#ngWhy", tok, { label: "Why it matters" }); await typeInto("#ngWhy", "So I answer to my own standards.", tok, 28); await sleep(900, tok);
        await ghostTo("[data-close].btn-s", tok, { label: "(cancel for now)" }); await ghostClick(tok, () => closeOverlay()); await sleep(400, tok);
        await ghostTo($$("#tabs .tab")[0], tok, { label: "Back" }); await ghostClick(tok, () => switchGrid(0)); await sleep(700, tok);
      },
    },
    {
      t: "See every goal at once",
      b: `<p><b>Graph</b> switches the board for a map of all your grids. Each grid is a node with a tiny version of its board and its percentage, all connected to the <b>GOALS</b> hub.</p>
          <ul><li><b>Link Grids</b>, then click two nodes, to connect goals that feed each other (a marathon and a sleep habit, say).</li>
          <li>Click a node to open that grid. <b>Grid</b> takes you back.</li></ul>`,
      task: "Open Graph, press Link Grids and click two nodes.", on: "link",
      demo: async (tok) => {
        await ghostTo("#btnGraph", tok, { label: "Graph" }); await ghostClick(tok, () => setGraph(true)); await sleep(1100, tok);
        if (S.grids.length < 2) return;
        await ghostTo("#btnLink", tok, { label: "Link Grids" }); await ghostClick(tok, () => { S.linkPick = -1; renderGraph(); }); await sleep(500, tok);
        await ghostTo($$(".gnode")[0], tok, { label: "First" }); await ghostClick(tok, () => { S.linkPick = 0; renderGraph(); }); await sleep(500, tok);
        await ghostTo($$(".gnode")[1], tok, { label: "Second" }); await ghostClick(tok, () => { if (!S.links.some(([a, b]) => a + b === 1 && a * b === 0)) S.links.push([0, 1]); S.linkPick = null; renderGraph(); }); await sleep(1500, tok);
        await ghostTo("#btnGraph", tok, { label: "Back to grid" }); await ghostClick(tok, () => setGraph(false)); await sleep(500, tok);
      },
    },
    {
      t: "Fly with the keyboard",
      b: `<p>Everything has a shortcut, so you can check in on your whole chart in seconds:</p>
          <ul><li><kbd>⌘K</kbd> / <kbd>Ctrl K</kbd> — the <b>command palette</b>: type to jump to any grid, pillar or action, or run a command.</li>
          <li>Arrows or <kbd>h</kbd><kbd>j</kbd><kbd>k</kbd><kbd>l</kbd> move a highlight (the reticle) around the board.</li>
          <li><kbd>Space</kbd> cycles status · <kbd>c</kbd> logs today’s rep · <kbd>Enter</kbd> opens the inspector.</li>
          <li><kbd>?</kbd> shows the full list. <kbd>Esc</kbd> always backs out.</li></ul>
          <p class="note">These keys work in this preview too — try them.</p>`,
      task: "Open the command palette (⌘K, Ctrl+K or the search button) and jump somewhere.", on: "paljump",
      demo: async (tok) => {
        ensureStarter();
        await ghostTo("#btnSearch", tok, { label: "⌘K" }); await ghostClick(tok, openPalette); await sleep(500, tok);
        await typeInto("#palInput", "deep", tok, 110); await sleep(700, tok);
        await ghostTo("#palList button", tok, { label: "↵" }); await ghostClick(tok, () => runPalette(0)); await sleep(1400, tok);
        kbUsed = true;
        for (const k of ["1_3", "1_6", "1_7"]) { S.reticle = k; renderBoard(); await ghostTo(cellEls[k], tok, { label: k === "1_3" ? "↓ arrow keys" : "→", dur: 0.4 }); await sleep(450, tok); }
        await ghostClick(tok, () => cycle("1_7"), { label: "Space" }); await sleep(900, tok);
        setLens(null); await sleep(500, tok);
        await ghostTo("#btnHelp", tok, { label: "? for all shortcuts" }); await ghostClick(tok, openHelp); await sleep(1500, tok);
      },
    },
    {
      t: "Your data, your look",
      b: `<p>Click your initials (top right) to open your profile.</p>
          <ul><li><b>Local Vault</b> (default): everything stays in this browser, on this device. No account needed.</li>
          <li><b>Sign in with Google</b>: cloud-synced across devices. Or <b>link an email</b> for a private backup.</li>
          <li>Pick a theme — <b>Paper</b>, <b>Ink</b> or <b>Washi</b> — and an accent colour.</li>
          <li>Set your name and a <b>North Star</b> principle to keep in view.</li></ul>`,
      task: "Open the profile and change the theme or accent.", on: "theme",
      demo: async (tok) => {
        await ghostTo("#btnProfile", tok, { label: "Profile" }); await ghostClick(tok, () => { renderProfile(); openOverlay("profile"); }); await sleep(800, tok);
        await ghostTo("#pfTheme button[data-v='ink']", tok, { label: "Ink" }); await ghostClick(tok, () => { S.theme = "ink"; app.dataset.theme = "ink"; renderProfile(); }); await sleep(1100, tok);
        await ghostTo("#pfAccent button[data-v='vermilion']", tok, { label: "Accent" }); await ghostClick(tok, () => { S.accent = "vermilion"; app.dataset.accent = "vermilion"; renderProfile(); }); await sleep(1100, tok);
        await ghostTo("#pfTheme button[data-v='washi']", tok, { label: "Washi" }); await ghostClick(tok, () => { S.theme = "washi"; app.dataset.theme = "washi"; renderProfile(); }); await sleep(1100, tok);
        await ghostTo("#pfTheme button[data-v='paper']", tok, { label: "Back to Paper" }); await ghostClick(tok, () => { S.theme = "paper"; S.accent = "sumi"; app.dataset.theme = "paper"; app.dataset.accent = "sumi"; renderProfile(); }); await sleep(800, tok);
      },
    },
    {
      t: "You’ve got it.",
      b: `<p>That’s all of Harada64. The whole loop is:</p>
          <ul><li><b>Write</b> one goal, 8 pillars, 64 actions — by hand or with AI Import.</li>
          <li><b>Zoom</b> into a pillar with Focus-Lens and work on its 8 actions.</li>
          <li><b>Mark</b> progress with the status dot, and log daily reps for habits.</li>
          <li><b>Check</b> the horizon to see if you’re on pace.</li>
          <li><b>Look back</b> in the journal, which writes itself.</li></ul>
          <p>Press <b>Look around</b> under the preview whenever you want a reminder of what any button does.</p>
          <p><a class="top__open" style="display:inline-block;margin-top:6px" href="https://harada64.officialdobo.xyz" target="_blank" rel="noopener">Start your 64 ↗</a></p>`,
      demo: async (tok) => {
        ensureStarter(); const tl = animateBuild(); if (tl) await sleep(tl.duration() * 1000, tok);
        await ghostTo(cellEls["4_4"], tok, { label: "Start in the centre" }); await sleep(1200, tok);
      },
    },
  ];

  /* ---------- Guide navigation ---------- */
  let cur = 0; const done = new Set();
  const nav = $("#chapters");
  nav.innerHTML = CH.map((c, i) => `<button type="button" data-i="${i}" title="${esc(c.t)}" aria-label="Chapter ${i + 1}: ${esc(c.t)}">${i + 1}</button>`).join("");
  nav.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go(+b.dataset.i); });
  $("#btnPrev").addEventListener("click", () => go(cur - 1));
  $("#btnNext").addEventListener("click", () => (cur === CH.length - 1 ? window.open("https://harada64.officialdobo.xyz", "_blank", "noopener") : go(cur + 1)));
  $("#btnReplay").addEventListener("click", runDemo);
  $("#btnReset").addEventListener("click", () => {
    cancelDemo(); closeOverlay(true); S = seed(); app.dataset.theme = "paper"; app.dataset.accent = "sumi"; $("#btnProfile").textContent = "AR";
    $("#minimap").hidden = true; setGraph(false); applyLens(true); renderBoard(); animateBuild(); toast("Preview reset");
  });

  function go(i) {
    if (i < 0 || i >= CH.length) return;
    cur = i; const ch = CH[i];
    $("#stepNum").textContent = `Chapter ${String(i + 1).padStart(2, "0")} / ${CH.length}`;
    $("#stepTitle").textContent = ch.t; $("#stepBody").innerHTML = ch.b;
    const task = $("#task"); task.hidden = !ch.task; $("#taskText").textContent = ch.task || ""; task.classList.toggle("is-done", done.has(i));
    $$("button", nav).forEach((b, j) => { b.classList.toggle("is-on", j === i); b.classList.toggle("is-done", done.has(j)); });
    $("#btnPrev").disabled = i === 0;
    const next = $("#btnNext"); next.textContent = i === CH.length - 1 ? "Open Harada64 ↗" : "Next →"; next.classList.toggle("is-ready", done.has(i) || i === CH.length - 1);
    $("#progressFill").style.transform = `scaleX(${(i + 1) / CH.length})`;
    $("#step").scrollTop = 0;
    if (!reduce) gsap.fromTo(["#stepNum", "#stepTitle", "#stepBody > *", "#task"], { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.04, ease: "power3.out" });
    if (explore) toggleExplore(false);
    runDemo();
  }

  function emit(ev, data) {
    if (demoActive) return;
    const ch = CH[cur]; if (!ch.on || done.has(cur)) return;
    const hit = typeof ch.on === "function" ? ch.on(ev, data) : ch.on === ev;
    if (!hit) return;
    done.add(cur); $("#task").classList.add("is-done"); $("#btnNext").classList.add("is-ready");
    $$("button", nav)[cur].classList.add("is-done");
    if (!reduce) gsap.fromTo("#taskCheck", { scale: 0.4 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.4)" });
  }

  /* ---------- Look around (hotspots) ---------- */
  const SPOTS = {
    logo: ["Harada64", "Home. One chart, one goal at a time."],
    tabs: ["Grid tabs", "One tab per goal, with its x/64 progress. Click to switch."],
    newgrid: ["+ New Grid", "Start another goal: title, why it matters, target date, cover photo."],
    ai: ["AI Import", "Copy a prompt into any AI chat, paste the reply back, and get all 64 cells filled."],
    graph: ["Graph", "See every grid as a node, linked to your GOALS hub. Link goals that feed each other."],
    search: ["Command palette · ⌘K", "Jump to any grid, pillar or action, or run a command, by typing."],
    journal: ["Journal", "Fills itself: completed actions, finished pillars, notes and images."],
    help: ["Shortcuts · ?", "Every keyboard shortcut on one sheet."],
    profile: ["Profile", "Local Vault or Google sync, theme, accent, your name and North Star."],
    horizon: ["Horizon", "Target date, days left and done/64. The line is progress; the tick is time elapsed — are you ahead or behind?"],
    board: ["The 9×9 board", "Core goal in the centre, 8 pillars around it, each copied out to lead 8 actions. Click a cell's dot for status, the cell for details, double-click a pillar to zoom."],
    minimap: ["Minimap", "Where you are while zoomed in. Click a square to jump; Overview or Esc to zoom out."],
  };
  let explore = false;
  const spotsEl = $("#spots"), pop = $("#spotPop");
  function placeSpots() {
    if (!explore) return;
    const sr = stage.getBoundingClientRect();
    spotsEl.innerHTML = "";
    $$("[data-spot]", app).forEach((el) => {
      const r = el.getBoundingClientRect(); const info = SPOTS[el.dataset.spot];
      if (!info || !r.width || el.closest("[hidden]") || getComputedStyle(el).display === "none" || el.dataset.spot === "appbar") return;
      const b = document.createElement("button"); b.type = "button"; b.className = "spot"; b.textContent = "+"; b.dataset.spot = el.dataset.spot;
      const big = el.dataset.spot === "board" || el.dataset.spot === "horizon";
      b.style.left = r.left - sr.left + (big ? r.width * (el.dataset.spot === "board" ? 0.5 : 0.5) : r.width / 2) + "px";
      b.style.top = r.top - sr.top + (el.dataset.spot === "board" ? 26 : el.dataset.spot === "horizon" ? r.height - 2 : r.height + 4) + "px";
      b.setAttribute("aria-label", info[0]);
      spotsEl.appendChild(b);
    });
    gsap.from(".spot", { scale: 0, duration: reduce ? 0 : 0.4, stagger: 0.03, ease: "back.out(2)" });
  }
  spotsEl.addEventListener("click", (e) => {
    const b = e.target.closest(".spot"); if (!b) return; e.stopPropagation();
    const [title, text] = SPOTS[b.dataset.spot]; b.classList.add("is-seen");
    pop.innerHTML = `<strong>${esc(title)}</strong>${esc(text)}`; pop.hidden = false;
    const x = parseFloat(b.style.left), y = parseFloat(b.style.top);
    const w = Math.min(280, stage.clientWidth * 0.8);
    pop.style.left = Math.max(8, Math.min(stage.clientWidth - w - 8, x - w / 2)) + "px";
    pop.style.top = (y + pop.offsetHeight + 24 > stage.clientHeight ? y - pop.offsetHeight - 18 : y + 18) + "px";
    gsap.fromTo(pop, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.25 });
  });
  function toggleExplore(on = !explore) {
    explore = on; $("#btnExplore").setAttribute("aria-pressed", on); pop.hidden = true;
    spotsEl.innerHTML = "";
    if (on) { cancelDemo(); closeOverlay(true); placeSpots(); }
  }
  $("#btnExplore").addEventListener("click", () => toggleExplore());
  stage.addEventListener("click", (e) => { if (!e.target.closest(".spot") && !e.target.closest(".spot-pop")) pop.hidden = true; });
  addEventListener("resize", () => { pop.hidden = true; if (S.graph) renderGraph(); });

  /* ---------- Start ---------- */
  renderBoard(); fit();
  go(0);
})();
