"use strict";
const { CONFIG, qevalJSON } = window.HearthRPC;
const NAMES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const ROMAN = { major:["I","ii","iii","IV","V","vi","vii°"], minor:["i","ii°","III","iv","v","VI","VII"] };
const SCALES = { major:[0,2,4,5,7,9,11], minor:[0,2,3,5,7,8,10] };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let songs = [], offline = false, audio = null, playing = [];

/* Samples are scores produced by this realm's own code in its test suite,
   shown ONLY on request when the chain cannot be read, and labelled as
   not on-chain. The songbook itself never falls back to them silently. */
const SAMPLES = [
 {id:"S1",title:"Ember Reel (sample)",composer:"—",tonic:0,mode:"major",tempo:132,parentId:0,depth:0,height:0,
  melody:[72,76,79,76,77,76,74,72,74,79,74,71,72,0,76,0,79,81,79,76,77,76,74,72,74,71,74,79,76,72,0,0],
  chords:[0,1,4,0,2,1,4,0],bass:[48,45,47,48,47,50,47,48],tenor:[55,53,55,55,55,57,55,55],
  alto:[64,62,62,64,64,65,62,64],cost:196,naiveCost:366,hash:"96e704799604fe4b3bcae73976068e2e03c87c67bfcdf34b849a1ca7bae8428a"},
 {id:"S2",title:"Rain on the Shingles (sample)",composer:"—",tonic:9,mode:"minor",tempo:84,parentId:0,depth:0,height:0,
  melody:[69,72,76,72,74,72,71,69,65,69,72,69,64,67,64,0,69,72,76,79,77,76,74,72,74,71,74,76,69,0,0,0],
  chords:[0,3,5,2,0,3,6,0],bass:[45,45,45,43,45,45,47,45],tenor:[52,53,53,52,52,53,55,52],
  alto:[60,62,60,60,60,62,62,60],cost:222,naiveCost:324,hash:"3416c2f528e3a77a2ad616e83c864c4d4fb905bd7156330dc2403ee315c4b965"},
];

const progression = (s) => s.chords.map((d) => ROMAN[s.mode][d]).join(" – ");
const keyName = (s) => NAMES[s.tonic] + " " + s.mode;

async function load() {
  $("status").className = "status"; $("status").textContent = "Reading the songbook from the chain…";
  try {
    const { value, rpc } = await qevalJSON("SongsJSON(0,50)");
    songs = value; offline = false; $("samples").hidden = true;
    $("status").className = "status live";
    $("status").textContent = "● live · " + songs.length + " song(s) · " + CONFIG.chainId + " · " + rpc.replace("https://", "");
    renderSongs(songs.length ? "" : "The realm is live and the book is empty. Write the first tune below.");
  } catch (e) {
    songs = []; $("samples").hidden = false;
    $("status").className = "status err";
    $("status").textContent = "○ could not read the realm (not deployed yet, or RPC down)";
    renderSongs("No on-chain data to show, and this page will not invent any. Error: " + e.message);
  }
}

function renderSongs(note) {
  $("songs").innerHTML = note ? `<p class="muted">${esc(note)}</p>` : songs.map((s, i) => `
    <button class="card" data-i="${i}">
      <div class="no">#${esc(s.id)}${s.parentId ? " · fork of #" + esc(s.parentId) : ""}${offline ? " · NOT ON-CHAIN" : ""}</div>
      <div class="t">${esc(s.title)}</div>
      <div class="p">${keyName(s)} · ${s.tempo} bpm<br>${progression(s)}<br>
      cost <b>${s.cost}</b> vs naive ${s.naiveCost}</div>
    </button>`).join("");
  document.querySelectorAll(".card").forEach((c) => c.onclick = () => {
    document.querySelectorAll(".card").forEach((x) => x.classList.remove("sel"));
    c.classList.add("sel"); showSong(songs[+c.dataset.i], $("detail"));
  });
  if (songs.length) document.querySelector(".card").click();
  else $("detail").innerHTML = "";
}

/* Piano roll: melody as embers, accompaniment as sustained bars. */
function roll(s) {
  const bars = s.chords.length, W = 960, lo = 36, hi = 86, H = (hi - lo) * 6 + 30;
  const x = (step) => 10 + step * (W - 20) / (bars * 4), y = (n) => 24 + (hi - n) * 6;
  let g = "";
  for (let b = 0; b <= bars; b++) g += `<line x1="${x(b*4)}" y1="18" x2="${x(b*4)}" y2="${H-4}" stroke="#4a3317"/>`;
  for (let n = 36; n <= 84; n += 12) g += `<line x1="10" y1="${y(n)}" x2="${W-10}" y2="${y(n)}" stroke="#2a1c0c"/>`;
  s.chords.forEach((d, b) => { g += `<text x="${x(b*4)+6}" y="14" fill="#e8a13a" font-size="13" font-family="Georgia">${ROMAN[s.mode][d]}</text>`; });
  [["bass","#8a5a24"],["tenor","#b57a2e"],["alto","#d69a44"]].forEach(([v, col]) =>
    s[v].forEach((n, b) => { g += `<rect x="${x(b*4)+2}" y="${y(n)-3}" width="${x(4)-x(0)-4}" height="7" rx="3" fill="${col}"/>`; }));
  s.melody.forEach((n, i) => { if (n) g += `<rect x="${x(i)+2}" y="${y(n)-4}" width="${x(1)-x(0)-4}" height="9" rx="4" fill="#ffd98a"/>`; });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Piano roll of ${esc(s.title || "preview")}">${g}</svg>`;
}

async function verify(s) {
  const canonical = ["hearth-harmonist/v1", s.tonic, s.mode, s.tempo,
    s.melody.join(","), s.chords.join(","), s.bass.join(","), s.tenor.join(","), s.alto.join(",")].join("|");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("") === s.hash;
}

function lineage(s) {
  const chain = []; let cur = s, guard = 0;
  while (cur && cur.parentId && guard++ < 64) { cur = songs.find((x) => x.id === cur.parentId); if (cur) chain.unshift("#" + cur.id + " " + cur.title); }
  return chain.length ? chain.join(" → ") + " → this" : "original";
}

async function showSong(s, el) {
  const pct = s.naiveCost ? Math.round(100 * (1 - s.cost / s.naiveCost)) : 0;
  el.innerHTML = `<div class="sheet">
    <div class="row"><h3>${s.id !== undefined ? "#" + esc(s.id) + " " : ""}${esc(s.title || "Realm preview")}</h3>
      <div><button class="play">▶ Play the on-chain score</button> <button class="ghost stop">■</button></div></div>
    <div class="meta"><span>${keyName(s)}</span><span>${s.tempo} bpm</span><span>${progression(s)}</span>
      ${s.composer ? `<span>by ${esc(s.composer)}</span>` : ""}${s.height ? `<span>block ${s.height}</span>` : ""}
      ${s.id !== undefined ? `<span>lineage: ${esc(lineage(s))}</span>` : ""}</div>
    ${roll(s)}
    <div class="costs">optimal ${s.cost} &nbsp;(${pct}% under the naive baseline)
      <div class="bar"><i style="width:${s.naiveCost ? 100*s.cost/s.naiveCost : 100}%"></i></div>
      naive, bar by bar ${s.naiveCost}<div class="bar naive"><i style="width:100%"></i></div></div>
    <p class="small hash">SHA-256 ${esc(s.hash)} <span class="v"></span></p></div>`;
  el.querySelector(".play").onclick = () => play(s);
  el.querySelector(".stop").onclick = stop;
  el.querySelector(".v").innerHTML = await verify(s)
    ? '<span class="ok">✓ recomputed in your browser — these are the realm\'s notes</span>'
    : "✗ hash mismatch";
}

/* WebAudio: melody plucked, three voices sustained per bar. Exact notes,
   no ornament the realm did not write. */
function stop() { playing.forEach((n) => { try { n.stop(); } catch (_) {} }); playing = []; }
function play(s) {
  stop();
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === "suspended") audio.resume();
  const beat = 60 / s.tempo, t0 = audio.currentTime + 0.08;
  const master = audio.createGain(); master.gain.value = 0.8;
  const echo = audio.createDelay(); echo.delayTime.value = beat * 0.75;
  const fb = audio.createGain(); fb.gain.value = 0.22;
  const wet = audio.createGain(); wet.gain.value = 0.18;
  master.connect(audio.destination); master.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(audio.destination);
  const note = (midi, at, dur, type, vol) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.02);
    g.gain.exponentialRampToValueAtTime(Math.max(vol * 0.25, 0.001), at + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, at + dur);
    o.connect(g); g.connect(master); o.start(at); o.stop(at + dur + 0.05); playing.push(o);
  };
  s.melody.forEach((n, i) => { if (n) note(n, t0 + i * beat, beat * 1.6, "triangle", 0.30); });
  s.chords.forEach((_, b) => {
    note(s.bass[b], t0 + b * 4 * beat, beat * 4.1, "sine", 0.24);
    note(s.tenor[b], t0 + b * 4 * beat, beat * 4.1, "sine", 0.13);
    note(s.alto[b], t0 + b * 4 * beat, beat * 4.1, "sine", 0.13);
  });
}

/* ---- tune editor ---- */
function form() {
  return { title: $("f-title").value.trim(), tonic: +$("f-tonic").value, mode: $("f-mode").value,
    tempo: +$("f-tempo").value, parent: +$("f-parent").value || 0,
    melody: $("f-melody").value.trim().replace(/\s+/g, "") };
}
function validate(f) {
  if (!/^[A-Za-z0-9 .,'!?-]{1,48}$/.test(f.title)) return "Title: 1–48 letters, digits, spaces and - ' . , ! ?";
  if (f.tempo < 60 || f.tempo > 180) return "Tempo must be 60–180.";
  const ns = f.melody.split(",").filter((x) => x !== "").map(Number);
  if (ns.some((n) => !Number.isInteger(n))) return "Melody must be comma-separated integers.";
  if (ns.length % 4 || ns.length < 8 || ns.length > 32) return `Melody has ${ns.length} steps; need 8–32, in whole bars of 4.`;
  for (const n of ns) {
    if (n === 0) continue;
    if (n < 60 || n > 84) return `Note ${n} is outside MIDI 60–84.`;
    if (!SCALES[f.mode].includes(((n - f.tonic) % 12 + 12) % 12)) return `Note ${n} (${NAMES[n%12]}) is not diatonic to ${NAMES[f.tonic]} ${f.mode}.`;
  }
  if (!ns.some(Boolean)) return "A tune needs at least one note.";
  return "";
}
const sh = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
function refresh() {
  const f = form(), err = validate(f);
  $("f-msg").textContent = err || `${f.melody.split(",").length / 4} bars · valid — the realm will accept this melody.`;
  const fn = f.parent ? "ForkSong" : "CreateSong";
  const args = [...(f.parent ? [f.parent] : []), sh(f.title), f.tonic, sh(f.mode), f.tempo, sh(f.melody)];
  $("cmd").textContent = err ? "" :
`gnokey maketx call \\
  -pkgpath ${sh(CONFIG.realm)} \\
  -func ${fn} \\
${args.map((a) => "  -args " + a + " \\").join("\n")}
  -gas-wanted 300000000 -gas-fee 300000ugnot \\
  -chainid ${CONFIG.chainId} -remote ${CONFIG.rpcs[0]} \\
  YOUR_KEY_NAME
# tip: add -simulate only first and use the gas it suggests`;
  // Diatonic buttons, roughly two octaves of the chosen key.
  const notes = [];
  for (let n = 60; n <= 84; n++) if (SCALES[f.mode].includes(((n - f.tonic) % 12 + 12) % 12)) notes.push(n);
  $("keys").innerHTML = notes.map((n) => `<button data-n="${n}">${NAMES[n%12]}${Math.floor(n/12)-1}</button>`).join("")
    + `<button data-n="0">rest</button>`;
  document.querySelectorAll("#keys button").forEach((b) => b.onclick = () => {
    const cur = $("f-melody").value.trim();
    $("f-melody").value = cur ? cur.replace(/,$/, "") + "," + b.dataset.n : b.dataset.n;
    refresh();
  });
}

$("f-tonic").innerHTML = NAMES.map((n, i) => `<option value="${i}">${n}</option>`).join("");
["f-title","f-tonic","f-mode","f-tempo","f-parent","f-melody"].forEach((id) => $(id).addEventListener("input", refresh));
$("undo").onclick = () => { $("f-melody").value = $("f-melody").value.split(",").slice(0, -1).join(","); refresh(); };
$("clear").onclick = () => { $("f-melody").value = ""; refresh(); };
$("copy").onclick = () => navigator.clipboard && navigator.clipboard.writeText($("cmd").textContent);
$("reload").onclick = load;
$("samples").onclick = () => { songs = SAMPLES; offline = true; renderSongs(""); };
$("preview").onclick = async () => {
  const f = form(), err = validate(f);
  if (err) { $("f-msg").textContent = err; return; }
  $("preview-out").innerHTML = '<p class="muted">Asking the realm to harmonize…</p>';
  try {
    const expr = `PreviewJSON(${f.tonic},${JSON.stringify(f.mode)},${f.tempo},${JSON.stringify(f.melody)})`;
    const { value } = await qevalJSON(expr);
    await showSong({ ...value, title: f.title + " (realm preview, not stored)" }, $("preview-out"));
    play(value);
  } catch (e) {
    $("preview-out").innerHTML = `<p class="muted">Preview needs the deployed realm and it could not be read: ${esc(e.message)}</p>`;
  }
};
$("realm-link").href = CONFIG.web; $("realm-link").textContent = CONFIG.realm;
$("chain").textContent = CONFIG.chainId;
refresh(); load();
