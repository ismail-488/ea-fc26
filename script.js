/* ====== Storage helpers ====== */
const storage = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); },
  clear(key) { localStorage.removeItem(key); }
};
const byId = (id) => document.getElementById(id);
const fmtTime = () => new Date().toLocaleString();

/* ====== Clubs only ====== */
const teamList = [
  "Real Madrid","FC Barcelona","Atlético de Madrid","Real Sociedad","Sevilla FC","Villarreal CF","Athletic Club",
  "Manchester City","Arsenal","Liverpool","Manchester United","Chelsea","Tottenham Hotspur","Newcastle United","Aston Villa","West Ham United","Brighton & Hove Albion",
  "Bayern Munich","Borussia Dortmund","RB Leipzig","Bayer Leverkusen","VfB Stuttgart",
  "Inter","AC Milan","Juventus","Napoli","AS Roma","Lazio",
  "Paris Saint-Germain","Olympique de Marseille","AS Monaco","Lyon","RC Lens","Lille",
  "Ajax","PSV Eindhoven","Feyenoord","Benfica","FC Porto","Sporting CP",
  "Galatasaray","Fenerbahçe","Beşiktaş",
  "Flamengo","River Plate","Boca Juniors","Corinthians","Inter Miami","LAFC",
  "Al Hilal","Al Nassr","Al Ittihad","Al Ahli"
];

/* ====== Small utils for avatars (monograms) ====== */
function initialsFromTeam(team){
  // take first letter of first two words: "Real Madrid" -> "RM"
  const parts = team.split(/\s+/).filter(Boolean);
  const chars = (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "");
  return chars.toUpperCase();
}
function hueFromString(str){
  // simple deterministic hash -> 0..360
  let h = 0;
  for (let i=0;i<str.length;i++){ h = (h * 31 + str.charCodeAt(i)) % 360; }
  return h;
}
function gradientForTeam(team){
  const h = hueFromString(team);
  // nice duo gradient around the hue
  const h2 = (h + 30) % 360;
  return `radial-gradient(circle at 30% 25%, hsl(${h} 90% 60% / .95), hsl(${h2} 80% 55% / .85))`;
}

/* ====== Draw ====== */
function shuffle(arr){
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function drawTeams(){
  const input = byId("players-input");
  const outList = byId("draw-output"); // <ul class="result-list">
  if (!input || !outList) return;

  const players = input.value.split("\n").map(s => s.trim()).filter(Boolean);
  if (players.length === 0){
    outList.innerHTML = `<li class="panel-subtle">Please enter participant names first.</li>`;
    return;
  }
  if (players.length > teamList.length){
    alert("Too many participants for the available clubs. Add more clubs or reduce the list.");
    return;
  }

  const shuffled = shuffle(teamList).slice(0, players.length);
  const assignments = players.map((p, idx) => ({ player: p, team: shuffled[idx] }));

  // render pro list with monogram logo + name + team badge
  outList.innerHTML = assignments.map(({player, team}, i) => {
    const initials = initialsFromTeam(team);
    const bg = gradientForTeam(team);
    return `
      <li class="result-item">
        <div class="logo" style="background:${bg}">${initials}</div>
        <div class="item-main">
          <span class="item-name">${i+1}. ${player}</span>
          <span class="item-team">• ${team}</span>
        </div>
        <span class="badge">Assigned</span>
      </li>`;
  }).join("");

  // save history
  const draws = storage.get("ea_draws", []);
  draws.unshift({ at: fmtTime(), assignments });
  storage.set("ea_draws", draws);
}

function clearAssignments(){
  storage.clear("ea_draws");
  const outList = byId("draw-output");
  if (outList) outList.innerHTML = `<li class="panel-subtle">Saved draws were cleared.</li>`;
}

/* ====== Results ====== */
function saveResult(){
  const p1 = byId("p1-name")?.value.trim() ?? "";
  const p2 = byId("p2-name")?.value.trim() ?? "";
  const s1 = parseInt(byId("p1-score")?.value ?? "0", 10);
  const s2 = parseInt(byId("p2-score")?.value ?? "0", 10);

  if (!p1 || !p2){ alert("Please provide both player names."); return; }
  if (isNaN(s1) || isNaN(s2) || s1 < 0 || s2 < 0){ alert("Scores must be integers ≥ 0."); return; }

  let winner = null;
  if (s1 > s2) winner = p1;
  else if (s2 > s1) winner = p2;

  const match = { at: fmtTime(), p1, p2, s1, s2, winner };
  const matches = storage.get("ea_matches", []);
  matches.unshift(match);
  storage.set("ea_matches", matches);

  renderRecentMatches();

  byId("p1-name").value = "";
  byId("p2-name").value = "";
  byId("p1-score").value = 0;
  byId("p2-score").value = 0;
}

function renderRecentMatches(){
  const container = byId("recent-matches");
  if (!container) return;

  const matches = storage.get("ea_matches", []);
  if (matches.length === 0){
    container.innerHTML = '<p class="note">No results yet.</p>';
    return;
  }

  container.innerHTML = matches.slice(0, 20).map(m => {
    const line = `${m.p1} ${m.s1} - ${m.s2} ${m.p2}`;
    const w = m.winner ? `<span class="badge">Winner: ${m.winner}</span>` :
                         `<span class="badge" style="background:#7aa6b1;color:#081018;">Draw</span>`;
    return `<div class="row"><span>${line}</span><span>${w}</span></div>`;
  }).join("");
}

function clearAllResults(){
  if (confirm("Permanently delete all saved results?")){
    storage.clear("ea_matches");
    renderRecentMatches();
  }
}

/* ====== Stats ====== */
function displayStats(){
  const box = byId("stats-display");
  if (!box) return;

  const matches = storage.get("ea_matches", []);
  if (matches.length === 0){
    box.innerHTML = '<p class="note">No match data to compute stats.</p>';
    return;
  }

  const wins = new Map();
  matches.forEach(m => { if (m.winner) wins.set(m.winner, (wins.get(m.winner) ?? 0) + 1); });

  if (wins.size === 0){
    box.innerHTML = '<p class="note">All recorded matches are draws — no wins to display.</p>';
    return;
  }

  const sorted = [...wins.entries()].sort((a,b)=> b[1]-a[1]);
  box.innerHTML = sorted.map(([player, count], idx) =>
    `<div class="row"><span>${idx+1}. ${player}</span><span class="badge">${count} win${count>1?'s':''}</span></div>`
  ).join("");
}

/* ====== Init (guard vs Node) ====== */
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    if (byId("draw-btn")){
      byId("draw-btn").addEventListener("click", drawTeams);
      byId("clear-assignments").addEventListener("click", clearAssignments);

      // render last draw if exists
      const last = storage.get("ea_draws", [])[0];
      if (last?.assignments){
        const outList = byId("draw-output");
        if (outList){
          outList.innerHTML = last.assignments.map(({player, team}, i) => {
            const initials = initialsFromTeam(team);
            const bg = gradientForTeam(team);
            return `
              <li class="result-item">
                <div class="logo" style="background:${bg}">${initials}</div>
                <div class="item-main">
                  <span class="item-name">${i+1}. ${player}</span>
                  <span class="item-team">• ${team}</span>
                </div>
                <span class="badge">Assigned</span>
              </li>`;
          }).join("");
        }
      }
    }

    if (byId("save-result")){
      byId("save-result").addEventListener("click", saveResult);
      byId("clear-results").addEventListener("click", clearAllResults);
      renderRecentMatches();
    }

    if (byId("stats-display")){
      displayStats();
      const refresh = byId("refresh-stats");
      if (refresh) refresh.addEventListener("click", displayStats);
    }
  });
}
