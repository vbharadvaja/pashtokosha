import {
  CONSONANTS,
  ROMAN_CONSONANTS,
  ROMAN_VOWELS,
  VOWELS,
  convertCell,
  convertCellRoman,
  normalizeDevanagari,
  normalizePashto,
  normalizeRoman,
} from "./transliterator.js";
import {
  buildNounAdjParadigm,
  buildVerbConjugation,
  getExplicitForms,
} from "./inflector.js";

const KEYPAD_CHARS = [
  "ख़", "ग़", "च़", "द्ज़", "झ़", "क़", "फ़", "ज़", "ष़", "ड़", "ङ", "ञ", "ण", "ं", "ॳ", "ऺ", "॑", "्",
];

const ROMAN_KEYPAD_CHARS = [
  "ā", "ī", "ū", "ē", "ō", "ə", "x", "ɣ", "ś", "ź", "ṣ", "ẓ", "ṭ", "ḍ", "ṅ", "ñ", "ṇ", "ṛ", "ṁ", "\u0301",
];

const POS_LABELS = {
  noun_m: "Masc. Noun",
  noun_f: "Fem. Noun",
  adj: "Adjective",
  verb_comp: "Compound Verb",
  verb_trans: "Trans. Verb",
  verb_intrans: "Intrans. Verb",
  adv: "Adverb",
  pron_adpos: "Pron. / Adpos.",
  num_interj: "Num. / Interj.",
  other: "Other",
};

const PAGE_SIZE = 80;

const state = {
  entries: [],
  byId: new Map(),
  searchIndex: [],
  filteredIndices: [],
  visibleCount: PAGE_SIZE,
  selectedId: null,
  query: "",
  scriptMode: "all",
  originFilter: "all",
  posFilter: "all",
  sortOrder: "relevance",
  irregularOnly: false,
  commonOnly: false,
  showSubScripts: true,
  nasalAssimilation: true,
  activeVerbTab: "present",
};

function entryDev(entry) {
  if (!entry) return "";
  if (state.nasalAssimilation) return entry.d || "";
  if (entry._dPlain === undefined) {
    entry._dPlain = convertCell(entry.f, false);
  }
  return entry._dPlain;
}

function entryRom(entry) {
  if (!entry) return "";
  if (state.nasalAssimilation) return entry.rm || "";
  if (entry._rmPlain === undefined) {
    entry._rmPlain = convertCellRoman(entry.f, false);
  }
  return entry._rmPlain;
}

const el = {
  datasetMeta: document.getElementById("datasetMeta"),
  searchInput: document.getElementById("searchInput"),
  clearSearchBtn: document.getElementById("clearSearchBtn"),
  toggleKeypadBtn: document.getElementById("toggleKeypadBtn"),
  toggleFiltersBtn: document.getElementById("toggleFiltersBtn"),
  activeFilterBadge: document.getElementById("activeFilterBadge"),
  filterRow: document.getElementById("filterRow"),
  devanagariKeypad: document.getElementById("devanagariKeypad"),
  keypadKeys: document.getElementById("keypadKeys"),
  romanKeypadKeys: document.getElementById("romanKeypadKeys"),
  scriptModeGroup: document.getElementById("scriptModeGroup"),
  originGroup: document.getElementById("originGroup"),
  posFilter: document.getElementById("posFilter"),
  sortOrder: document.getElementById("sortOrder"),
  irregularOnlyChk: document.getElementById("irregularOnlyChk"),
  commonOnlyChk: document.getElementById("commonOnlyChk"),
  resultsCount: document.getElementById("resultsCount"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  resultsList: document.getElementById("resultsList"),
  loadMoreWrap: document.getElementById("loadMoreWrap"),
  loadMoreBtn: document.getElementById("loadMoreBtn"),
  workspace: document.getElementById("workspace"),
  detailEmpty: document.getElementById("detailEmpty"),
  detailContent: document.getElementById("detailContent"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  nasalAssimChk: document.getElementById("nasalAssimChk"),
  scriptGuideBtn: document.getElementById("scriptGuideBtn"),
  scriptGuideModal: document.getElementById("scriptGuideModal"),
  scriptGuideBody: document.getElementById("scriptGuideBody"),
  closeGuideBtn: document.getElementById("closeGuideBtn"),
  toast: document.getElementById("toast"),
};

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    el.toast.classList.add("hidden");
  }, 1800);
}

function copyText(text, label) {
  if (!navigator.clipboard) {
    showToast("Copy unavailable in this browser");
    return;
  }
  navigator.clipboard.writeText(text).then(
    () => showToast(`Copied ${label}: ${text}`),
    () => showToast("Copy failed")
  );
}

function hasIrregularStems(entry) {
  return Boolean(
    entry.infaf ||
      entry.infbf ||
      entry.apf ||
      entry.ppf ||
      entry.psf ||
      entry.ssf ||
      entry.prf ||
      entry.tppf ||
      entry.pprtf
  );
}

function buildSearchIndex(entries) {
  return entries.map((entry) => ({
    devRaw: (entry.d || "").toLowerCase(),
    devNorm: normalizeDevanagari(entry.d || ""),
    psNorm: normalizePashto(entry.p || ""),
    romRaw: (entry.rm || "").toLowerCase(),
    romNorm: normalizeRoman(entry.rm || ""),
    engLower: (entry.e || "").toLowerCase(),
    hasIrreg: hasIrregularStems(entry),
  }));
}

function scoreMatch(haystack, query) {
  if (!haystack || !query) return 0;
  if (haystack === query) return 120;
  if (haystack.startsWith(query)) return 90;
  const idx = haystack.indexOf(query);
  if (idx === -1) return 0;
  const prev = haystack[idx - 1];
  if (prev === " " || prev === "," || prev === ";" || prev === "-") return 70;
  return 40;
}

function entryScore(idx, qInfo) {
  if (!qInfo.hasQuery) return 1;
  const ix = state.searchIndex[idx];
  const mode = state.scriptMode;

  let best = 0;
  if (mode === "all" || mode === "devanagari") {
    const devTarget = state.nasalAssimilation
      ? ix.devRaw
      : entryDev(state.entries[idx]).toLowerCase();
    best = Math.max(
      best,
      scoreMatch(devTarget, qInfo.rawLower),
      scoreMatch(ix.devNorm, qInfo.devNorm) * 0.95
    );
  }
  if (mode === "all" || mode === "pashto") {
    best = Math.max(best, scoreMatch(ix.psNorm, qInfo.psNorm));
  }
  if (mode === "all" || mode === "roman") {
    const romTarget = state.nasalAssimilation
      ? ix.romRaw
      : entryRom(state.entries[idx]).toLowerCase();
    best = Math.max(
      best,
      scoreMatch(romTarget, qInfo.rawLower),
      scoreMatch(ix.romNorm, qInfo.romNorm) * 0.95
    );
  }
  if (mode === "all" || mode === "english") {
    best = Math.max(best, scoreMatch(ix.engLower, qInfo.rawLower));
  }

  if (best === 0) return 0;
  const rankBoost = (state.entries[idx].r || 0) * 3;
  return best + rankBoost;
}

function applyFilters() {
  const raw = state.query.trim();
  const qInfo = {
    hasQuery: raw.length > 0,
    rawLower: raw.toLowerCase(),
    devNorm: normalizeDevanagari(raw),
    psNorm: normalizePashto(raw),
    romNorm: normalizeRoman(raw),
  };

  const matched = [];
  for (let i = 0; i < state.entries.length; i++) {
    const entry = state.entries[i];
    const ix = state.searchIndex[i];

    if (state.originFilter === "native" && entry.ln) continue;
    if (state.originFilter === "loan" && !entry.ln) continue;
    if (state.posFilter !== "all" && entry.pg !== state.posFilter) continue;
    if (state.irregularOnly && !ix.hasIrreg) continue;
    if (state.commonOnly && (entry.r || 0) < 3) continue;

    const sc = entryScore(i, qInfo);
    if (sc > 0) {
      matched.push({ i, sc });
    }
  }

  const sortOrder = state.sortOrder;
  matched.sort((a, b) => {
    const ea = state.entries[a.i];
    const eb = state.entries[b.i];
    if (sortOrder === "relevance" && qInfo.hasQuery && b.sc !== a.sc) {
      return b.sc - a.sc;
    }
    if (sortOrder === "devanagari") {
      return (ea.d || "").localeCompare(eb.d || "", "hi");
    }
    if (sortOrder === "roman") {
      return state.searchIndex[a.i].romNorm.localeCompare(
        state.searchIndex[b.i].romNorm
      );
    }
    if (sortOrder === "frequency" || (sortOrder === "relevance" && !qInfo.hasQuery)) {
      const ra = ea.r || 0;
      const rb = eb.r || 0;
      if (rb !== ra) return rb - ra;
      return (ea.d || "").localeCompare(eb.d || "", "hi");
    }
    return 0;
  });

  state.filteredIndices = matched.map((m) => m.i);
  state.visibleCount = PAGE_SIZE;

  const hasActiveFilters =
    qInfo.hasQuery ||
    state.scriptMode !== "all" ||
    state.originFilter !== "all" ||
    state.posFilter !== "all" ||
    state.irregularOnly ||
    state.commonOnly;
  el.resetFiltersBtn.classList.toggle("hidden", !hasActiveFilters);
  updateActiveFilterBadge();

  renderResultsList();
}

function updateActiveFilterBadge() {
  if (!el.activeFilterBadge) return;
  let count = 0;
  if (state.scriptMode !== "all") count += 1;
  if (state.originFilter !== "all") count += 1;
  if (state.posFilter !== "all") count += 1;
  if (state.irregularOnly) count += 1;
  if (state.commonOnly) count += 1;
  if (state.sortOrder !== "relevance") count += 1;

  if (count > 0) {
    el.activeFilterBadge.textContent = String(count);
    el.activeFilterBadge.classList.remove("hidden");
  } else {
    el.activeFilterBadge.textContent = "";
    el.activeFilterBadge.classList.add("hidden");
  }
}

function renderResultsList() {
  const total = state.filteredIndices.length;
  const shown = Math.min(state.visibleCount, total);

  el.resultsCount.textContent =
    total === 0
      ? "No matching entries"
      : `Showing ${shown.toLocaleString()} of ${total.toLocaleString()} entries`;

  el.loadMoreWrap.classList.toggle("hidden", shown >= total);

  if (total === 0) {
    el.resultsList.innerHTML =
      '<div style="padding:1.5rem;color:var(--text-muted);font-size:0.9rem;">No entries match your search or filters. Try switching script mode or resetting filters.</div>';
    return;
  }

  const frag = document.createDocumentFragment();
  for (let k = 0; k < shown; k++) {
    const entry = state.entries[state.filteredIndices[k]];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "result-card" + (entry.id === state.selectedId ? " active" : "");
    btn.dataset.id = entry.id;
    btn.setAttribute("role", "option");
    btn.setAttribute("aria-selected", entry.id === state.selectedId ? "true" : "false");

    const loanBadge = entry.ln
      ? '<span class="rc-loan-dot">Loan</span>'
      : "";
    const posLabel = escapeHtml(entry.c || POS_LABELS[entry.pg] || "");

    btn.innerHTML = `
      <div class="rc-top">
        <span class="rc-dev">${escapeHtml(entryDev(entry))}</span>
        <span class="rc-ps">${escapeHtml(entry.p)}</span>
      </div>
      <div class="rc-mid">
        <span class="rc-phon">${escapeHtml(entryRom(entry))}</span>
        ${posLabel ? `<span class="rc-pos">${posLabel}</span>` : ""}
        ${loanBadge}
      </div>
      <p class="rc-eng">${escapeHtml(entry.e)}</p>
    `;
    frag.appendChild(btn);
  }

  el.resultsList.innerHTML = "";
  el.resultsList.appendChild(frag);
}

function renderFormCell(formObj) {
  const subHtml = state.showSubScripts
    ? `<span class="cell-sub"><span class="cell-ps">${escapeHtml(formObj.p)}</span><span class="cell-phon">${escapeHtml(formObj.rm)}</span></span>`
    : "";
  return `<span class="cell-dev">${escapeHtml(formObj.d)}</span>${subHtml}`;
}

function renderParadigmSection(entry) {
  const inflectOpts = { assimilate: state.nasalAssimilation };
  const explicit = getExplicitForms(entry, inflectOpts);
  const nounAdj = buildNounAdjParadigm(entry, inflectOpts);
  const verb = buildVerbConjugation(entry, inflectOpts);

  if (!explicit.length && !nounAdj && !verb) {
    return "";
  }

  let explicitHtml = "";
  if (explicit.length) {
    explicitHtml = `
      <div class="explicit-grid">
        ${explicit
          .map(
            (item) => `
          <div class="explicit-card">
            <div class="explicit-label">${escapeHtml(item.label)}</div>
            <div class="explicit-dev">${escapeHtml(item.d)}</div>
            ${
              state.showSubScripts
                ? `<div class="explicit-sub"><span class="cell-phon">${escapeHtml(item.rm)}</span><span class="cell-ps">${escapeHtml(item.p)}</span></div>`
                : ""
            }
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  let tableHtml = "";
  if (nounAdj) {
    tableHtml = `
      <div class="paradigm-table-wrap">
        <table class="paradigm-table">
          <thead>
            <tr>
              <th>Case / Number</th>
              ${nounAdj.showMasc ? "<th>Masculine</th>" : ""}
              ${nounAdj.showFem ? "<th>Feminine</th>" : ""}
            </tr>
          </thead>
          <tbody>
            ${nounAdj.rows
              .map(
                (r) => `
              <tr>
                <td>${escapeHtml(r.caseLabel)}</td>
                ${nounAdj.showMasc ? `<td>${renderFormCell(r.m)}</td>` : ""}
                ${nounAdj.showFem ? `<td>${renderFormCell(r.f)}</td>` : ""}
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
      <p class="paradigm-note">${escapeHtml(nounAdj.note)}</p>
    `;
  } else if (verb) {
    const activeTab =
      verb.tabs.find((t) => t.id === state.activeVerbTab) || verb.tabs[0];
    const tabsHtml = `
      <div class="tab-bar" role="tablist">
        ${verb.tabs
          .map(
            (t) => `
          <button type="button" class="tab-btn ${t.id === activeTab.id ? "active" : ""}" data-verb-tab="${t.id}">
            ${escapeHtml(t.label)}
          </button>
        `
          )
          .join("")}
      </div>
    `;

    let bodyHtml = "";
    if (activeTab.principalParts) {
      bodyHtml = `
        <div class="paradigm-table-wrap">
          <table class="paradigm-table">
            <thead>
              <tr><th>Principal Part</th><th>Form</th><th>Source</th></tr>
            </thead>
            <tbody>
              ${activeTab.principalParts
                .map(
                  (part) => `
                <tr>
                  <td>${escapeHtml(part.label)}</td>
                  <td>${renderFormCell(part.form)}</td>
                  <td><span class="badge ${part.attested ? "badge-attested" : "badge-pos"}">${part.attested ? "LingDocs" : "Derived"}</span></td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    } else {
      const ergativeBanner = activeTab.ergative && activeTab.agents
        ? `
          <div class="ergative-banner">
            <div class="ergative-title">Split-Ergative Past (Transitive): Subject takes oblique case and the verb agrees with the <strong>Direct Object</strong> below.</div>
            <div class="agent-list">
              ${activeTab.agents
                .map(
                  (a) => `
                <span class="agent-chip">
                  <span class="agent-dev">${escapeHtml(a.d)}</span>
                  ${
                    state.showSubScripts
                      ? `<span class="agent-sub"><span class="cell-ps">${escapeHtml(a.p)}</span> · <span class="cell-phon">${escapeHtml(a.rm)}</span></span>`
                      : ""
                  }
                </span>
              `
                )
                .join("")}
            </div>
          </div>
        `
        : "";
      const personHeader = activeTab.ergative ? "Object Agreement" : "Person";
      const pronHeader = activeTab.ergative ? "Object Pronoun" : "Subject";

      bodyHtml = `
        ${ergativeBanner}
        <div class="paradigm-table-wrap">
          <table class="paradigm-table">
            <thead>
              <tr><th>${personHeader}</th><th>${pronHeader}</th><th>Verb Form</th></tr>
            </thead>
            <tbody>
              ${activeTab.rows
                .map(
                  (row) => `
                <tr>
                  <td>${escapeHtml(row.person)}</td>
                  <td>${renderFormCell(row.pronoun)}</td>
                  <td>${renderFormCell(row.form)}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    const tabNoteHtml = activeTab.note
      ? `<p class="paradigm-note">${escapeHtml(activeTab.note)}</p>`
      : "";
    tableHtml = `${tabsHtml}${bodyHtml}${tabNoteHtml}<p class="paradigm-note">${escapeHtml(verb.note)}</p>`;
  }

  const badgeSource = (nounAdj || verb)?.source;
  const sourceBadge =
    badgeSource === "attested"
      ? '<span class="badge badge-attested">Attested Irregulars</span>'
      : badgeSource === "regular"
      ? '<span class="badge badge-pos">Regular Pattern</span>'
      : "";

  return `
    <div class="detail-section">
      <div class="section-header">
        <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
          <h3 class="section-title">Devanagari Inflections &amp; Conjugations</h3>
          ${sourceBadge}
        </div>
        <label class="chip-toggle">
          <input type="checkbox" id="toggleSubScriptsChk" ${state.showSubScripts ? "checked" : ""} />
          <span>Show Pashto &amp; Roman</span>
        </label>
      </div>
      ${explicitHtml}
      ${tableHtml}
    </div>
  `;
}

function renderDetail(entry) {
  if (!entry) {
    el.detailEmpty.classList.remove("hidden");
    el.detailContent.classList.add("hidden");
    return;
  }

  el.detailEmpty.classList.add("hidden");
  el.detailContent.classList.remove("hidden");

  const defs = (entry.e || "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  const rank = entry.r || 0;
  const freqBars = [1, 2, 3, 4]
    .map((n) => `<span class="freq-bar ${rank >= n ? "on" : ""}"></span>`)
    .join("");

  const originBadge = entry.ln
    ? `<span class="badge badge-loan" title="${escapeHtml((entry.lr || []).join("; "))}">Perso-Arabic Loan${entry.lr && entry.lr.length ? ` · ${escapeHtml(entry.lr.join(", "))}` : ""}</span>`
    : '<span class="badge badge-native">Native Pashto</span>';

  const linkedEntry = entry.l ? state.byId.get(entry.l) : null;
  const linkedHtml = linkedEntry
    ? `
      <div class="linked-row">
        <span style="color:var(--text-muted);font-weight:600;">Related / Base Entry:</span>
        <button type="button" class="btn btn-secondary" data-jump-id="${escapeHtml(linkedEntry.id)}">
          ${escapeHtml(entryDev(linkedEntry))} (${escapeHtml(linkedEntry.p)}) — ${escapeHtml(entryRom(linkedEntry))}
        </button>
      </div>
    `
    : "";

  const extraComp =
    entry.ec || entry.ep
      ? `<p style="margin:0.65rem 0 0;font-size:0.84rem;color:var(--text-muted);">Compound gloss hints: ${escapeHtml([entry.ec, entry.ep].filter(Boolean).join(" / "))}</p>`
      : "";

  el.detailContent.innerHTML = `
    <button type="button" class="btn btn-secondary detail-back-btn" id="mobileBackBtn">← Back to results</button>

    <div class="entry-hero">
      <div class="hero-top-row">
        <div>
          <div class="hero-dev-wrap">
            <h2 class="hero-dev">${escapeHtml(entryDev(entry))}</h2>
            <button type="button" class="btn btn-ghost" id="copyDevBtn" title="Copy Devanagari">Copy</button>
          </div>
          <div class="hero-phon">${escapeHtml(entryRom(entry))}</div>
        </div>
        <p class="hero-ps">${escapeHtml(entry.p)}</p>
      </div>

      <div class="hero-badges">
        ${entry.c ? `<span class="badge badge-pos">${escapeHtml(entry.c)}</span>` : ""}
        ${originBadge}
        ${
          rank > 0
            ? `<span class="freq-meter" title="Corpus frequency rank ${rank}/4"><span>Freq</span>${freqBars}</span>`
            : ""
        }
      </div>
    </div>

    <div class="detail-section">
      <div class="section-header">
        <h3 class="section-title">English Definitions</h3>
      </div>
      <ul class="def-list">
        ${defs.map((d) => `<li>${escapeHtml(d)}</li>`).join("")}
      </ul>
      ${extraComp}
      ${linkedHtml}
    </div>

    ${renderParadigmSection(entry)}
  `;

  document.getElementById("copyDevBtn")?.addEventListener("click", () => {
    copyText(entryDev(entry), "Devanagari");
  });

  document.getElementById("mobileBackBtn")?.addEventListener("click", () => {
    el.workspace.classList.remove("mobile-detail-open");
  });

  document.getElementById("toggleSubScriptsChk")?.addEventListener("change", (ev) => {
    state.showSubScripts = ev.target.checked;
    renderDetail(entry);
  });

  el.detailContent.querySelectorAll("[data-verb-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeVerbTab = btn.dataset.verbTab;
      renderDetail(entry);
    });
  });

  el.detailContent.querySelectorAll("[data-jump-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectEntry(btn.dataset.jumpId, true);
    });
  });
}

function selectEntry(id, openMobile = false) {
  state.selectedId = id;
  if (id) {
    history.replaceState(null, "", `#entry=${encodeURIComponent(id)}`);
  }
  const entry = state.byId.get(id) || null;
  renderDetail(entry);

  el.resultsList.querySelectorAll(".result-card").forEach((card) => {
    const isSel = card.dataset.id === id;
    card.classList.toggle("active", isSel);
    card.setAttribute("aria-selected", isSel ? "true" : "false");
  });

  if (openMobile) {
    el.workspace.classList.add("mobile-detail-open");
    if (window.matchMedia("(max-width: 900px)").matches) {
      el.filterRow?.classList.remove("mobile-open");
      el.toggleFiltersBtn?.setAttribute("aria-expanded", "false");
      el.devanagariKeypad?.classList.add("hidden");
      el.toggleKeypadBtn?.setAttribute("aria-expanded", "false");
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }
}

function renderScriptGuide() {
  const romConsMap = Object.fromEntries(ROMAN_CONSONANTS);
  const romVowelMap = Object.fromEntries(ROMAN_VOWELS);

  const consHtml = CONSONANTS.map(
    ([tok, dev]) =>
      `<div class="guide-chip"><span class="guide-dev">${escapeHtml(dev)}</span><span class="guide-tok">${escapeHtml(romConsMap[tok] || tok)}</span></div>`
  ).join("");
  const vowelHtml = VOWELS.filter(([tok]) => tok !== "O")
    .map(([tok, indep, matra]) => {
      const rom = romVowelMap[tok] || tok;
      const stressed = (rom + "\u0301").normalize("NFC");
      return `<div class="guide-chip"><span class="guide-dev">${escapeHtml(indep)}${matra ? " / प" + matra : ""}</span><span class="guide-tok">${escapeHtml(rom)} (${escapeHtml(stressed)})</span></div>`;
    })
    .join("");

  el.scriptGuideBody.innerHTML = `
    <p style="margin-top:0;color:var(--text-muted);font-size:0.9rem;">
      Romanization uses <strong>ISO 15919 + IPA velar fricatives</strong> (<code>x</code>, <code>xv</code>, <code>ɣ</code>) with macrons on all long/tense vowels (<code>ā ī ū ē ō</code>), schwa <code>ə</code> (<code>ॳ / ऺ</code>), and acute stress accents corresponding to Devanagari <strong>\u0951 (udatta)</strong>.
    </p>
    <h3>Consonants (Devanagari ↔ Roman)</h3>
    <div class="guide-grid">${consHtml}</div>
    <h3>Vowels (Independent / Matra on प ↔ Roman &amp; Stressed)</h3>
    <div class="guide-grid">${vowelHtml}</div>
    <h3>Nasal Assimilation (Toggleable in Header)</h3>
    <p style="color:var(--text-muted);font-size:0.88rem;">
      When <strong>Nasal Assimilation</strong> is enabled, post-vocalic <code>ن</code> (<code>n</code>) assimilates regressively before non-dental/non-alveolar consonants:
      <code>ङ् / ṅ</code> before velars &amp; <code>q</code>,
      <code>ञ् / ñ</code> before palatals (<code>c, j, ś, ź</code>),
      <code>ण् / ṇ</code> before retroflexes (<code>ṭ, ḍ, ṛ, ṣ, ẓ, ṇ</code>), and
      anusvāra (<code>ं / ṁ</code>) before labiodental <code>f</code>.
      Word-initial <code>n + C</code> onset clusters and pre-bilabial/<code>v</code> clusters stay <code>न् / n</code>.
      Progressively, <code>n</code> becomes <code>ण् / ṇ</code> only after retroflex fricatives (<code>ष / ṣ</code>, <code>ष़ / ẓ</code>).
      Turn the toggle off to view unassimilated phonemic <code>न् / n</code> everywhere.
    </p>
    <h3>Perso-Arabic Loanword Detection</h3>
    <p style="color:var(--text-muted);font-size:0.88rem;">
      Entries are marked as Perso-Arabic loans if they have an Arabic broken plural,
      contain Perso-Arabic script letters (<code>ث ح ذ ص ض ط ظ ع ف ق</code>), or contain loan phonemes (<code>f</code>, <code>q</code>, or historical ʿayn).
    </p>
  `;
}

function addKeypadButtons(container, chars) {
  chars.forEach((ch) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "key-btn";
    btn.textContent = ch === "\u0301" ? "◌́" : ch;
    btn.addEventListener("click", () => {
      const input = el.searchInput;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      input.value = input.value.slice(0, start) + ch + input.value.slice(end);
      input.focus();
      input.setSelectionRange(start + ch.length, start + ch.length);
      state.query = input.value;
      el.clearSearchBtn.classList.toggle("hidden", !state.query);
      applyFilters();
    });
    container.appendChild(btn);
  });
}

function initKeypad() {
  addKeypadButtons(el.keypadKeys, KEYPAD_CHARS);
  if (el.romanKeypadKeys) {
    addKeypadButtons(el.romanKeypadKeys, ROMAN_KEYPAD_CHARS);
  }
}

function initTheme() {
  const saved = localStorage.getItem("pashtoDevTheme");
  if (saved === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
    el.themeToggleBtn.textContent = "Light Mode";
  }
  el.themeToggleBtn.addEventListener("click", () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (isDark) {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem("pashtoDevTheme", "light");
      el.themeToggleBtn.textContent = "Dark Mode";
    } else {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem("pashtoDevTheme", "dark");
      el.themeToggleBtn.textContent = "Light Mode";
    }
  });
}

function bindEvents() {
  let debounceTimer = null;
  el.searchInput.addEventListener("input", () => {
    state.query = el.searchInput.value;
    el.clearSearchBtn.classList.toggle("hidden", !state.query);
    if (window.matchMedia("(max-width: 900px)").matches) {
      el.workspace.classList.remove("mobile-detail-open");
    }
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFilters, 110);
  });

  el.clearSearchBtn.addEventListener("click", () => {
    el.searchInput.value = "";
    state.query = "";
    el.clearSearchBtn.classList.add("hidden");
    if (window.matchMedia("(max-width: 900px)").matches) {
      el.workspace.classList.remove("mobile-detail-open");
    }
    el.searchInput.focus();
    applyFilters();
  });

  el.toggleKeypadBtn.addEventListener("click", () => {
    const isHidden = el.devanagariKeypad.classList.toggle("hidden");
    el.toggleKeypadBtn.setAttribute("aria-expanded", String(!isHidden));
  });

  el.toggleFiltersBtn?.addEventListener("click", () => {
    const isOpen = el.filterRow.classList.toggle("mobile-open");
    el.toggleFiltersBtn.setAttribute("aria-expanded", String(isOpen));
  });

  el.scriptModeGroup.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-script]");
    if (!btn) return;
    state.scriptMode = btn.dataset.script;
    el.scriptModeGroup.querySelectorAll(".seg-btn").forEach((b) =>
      b.classList.toggle("active", b === btn)
    );
    applyFilters();
  });

  el.originGroup.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-origin]");
    if (!btn) return;
    state.originFilter = btn.dataset.origin;
    el.originGroup.querySelectorAll(".seg-btn").forEach((b) =>
      b.classList.toggle("active", b === btn)
    );
    applyFilters();
  });

  el.posFilter.addEventListener("change", () => {
    state.posFilter = el.posFilter.value;
    applyFilters();
  });

  el.sortOrder.addEventListener("change", () => {
    state.sortOrder = el.sortOrder.value;
    applyFilters();
  });

  el.irregularOnlyChk.addEventListener("change", () => {
    state.irregularOnly = el.irregularOnlyChk.checked;
    applyFilters();
  });

  el.commonOnlyChk.addEventListener("change", () => {
    state.commonOnly = el.commonOnlyChk.checked;
    applyFilters();
  });

  el.resetFiltersBtn.addEventListener("click", () => {
    el.searchInput.value = "";
    state.query = "";
    el.clearSearchBtn.classList.add("hidden");
    state.scriptMode = "all";
    state.originFilter = "all";
    state.posFilter = "all";
    state.sortOrder = "relevance";
    state.irregularOnly = false;
    state.commonOnly = false;
    el.posFilter.value = "all";
    el.sortOrder.value = "relevance";
    el.irregularOnlyChk.checked = false;
    el.commonOnlyChk.checked = false;
    el.scriptModeGroup.querySelectorAll(".seg-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.script === "all")
    );
    el.originGroup.querySelectorAll(".seg-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.origin === "all")
    );
    applyFilters();
  });

  el.resultsList.addEventListener("click", (ev) => {
    const card = ev.target.closest(".result-card");
    if (!card) return;
    selectEntry(card.dataset.id, true);
  });

  el.loadMoreBtn.addEventListener("click", () => {
    state.visibleCount += PAGE_SIZE;
    renderResultsList();
  });

  el.scriptGuideBtn.addEventListener("click", () => {
    el.scriptGuideModal.classList.remove("hidden");
  });
  el.closeGuideBtn.addEventListener("click", () => {
    el.scriptGuideModal.classList.add("hidden");
  });
  el.scriptGuideModal.addEventListener("click", (ev) => {
    if (ev.target === el.scriptGuideModal) {
      el.scriptGuideModal.classList.add("hidden");
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      el.scriptGuideModal.classList.add("hidden");
      return;
    }
    if (
      ev.key === "/" &&
      document.activeElement !== el.searchInput &&
      !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)
    ) {
      ev.preventDefault();
      el.searchInput.focus();
    }
    if (
      (ev.key === "ArrowDown" || ev.key === "ArrowUp") &&
      state.filteredIndices.length > 0 &&
      document.activeElement?.tagName !== "SELECT"
    ) {
      ev.preventDefault();
      const shownIds = state.filteredIndices
        .slice(0, state.visibleCount)
        .map((i) => state.entries[i].id);
      const curIdx = shownIds.indexOf(state.selectedId);
      const nextIdx =
        ev.key === "ArrowDown"
          ? Math.min(shownIds.length - 1, curIdx + 1)
          : Math.max(0, curIdx - 1);
      if (shownIds[nextIdx]) {
        selectEntry(shownIds[nextIdx], false);
        el.resultsList
          .querySelector(`[data-id="${CSS.escape(shownIds[nextIdx])}"]`)
          ?.scrollIntoView({ block: "nearest" });
      }
    }
  });
}

function initNasalAssimilation() {
  const saved = localStorage.getItem("pashtoNasalAssimilation");
  state.nasalAssimilation = saved !== "false";
  el.nasalAssimChk.checked = state.nasalAssimilation;

  el.nasalAssimChk.addEventListener("change", () => {
    state.nasalAssimilation = el.nasalAssimChk.checked;
    localStorage.setItem(
      "pashtoNasalAssimilation",
      state.nasalAssimilation ? "true" : "false"
    );
    renderResultsList();
    if (state.selectedId) {
      renderDetail(state.byId.get(state.selectedId) || null);
    }
    showToast(
      state.nasalAssimilation
        ? "Nasal assimilation ON"
        : "Nasal assimilation OFF"
    );
  });
}

async function init() {
  initTheme();
  initNasalAssimilation();
  initKeypad();
  renderScriptGuide();
  bindEvents();

  try {
    const resp = await fetch("./data/dictionary.json");
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();

    state.entries = data.entries || [];
    state.byId = new Map(state.entries.map((e) => [e.id, e]));
    state.searchIndex = buildSearchIndex(state.entries);

    const total = data.meta?.total ?? state.entries.length;
    const loans = data.meta?.loanCount ?? 0;
    el.datasetMeta.textContent = `${total.toLocaleString()} entries · ${(total - loans).toLocaleString()} native Pashto · ${loans.toLocaleString()} Perso-Arabic loans`;

    applyFilters();

    const hashMatch = window.location.hash.match(/^#entry=(.+)$/);
    const hashId = hashMatch ? decodeURIComponent(hashMatch[1]) : null;
    if (hashId && state.byId.has(hashId)) {
      selectEntry(hashId, false);
    } else if (state.filteredIndices.length > 0) {
      selectEntry(state.entries[state.filteredIndices[0]].id, false);
    }
  } catch (err) {
    el.datasetMeta.textContent = "Failed to load dictionary data";
    el.resultsCount.textContent = "Error loading dictionary.json";
    el.resultsList.innerHTML = `<div style="padding:1.25rem;color:var(--accent);">Could not load <code>./data/dictionary.json</code>. Serve this folder via <code>python serve.py</code>. (${escapeHtml(err.message)})</div>`;
  }
}

init();
