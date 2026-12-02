import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY, AI_TAGGING_ENABLED } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ---------- Vocabulary ----------
const CATEGORIES = [
  ["top", "Tops"], ["bottom", "Bottoms"], ["dress", "Dresses"], ["outerwear", "Outerwear"],
  ["shoes", "Shoes"], ["accessory", "Accessories"], ["activewear", "Active"],
  ["sleepwear", "Sleep"], ["swimwear", "Swim"],
];
const CAT_LABEL = Object.fromEntries(CATEGORIES);
const COLORS = {
  black: "#111", white: "#f5f5f5", gray: "#8a8a8a", navy: "#1f2a5a", blue: "#3b6fd8",
  "light blue": "#9cc3f0", green: "#3f8a4f", olive: "#6b6b2f", brown: "#6e4a2e", tan: "#c9a77c",
  beige: "#e6d7bd", cream: "#f3ead3", red: "#c8323a", burgundy: "#6d1f2c", pink: "#f0a0b8",
  purple: "#7b4fb3", yellow: "#e9c53a", orange: "#e5813a", denim: "#4a6a94", gold: "#c9a227", silver: "#b8bcc4",
};
const PATTERNS = ["solid", "striped", "plaid", "check", "floral", "graphic", "print", "other"];
const SEASONS = ["spring", "summer", "fall", "winter"];
const OCCASIONS = ["work", "casual", "date", "church", "workout", "formal", "outdoor"];
const FORMALITY = ["Lounge", "Casual", "Smart casual", "Business", "Formal"];
const WARMTH = ["Very light", "Light", "Medium", "Warm", "Very warm"];
const PROFILE_COLORS = ["#7c5cff", "#ff7a59", "#2bb3a3", "#e94f8a", "#f2b632", "#4a90e2"];

// ---------- State ----------
const S = {
  session: null, view: "closet", profiles: [], profileId: localStorage.getItem("profileId"),
  items: [], cat: "all", search: "", showLaundry: true, urls: {}, editing: null, draft: null,
};
const app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const profile = () => S.profiles.find((p) => p.id === S.profileId);

function toast(msg, ms = 2600) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add("hidden"), ms);
}
function fail(e) { console.error(e); toast(e?.message || String(e), 4000); }

// ---------- Boot ----------
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

sb.auth.onAuthStateChange((_evt, session) => {
  const was = S.session?.user?.id;
  S.session = session;
  if (!session) return renderAuth();
  if (was !== session.user.id) loadAll();
});

async function loadAll() {
  app.innerHTML = `<div class="center muted">Loading…</div>`;
  try {
    const { data: profiles, error } = await sb.from("profiles").select("*").order("created_at");
    if (error) throw error;
    S.profiles = profiles;
    if (!profiles.length) return renderFirstProfile();
    if (!profile()) setProfile(profiles[0].id, false);
    await loadItems();
    render();
  } catch (e) { fail(e); }
}

function setProfile(id, rerender = true) {
  S.profileId = id; localStorage.setItem("profileId", id);
  if (rerender) loadItems().then(render);
}

async function loadItems() {
  const { data, error } = await sb.from("items").select("*").eq("profile_id", S.profileId).order("created_at", { ascending: false });
  if (error) return fail(error);
  S.items = data;
  const need = data.map((i) => i.photo_path).filter((p) => p && !S.urls[p]);
  if (need.length) {
    const { data: signed } = await sb.storage.from("closet").createSignedUrls(need, 60 * 60 * 12);
    (signed || []).forEach((s) => { if (s.signedUrl) S.urls[s.path] = s.signedUrl; });
  }
}

// ---------- Auth ----------
function renderAuth() {
  app.innerHTML = `
    <div class="auth">
      <img src="icon.svg" class="logo" alt="" />
      <h1>Dressed</h1>
      <p class="muted">Your closet, and what to wear today.</p>
      <form id="authForm" class="card stack">
        <input name="email" type="email" placeholder="Email" autocomplete="email" required />
        <input name="password" type="password" placeholder="Password (6+ characters)" autocomplete="current-password" minlength="6" required />
        <button class="btn primary" name="mode" value="in">Sign in</button>
        <button class="btn ghost" name="mode" value="up">Create account</button>
      </form>
    </div>`;
  const form = document.getElementById("authForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const mode = e.submitter?.value || "in";
    const email = form.email.value.trim(), password = form.password.value;
    const { error } = mode === "up"
      ? await sb.auth.signUp({ email, password })
      : await sb.auth.signInWithPassword({ email, password });
    if (error) return fail(error);
    if (mode === "up") toast("Account created. If asked, confirm your email, then sign in.", 5000);
  });
}

// ---------- Profiles ----------
function renderFirstProfile() {
  app.innerHTML = `
    <div class="auth">
      <h1>Whose closet is first?</h1>
      <p class="muted">You can add everyone in the house. Each person gets their own closet.</p>
      <form id="pf" class="card stack">
        <input name="name" placeholder="Name (e.g. Robert)" required />
        <button class="btn primary">Start</button>
      </form>
    </div>`;
  document.getElementById("pf").addEventListener("submit", async (e) => {
    e.preventDefault();
    await addProfile(e.target.name.value.trim());
  });
}

async function addProfile(name) {
  if (!name) return;
  const color = PROFILE_COLORS[S.profiles.length % PROFILE_COLORS.length];
  const { data, error } = await sb.from("profiles").insert({ name, color }).select().single();
  if (error) return fail(error);
  S.profiles.push(data);
  setProfile(data.id, false);
  await loadItems(); render();
}

function renderProfiles() {
  return `
    <header class="top"><h2>Household</h2></header>
    <section class="stack pad">
      ${S.profiles.map((p) => `
        <div class="row card profile-row ${p.id === S.profileId ? "active" : ""}">
          <span class="avatar" style="background:${p.color}">${esc(p.name[0])}</span>
          <button class="link grow left" data-pick="${p.id}">${esc(p.name)}${p.id === S.profileId ? " · current" : ""}</button>
          <button class="icon-btn" data-rename="${p.id}" aria-label="Rename">✎</button>
          <button class="icon-btn" data-delprof="${p.id}" aria-label="Delete">🗑</button>
        </div>`).join("")}
      <form id="addProf" class="row">
        <input name="name" placeholder="Add a person" class="grow" />
        <button class="btn primary">Add</button>
      </form>
      <hr />
      <button class="btn ghost" id="signOut">Sign out</button>
      <p class="muted small">Tip: on iPhone, open this in Safari → Share → Add to Home Screen. On Android, Chrome menu → Add to Home screen.</p>
    </section>`;
}

function bindProfiles() {
  app.querySelectorAll("[data-pick]").forEach((b) => b.onclick = () => { setProfile(b.dataset.pick); S.view = "closet"; });
  app.querySelectorAll("[data-rename]").forEach((b) => b.onclick = async () => {
    const p = S.profiles.find((x) => x.id === b.dataset.rename);
    const name = prompt("New name", p.name)?.trim(); if (!name) return;
    const { error } = await sb.from("profiles").update({ name }).eq("id", p.id);
    if (error) return fail(error); p.name = name; render();
  });
  app.querySelectorAll("[data-delprof]").forEach((b) => b.onclick = async () => {
    const p = S.profiles.find((x) => x.id === b.dataset.delprof);
    if (!confirm(`Delete ${p.name} and their whole closet? This can't be undone.`)) return;
    const { data: its } = await sb.from("items").select("photo_path").eq("profile_id", p.id);
    const paths = (its || []).map((i) => i.photo_path).filter(Boolean);
    if (paths.length) await sb.storage.from("closet").remove(paths);
    const { error } = await sb.from("profiles").delete().eq("id", p.id);
    if (error) return fail(error);
    S.profiles = S.profiles.filter((x) => x.id !== p.id);
    if (!S.profiles.length) { localStorage.removeItem("profileId"); return renderFirstProfile(); }
    if (S.profileId === p.id) setProfile(S.profiles[0].id); else render();
  });
  document.getElementById("addProf").onsubmit = (e) => { e.preventDefault(); addProfile(e.target.name.value.trim()); };
  document.getElementById("signOut").onclick = () => sb.auth.signOut();
}

// ---------- Main render ----------
function render() {
  if (S.view === "edit") return renderEditor();
  let body = "";
  if (S.view === "closet") body = renderCloset();
  else if (S.view === "today") body = renderToday();
  else if (S.view === "profiles") body = renderProfiles();
  app.innerHTML = `
    <main class="main">${body}</main>
    ${S.view === "closet" ? `<button class="fab" id="addBtn" aria-label="Add item">＋</button>` : ""}
    <nav class="tabs">
      ${[["today", "☀", "Today"], ["closet", "▦", "Closet"], ["profiles", "☺", "Household"]].map(([v, i, l]) =>
        `<button data-view="${v}" class="${S.view === v ? "on" : ""}"><span>${i}</span>${l}</button>`).join("")}
    </nav>`;
  app.querySelectorAll("[data-view]").forEach((b) => b.onclick = () => { S.view = b.dataset.view; render(); });
  if (S.view === "closet") bindCloset();
  if (S.view === "profiles") bindProfiles();
}

// ---------- Today (Phase 2 placeholder) ----------
function renderToday() {
  const clean = S.items.filter((i) => i.status === "clean").length;
  const p = profile();
  return `
    <header class="top"><h2>Today</h2>${profilePill()}</header>
    <section class="pad stack">
      <div class="card">
        <h3>Outfit picks are coming in Phase 2</h3>
        <p class="muted">For now, build ${esc(p?.name || "your")}'s closet. Aim for at least 10 tops, 5 bottoms and 3 pairs of shoes so there's enough to mix and match.</p>
      </div>
      <div class="stats">
        <div class="card stat"><b>${S.items.length}</b><span>items</span></div>
        <div class="card stat"><b>${clean}</b><span>clean</span></div>
        <div class="card stat"><b>${S.items.length - clean}</b><span>laundry / stored</span></div>
      </div>
    </section>`;
}

function profilePill() {
  const p = profile(); if (!p) return "";
  return `<button class="pill" data-view="profiles"><span class="dot" style="background:${p.color}"></span>${esc(p.name)} ▾</button>`;
}

// ---------- Closet ----------
function filteredItems() {
  const q = S.search.toLowerCase();
  return S.items.filter((i) =>
    (S.cat === "all" || (S.cat === "review" ? i.needs_review : i.category === S.cat)) &&
    (S.showLaundry || i.status === "clean") &&
    (!q || [i.name, i.subcategory, i.brand, ...(i.colors || [])].join(" ").toLowerCase().includes(q)));
}

function renderCloset() {
  const counts = {}; S.items.forEach((i) => counts[i.category] = (counts[i.category] || 0) + 1);
  const list = filteredItems();
  const inLaundry = S.items.filter((i) => i.status === "laundry").length;
  const toReview = S.items.filter((i) => i.needs_review).length;
  return `
    <header class="top"><h2>Closet</h2>${profilePill()}</header>
    <section class="pad stack-sm">
      <label class="btn ghost bulk">⇪ Add many photos at once<input type="file" accept="image/*" multiple id="bulk" hidden /></label>
      <input id="search" type="search" placeholder="Search name, color, brand…" value="${esc(S.search)}" />
      <div class="chips scroll">
        <button class="chip ${S.cat === "all" ? "on" : ""}" data-cat="all">All ${S.items.length}</button>
        ${toReview ? `<button class="chip review ${S.cat === "review" ? "on" : ""}" data-cat="review">To review ${toReview}</button>` : ""}
        ${CATEGORIES.filter(([k]) => counts[k]).map(([k, l]) =>
          `<button class="chip ${S.cat === k ? "on" : ""}" data-cat="${k}">${l} ${counts[k]}</button>`).join("")}
      </div>
      <div class="row between small">
        <label class="row"><input type="checkbox" id="showLaundry" ${S.showLaundry ? "checked" : ""}/> Show laundry & stored</label>
        ${inLaundry ? `<button class="link" id="laundryDone">Laundry done (${inLaundry})</button>` : ""}
      </div>
    </section>
    ${list.length ? `<section class="grid pad">${list.map(card).join("")}</section>` : `
      <div class="empty pad">
        <p>${S.items.length ? "Nothing matches." : "Your closet is empty."}</p>
        ${S.items.length ? "" : `<p class="muted">Fastest way: photograph a pile of clothes one item at a time with your camera app, then tap "Add many photos at once" and select them all. Lay items flat or hang them against a plain wall.</p>`}
      </div>`}`;
}

function card(i) {
  const url = i.photo_path && S.urls[i.photo_path];
  const sw = (i.colors || []).slice(0, 3).map((c) => `<i style="background:${COLORS[c] || "#999"}"></i>`).join("");
  return `
    <button class="item ${i.status !== "clean" ? "dim" : ""}" data-item="${i.id}">
      <div class="ph">${url ? `<img loading="lazy" src="${url}" alt="" />` : `<span>${esc(CAT_LABEL[i.category] || "")}</span>`}
        ${i.needs_review ? `<em class="badge rev">review</em>` : i.status !== "clean" ? `<em class="badge">${i.status}</em>` : ""}</div>
      <div class="meta"><span class="name">${esc(i.name)}</span><span class="sw">${sw}</span></div>
    </button>`;
}

function bindCloset() {
  const s = document.getElementById("search");
  s.oninput = () => { S.search = s.value; const pos = s.selectionStart; render(); const n = document.getElementById("search"); n.focus(); n.setSelectionRange(pos, pos); };
  app.querySelectorAll("[data-cat]").forEach((b) => b.onclick = () => { S.cat = b.dataset.cat; render(); });
  document.getElementById("showLaundry").onchange = (e) => { S.showLaundry = e.target.checked; render(); };
  const ld = document.getElementById("laundryDone");
  if (ld) ld.onclick = async () => {
    const { error } = await sb.from("items").update({ status: "clean" }).eq("profile_id", S.profileId).eq("status", "laundry");
    if (error) return fail(error);
    S.items.forEach((i) => { if (i.status === "laundry") i.status = "clean"; });
    toast("Everything's back in the closet"); render();
  };
  app.querySelectorAll("[data-item]").forEach((b) => b.onclick = () => openEditor(S.items.find((i) => i.id === b.dataset.item)));
  document.getElementById("addBtn").onclick = () => openEditor(null);
  document.getElementById("bulk").onchange = (e) => bulkAdd([...e.target.files]);
}

// ---------- Add / edit item ----------
function blankItem() {
  return {
    name: "", category: "top", subcategory: "", colors: [], pattern: "solid", formality: 2, warmth: 3,
    seasons: [...SEASONS], occasions: [], brand: "", price: "", purchased_on: "", status: "clean", notes: "",
  };
}

function openEditor(item) {
  S.editing = item;
  S.draft = item ? structuredClone(item) : blankItem();
  S.draft._blob = null;
  S.draft._preview = item?.photo_path ? S.urls[item.photo_path] : null;
  S.view = "edit"; render();
}

function chipGroup(name, options, selected, labels) {
  return `<div class="chips wrap" data-group="${name}">${options.map((o, idx) =>
    `<button type="button" class="chip ${selected.includes(o) ? "on" : ""}" data-val="${esc(o)}">${esc(labels ? labels[idx] : o)}</button>`).join("")}</div>`;
}
function scale(name, labels, value) {
  return `<div class="scale" data-scale="${name}">${labels.map((l, i) =>
    `<button type="button" class="${value === i + 1 ? "on" : ""}" data-val="${i + 1}">${i + 1}<small>${l}</small></button>`).join("")}</div>`;
}

function renderEditor() {
  const d = S.draft;
  app.innerHTML = `
    <header class="top sticky">
      <button class="link" id="cancel">‹ Back</button>
      <h2>${S.editing ? "Edit item" : "New item"}</h2>
      <button class="btn primary sm" id="save">Save</button>
    </header>
    <form id="ed" class="pad stack" onsubmit="return false">
      <div class="photo-box">
        ${d._preview ? `<img src="${d._preview}" alt="" />` : `<div class="muted">No photo yet</div>`}
      </div>
      <div class="row wrap gap">
        <label class="btn ghost sm">📷 Camera<input type="file" accept="image/*" capture="environment" id="cam" hidden /></label>
        <label class="btn ghost sm">🖼 Photos<input type="file" accept="image/*" id="lib" hidden /></label>
        ${d._preview ? `<button type="button" class="btn ghost sm" id="bg">✂ Remove background</button>` : ""}
        ${d._preview && AI_TAGGING_ENABLED ? `<button type="button" class="btn ghost sm" id="ai">✨ Auto-tag</button>` : ""}
      </div>

      <label>Name<input name="name" value="${esc(d.name)}" placeholder="e.g. Navy oxford shirt" /></label>
      <div class="row gap">
        <label class="grow">Category
          <select name="category">${CATEGORIES.map(([k, l]) => `<option value="${k}" ${d.category === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        </label>
        <label class="grow">Type<input name="subcategory" value="${esc(d.subcategory)}" placeholder="polo, chinos…" /></label>
      </div>

      <div><div class="lbl">Colors <span class="muted small">(main color first)</span></div>
        <div class="chips wrap" data-group="colors">${Object.entries(COLORS).map(([c, hex]) =>
          `<button type="button" class="chip color ${d.colors.includes(c) ? "on" : ""}" data-val="${c}"><i style="background:${hex}"></i>${c}${d.colors.indexOf(c) === 0 ? " ★" : ""}</button>`).join("")}</div></div>

      <label>Pattern<select name="pattern">${PATTERNS.map((p) => `<option ${d.pattern === p ? "selected" : ""}>${p}</option>`).join("")}</select></label>
      <div><div class="lbl">How dressy?</div>${scale("formality", FORMALITY, d.formality)}</div>
      <div><div class="lbl">How warm?</div>${scale("warmth", WARMTH, d.warmth)}</div>
      <div><div class="lbl">Seasons</div>${chipGroup("seasons", SEASONS, d.seasons)}</div>
      <div><div class="lbl">Good for</div>${chipGroup("occasions", OCCASIONS, d.occasions)}</div>

      <label>Status<select name="status">${["clean", "laundry", "stored"].map((s) => `<option ${d.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
      <details class="more" ${d.brand || d.price || d.purchased_on || d.notes ? "open" : ""}>
        <summary>More details (optional)</summary>
        <div class="stack">
          <div class="row gap">
            <label class="grow">Brand<input name="brand" value="${esc(d.brand)}" /></label>
            <label class="grow">Price<input name="price" type="number" step="0.01" inputmode="decimal" value="${esc(d.price ?? "")}" /></label>
          </div>
          <label>Bought<input name="purchased_on" type="date" value="${esc(d.purchased_on)}" /></label>
          <label>Notes<textarea name="notes" rows="2" placeholder="Fit, tailoring, care…">${esc(d.notes)}</textarea></label>
        </div>
      </details>
      ${S.editing?.needs_review ? `<button type="button" class="btn primary" id="saveNext">Looks good → next</button>` : ""}

      ${S.editing ? `<p class="muted small">Worn ${S.editing.times_worn} time${S.editing.times_worn === 1 ? "" : "s"}${S.editing.last_worn ? ` · last ${S.editing.last_worn}` : ""}</p>
        <button type="button" class="btn danger" id="del">Delete item</button>` : ""}
    </form>`;
  bindEditor();
}

function readForm() {
  const f = document.getElementById("ed"); const d = S.draft;
  ["name", "category", "subcategory", "pattern", "brand", "price", "purchased_on", "status", "notes"].forEach((k) => d[k] = f[k].value);
}

function bindEditor() {
  const d = S.draft;
  document.getElementById("cancel").onclick = () => { S.view = "closet"; render(); };
  document.getElementById("save").onclick = () => saveItem(false);
  const sn = document.getElementById("saveNext"); if (sn) sn.onclick = () => saveItem(true);
  ["cam", "lib"].forEach((id) => document.getElementById(id).onchange = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    readForm();
    try {
      d._blob = await resizeImage(file, 900);
      d._preview = URL.createObjectURL(d._blob);
      renderEditor();
      if (AI_TAGGING_ENABLED && !S.editing && !d.name) autoTag();
    } catch (err) { fail(err); }
  });
  const bg = document.getElementById("bg"); if (bg) bg.onclick = removeBg;
  const ai = document.getElementById("ai"); if (ai) ai.onclick = autoTag;

  app.querySelectorAll("[data-group]").forEach((g) => g.querySelectorAll("[data-val]").forEach((b) => b.onclick = () => {
    readForm();
    const arr = d[g.dataset.group]; const v = b.dataset.val; const ix = arr.indexOf(v);
    ix >= 0 ? arr.splice(ix, 1) : arr.push(v);
    renderEditor();
  }));
  app.querySelectorAll("[data-scale]").forEach((g) => g.querySelectorAll("[data-val]").forEach((b) => b.onclick = () => {
    readForm(); d[g.dataset.scale] = Number(b.dataset.val); renderEditor();
  }));
  const del = document.getElementById("del"); if (del) del.onclick = deleteItem;
}

async function saveItem(goNext = false) {
  readForm();
  const d = S.draft;
  if (!d.name.trim()) return toast("Give it a name first");
  const btn = document.getElementById("save"); btn.disabled = true; btn.textContent = "Saving…";
  try {
    const uid = S.session.user.id;
    const id = S.editing?.id || crypto.randomUUID();
    let photo_path = S.editing?.photo_path || null;
    if (d._blob) {
      const ext = d._blob.type.split("/")[1] || "jpg";
      const newPath = `${uid}/${id}-${Date.now()}.${ext}`;
      const { error } = await sb.storage.from("closet").upload(newPath, d._blob, { contentType: d._blob.type });
      if (error) throw error;
      if (photo_path) sb.storage.from("closet").remove([photo_path]);
      photo_path = newPath;
      S.urls[newPath] = d._preview;
    }
    const row = {
      id, profile_id: S.profileId, photo_path,
      name: d.name.trim(), category: d.category, subcategory: d.subcategory || null,
      colors: d.colors, pattern: d.pattern, formality: d.formality, warmth: d.warmth,
      seasons: d.seasons, occasions: d.occasions, brand: d.brand || null,
      price: d.price === "" ? null : Number(d.price), purchased_on: d.purchased_on || null,
      status: d.status, notes: d.notes || null, needs_review: false,
    };
    const { data, error } = await sb.from("items").upsert(row).select().single();
    if (error) throw error;
    const ix = S.items.findIndex((i) => i.id === id);
    ix >= 0 ? (S.items[ix] = data) : S.items.unshift(data);
    if (!S.editing) { openEditor(null); toast("Added — ready for the next one"); return; }
    const next = goNext && S.items.find((i) => i.needs_review);
    if (next) { openEditor(next); toast("Saved — next one"); return; }
    toast(goNext ? "All reviewed!" : "Saved"); S.view = "closet"; render();
  } catch (e) { fail(e); btn.disabled = false; btn.textContent = "Save"; }
}

async function deleteItem() {
  if (!confirm("Delete this item?")) return;
  const it = S.editing;
  const { error } = await sb.from("items").delete().eq("id", it.id);
  if (error) return fail(error);
  if (it.photo_path) sb.storage.from("closet").remove([it.photo_path]);
  S.items = S.items.filter((i) => i.id !== it.id);
  S.view = "closet"; render();
}

// ---------- Images ----------
function loadImg(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
}
async function canvasToBlob(canvas, wantAlpha) {
  const tryType = (t, q) => new Promise((r) => canvas.toBlob(r, t, q));
  let b = await tryType("image/webp", 0.85);
  if (b && b.type === "image/webp") return b;
  return wantAlpha ? tryType("image/png") : tryType("image/jpeg", 0.85);
}
async function resizeImage(fileOrBlob, max, { alpha = false } = {}) {
  const url = URL.createObjectURL(fileOrBlob);
  const im = await loadImg(url); URL.revokeObjectURL(url);
  const k = Math.min(1, max / Math.max(im.width, im.height));
  const c = document.createElement("canvas");
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  const ctx = c.getContext("2d");
  if (!alpha) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(im, 0, 0, c.width, c.height);
  return canvasToBlob(c, alpha);
}

async function removeBg() {
  const d = S.draft; readForm();
  const btn = document.getElementById("bg"); btn.disabled = true;
  btn.textContent = "✂ Working… (first time downloads ~40 MB)";
  try {
    const source = d._blob || await (await fetch(d._preview)).blob();
    const { removeBackground } = await import("https://esm.sh/@imgly/background-removal@1");
    const cut = await removeBackground(source);
    d._blob = await resizeImage(cut, 900, { alpha: true });
    d._preview = URL.createObjectURL(d._blob);
    renderEditor(); toast("Background removed");
  } catch (e) { fail(e); btn.disabled = false; btn.textContent = "✂ Remove background"; }
}

async function aiTags(blob) {
  const small = await resizeImage(blob, 512);
  const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(",")[1]); fr.readAsDataURL(small); });
  const { data, error } = await sb.functions.invoke("tag-item", { body: { image: b64, mediaType: small.type } });
  if (error || data?.error) throw new Error(data?.error || error.message);
  return data;
}

function applyTags(d, t) {
  if (t.name) d.name = t.name;
  if (CAT_LABEL[t.category]) d.category = t.category;
  if (t.subcategory) d.subcategory = t.subcategory;
  if (Array.isArray(t.colors)) d.colors = t.colors.map((c) => String(c).toLowerCase()).filter((c) => COLORS[c]);
  if (PATTERNS.includes(t.pattern)) d.pattern = t.pattern;
  if (t.formality >= 1 && t.formality <= 5) d.formality = Math.round(t.formality);
  if (t.warmth >= 1 && t.warmth <= 5) d.warmth = Math.round(t.warmth);
  if (Array.isArray(t.seasons)) d.seasons = t.seasons.filter((x) => SEASONS.includes(x));
  if (Array.isArray(t.occasions)) d.occasions = t.occasions.filter((x) => OCCASIONS.includes(x));
  return d;
}

async function autoTag() {
  const d = S.draft;
  const btn = document.getElementById("ai"); if (btn) { btn.disabled = true; btn.textContent = "✨ Tagging…"; }
  try {
    const source = d._blob || await (await fetch(d._preview)).blob();
    const t = await aiTags(source);
    readForm(); applyTags(d, t);
    renderEditor(); toast("Tagged — check it over, then Save");
  } catch (e) { fail(e); if (btn) { btn.disabled = false; btn.textContent = "✨ Auto-tag"; } }
}

// ---------- Bulk add ----------
async function bulkAdd(files) {
  if (!files.length) return;
  const uid = S.session.user.id;
  const total = files.length; let done = 0, failed = 0;
  const ov = document.createElement("div"); ov.className = "overlay";
  const show = () => ov.innerHTML = `<div class="card center-card"><h3>Adding ${Math.min(done + 1, total)} of ${total}…</h3>
    <div class="bar"><i style="width:${Math.round((done / total) * 100)}%"></i></div>
    <p class="muted small">${AI_TAGGING_ENABLED ? "Photographing → tagging → saving. Keep the app open." : "Saving photos. You'll tag them after."}</p></div>`;
  show(); document.body.appendChild(ov);

  const work = async (file) => {
    try {
      const blob = await resizeImage(file, 900);
      const id = crypto.randomUUID();
      const path = `${uid}/${id}-${Date.now()}.${blob.type.split("/")[1] || "jpg"}`;
      const [up, tags] = await Promise.all([
        sb.storage.from("closet").upload(path, blob, { contentType: blob.type }),
        AI_TAGGING_ENABLED ? aiTags(blob).catch(() => ({})) : Promise.resolve({}),
      ]);
      if (up.error) throw up.error;
      const d = applyTags(blankItem(), tags);
      const row = {
        id, profile_id: S.profileId, photo_path: path, needs_review: true,
        name: d.name || `New ${CAT_LABEL[d.category]?.replace(/s$/, "").toLowerCase() || "item"}`,
        category: d.category, subcategory: d.subcategory || null, colors: d.colors, pattern: d.pattern,
        formality: d.formality, warmth: d.warmth, seasons: d.seasons, occasions: d.occasions, status: "clean",
      };
      const { data, error } = await sb.from("items").insert(row).select().single();
      if (error) throw error;
      S.urls[path] = URL.createObjectURL(blob);
      S.items.unshift(data);
    } catch (e) { console.error(e); failed++; }
    done++; show();
  };
  // 3 at a time
  const queue = [...files];
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) await work(queue.shift()); }));
  ov.remove();
  S.cat = "review"; render();
  toast(failed ? `Added ${total - failed}, ${failed} failed` : `Added ${total}. Tap each to check, or leave as is.`, 4000);
}
