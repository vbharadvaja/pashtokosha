export const HALANT = "\u094d";   // ्
export const UDATTA = "\u0951";   // ॑ (Vedic stress mark)
export const ANUSVARA = "\u0902"; // ं

export const CONSONANTS = [
  ["khw", "ख़्व"],
  ["kh", "ख़"],
  ["gh", "ग़"],
  ["ts", "च़"],
  ["dz", "द्ज़"],
  ["sh", "श"],
  ["jz", "झ़"],
  ["ch", "च"],
  ["p", "प"], ["b", "ब"], ["t", "त"], ["d", "द"],
  ["T", "ट"], ["D", "ड"], ["k", "क"], ["g", "ग"],
  ["q", "क़"], ["f", "फ़"], ["s", "स"], ["z", "ज़"],
  ["x", "ष"], ["G", "ष़"], ["j", "ज"], ["h", "ह"],
  ["m", "म"], ["n", "न"], ["N", "ण"], ["l", "ल"],
  ["r", "र"], ["R", "ड़"], ["w", "व"], ["y", "य"],
];

// [LingDocs token, independent vowel, matra]
export const VOWELS = [
  ["aa", "आ", "ा"],
  ["ee", "ई", "ी"],
  ["oo", "ऊ", "ू"],
  ["a",  "अ", ""],     // inherent vowel
  ["u",  "ॳ", "ऺ"],    // short mid-central schwa
  ["i",  "इ", "ि"],
  ["U",  "उ", "ु"],
  ["e",  "ए", "े"],
  ["o",  "ओ", "ो"],
  ["O",  "ओ", "ो"],
];

// ISO 15919 + IPA velar fricatives romanization
export const ROMAN_CONSONANTS = [
  ["khw", "xv"],
  ["kh", "x"],
  ["gh", "\u0263"],   // ɣ
  ["ts", "ts"],
  ["dz", "dz"],
  ["sh", "\u015b"],   // ś
  ["jz", "\u017a"],   // ź
  ["ch", "c"],
  ["p", "p"], ["b", "b"], ["t", "t"], ["d", "d"],
  ["T", "\u1e6d"], ["D", "\u1e0d"], ["k", "k"], ["g", "g"],
  ["q", "q"], ["f", "f"], ["s", "s"], ["z", "z"],
  ["x", "\u1e63"], ["G", "\u1e93"], ["j", "j"], ["h", "h"],
  ["m", "m"], ["n", "n"], ["N", "\u1e47"], ["l", "l"],
  ["r", "r"], ["R", "\u1e5b"], ["w", "v"], ["y", "y"],
];

export const ROMAN_VOWELS = [
  ["aa", "\u0101"],   // ā
  ["ee", "\u012b"],   // ī
  ["oo", "\u016b"],   // ū
  ["a",  "a"],
  ["u",  "\u0259"],   // ə
  ["i",  "i"],
  ["U",  "u"],
  ["e",  "\u0113"],   // ē
  ["o",  "\u014d"],   // ō
  ["O",  "\u014d"],   // ō
];

const DEV_CONS_MAP = {
  ...Object.fromEntries(CONSONANTS),
  NG: "\u0919", // ङ
  NY: "\u091e", // ञ
};
const DEV_VOWEL_MAP = Object.fromEntries(
  VOWELS.map(([tok, indep, matra]) => [tok, [indep, matra]])
);

const ROM_CONS_MAP = {
  ...Object.fromEntries(ROMAN_CONSONANTS),
  NG: "\u1e45", // ṅ
  NY: "\u00f1", // ñ
};
const ROM_VOWEL_MAP = Object.fromEntries(ROMAN_VOWELS);

const RETROFLEX_FRICATIVES = new Set(["x", "G"]);
const VELAR_UVULAR_CONS = new Set(["k", "g", "kh", "khw", "gh", "q"]);
const PALATAL_CONS = new Set(["ch", "j", "sh", "jz"]);
const RETROFLEX_CONS = new Set(["T", "D", "R", "x", "G", "N"]);
const LABIODENTAL_CONS = new Set(["f"]);

const PUNCT_SPACE_RE = /[\s\-,.;:!?()/]/;

export function tokenizeLingdocs(fStr) {
  if (!fStr) return [];
  const text = fStr
    .normalize("NFD")
    .replace(/[\u200c\u200d]/g, "");
  const tokens = [];
  let i = 0;
  const n = text.length;

  while (i < n) {
    const ch = text[i];

    if (ch === "`" || ch === "'") {
      i += 1;
      continue;
    }

    if (PUNCT_SPACE_RE.test(ch)) {
      tokens.push(["P", ch]);
      i += 1;
      continue;
    }

    let matchedVowel = null;
    for (const [vTok] of VOWELS) {
      let pos = i;
      let stressed = false;
      let ok = true;
      for (let k = 0; k < vTok.length; k++) {
        const vc = vTok[k];
        if (pos < n && text[pos] === vc) {
          pos += 1;
          if (pos < n && text[pos] === "\u0301") {
            stressed = true;
            pos += 1;
          }
        } else {
          ok = false;
          break;
        }
      }
      if (ok) {
        matchedVowel = [pos, vTok, stressed];
        break;
      }
    }

    if (matchedVowel) {
      const [pos, vTok, stressed] = matchedVowel;
      tokens.push(["V", vTok, stressed]);
      i = pos;
      continue;
    }

    let matchedCons = null;
    for (const [cTok] of CONSONANTS) {
      if (text.startsWith(cTok, i)) {
        matchedCons = [i + cTok.length, cTok];
        break;
      }
    }

    if (matchedCons) {
      const [pos, cTok] = matchedCons;
      tokens.push(["C", cTok]);
      i = pos;
      continue;
    }

    tokens.push(["P", ch]);
    i += 1;
  }

  return tokens;
}

export function applyNasalAssimilation(tokens) {
  const out = [];
  const n = tokens.length;

  for (let i = 0; i < n; i++) {
    const tok = tokens[i];
    if (tok[0] === "C" && tok[1] === "n") {
      const prevTok = i > 0 ? tokens[i - 1] : null;
      const nextTok = i + 1 < n ? tokens[i + 1] : null;

      if (prevTok && prevTok[0] === "C" && RETROFLEX_FRICATIVES.has(prevTok[1])) {
        out.push(["C", "N"]);
        continue;
      }

      if (prevTok && prevTok[0] === "V" && nextTok && nextTok[0] === "C") {
        const nc = nextTok[1];
        if (VELAR_UVULAR_CONS.has(nc)) {
          out.push(["C", "NG"]);
          continue;
        }
        if (PALATAL_CONS.has(nc)) {
          out.push(["C", "NY"]);
          continue;
        }
        if (RETROFLEX_CONS.has(nc)) {
          out.push(["C", "N"]);
          continue;
        }
        if (LABIODENTAL_CONS.has(nc)) {
          out.push(["ANUSVARA"]);
          continue;
        }
      }
    }

    out.push(tok);
  }

  return out;
}

export function lingdocsToDevanagari(fStr, assimilate = true) {
  if (!fStr) return "";
  const rawTokens = tokenizeLingdocs(fStr);
  const tokens = assimilate ? applyNasalAssimilation(rawTokens) : rawTokens;
  const out = [];
  let prevWasConsonant = false;

  for (const tok of tokens) {
    const kind = tok[0];
    if (kind === "V") {
      const [, vTok, stressed] = tok;
      const [indep, matra] = DEV_VOWEL_MAP[vTok];
      out.push(prevWasConsonant ? matra : indep);
      if (stressed) {
        out.push(UDATTA);
      }
      prevWasConsonant = false;
    } else if (kind === "C") {
      const [, cTok] = tok;
      if (prevWasConsonant) {
        out.push(HALANT);
      }
      out.push(DEV_CONS_MAP[cTok]);
      prevWasConsonant = true;
    } else if (kind === "ANUSVARA") {
      if (out.length > 0 && out[out.length - 1] === UDATTA) {
        out.splice(out.length - 1, 0, ANUSVARA);
      } else {
        out.push(ANUSVARA);
      }
      prevWasConsonant = false;
    } else {
      const [, ch] = tok;
      if (prevWasConsonant) {
        out.push(HALANT);
        prevWasConsonant = false;
      }
      out.push(ch);
    }
  }

  if (prevWasConsonant) {
    out.push(HALANT);
  }

  return out.join("");
}

export function convertCell(val, assimilate = true) {
  if (!val || !val.trim()) return "";
  return val
    .split(",")
    .map((part) => lingdocsToDevanagari(part.trim(), assimilate))
    .join(", ");
}

export function lingdocsToRoman(fStr, assimilate = true) {
  if (!fStr) return "";
  const rawTokens = tokenizeLingdocs(fStr);
  const tokens = assimilate ? applyNasalAssimilation(rawTokens) : rawTokens;
  const out = [];

  for (const tok of tokens) {
    const kind = tok[0];
    if (kind === "V") {
      out.push(ROM_VOWEL_MAP[tok[1]]);
      if (tok[2]) {
        out.push("\u0301");
      }
    } else if (kind === "C") {
      out.push(ROM_CONS_MAP[tok[1]]);
    } else if (kind === "ANUSVARA") {
      out.push("\u1e41"); // ṁ
    } else {
      out.push(tok[1]);
    }
  }

  return out.join("").normalize("NFC");
}

export function convertCellRoman(val, assimilate = true) {
  if (!val || !val.trim()) return "";
  return val
    .split(",")
    .map((part) => lingdocsToRoman(part.trim(), assimilate))
    .join(", ");
}

export function normalizeDevanagari(str) {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u093c\u094d\u0951\u200c\u200d]/g, "")
    .replace(/[\u0902\u0919\u091e\u0923]/g, "\u0928") // ं/ङ/ञ/ण -> न
    .replace(/\u0973/g, "\u0905") // ॳ -> अ
    .replace(/\u093a/g, "")       // ऺ -> inherent
    .normalize("NFC")
    .toLowerCase();
}

export function normalizePashto(str) {
  if (!str) return "";
  return str
    .replace(/[\u064b-\u065f\u0670\u200c\u200d]/g, "")
    .replace(/ك/g, "ک")
    .replace(/[يی]/g, "ی")
    .replace(/[ةه]/g, "ه")
    .replace(/[أإآ]/g, "ا");
}

export function normalizeRoman(str) {
  if (!str) return "";
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[`'\u200c\u200d]/g, "")
    .replace(/[\u1e41\u1e45\u00f1\u1e47]/g, "n") // ṁ/ṅ/ñ/ṇ -> n
    .replace(/\u0259/g, "a")
    .replace(/\u0263/g, "g")
    .normalize("NFC");
}

export function normalizePhonetic(str) {
  return normalizeRoman(str);
}
