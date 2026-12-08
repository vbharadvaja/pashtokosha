import { convertCell, convertCellRoman } from "./transliterator.js";

const EXPLICIT_FIELDS = [
  { key: "infa", label: "1st Inflection (Masc. Pl. / Oblique Sg.)" },
  { key: "infb", label: "2nd Inflection Stem (Oblique Pl.)" },
  { key: "ap", label: "Arabic Broken Plural" },
  { key: "pp", label: "Pashto Plural" },
  { key: "ps", label: "Present Stem" },
  { key: "ss", label: "Subjunctive (Perfective) Stem" },
  { key: "pr", label: "Past / Perfective Root" },
  { key: "tpp", label: "3rd Masc. Sg. Past" },
  { key: "pprt", label: "Past Participle" },
];

const PRONOUNS_DIRECT = [
  { key: "1s", label: "1st Sg.", p: "زه", f: "zu" },
  { key: "2s", label: "2nd Sg.", p: "ته", f: "tu" },
  { key: "3s", label: "3rd Sg. (M / F)", p: "دی / دا", f: "day / daa" },
  { key: "1p", label: "1st Pl.", p: "موږ", f: "mooG" },
  { key: "2p", label: "2nd Pl.", p: "تاسې", f: "taase" },
  { key: "3p", label: "3rd Pl.", p: "دوی", f: "dooy" },
];

const OBJECT_AGREEMENTS = [
  { key: "1s", label: "1st Sg. Object", p: "زه", f: "zu" },
  { key: "2s", label: "2nd Sg. Object", p: "ته", f: "tu" },
  { key: "3s", label: "3rd Sg. Object (M / F)", p: "دی / دا", f: "day / daa" },
  { key: "1p", label: "1st Pl. Object", p: "موږ", f: "mooG" },
  { key: "2p", label: "2nd Pl. Object", p: "تاسې", f: "taase" },
  { key: "3p", label: "3rd Pl. Object (M / F)", p: "دوی", f: "dooy" },
];

const ERGATIVE_AGENTS_RAW = [
  { label: "1s", p: "ما", f: "maa" },
  { label: "2s", p: "تا", f: "taa" },
  { label: "3s", p: "ده / دې", f: "du / de" },
  { label: "1p", p: "موږ", f: "mooG" },
  { label: "2p", p: "تاسو", f: "taaso" },
  { label: "3p", p: "دوی", f: "dooy" },
];

function getErgativeAgents(assimilate) {
  return ERGATIVE_AGENTS_RAW.map((a) => ({
    ...a,
    d: convertCell(a.f, assimilate),
    rm: convertCellRoman(a.f, assimilate),
  }));
}

const PAST_NOTE =
  "Conservative past 2nd pl. -āst (ـاست); modern Eastern/Central dialects often level to -əy (ـئ).";

function firstVariant(val) {
  if (!val) return "";
  return val.split(",")[0].trim();
}

function makeForm(p, f, assimilate = true) {
  return {
    p: p || "—",
    f: f || "—",
    d: f ? convertCell(f, assimilate) : "—",
    rm: f ? convertCellRoman(f, assimilate) : "—",
  };
}

function mergeTwoForms(a, b, assimilate = true) {
  return makeForm(`${a.p} / ${b.p}`, `${a.f} / ${b.f}`, assimilate);
}

function stripAccentNfd(str) {
  return str.normalize("NFD").replace(/\u0301/g, "").normalize("NFC");
}

function addStressLastVowel(fStr) {
  const nfd = fStr.normalize("NFD").replace(/\u0301/g, "");
  const match = nfd.match(/^(.*[aeiouUO])([^aeiouUO]*)$/);
  if (!match) return fStr;
  return (match[1] + "\u0301" + match[2]).normalize("NFC");
}

function normalizePerfectivePrefix(fStr) {
  if (!fStr) return fStr;
  const nfd = fStr.normalize("NFD");
  let out = nfd.replace(/^oo\u0301?|^o\u0301o/i, "wU\u0301");
  out = out.replace(/`(oo\u0301?|o\u0301o)/gi, "wU\u0301");
  return out.normalize("NFC");
}

function endsWithStressedAy(fHead) {
  return /a\u0301y$/i.test(fHead.normalize("NFD"));
}

function endsWithUnstressedAy(fHead) {
  return !endsWithStressedAy(fHead) && /ay$/i.test(stripAccentNfd(fHead));
}

function endsWithStressedA(fHead) {
  const nfd = fHead.normalize("NFD");
  return /a\u0301$/i.test(nfd) && !/aa\u0301$/i.test(nfd);
}

function endsWithShortU(fHead) {
  const plain = stripAccentNfd(fHead);
  return /u$/i.test(plain) && !/oo$/i.test(plain);
}

export function getExplicitForms(entry, options = {}) {
  const assimilate = options.assimilate !== false;
  const items = [];
  for (const field of EXPLICIT_FIELDS) {
    const p = entry[field.key + "p"] || "";
    const f = entry[field.key + "f"] || "";
    const d = assimilate
      ? entry[field.key + "d"] || (f ? convertCell(f, true) : "")
      : f
      ? convertCell(f, false)
      : "";
    const rm = assimilate
      ? entry[field.key + "rm"] || (f ? convertCellRoman(f, true) : "")
      : f
      ? convertCellRoman(f, false)
      : "";
    if (p || f || d) {
      items.push({
        key: field.key,
        label: field.label,
        p,
        f,
        d,
        rm,
      });
    }
  }
  return items;
}

function deriveFemFromMasc(pBase, fBase, assimilate) {
  const fPlain = stripAccentNfd(fBase);

  if (endsWithStressedAy(fBase)) {
    const stemF = stripAccentNfd(fBase.slice(0, -2));
    const stemP = pBase.endsWith("ی") ? pBase.slice(0, -1) : pBase;
    return {
      dirSg: makeForm(stemP + "ۍ", stemF + "úy", assimilate),
      dirPl: makeForm(stemP + "ۍ", stemF + "úy", assimilate),
      oblSg: makeForm(stemP + "ۍ", stemF + "úy", assimilate),
      oblPl: makeForm(stemP + "یو", stemF + "úyo", assimilate),
      vocSg: makeForm(stemP + "ۍ", stemF + "úye", assimilate),
    };
  }
  if (endsWithUnstressedAy(fBase)) {
    const stemF = fBase.slice(0, -2);
    const stemP = pBase.endsWith("ی") ? pBase.slice(0, -1) : pBase;
    return {
      dirSg: makeForm(stemP + "ې", stemF + "e", assimilate),
      dirPl: makeForm(stemP + "ې", stemF + "e", assimilate),
      oblSg: makeForm(stemP + "ې", stemF + "e", assimilate),
      oblPl: makeForm(stemP + "یو", stemF + "iyo", assimilate),
      vocSg: makeForm(stemP + "ې", stemF + "e", assimilate),
    };
  }
  if (endsWithShortU(fBase)) {
    const stemF = fBase.slice(0, -1);
    const stemP = pBase.endsWith("ه") ? pBase.slice(0, -1) : pBase;
    return {
      dirSg: makeForm(stemP + "ه", stemF + "a", assimilate),
      dirPl: makeForm(stemP + "ې", stemF + "e", assimilate),
      oblSg: makeForm(stemP + "ې", stemF + "e", assimilate),
      oblPl: makeForm(stemP + "و", stemF + "o", assimilate),
      vocSg: makeForm(stemP + "ې", stemF + "e", assimilate),
    };
  }
  if (/a$/i.test(fPlain) && !/aa$/i.test(fPlain)) {
    const stemF = fBase.slice(0, -1);
    const stemP = pBase.endsWith("ه") ? pBase.slice(0, -1) : pBase;
    return {
      dirSg: makeForm(pBase, fBase, assimilate),
      dirPl: makeForm(stemP + "ې", stemF + "e", assimilate),
      oblSg: makeForm(stemP + "ې", stemF + "e", assimilate),
      oblPl: makeForm(stemP + "و", stemF + "o", assimilate),
      vocSg: makeForm(stemP + "ې", stemF + "e", assimilate),
    };
  }
  if (/(aa|o|oo|ee|e)$/i.test(fPlain)) {
    return {
      dirSg: makeForm(pBase, fBase, assimilate),
      dirPl: makeForm(pBase + "وې", fBase + "we", assimilate),
      oblSg: makeForm(pBase, fBase, assimilate),
      oblPl: makeForm(pBase + "وو", fBase + "wo", assimilate),
      vocSg: makeForm(pBase, fBase, assimilate),
    };
  }
  return {
    dirSg: makeForm(pBase + "ه", fBase + "a", assimilate),
    dirPl: makeForm(pBase + "ې", fBase + "e", assimilate),
    oblSg: makeForm(pBase + "ې", fBase + "e", assimilate),
    oblPl: makeForm(pBase + "و", fBase + "o", assimilate),
    vocSg: makeForm(pBase + "ې", fBase + "e", assimilate),
  };
}

function deriveOblPlFromExplicitPlural(plP, plF, fallback, assimilate) {
  const firstP = firstVariant(plP);
  const firstF = firstVariant(plF);
  const plain = stripAccentNfd(firstF);
  if (/oona$/i.test(plain)) {
    return makeForm(
      firstP.endsWith("ه") ? firstP.slice(0, -1) + "و" : firstP + "و",
      firstF.slice(0, -1) + "o",
      assimilate
    );
  }
  if (/aan$/i.test(plain)) {
    return makeForm(firstP + "و", firstF + "o", assimilate);
  }
  if (/(we|e)$/i.test(plain) && !/ee$/i.test(plain)) {
    return makeForm(
      firstP.endsWith("ې") ? firstP.slice(0, -1) + "و" : firstP + "و",
      firstF.slice(0, -1) + "o",
      assimilate
    );
  }
  return fallback;
}

export function buildNounAdjParadigm(entry, options = {}) {
  const assimilate = options.assimilate !== false;
  const c = (entry.c || "").toLowerCase();
  const isUnisex = c.includes("unisex");
  const isNounM =
    c.startsWith("n. m.") ||
    c.startsWith("n.m.") ||
    (c.includes("n. m.") && !c.startsWith("n. f."));
  const isNounF = c.startsWith("n. f.") || c.startsWith("n.f.");
  const isAdj = c.startsWith("adj.") || c.includes("/ adj.");
  const isAnim = c.includes("anim.");

  if (!isNounM && !isNounF && !isAdj && !isUnisex) {
    return null;
  }

  const pHead = firstVariant(entry.p);
  const fHead = firstVariant(entry.f);
  if (!fHead) return null;

  const hasExplicit = Boolean(entry.infaf || entry.infbf || entry.apf || entry.ppf);
  const source = hasExplicit ? "attested" : "regular";
  const noteParts = [];

  if (entry.noInf) {
    noteParts.push("Non-inflecting headword (LingDocs noInf flag)");
  } else if (hasExplicit) {
    noteParts.push("Includes LingDocs-attested irregular stems/plurals");
  } else {
    noteParts.push("Common Core Pashto regular inflection pattern");
  }

  const showMasc = isNounM || isAdj || isUnisex;
  const showFem = isNounF || isAdj || isUnisex;
  const showVocative = isNounM || isNounF || isUnisex;

  if (entry.noInf) {
    const base = makeForm(pHead, fHead, assimilate);
    const rows = [{ caseLabel: "All Cases (Sg. & Pl.)", m: base, f: base }];
    if (entry.ppf || entry.apf) {
      const plP = entry.ppp || entry.app || pHead;
      const plF = entry.ppf || entry.apf || fHead;
      rows.push({
        caseLabel: "Attested Plural",
        m: makeForm(plP, plF, assimilate),
        f: makeForm(plP, plF, assimilate),
      });
    }
    return {
      kind: "noun_adj",
      source,
      note: noteParts.join(" · "),
      showMasc,
      showFem,
      rows,
    };
  }

  const fPlain = stripAccentNfd(fHead);

  // Masculine forms
  const mDirSg = makeForm(pHead, fHead, assimilate);
  let mDirPl;
  let mOblSg;
  let mOblPl;
  let mVocSg;

  if (entry.infaf) {
    const infaP = firstVariant(entry.infap) || pHead;
    const infaF = firstVariant(entry.infaf);
    const infbP = firstVariant(entry.infbp) || infaP;
    const infbF = firstVariant(entry.infbf) || infaF;
    mDirPl = makeForm(infaP, infaF, assimilate);
    mOblSg = makeForm(infaP, infaF, assimilate);
    mOblPl = makeForm(infbP + "و", infbF + "o", assimilate);
    mVocSg = makeForm(infaP, infaF, assimilate);
  } else if (endsWithStressedAy(fHead)) {
    const stemF = stripAccentNfd(fHead.slice(0, -2));
    const stemP = pHead.endsWith("ی") ? pHead.slice(0, -1) : pHead;
    mDirPl = makeForm(stemP + "ي", stemF + "ée", assimilate);
    mOblSg = mDirPl;
    mOblPl = makeForm(stemP + "یو", stemF + "úyo", assimilate);
    mVocSg = makeForm(stemP + "یه", stemF + "áya", assimilate);
  } else if (endsWithUnstressedAy(fHead)) {
    const stemF = fHead.slice(0, -2);
    const stemP = pHead.endsWith("ی") ? pHead.slice(0, -1) : pHead;
    mDirPl = makeForm(stemP + "ي", stemF + "ee", assimilate);
    mOblSg = mDirPl;
    mOblPl = makeForm(stemP + "یو", stemF + "iyo", assimilate);
    mVocSg = makeForm(stemP + "یه", stemF + "aya", assimilate);
  } else if (endsWithShortU(fHead)) {
    const stemF = fHead.slice(0, -1);
    const stemP = pHead.endsWith("ه") ? pHead.slice(0, -1) : pHead;
    mDirPl = mDirSg;
    mOblSg = mDirSg;
    mOblPl = makeForm(stemP + "و", stemF + "o", assimilate);
    mVocSg = mDirSg;
  } else if (/(ee)$/i.test(fPlain)) {
    mDirPl = makeForm(pHead + "یان", fHead + "yaan", assimilate);
    mOblSg = mDirSg;
    mOblPl = makeForm(pHead + "یانو", fHead + "yaano", assimilate);
    mVocSg = mDirSg;
  } else if (/(aa|o|oo|e)$/i.test(fPlain)) {
    mDirPl = makeForm(pHead + "ګان", fHead + "gaan", assimilate);
    mOblSg = mDirSg;
    mOblPl = makeForm(pHead + "ګانو", fHead + "gaano", assimilate);
    mVocSg = mDirSg;
  } else if (isAdj && !isNounM && !isUnisex) {
    mDirPl = mDirSg;
    mOblSg = mDirSg;
    mOblPl = makeForm(pHead + "و", fHead + "o", assimilate);
    mVocSg = makeForm(pHead + "ه", fHead + "a", assimilate);
  } else if (isAnim) {
    mDirPl = makeForm(pHead + "ان", fHead + "aan", assimilate);
    mOblSg = mDirSg;
    mOblPl = makeForm(pHead + "انو", fHead + "aano", assimilate);
    mVocSg = makeForm(pHead + "ه", fHead + "a", assimilate);
  } else {
    mDirPl = makeForm(pHead + "ونه", fHead + "oona", assimilate);
    mOblSg = mDirSg;
    mOblPl = makeForm(pHead + "ونو", fHead + "oono", assimilate);
    mVocSg = makeForm(pHead + "ه", fHead + "a", assimilate);
  }

  if (entry.ppf || entry.app) {
    const plP = entry.ppp || entry.app;
    const plF = entry.ppf || entry.apf;
    mDirPl = makeForm(plP, plF, assimilate);
    mOblPl = deriveOblPlFromExplicitPlural(plP, plF, mOblPl, assimilate);
  }

  // Feminine forms
  let fDirSg;
  let fDirPl;
  let fOblSg;
  let fOblPl;
  let fVocSg;

  if (isNounF && !isAdj && !isUnisex) {
    fDirSg = makeForm(pHead, fHead, assimilate);
    if (endsWithStressedA(fHead)) {
      const stemF = fHead.slice(0, -1);
      const stemP = pHead.endsWith("ه") ? pHead.slice(0, -1) : pHead;
      fDirPl = makeForm(stemP + "ې", stemF + "é", assimilate);
      fOblSg = fDirPl;
      fOblPl = makeForm(stemP + "و", stemF + "ó", assimilate);
      fVocSg = fDirPl;
    } else if (/a$/i.test(fPlain) && !/aa$/i.test(fPlain)) {
      const stemF = fHead.slice(0, -1);
      const stemP = pHead.endsWith("ه") ? pHead.slice(0, -1) : pHead;
      fDirPl = makeForm(stemP + "ې", stemF + "e", assimilate);
      fOblSg = fDirPl;
      fOblPl = makeForm(stemP + "و", stemF + "o", assimilate);
      fVocSg = fDirPl;
    } else if (/uy$/i.test(fPlain)) {
      const stemF = fHead.slice(0, -2);
      const stemP = pHead.endsWith("ۍ") ? pHead.slice(0, -1) : pHead;
      fDirPl = fDirSg;
      fOblSg = fDirSg;
      fOblPl = makeForm(stemP + "یو", stemF + "úyo", assimilate);
      fVocSg = fDirSg;
    } else if (/ee$/i.test(fPlain)) {
      const stressed = /e\u0301e$|ee\u0301$/i.test(fHead.normalize("NFD"));
      const stemF = stripAccentNfd(fHead.slice(0, -2));
      const stemP = pHead.replace(/[يی]$/, "");
      const uyF = stemF + (stressed ? "úy" : "uy");
      fDirPl = makeForm(stemP + "ۍ", uyF, assimilate);
      fOblSg = fDirPl;
      fOblPl = makeForm(stemP + "یو", stemF + (stressed ? "úyo" : "uyo"), assimilate);
      fVocSg = fDirPl;
    } else if (/e$/i.test(fPlain)) {
      const stemF = fHead.slice(0, -1);
      const stemP = pHead.endsWith("ې") ? pHead.slice(0, -1) : pHead;
      fDirPl = fDirSg;
      fOblSg = fDirSg;
      fOblPl = makeForm(stemP + "و", stemF + "o", assimilate);
      fVocSg = fDirSg;
    } else if (/(aa|o|oo)$/i.test(fPlain)) {
      fDirPl = makeForm(pHead + "وې", fHead + "we", assimilate);
      fOblSg = fDirSg;
      fOblPl = makeForm(pHead + "وو", fHead + "wo", assimilate);
      fVocSg = fDirSg;
    } else {
      fDirPl = makeForm(pHead + "ې", fHead + "e", assimilate);
      fOblSg = fDirPl;
      fOblPl = makeForm(pHead + "و", fHead + "o", assimilate);
      fVocSg = fDirPl;
    }

    if (entry.ppf || entry.app) {
      const plP = entry.ppp || entry.app;
      const plF = entry.ppf || entry.apf;
      fDirPl = makeForm(plP, plF, assimilate);
      fOblSg = fDirPl;
      fOblPl = deriveOblPlFromExplicitPlural(plP, plF, fOblPl, assimilate);
    }
  } else if (entry.infbf && entry.infaf && entry.infaf.includes("aa")) {
    const infbP = firstVariant(entry.infbp) || pHead;
    const infbF = firstVariant(entry.infbf) || fHead;
    fDirSg = makeForm(infbP + "ه", infbF + "a", assimilate);
    fDirPl = makeForm(infbP + "ې", infbF + "e", assimilate);
    fOblSg = fDirPl;
    fOblPl = makeForm(infbP + "و", infbF + "o", assimilate);
    fVocSg = fDirPl;
  } else {
    const fem = deriveFemFromMasc(pHead, fHead, assimilate);
    fDirSg = fem.dirSg;
    fDirPl = fem.dirPl;
    fOblSg = fem.oblSg;
    fOblPl = fem.oblPl;
    fVocSg = fem.vocSg;
  }

  const rows = [
    { caseLabel: "Direct Singular", m: mDirSg, f: fDirSg },
    { caseLabel: "Direct Plural", m: mDirPl, f: fDirPl },
    { caseLabel: "Oblique Singular", m: mOblSg, f: fOblSg },
    { caseLabel: "Oblique Plural", m: mOblPl, f: fOblPl },
  ];
  if (showVocative) {
    rows.push({ caseLabel: "Vocative Singular", m: mVocSg, f: fVocSg });
  }

  return {
    kind: "noun_adj",
    source,
    note: noteParts.join(" · "),
    showMasc,
    showFem,
    rows,
  };
}

function stripTrailingUl(pStr, fStr) {
  const fPlain = stripAccentNfd(fStr);
  const fOut = /ul$/i.test(fPlain) ? fStr.slice(0, -2) : fStr;
  const pOut = pStr.endsWith("ل") ? pStr.slice(0, -1) : pStr;
  return { p: pOut, f: fOut };
}

function infKeepsL(fInf, isTrans) {
  if (!isTrans) return false;
  const fPlain = stripAccentNfd(fInf);
  if (/awul$/i.test(fPlain)) return true;
  if (/ul$/i.test(fPlain)) {
    const stemBeforeUl = fPlain.slice(0, -2);
    const lastChar = stemBeforeUl.slice(-1);
    return !/[tdRx]/i.test(lastChar);
  }
  return false;
}

function buildPastStemFromInf(pInf, fInf, isTrans) {
  const fPlain = stripAccentNfd(fInf);
  const keepsL = infKeepsL(fInf, isTrans);
  if (keepsL) {
    return {
      p: pInf,
      f: fInf,
      keepsL: true,
      isAwul: /awul$/i.test(fPlain),
    };
  }
  const stripped = stripTrailingUl(pInf, fInf);
  return {
    p: stripped.p,
    f: stripped.f,
    keepsL: false,
    isAwul: false,
  };
}

function applyPerfectiveToPastStem(impfPastStem, entry) {
  if (entry.noOo) {
    if (entry.sepF && typeof entry.sepF === "number") {
      const idxF = entry.sepF;
      const prefixF = impfPastStem.f.slice(0, idxF);
      const restF = impfPastStem.f.slice(idxF);
      return {
        ...impfPastStem,
        f: addStressLastVowel(prefixF) + stripAccentNfd(restF),
      };
    }
    return {
      ...impfPastStem,
      f: addStressLastVowel(impfPastStem.f),
    };
  }
  if (entry.sepOo) {
    return {
      ...impfPastStem,
      p: "و " + impfPastStem.p,
      f: "wÚ " + impfPastStem.f,
    };
  }
  if (entry.sepF && typeof entry.sepF === "number") {
    const idxF = entry.sepF;
    const idxP = typeof entry.sepP === "number" ? entry.sepP : idxF;
    const prefixF = impfPastStem.f.slice(0, idxF);
    const restF = impfPastStem.f.slice(idxF);
    const prefixP = impfPastStem.p.slice(0, idxP);
    const restP = impfPastStem.p.slice(idxP);
    return {
      ...impfPastStem,
      p: prefixP + "و" + restP,
      f: stripAccentNfd(prefixF) + "wÚ" + restF,
    };
  }
  return {
    ...impfPastStem,
    p: "و" + impfPastStem.p,
    f: "wÚ" + impfPastStem.f,
  };
}

function derivePresentStem(pHead, fHead, entry) {
  if (entry.psf) {
    return {
      p: firstVariant(entry.psp) || pHead,
      f: firstVariant(entry.psf),
      attested: true,
    };
  }
  const fPlain = stripAccentNfd(fHead);
  let fStem = fHead;
  let pStem = pHead;
  if (/edul$/i.test(fPlain)) {
    fStem = fHead.slice(0, -4) + "eG";
    pStem = pHead.endsWith("ېدل") ? pHead.slice(0, -3) + "ېږ" : pHead;
  } else if (/awul$/i.test(fPlain)) {
    fStem = fHead.slice(0, -4) + "aw";
    pStem = pHead.endsWith("ول") ? pHead.slice(0, -2) + "و" : pHead;
  } else if (/ul$/i.test(fPlain)) {
    fStem = fHead.slice(0, -2);
    pStem = pHead.endsWith("ل") ? pHead.slice(0, -1) : pHead;
  }
  return { p: pStem, f: stripAccentNfd(fStem), attested: false };
}

function deriveSubjunctiveStem(presStem, entry) {
  if (entry.ssf) {
    const rawF = firstVariant(entry.ssf);
    const rawP = firstVariant(entry.ssp) || presStem.p;
    return {
      p: rawP,
      f: normalizePerfectivePrefix(rawF),
      attested: true,
    };
  }
  if (entry.noOo) {
    if (entry.sepF && typeof entry.sepF === "number") {
      const idxF = entry.sepF;
      const prefixF = presStem.f.slice(0, idxF);
      const restF = presStem.f.slice(idxF);
      return {
        p: presStem.p,
        f: addStressLastVowel(prefixF) + restF,
        attested: false,
      };
    }
    return {
      p: presStem.p,
      f: addStressLastVowel(presStem.f),
      attested: false,
    };
  }
  if (entry.sepOo) {
    return {
      p: "و " + presStem.p,
      f: "wÚ " + presStem.f,
      attested: false,
    };
  }
  if (entry.sepF && typeof entry.sepF === "number") {
    const idxF = entry.sepF;
    const idxP = typeof entry.sepP === "number" ? entry.sepP : idxF;
    const prefixF = presStem.f.slice(0, idxF);
    const restF = presStem.f.slice(idxF);
    const prefixP = presStem.p.slice(0, idxP);
    const restP = presStem.p.slice(idxP);
    return {
      p: prefixP + "و" + restP,
      f: addStressLastVowel(prefixF) + "u" + restF,
      attested: false,
    };
  }
  return {
    p: "و" + presStem.p,
    f: "wÚ" + presStem.f,
    attested: false,
  };
}

function attachPresentEnding(stem, ending, assimilate) {
  let fOut;
  if (ending.f === "ee" && /ee$/i.test(stripAccentNfd(stem.f))) {
    fOut = stem.f;
  } else if (ending.f === "oo" && /oo$/i.test(stripAccentNfd(stem.f))) {
    fOut = stem.f;
  } else {
    fOut = stem.f + ending.f;
  }
  return makeForm(stem.p + ending.p, fOut, assimilate);
}

function buildPastRows(pastStem, isTrans, explicitTpp, assimilate) {
  const targetList = isTrans ? OBJECT_AGREEMENTS : PRONOUNS_DIRECT;
  const baseNoL = pastStem.keepsL
    ? stripTrailingUl(pastStem.p, pastStem.f)
    : { p: pastStem.p, f: pastStem.f };

  return targetList.map((item, idx) => {
    let form;
    if (idx === 0) {
      form = makeForm(pastStem.p + "م", pastStem.f + "um", assimilate);
    } else if (idx === 1) {
      form = makeForm(pastStem.p + "ې", pastStem.f + "e", assimilate);
    } else if (idx === 2) {
      let m3;
      if (explicitTpp) {
        m3 = explicitTpp;
      } else if (pastStem.isAwul) {
        m3 = makeForm(
          baseNoL.p.slice(0, -1) + "اوه",
          stripAccentNfd(baseNoL.f.slice(0, -2)) + "aawú",
          assimilate
        );
      } else if (/shw$/i.test(stripAccentNfd(pastStem.f))) {
        m3 = makeForm(
          pastStem.p.endsWith("و") ? pastStem.p : pastStem.p + "و",
          pastStem.f.slice(0, -1) + "o",
          assimilate
        );
      } else {
        m3 = makeForm(baseNoL.p + "ه", baseNoL.f + "u", assimilate);
      }
      const f3 = makeForm(pastStem.p + "ه", pastStem.f + "a", assimilate);
      form = mergeTwoForms(m3, f3, assimilate);
    } else if (idx === 3) {
      form = makeForm(pastStem.p + "و", pastStem.f + "oo", assimilate);
    } else if (idx === 4) {
      form = makeForm(pastStem.p + "است", pastStem.f + "aast", assimilate);
    } else {
      const m3p = pastStem.keepsL
        ? makeForm(pastStem.p, pastStem.f, assimilate)
        : makeForm(pastStem.p + "ل", pastStem.f + "ul", assimilate);
      const f3p = makeForm(pastStem.p + "ې", pastStem.f + "e", assimilate);
      form = mergeTwoForms(m3p, f3p, assimilate);
    }

    return {
      person: item.label,
      pronoun: makeForm(item.p, item.f, assimilate),
      form,
    };
  });
}

export function buildVerbConjugation(entry, options = {}) {
  const assimilate = options.assimilate !== false;
  const c = (entry.c || "").toLowerCase();
  if (!c.startsWith("v.")) {
    return null;
  }

  const pHead = firstVariant(entry.p);
  const fHead = firstVariant(entry.f);
  if (!fHead) return null;

  const isStatComp = c.includes("stat. comp.");
  const isDynComp = c.includes("dyn. comp.");
  const isTrans =
    (c.includes("trans.") && !c.includes("intrans.")) || c.includes("gramm. trans.");

  const fTokens = fHead.split(/\s+/);
  const pTokens = pHead.split(/\s+/);
  const lastFPlain = stripAccentNfd(fTokens[fTokens.length - 1] || "");

  let compPrefixP = "";
  let compPrefixF = "";
  let coreP = pHead;
  let coreF = fHead;

  let presStem;
  let subjStem;
  let impfPastStem;
  let perfPastStem;
  let note;

  const hasExplicitStems = Boolean(entry.psf || entry.ssf || entry.prf);

  if (
    isStatComp &&
    fTokens.length === 1 &&
    (/awul$/i.test(lastFPlain) || /edul$/i.test(lastFPlain)) &&
    !hasExplicitStems
  ) {
    const isTransAux = /awul$/i.test(lastFPlain);
    const stemBaseF = stripAccentNfd(fHead.slice(0, -4));
    const stemBaseP = isTransAux
      ? pHead.endsWith("ول")
        ? pHead.slice(0, -2)
        : pHead
      : pHead.endsWith("ېدل")
      ? pHead.slice(0, -3)
      : pHead;

    presStem = isTransAux
      ? { p: stemBaseP + "و", f: stemBaseF + "aw", attested: false }
      : { p: stemBaseP + "ېږ", f: stemBaseF + "eG", attested: false };
    subjStem = isTransAux
      ? { p: stemBaseP + " کړ", f: stemBaseF + " kR", attested: false }
      : { p: stemBaseP + " ش", f: stemBaseF + " sh", attested: false };
    impfPastStem = buildPastStemFromInf(pHead, fHead, isTrans);
    perfPastStem = isTransAux
      ? { p: stemBaseP + " کړ", f: stemBaseF + " kR", keepsL: false, isAwul: false }
      : { p: stemBaseP + " شو", f: stemBaseF + " shw", keepsL: false, isAwul: false };
    note =
      "Fused stative compound verb — complement separates with suppletive کړـ (kṛ-) / شـ (ś-) in perfective forms";
  } else if (
    (isStatComp || isDynComp || fTokens.length >= 2) &&
    fTokens.length >= 2 &&
    !hasExplicitStems
  ) {
    compPrefixF = fTokens.slice(0, -1).join(" ") + " ";
    compPrefixP = pTokens.slice(0, -1).join(" ") + " ";
    coreF = fTokens[fTokens.length - 1];
    coreP = pTokens[pTokens.length - 1] || coreF;
    const corePlain = stripAccentNfd(coreF);

    if (corePlain === "kawul") {
      presStem = { p: "کو", f: "kaw", attested: false };
      subjStem = isStatComp
        ? { p: "کړ", f: "kR", attested: false }
        : { p: "وکړ", f: "wÚkR", attested: false };
      impfPastStem = buildPastStemFromInf(coreP, coreF, true);
      perfPastStem = isStatComp
        ? { p: "کړ", f: "kR", keepsL: false, isAwul: false }
        : { p: "وکړ", f: "wÚkR", keepsL: false, isAwul: false };
      note = isStatComp
        ? "Stative compound verb — suppletive کړـ (kṛ-) without وُ- (vú-) in perfective forms"
        : "Dynamic compound verb — suppletive وکړـ (vúkṛ-) in perfective forms";
    } else if (corePlain === "kedul") {
      presStem = { p: "کېږ", f: "keG", attested: false };
      subjStem = isStatComp
        ? { p: "ش", f: "sh", attested: false }
        : { p: "وش", f: "wÚsh", attested: false };
      impfPastStem = buildPastStemFromInf(coreP, coreF, false);
      perfPastStem = isStatComp
        ? { p: "شو", f: "shw", keepsL: false, isAwul: false }
        : { p: "وشو", f: "wÚshw", keepsL: false, isAwul: false };
      note = isStatComp
        ? "Stative compound verb — suppletive شـ / شوـ (ś-/śv-) without وُ- (vú-) in perfective forms"
        : "Dynamic compound verb — suppletive وشـ / وشوـ (vúś-/vúśv-) in perfective forms";
    } else {
      presStem = derivePresentStem(coreP, coreF, entry);
      subjStem = deriveSubjunctiveStem(presStem, entry);
      impfPastStem = buildPastStemFromInf(coreP, coreF, isTrans);
      perfPastStem = applyPerfectiveToPastStem(impfPastStem, entry);
      note = "Compound verb — auxiliary conjugated with complement prefix";
    }
  } else {
    presStem = derivePresentStem(coreP, coreF, entry);
    subjStem = deriveSubjunctiveStem(presStem, entry);
    impfPastStem = buildPastStemFromInf(coreP, coreF, isTrans);

    if (entry.prf) {
      const prP = firstVariant(entry.prp) || coreP;
      const prF = normalizePerfectivePrefix(firstVariant(entry.prf));
      const stripped = stripTrailingUl(prP, prF);
      perfPastStem = {
        p: stripped.p,
        f: stripped.f,
        keepsL: false,
        isAwul: false,
        attested: true,
      };
    } else {
      perfPastStem = applyPerfectiveToPastStem(impfPastStem, entry);
    }

    note = hasExplicitStems
      ? "Uses LingDocs-attested irregular verb stems (raw stems shown above)"
      : "Common Core Pashto regular conjugation pattern";
  }

  let shortSubjStem = null;
  if (
    entry.shortIntrans &&
    subjStem &&
    /eG$/i.test(stripAccentNfd(subjStem.f))
  ) {
    shortSubjStem = {
      p: subjStem.p.endsWith("ېږ") ? subjStem.p.slice(0, -2) : subjStem.p,
      f: subjStem.f.slice(0, -2),
    };
  }

  const prefixForm = (form) => {
    if (!compPrefixF) return form;
    const pFull = form.p.includes(" / ")
      ? form.p
          .split(" / ")
          .map((part) => compPrefixP + part)
          .join(" / ")
      : compPrefixP + form.p;
    const fFull = form.f.includes(" / ")
      ? form.f
          .split(" / ")
          .map((part) => compPrefixF + part)
          .join(" / ")
      : compPrefixF + form.f;
    return makeForm(pFull, fFull, assimilate);
  };

  const presEndings = [
    { p: "م", f: "um" },
    { p: "ې", f: "e" },
    { p: "ي", f: "ee" },
    { p: "و", f: "oo" },
    { p: "ئ", f: "uy" },
    { p: "ي", f: "ee" },
  ];

  const presentRows = PRONOUNS_DIRECT.map((pron, idx) => ({
    person: pron.label,
    pronoun: makeForm(pron.p, pron.f, assimilate),
    form: prefixForm(attachPresentEnding(presStem, presEndings[idx], assimilate)),
  }));

  const subjunctiveRows = PRONOUNS_DIRECT.map((pron, idx) => {
    const base = attachPresentEnding(subjStem, presEndings[idx], assimilate);
    const combined = shortSubjStem
      ? mergeTwoForms(
          base,
          attachPresentEnding(shortSubjStem, presEndings[idx], assimilate),
          assimilate
        )
      : base;
    return {
      person: pron.label,
      pronoun: makeForm(pron.p, pron.f, assimilate),
      form: prefixForm(combined),
    };
  });

  const explicitTppObj =
    entry.tppf && !compPrefixF
      ? makeForm(
          firstVariant(entry.tppp) || perfPastStem.p,
          firstVariant(entry.tppf),
          assimilate
        )
      : null;

  const impfPastRows = buildPastRows(impfPastStem, isTrans, null, assimilate).map(
    (r) => ({
      ...r,
      form: prefixForm(r.form),
    })
  );

  const perfPastRows = buildPastRows(
    perfPastStem,
    isTrans,
    explicitTppObj,
    assimilate
  ).map((r) => ({
    ...r,
    form: prefixForm(r.form),
  }));

  const impSg = attachPresentEnding(subjStem, { p: "ه", f: "a" }, assimilate);
  const impPl = attachPresentEnding(subjStem, { p: "ئ", f: "uy" }, assimilate);

  const imperativeRows = [
    {
      person: "2nd Sg. (ته)",
      pronoun: makeForm("ته", "tu", assimilate),
      form: prefixForm(
        shortSubjStem
          ? mergeTwoForms(
              impSg,
              attachPresentEnding(shortSubjStem, { p: "ه", f: "a" }, assimilate),
              assimilate
            )
          : impSg
      ),
    },
    {
      person: "2nd Pl. (تاسې)",
      pronoun: makeForm("تاسې", "taase", assimilate),
      form: prefixForm(
        shortSubjStem
          ? mergeTwoForms(
              impPl,
              attachPresentEnding(shortSubjStem, { p: "ئ", f: "uy" }, assimilate),
              assimilate
            )
          : impPl
      ),
    },
  ];

  const tppDisplay = entry.tppf
    ? makeForm(entry.tppp || perfPastStem.p, entry.tppf, assimilate)
    : perfPastRows[2].form;

  const pprtDisplay = entry.pprtf
    ? makeForm(entry.pprtp || pHead, entry.pprtf, assimilate)
    : prefixForm(makeForm(coreP + "ی", coreF + "ay", assimilate));

  const principalParts = [
    { label: "Infinitive", form: makeForm(pHead, fHead, assimilate), attested: true },
    {
      label: "Present Stem",
      form: prefixForm(makeForm(presStem.p, presStem.f, assimilate)),
      attested: Boolean(presStem.attested),
    },
    {
      label: "Subjunctive Stem",
      form: prefixForm(
        shortSubjStem
          ? mergeTwoForms(
              makeForm(subjStem.p, subjStem.f, assimilate),
              makeForm(shortSubjStem.p, shortSubjStem.f, assimilate),
              assimilate
            )
          : makeForm(subjStem.p, subjStem.f, assimilate)
      ),
      attested: Boolean(subjStem.attested),
    },
    {
      label: "Imperfective Past Stem",
      form: prefixForm(makeForm(impfPastStem.p, impfPastStem.f, assimilate)),
      attested: false,
    },
    {
      label: "Perfective Past Stem",
      form: prefixForm(makeForm(perfPastStem.p, perfPastStem.f, assimilate)),
      attested: Boolean(perfPastStem.attested),
    },
    {
      label: "3rd Sg. Perfective Past",
      form: tppDisplay,
      attested: Boolean(entry.tppf),
    },
    {
      label: "Past Participle",
      form: pprtDisplay,
      attested: Boolean(entry.pprtf),
    },
  ];

  const hasAttested =
    Boolean(presStem.attested) ||
    Boolean(subjStem.attested) ||
    Boolean(perfPastStem.attested) ||
    Boolean(entry.tppf);

  const ergativeAgents = isTrans ? getErgativeAgents(assimilate) : null;

  return {
    kind: "verb",
    source: hasAttested ? "attested" : "regular",
    note,
    tabs: [
      { id: "present", label: "Present", rows: presentRows },
      { id: "subjunctive", label: "Subjunctive", rows: subjunctiveRows },
      {
        id: "impf_past",
        label: "Imperfective Past",
        ergative: isTrans,
        agents: ergativeAgents,
        note: PAST_NOTE,
        rows: impfPastRows,
      },
      {
        id: "perf_past",
        label: "Perfective Past",
        ergative: isTrans,
        agents: ergativeAgents,
        note: PAST_NOTE,
        rows: perfPastRows,
      },
      { id: "imperative", label: "Imperative", rows: imperativeRows },
      { id: "parts", label: "Principal Parts", principalParts },
    ],
  };
}
