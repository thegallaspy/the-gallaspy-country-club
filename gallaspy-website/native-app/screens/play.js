(() => {
  "use strict";

  const STORAGE_KEY = "gallaspy-golf-rounds-v1";
  const DRAFT_KEY = "gallaspy-golf-draft-v1";
  const $ = id => document.getElementById(id);
  const golfStorage = window.gallaspyGolfStorage;

  if (!golfStorage) {
    throw new Error("Personal golf storage unavailable.");
  }

  function requireGolfer() {
    if (golfStorage.available()) return true;

    message.textContent =
      "Sign in to access your personal scorecards.";

    return false;
  }

  const start = $("playStartScorecard");
  const form = $("playScorecard");
  const holes = $("playHoleInputs");
  const course = $("playCourseName");
  const date = $("playRoundDate");
  const save = $("playSaveRound");
  const discard = $("playDiscardDraft");
  const message = $("playScoreMessage");
  const history = $("playRoundHistory");
  const roundLength = $("playRoundLength");
  let holeCount = 18;
  let selectedHole = 0;
  let selectedNine = 0;
  let draftId = null;
  let briefing = null;
  let holeStats = Array.from({length:18},()=>({}));
  function cleanHoleStats(input, count) {
    return Array.from({length:count},(_,i)=>{
      const x=input?.[i]||{}, y={};
      if(Number.isInteger(x.putts)&&x.putts>=0&&x.putts<=20)y.putts=x.putts;
      if(["left","hit","right"].includes(x.fairway))y.fairway=x.fairway;
      if(typeof x.gir==="boolean")y.gir=x.gir;
      if(Number.isInteger(x.penalties)&&x.penalties>=0&&x.penalties<=20)y.penalties=x.penalties;
      return y;
    });
  }
  // V3.11: active-round persistence
  let courseSnapshot = null, snapshotVisible = false;
  function tokenOwner(token) {
    try { const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
      const sub=JSON.parse(atob(part)).sub; return typeof sub==='string'&&sub ? sub : null;
    } catch { return null; }
  }
  function renderCourseSnapshot() {
    const label=$("scoreboardHoleLabel");
    let line=$("ggV311TeeData");
    if (!line) { line=document.createElement('p'); line.id='ggV311TeeData'; label.after(line); }
    const row=courseSnapshot?.holes?.[selectedHole];
    line.hidden=!row || !snapshotVisible;
    line.textContent=line.hidden?'':`${courseSnapshot.teeName} · ${row.yards} yd${row.hcp===null?'':` · Stroke index ${row.hcp}`} · ${courseSnapshot.provisional?'Provisional':'Published'} tee data`;
  }
  async function refreshSnapshotOwner() {
    snapshotVisible=false; renderCourseSnapshot();
    const snap=courseSnapshot;
    try { const owner=tokenOwner(await window.gallaspyAuth?.getCheckoutAccessToken?.());
      if(snap===courseSnapshot && snap) snapshotVisible=!!owner&&owner===snap.owner;
    } catch {}
    renderCourseSnapshot();
  }
  function invalidateSnapshot() { courseSnapshot=null; snapshotVisible=false; }

  const newRoundId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  if (!start || !form || !holes || !course || !date || !save || !history) return;

  const pars = Array(18).fill(4);
  const strokes = Array(18).fill(null);

  function readJSON(key, fallback) {
    try {
      const value = JSON.parse(golfStorage.getItem(key));
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  function validScores(values, length = 18) {
    return Array.isArray(values) &&
      values.length === length &&
      values.every(n => Number.isInteger(n) && n >= 1 && n <= 20);
  }

  function validPars(values, length = 18) {
    return Array.isArray(values) &&
      values.length === length &&
      values.every(n => Number.isInteger(n) && n >= 3 && n <= 6);
  }

  // V3.06: never overwrite unreadable or filtered-out history.
  function rawRounds() {
    const raw = JSON.parse(golfStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(raw)) throw new Error("Invalid round history.");
    return raw;
  }

  function getRounds() {
    const value = readJSON(STORAGE_KEY, []);
    return Array.isArray(value)
      ? value.filter(r =>
          r && typeof r.course === "string" &&
          [9, 18].includes(r.holeCount ?? 18) &&
          validScores(r.scores, r.holeCount ?? 18) &&
          (!r.pars || validPars(r.pars, r.holeCount ?? 18))
        ).map(r => ({ ...r, total: r.scores.reduce((a, b) => a + b, 0) }))
      : [];
  }

  function formatRelative(n) {
    if (n === null) return "—";
    return n > 0 ? `+${n}` : String(n);
  }

  function saveDraft() {
    if (!requireGolfer()) return;
    try {
      draftId ||= newRoundId();
      golfStorage.setItem(DRAFT_KEY, JSON.stringify({
        id: draftId,
        course: course.value,
        date: date.value,
        holeCount,
        pars: pars.slice(0, holeCount),
        strokes: strokes.slice(0, holeCount),
        selectedHole, courseSnapshot, briefing, holeStats:cleanHoleStats(holeStats,holeCount)
      }));
      window.dispatchEvent(new Event("gallaspy:draft-changed"));
      return true;
    } catch {
      message.textContent = "Unable to save draft on this device.";
      return false;
    }
  }

  function clearDraft() {
    try {
      golfStorage.removeItem(DRAFT_KEY);
      draftId = null;
      window.dispatchEvent(new Event("gallaspy:draft-changed"));
    } catch {}
  }

  function refreshTotals() {
    function segment(from, to, prefix) {
      const p = pars.slice(from, to);
      const s = strokes.slice(from, to);
      const entered = s.filter(Number.isInteger);
      const parSum = p.reduce((a, b) => a + b, 0);
      const strokeSum = entered.reduce((a, b) => a + b, 0);
      const complete = entered.length === to - from;
      const enteredPar = s.reduce(
        (sum, value, index) => sum + (Number.isInteger(value) ? p[index] : 0),
        0
      );

      $(prefix + "Par").textContent = parSum;
      $(prefix + "Total").textContent = entered.length ? strokeSum : "—";
      $(prefix + "Relative").textContent =
        entered.length ? formatRelative(strokeSum - enteredPar) : "—";

      return { parSum, strokeSum, complete, entered: entered.length };
    }

    const front = segment(0, 9, "playFront");
    const back = holeCount === 18
      ? segment(9, 18, "playBack")
      : { parSum: 0, strokeSum: 0, complete: true, entered: 0 };


    const count = front.entered + back.entered;
    const totalStrokes = front.strokeSum + back.strokeSum;
    const totalPar = front.parSum + back.parSum;

    $("playTotalPar").textContent = totalPar;
    $("playStrokeTotal").textContent = count ? totalStrokes : "—";

    const enteredPar = strokes.slice(0, holeCount).reduce(
      (sum, value, i) => sum + (Number.isInteger(value) ? pars[i] : 0),
      0
    );
    $("playTotalRelative").textContent =
      count ? formatRelative(totalStrokes - enteredPar) : "—";

    save.disabled =
      !golfStorage.available() ||
      !(front.complete && back.complete);
  }

  function renderHoles() {
    holes.replaceChildren();

    const from = selectedNine * 9;
    const to = Math.min(from + 9, holeCount);

    for (const type of ["HOLE", "PAR", "SCORE"]) {
      const row = document.createElement("tr");
      row.className = "gallaspy-row-" + type.toLowerCase();

      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = type;
      row.append(heading);

      for (let i = from; i < to; i++) {
        const cell = document.createElement("td");

        if (type === "PAR") {
          const input = document.createElement("input");
          input.type = "number";
          input.min = "3";
          input.max = "6";
          input.inputMode = "numeric";
          input.value = String(pars[i]);
          input.setAttribute("aria-label", `Hole ${i + 1} par`);

          input.addEventListener("change", () => {
            const n = Number(input.value);
            if (Number.isInteger(n) && n >= 3 && n <= 6) {
              if (pars[i] !== n) invalidateSnapshot();
              pars[i] = n;
              saveDraft();
              renderHoles();
            } else {
              input.value = String(pars[i]);
            }
          });

          cell.append(input);
        } else {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "gallaspy-hole-button";
          button.textContent = type === "HOLE"
            ? String(i + 1)
            : String(strokes[i] ?? "—");

          if (i === selectedHole) {
            button.classList.add("is-selected");
          }

          button.addEventListener("click", () => {
            selectHole(i);
          });

          cell.append(button);
        }

        row.append(cell);
      }

      holes.append(row);
    }

    refreshTotals();
    updateScoreboard();
  }

  function updateRelative() {
    // Relative-to-par is displayed in the live scoreboard.
  }

  function selectHole(index) {
    if (!requireGolfer()) return;
    if (index < 0 || index >= holeCount) return;

    const previousHole = selectedHole, previousNine = selectedNine;
    selectedHole = index;
    selectedNine = Math.floor(index / 9);
    if (!saveDraft()) {
      selectedHole = previousHole;
      selectedNine = previousNine;
      return;
    }
    const receipt = $("ggStrokeReceipt");
    if (receipt) receipt.textContent = "";
    renderHoles();
    updateScoreboard();
    const active = $("ggHoleJumper")?.children[selectedHole];
    const rail = $("ggHoleJumper");
    if (active && rail) {
      const a = active.getBoundingClientRect(), b = rail.getBoundingClientRect();
      if (a.left < b.left) rail.scrollLeft += a.left - b.left - 6;
      else if (a.right > b.right) rail.scrollLeft += a.right - b.right + 6;
    }
  }

  function updateScoreboard() {
    let jumper = $("ggHoleJumper");
    if(!jumper){
      jumper=document.createElement("nav");
      jumper.id="ggHoleJumper";
      jumper.setAttribute("aria-label","Choose hole");
      $("scoreboardHoleLabel").closest(".gallaspy-hole-editor")?.prepend(jumper);
    }
    if(jumper && jumper.isConnected){
      if(jumper.children.length!==holeCount){
        jumper.replaceChildren();
        for(let i=0;i<holeCount;i++){
          const b=document.createElement("button");b.type="button";b.textContent=String(i+1);
          b.addEventListener("click",()=>selectHole(i));jumper.append(b);
        }
      }
      for(let i=0;i<holeCount;i++){
        const b=jumper.children[i],v=strokes[i],state=v===null?"unscored":v<pars[i]?"under":v===pars[i]?"par":"over";
        b.dataset.result=state;b.setAttribute("aria-current",i===selectedHole?"step":"false");
        b.setAttribute("aria-label","Hole "+(i+1)+(v===null?", unscored":", "+v+" strokes, "+state+" par"));
      }
    }
    const entered = strokes.slice(0, holeCount)
      .map((score, i) => ({ score, par: pars[i] }))
      .filter(item => Number.isInteger(item.score));

    const total = entered.reduce((sum, item) => sum + item.score, 0);
    const relative = entered.reduce(
      (sum, item) => sum + item.score - item.par, 0
    );

    $("scoreboardHoleProgress").textContent =
      `HOLE ${selectedHole + 1} OF ${holeCount}`;

    $("scoreboardStrokes").textContent =
      entered.length ? String(total) : "—";

    $("scoreboardToPar").textContent =
      entered.length ? formatRelative(relative) : "—";

    $("scoreboardCompleted").textContent =
      `${entered.length} / ${holeCount}`;

    $("scoreboardHoleLabel").textContent =
      `HOLE ${selectedHole + 1}`;

    $("scoreboardSelectedPar").textContent =
      String(pars[selectedHole]);

    $("scoreboardSelectedScore").textContent =
      strokes[selectedHole] ?? "—";

    const score = strokes[selectedHole];
    const result = $("scoreboardHoleResult");

    if (score === null) {
      result.textContent = "ENTER YOUR STROKES";
    } else {
      const diff = score - pars[selectedHole];
      result.textContent =
        diff <= -4 ? "CONDOR" :
        diff === -3 ? "ALBATROSS" :
        diff === -2 ? "EAGLE" :
        diff === -1 ? "BIRDIE" :
        diff === 0 ? "PAR" :
        diff === 1 ? "BOGEY" :
        diff === 2 ? "DOUBLE BOGEY" :
        diff === 3 ? "TRIPLE BOGEY" :
        `${formatRelative(diff)} TO PAR`;
    }

    $("scoreboardFrontNine").classList.toggle(
      "is-active", selectedNine === 0
    );

    $("scoreboardBackNine").classList.toggle(
      "is-active", selectedNine === 1
    );

    $("scoreboardBackNine").hidden = holeCount === 9;
    $("scoreboardPrevious").disabled = selectedHole === 0;
    $("scoreboardNext").disabled = selectedHole === holeCount - 1;
    renderCourseSnapshot();
  }

  const receipt=document.createElement("p");
  receipt.id="ggStrokeReceipt";receipt.setAttribute("role","status");
  $("scoreboardHoleResult")?.after(receipt);
  window.addEventListener("gallaspy:personal-storage-changed",()=>{receipt.textContent="";});
  function adjustScore(change) {
    if (!requireGolfer()) return;
    const current = strokes[selectedHole];

    const next = current === null
      ? Math.max(1, pars[selectedHole] + change)
      : current + change <= 0
        ? null
        : Math.min(20, current + change);

    strokes[selectedHole] = next;
    const persisted = saveDraft();
    if (!persisted) {
      strokes[selectedHole] = current;
      const receipt = $("ggStrokeReceipt");
      if (receipt) receipt.textContent = "";
      renderHoles();
      updateScoreboard();
      return;
    }
    renderHoles();
    updateScoreboard();
    const receipt = $("ggStrokeReceipt");
    if (receipt) receipt.textContent = "Hole " + (selectedHole+1) + (next===null ? " cleared" : " · " + next + " strokes") + " · Saved on this iPhone";
    try { Promise.resolve(window.Capacitor?.Plugins?.Haptics?.impact({style:"LIGHT"})).catch(()=>{}); } catch {}
    if(next!==null && next<pars[selectedHole] && !window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      $("scoreboardHoleResult")?.animate?.([{transform:"scale(1)"},{transform:"scale(1.06)"},{transform:"scale(1)"}],{duration:220});
    }
  }

  $("scoreboardSelectedScore").addEventListener("click", () => {
    if (strokes[selectedHole] === null) adjustScore(0);
  });

  $("scoreboardMinus").addEventListener(
    "click", () => adjustScore(-1)
  );

  $("scoreboardPlus").addEventListener(
    "click", () => adjustScore(1)
  );

  $("scoreboardPrevious").addEventListener(
    "click", () => selectHole(selectedHole - 1)
  );

  $("scoreboardNext").addEventListener(
    "click", () => selectHole(selectedHole + 1)
  );

  $("scoreboardFrontNine").addEventListener(
    "click", () => selectHole(0)
  );

  $("scoreboardBackNine").addEventListener("click", () => {
    if (holeCount === 18) selectHole(9);
  });

  function updateStats() {
    const rounds = getRounds();
    // Compare like-for-like rounds: best and average use 18 holes only.
    const scores = rounds
      .filter(r => (r.holeCount ?? 18) === 18)
      .map(r => r.total)
      .filter(Number.isFinite);
    $("playRoundsCount").textContent = rounds.length;
    $("playBestScore").textContent =
      scores.length ? Math.min(...scores) : "—";
    $("playAverageScore").textContent =
      scores.length
        ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
        : "—";
  }

  // GALLASPY V2.31 ROUND HISTORY REFRESH
  window.addEventListener("gallaspy:rounds-changed", () => {
    updateStats();
    renderHistory();
  });

  function renderHistory() {
    history.replaceChildren();
    const rounds = getRounds().slice().reverse();

    if (!rounds.length) {
      const empty = document.createElement("p");
      empty.textContent = "No completed rounds yet.";
      history.append(empty);
      return;
    }

    rounds.forEach(round => {
      const item = document.createElement("article");
      item.className = "play-history-item";

      const details = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = round.course;
      const dateText = document.createElement("span");
      dateText.textContent = round.date || "Date not recorded";
      const lengthText = document.createElement("span");
      lengthText.textContent = `${round.holeCount ?? 18} HOLES`;
      details.append(name, dateText, lengthText);

      const result = document.createElement("div");
      result.className = "play-history-result";
      const score = document.createElement("strong");
      score.textContent = String(round.total);
      const par = document.createElement("span");
      const parTotal = (round.pars || Array(round.holeCount ?? 18).fill(4))
        .reduce((a, b) => a + b, 0);
      par.textContent = formatRelative(round.total - parTotal);
      result.append(score, par);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "play-delete";
      remove.textContent = "DELETE";
      remove.setAttribute("aria-label", `Delete round at ${round.course}`);
      remove.addEventListener("click", () => {
        if (!confirm(`Delete your personal scorecard at ${round.course} from this device? This updates your local statistics and cannot be undone. Official club records and synchronized copies are not deleted.`)) return;
        try {
          const stored = rawRounds();
          const matches = stored.filter(r => r?.id === round.id);
          if (!round.id || matches.length !== 1 || matches[0].course !== round.course ||
              matches[0].date !== round.date || JSON.stringify(matches[0].scores) !== JSON.stringify(round.scores)) {
            throw new Error("Round changed or could not be uniquely identified.");
          }
          golfStorage.setItem(STORAGE_KEY, JSON.stringify(stored.filter(r => r?.id !== round.id)));
          window.dispatchEvent(new Event("gallaspy:rounds-changed"));
          updateStats();
          renderHistory();
        } catch {
          message.textContent = "Unable to delete round.";
        }
      });

      const viewer = document.createElement("details");
      viewer.className = "gallaspy-history-scorecard";

      const toggle = document.createElement("summary");
      toggle.textContent = "VIEW SCORECARD →";

      const content = document.createElement("div");
      content.className = "gallaspy-history-scorecard-content";

      const length = round.holeCount ?? 18;
      const roundPars = round.pars || Array(length).fill(4);
      const roundScores = round.scores;

      function addNine(label, from, to) {
        const section = document.createElement("section");
        section.className = "gallaspy-history-nine";

        const heading = document.createElement("h4");
        heading.textContent = label;
        section.append(heading);

        const scroll = document.createElement("div");
        scroll.className = "gallaspy-history-scroll";

        const table = document.createElement("table");
        table.className = "gallaspy-history-table";

        const tbody = document.createElement("tbody");

        for (const [title, values] of [
          ["HOLE", Array.from({length: to - from}, (_, i) => from + i + 1)],
          ["PAR", roundPars.slice(from, to)],
          ["SCORE", roundScores.slice(from, to)]
        ]) {
          const row = document.createElement("tr");
          const th = document.createElement("th");
          th.textContent = title;
          row.append(th);

          values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = String(value);
            row.append(cell);
          });

          tbody.append(row);
        }

        table.append(tbody);
        scroll.append(table);
        section.append(scroll);

        const parTotal = roundPars.slice(from, to)
          .reduce((a, b) => a + b, 0);

        const scoreTotal = roundScores.slice(from, to)
          .reduce((a, b) => a + b, 0);

        const subtotal = document.createElement("p");
        subtotal.className = "gallaspy-history-subtotal";
        subtotal.textContent =
          `${label}: ${scoreTotal} STROKES · ${formatRelative(scoreTotal - parTotal)}`;

        section.append(subtotal);
        content.append(section);
      }

      addNine("FRONT 9", 0, 9);

      if (length === 18) {
        addNine("BACK 9", 9, 18);
      }

      const total = document.createElement("div");
      total.className = "gallaspy-history-final";
      total.textContent =
        `ROUND TOTAL: ${round.total} · ${formatRelative(round.total - parTotal)}`;

      content.append(total);
      viewer.append(toggle, content);

      item.append(details, result, viewer, remove);
      history.append(item);
    });
  }

  function resetForm() {
    invalidateSnapshot();
    briefing=null;
    holeStats=Array.from({length:18},()=>({}));
    course.value = "";
    date.value = new Date().toLocaleDateString("en-CA");
    holeCount = 18;
    selectedHole = 0;
    selectedNine = 0;
    roundLength.value = "18";
    pars.fill(4);
    strokes.fill(null);
    message.textContent = "";
    renderHoles();
  }

  function restoreAccountDraft() {
    draftId = null;
    resetForm();

    const draft = readJSON(DRAFT_KEY, null);
    if (draft && typeof draft === "object") {
      draftId = typeof draft.id === "string" && draft.id ? draft.id : newRoundId();
      holeCount = draft.holeCount === 9 ? 9 : 18;
      roundLength.value = String(holeCount);
      course.value = typeof draft.course === "string" ? draft.course : "";
      date.value = typeof draft.date === "string" ? draft.date : "";
      if (validPars(draft.pars, holeCount)) {
        draft.pars.forEach((n, i) => { pars[i] = n; });
      }
      if (Array.isArray(draft.strokes) &&
          draft.strokes.length === holeCount) {
        draft.strokes.forEach((n, i) => {
          strokes[i] = Number.isInteger(n) && n >= 1 && n <= 20 ? n : null;
        });
      }
      selectedHole=Number.isInteger(draft.selectedHole)&&draft.selectedHole>=0&&draft.selectedHole<holeCount?draft.selectedHole:0;
      selectedNine=Math.floor(selectedHole/9);
      briefing=draft.briefing||null;
      holeStats=cleanHoleStats(draft.holeStats,18);
      const snap=draft.courseSnapshot;
      if(snap && typeof snap.owner==='string' && typeof snap.teeName==='string' && snap.courseName===course.value && Array.isArray(snap.holes) && snap.holes.length===holeCount && snap.holes.every((h,j)=>h&&h.number===j+1&&h.par===pars[j]&&Number.isInteger(h.yards)&&h.yards>0)) courseSnapshot=snap;
    } else {
      date.value = new Date().toLocaleDateString("en-CA");
    }

    renderHoles();
    updateStats();
    renderHistory();
  }

  restoreAccountDraft();

  roundLength.addEventListener("change", () => {
    const next = Number(roundLength.value);
    if (![9, 18].includes(next)) return;

    if (next===holeCount) return;
    if (strokes.some(Number.isInteger)) { roundLength.value=String(holeCount); message.textContent="Round length cannot change after scoring begins."; return; }
    invalidateSnapshot();
    holeCount = next;
    selectedHole = 0;
    selectedNine = 0;
    renderHoles();
    saveDraft();
  });

  course.addEventListener("input", () => {
    if(courseSnapshot && course.value!==courseSnapshot.courseName) {
      if(strokes.some(Number.isInteger)) { course.value=courseSnapshot.courseName; message.textContent="Course cannot change after scoring begins."; return; }
      invalidateSnapshot(); renderCourseSnapshot();
    }
    saveDraft();
  });
  date.addEventListener("change", saveDraft);

  const continueButton = $("playContinueScorecard");
  const launch = $("playScorecardLaunch");

  function hasDraft() {
    const saved = readJSON(DRAFT_KEY, null);
    return saved !== null &&
      typeof saved === "object" &&
      !Array.isArray(saved);
  }

  function updateLaunch() {
    start.textContent = hasDraft() ? "Start a new round" : "Start round →";
    if (continueButton) {
      continueButton.hidden = !hasDraft();
      continueButton.textContent = "Resume round →";
      if(hasDraft()) start.before(continueButton);
    }
  }

  function openScorecard() {
    if (!requireGolfer()) return;
    form.hidden = false;
    void refreshSnapshotOwner();
    // Respect the saved global sunlight preference when resuming a round.
    if (launch) launch.hidden = true;

    const content = document.getElementById("nativeContent");
    if (content) {
      requestAnimationFrame(() => {
        const top = form.getBoundingClientRect().top
          - content.getBoundingClientRect().top
          + content.scrollTop - 16;

        content.scrollTo({
          top: Math.max(0, top),
          behavior: "smooth"
        });
      });
    }
  }

  start.addEventListener("click", () => {
    if (!requireGolfer()) return;
    if(window.gallaspyFirstTee?.open){window.gallaspyFirstTee.open();return;}
    message.textContent="First Tee Briefing is unavailable. Reload the app.";
  });
  window.gallaspyLaunchBriefing=async function(config){
    if(!requireGolfer())return false;
    const owner=tokenOwner(await window.gallaspyAuth?.getCheckoutAccessToken?.());
    if(!owner||owner!==config.owner||!golfStorage.available())return false;
    const name=String(config.courseName||"").trim(),count=config.holeCount;
    if(!name||name.length>100||![9,18].includes(count))return false;
    const rows=config.snapshot?.holes;
    if(rows&&(!validPars(rows.map(h=>h.par),count)||rows.length!==count||!rows.every((h,i)=>h.number===i+1&&Number.isInteger(h.yards)&&h.yards>0)))return false;
    if(hasDraft()&&!confirm("Replace your unfinished scorecard with this new round?"))return false;
    const record={id:newRoundId(),course:name,date:new Date().toLocaleDateString("en-CA"),holeCount:count,pars:rows?rows.map(h=>h.par):Array(count).fill(4),strokes:Array(count).fill(null),selectedHole:0,courseSnapshot:config.snapshot||null,briefing:config.briefing||null,holeStats:cleanHoleStats(null,count)};
    try{golfStorage.setItem(DRAFT_KEY,JSON.stringify(record));}catch{return false;}
    restoreAccountDraft();updateScoreboard();openScorecard();updateLaunch();
    window.dispatchEvent(new Event("gallaspy:draft-changed"));return true;
  };

  if (continueButton) {
    continueButton.addEventListener("click", () => {
      if (!hasDraft()) {
        updateLaunch();
        return;
      }
      if (!requireGolfer()) return;
      restoreAccountDraft();
      openScorecard();
    });
  }

  discard.addEventListener("click", () => {
    if (!requireGolfer()) return;
    if (!confirm("Discard the unfinished scorecard?")) return;
    clearDraft();
    resetForm();
    form.hidden = true;
    if (launch) launch.hidden = false;
    updateLaunch();
  });

  save.addEventListener("click", () => {
    if (!requireGolfer()) return;
    const name = course.value.trim();
    if (!name) {
      message.textContent = "Enter the golf course name.";
      return;
    }
    if (!date.value) {
      message.textContent = "Choose the round date.";
      return;
    }
    if (!validScores(strokes.slice(0, holeCount), holeCount) ||
        !validPars(pars.slice(0, holeCount), holeCount)) {
      message.textContent =
        `Complete all ${holeCount} holes with valid scores.`;
      return;
    }

    const total = strokes.slice(0, holeCount)
      .reduce((a, b) => a + b, 0);

    draftId ||= newRoundId();
    const record = {
      id: draftId,
      course: name,
      date: date.value,
      pars: pars.slice(0, holeCount),
      scores: strokes.slice(0, holeCount),
      holeCount,
      total,
      holeStats:cleanHoleStats(holeStats,holeCount),
      ...(briefing?{briefing}: {})
    };

    try {
      const rounds = rawRounds();
      const previous = rounds.filter(r => r?.id === record.id);
      if (previous.length) {
        if (previous.length !== 1 || JSON.stringify(previous[0]) !== JSON.stringify(record)) {
          throw new Error("Round ID conflict. Your draft has been retained.");
        }
      } else {
        // Persist the ID before committing history, allowing a safe retry after interruption.
        golfStorage.setItem(DRAFT_KEY, JSON.stringify({ id: draftId, course: name, date: date.value,
          holeCount, pars: record.pars, strokes: record.scores, selectedHole, courseSnapshot, briefing, holeStats:record.holeStats }));
        golfStorage.setItem(STORAGE_KEY, JSON.stringify([...rounds, record]));
      }
      // V3.20 completion event is dispatched after the draft is cleared.
    } catch {
      message.textContent = "Unable to save. Check device storage.";
      return;
    }

    clearDraft();
    resetForm();
    updateStats();
    renderHistory();
    form.hidden = true;
    if (launch) launch.hidden = false;
    updateLaunch();
    window.dispatchEvent(new CustomEvent("gallaspy:rounds-changed", {detail:{completedRoundId:record.id}}));
    start.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  // V3.10: authenticated course selection, independent of the legacy cloud scorecard bridge.
  (() => {
    const api = "https://thegallaspy.com/api/v1/courses";
    const el = (tag, text) => { const n = document.createElement(tag); if (text) n.textContent = text; return n; };
    const panel = el("section");
    panel.className = "gg-v310-course-selector";
    const title = el("h4", "COURSE INTELLIGENCE");
    const search = el("input"); search.type = "search"; search.placeholder = "Search golf courses"; search.maxLength = 100; search.setAttribute("aria-label", "Search golf courses");
    const find = el("button", "Find course"); find.type = "button";
    const status = el("p", "Select a course to load its published scorecard, or enter details manually."); status.setAttribute("role", "status");
    const results = el("div");
    const layoutSelect = el("select"); layoutSelect.setAttribute("aria-label", "Course layout"); layoutSelect.hidden = true;
    const teeSelect = el("select"); teeSelect.setAttribute("aria-label", "Tee set"); teeSelect.hidden = true;
    const length = el("select"); length.setAttribute("aria-label", "Number of holes"); length.hidden = true;
    const preview = el("p");
    const apply = el("button", "Use this scorecard →"); apply.type = "button"; apply.hidden = true;
    panel.append(title, search, find, status, results, layoutSelect, teeSelect, length, preview, apply);
    form.querySelector(".gallaspy-round-details")?.before(panel);
    let version = 0, selected = null, payload = null;
    const option = (select, value, label) => { const n = el("option", label); n.value = value; select.append(n); };
    const resetSelections = () => { layoutSelect.hidden = teeSelect.hidden = length.hidden = apply.hidden = true; preview.textContent = ""; payload = null; };
    async function request(params) {
      const token = await window.gallaspyAuth?.getCheckoutAccessToken?.();
      if (!token) throw new Error("Sign in to My Gallaspy to search the course directory.");
      const reply = await fetch(api + "?" + new URLSearchParams(params), { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const data = await reply.json();
      if (!reply.ok || data.success !== true) throw new Error(data.error?.message || "Course data unavailable.");
      return { data, token };
    }
    async function chooseCourse(c) {
      const id = ++version; selected = c; resetSelections(); results.replaceChildren(); status.textContent = "Loading layouts…";
      try {
        const {data} = await request({ course_id: c.id }); if (id !== version || form.hidden) return;
        layoutSelect.replaceChildren(); option(layoutSelect, "", "Choose layout");
        for (const l of data.layouts || []) if (l.available) option(layoutSelect, l.id, `${l.layout_name} · ${l.hole_count} holes`);
        if (layoutSelect.options.length < 2) { status.textContent = "No scorecard available yet. Use manual round details."; return; }
        layoutSelect.hidden = false; status.textContent = c.name;
        if (layoutSelect.options.length === 2) { layoutSelect.selectedIndex = 1; await chooseLayout(); }
      } catch(e) { if(id === version) status.textContent = e.message || "Unable to load layouts."; }
    }
    async function chooseLayout() {
      const id = ++version, layoutId = layoutSelect.value; teeSelect.hidden = length.hidden = apply.hidden = true; preview.textContent = ""; payload = null;
      if (!layoutId || !selected) return;
      status.textContent = "Loading tee sets…";
      try {
        const {data,token} = await request({course_id:selected.id,layout_id:layoutId}); if(id !== version || form.hidden) return;
        payload = {data,token}; teeSelect.replaceChildren(); option(teeSelect,"","Choose tees");
        for(const t of data.tees || []) if(t.complete && Array.isArray(t.holes) && [9,18].includes(t.holes.length)) option(teeSelect,t.id,`${t.name} · ${t.total_yards} yd`);
        if(teeSelect.options.length < 2) { status.textContent = "No complete tee scorecard yet. Use manual round details."; return; }
        teeSelect.hidden = false; status.textContent = data.provisional ? "Provisional scorecard · personal scoring only" : "Published course scorecard · personal scoring only";
      } catch(e) { if(id === version) status.textContent = e.message || "Unable to load tees."; }
    }
    layoutSelect.addEventListener("change", () => void chooseLayout());
    function showPreview() {
      const t = payload?.data?.tees?.find(t => t.id === teeSelect.value);
      apply.hidden = !t; preview.textContent = ""; if(!t) return;
      const count = Number(length.value); const rows = t.holes.slice(0,count);
      preview.textContent = `${t.name} · ${rows.length} holes · Par ${rows.reduce((n,h)=>n+h.par,0)} · ${rows.reduce((n,h)=>n+h.yards,0).toLocaleString()} yd`;
      const ratings = (t.ratings || []).map(r=>`${r.rating_category} ${r.course_rating}/${r.slope_rating}`);
      if(count===18 && ratings.length) preview.textContent += " · Rating/slope " + ratings.join(" · ");
    }
    teeSelect.addEventListener("change", () => {
      const t=payload?.data?.tees?.find(t=>t.id===teeSelect.value); length.replaceChildren();
      if(t) { if(t.holes.length===18) option(length,"18","18 holes"); option(length,"9",t.holes.length===18?"Front 9":"9 holes"); }
      length.hidden=!t; showPreview();
    });
    length.addEventListener("change",showPreview);
    async function runSearch() {
      const q=search.value.trim(); if(q.length<2){status.textContent="Enter at least two characters.";return;}
      const id=++version; selected=null; resetSelections(); results.replaceChildren(); status.textContent="Searching…";
      try {
        const {data}=await request({q}); if(id!==version||form.hidden)return;
        for(const c of data.courses || []) { const b=el("button",[c.name,c.city,c.state].filter(Boolean).join(" · ")); b.type="button"; b.addEventListener("click",()=>void chooseCourse(c)); results.append(b); }
        status.textContent=results.children.length?"Choose your course.":"No matching courses. Try a shorter name or enter details manually.";
      } catch(e){if(id===version)status.textContent=e.message||"Course search unavailable.";}
    }
    find.addEventListener("click",()=>void runSearch()); search.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();void runSearch();}});
    apply.addEventListener("click", async () => {
      const snap=payload; const t=snap?.data?.tees?.find(t=>t.id===teeSelect.value); const count=Number(length.value);
      if(!t||![9,18].includes(count)||t.holes.length<count)return;
      if(strokes.some(Number.isInteger)){status.textContent="Course selection cannot change after scoring begins.";return;}
      const rows=t.holes.slice(0,count); if(!validPars(rows.map(h=>h.par),count)||!rows.every((h,i)=>h.number===i+1&&Number.isInteger(h.yards)&&h.yards>0)){status.textContent="Incomplete tee data. Use manual details.";return;}
      const id=version;
      try { if(await window.gallaspyAuth?.getCheckoutAccessToken?.()!==snap.token) throw new Error("Session changed. Search for your course again."); }
      catch(e){status.textContent=e.message;return;}
      if(id!==version||form.hidden||strokes.some(Number.isInteger)||teeSelect.value!==t.id||Number(length.value)!==count)return;
      const owner = tokenOwner(snap.token);
      if (!owner) { status.textContent="Sign in again to save course data."; return; }
      course.value=snap.data.course.name; holeCount=count; roundLength.value=String(count); selectedHole=selectedNine=0;
      courseSnapshot={owner, courseId:selected.id, courseName:course.value, teeName:t.name, provisional:snap.data.provisional===true, holes:rows.map(h=>({number:h.number,par:h.par,yards:h.yards,hcp:Number.isInteger(h.hcp)?h.hcp:null}))};
      snapshotVisible=true;
      pars.fill(4); rows.forEach((h,i)=>{pars[i]=h.par;}); renderHoles(); saveDraft(); updateScoreboard();
      status.textContent=`Loaded ${t.name} tees · ${count} holes. Tee data stored with your personal draft when device storage succeeds.`;
      panel.dataset.applied="true"; preview.textContent += " · Ready to score";
      course.dispatchEvent(new Event("input",{bubbles:true}));
    });
    new MutationObserver(()=>{if(form.hidden){++version; resetSelections(); results.replaceChildren(); search.value=""; status.textContent="Choose a course or enter details manually."; delete panel.dataset.applied;}}).observe(form,{attributes:true,attributeFilter:["hidden"]});
  })();

  document.addEventListener('visibilitychange',()=>{if(!form.hidden) void refreshSnapshotOwner();});
  window.addEventListener('online',()=>{if(!form.hidden) void refreshSnapshotOwner();});
  window.addEventListener(
    "gallaspy:personal-storage-changed",
    () => {
      form.hidden = true;
      if (launch) launch.hidden = false;

      restoreAccountDraft();

      start.disabled = !golfStorage.available();

      if (continueButton) {
        continueButton.disabled = !golfStorage.available();
      }

      updateLaunch();

      window.dispatchEvent(
        new Event("gallaspy:draft-changed")
      );
    }
  );

  window.gallaspyHoleStats={
    set(key,value){
      if(!requireGolfer()||form.hidden||!draftId||!["putts","fairway","gir","penalties"].includes(key))return false;
      const old=holeStats[selectedHole]||{},next={...old};
      if(value===null)delete next[key];else next[key]=value;
      const clean=cleanHoleStats([next],1)[0];
      if(value!==null&&clean[key]!==value)return false;
      if(key==="fairway"&&pars[selectedHole]<4)return false;
      if((key==="putts"||key==="penalties")&&Number.isInteger(strokes[selectedHole])&&value>strokes[selectedHole])return false;
      holeStats[selectedHole]=clean;
      if(!saveDraft()){holeStats[selectedHole]=old;return false;}
      return true;
    }
  };
  start.disabled = !golfStorage.available();

  updateLaunch();
})();