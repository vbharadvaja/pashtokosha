"""LingDocs Pashto phonetic-to-Devanagari and ISO 15919 + IPA transliterator."""

from typing import Dict, List, Tuple
import unicodedata

HALANT = "\u094d"     # ्
UDATTA = "\u0951"     # ॑ (Vedic stress mark)
ANUSVARA = "\u0902"   # ं

LOAN_SCRIPT_CHARS = set("ثحذصضطظعفق")
LOAN_PHONETIC_CHARS = set("fq'")

CONSONANTS = [
    ("khw", "ख़्व"),
    ("kh", "ख़"),
    ("gh", "ग़"),
    ("ts", "च़"),
    ("dz", "द्ज़"),
    ("sh", "श"),
    ("jz", "झ़"),
    ("ch", "च"),
    ("p", "प"), ("b", "ब"), ("t", "त"), ("d", "द"),
    ("T", "ट"), ("D", "ड"), ("k", "क"), ("g", "ग"),
    ("q", "क़"), ("f", "फ़"), ("s", "स"), ("z", "ज़"),
    ("x", "ष"), ("G", "ष़"), ("j", "ज"), ("h", "ह"),
    ("m", "म"), ("n", "न"), ("N", "ण"), ("l", "ल"),
    ("r", "र"), ("R", "ड़"), ("w", "व"), ("y", "य"),
]

# (LingDocs token, independent vowel, matra)
VOWELS = [
    ("aa", "आ", "ा"),
    ("ee", "ई", "ी"),
    ("oo", "ऊ", "ू"),
    ("a",  "अ", ""),     # inherent vowel
    ("u",  "ॳ", "ऺ"),    # short mid-central schwa
    ("i",  "इ", "ि"),
    ("U",  "उ", "ु"),
    ("e",  "ए", "े"),
    ("o",  "ओ", "ो"),
    ("O",  "ओ", "ो"),
]

# ISO 15919 + IPA velar fricatives romanization
ROMAN_CONSONANTS = [
    ("khw", "xv"),
    ("kh", "x"),
    ("gh", "\u0263"),   # ɣ
    ("ts", "ts"),
    ("dz", "dz"),
    ("sh", "\u015b"),   # ś
    ("jz", "\u017a"),   # ź
    ("ch", "c"),
    ("p", "p"), ("b", "b"), ("t", "t"), ("d", "d"),
    ("T", "\u1e6d"), ("D", "\u1e0d"), ("k", "k"), ("g", "g"),
    ("q", "q"), ("f", "f"), ("s", "s"), ("z", "z"),
    ("x", "\u1e63"), ("G", "\u1e93"), ("j", "j"), ("h", "h"),
    ("m", "m"), ("n", "n"), ("N", "\u1e47"), ("l", "l"),
    ("r", "r"), ("R", "\u1e5b"), ("w", "v"), ("y", "y"),
]

ROMAN_VOWELS = [
    ("aa", "\u0101"),   # ā
    ("ee", "\u012b"),   # ī
    ("oo", "\u016b"),   # ū
    ("a",  "a"),
    ("u",  "\u0259"),   # ə
    ("i",  "i"),
    ("U",  "u"),
    ("e",  "\u0113"),   # ē
    ("o",  "\u014d"),   # ō
    ("O",  "\u014d"),   # ō
]

DEV_CONS_MAP: Dict[str, str] = {
    **dict(CONSONANTS),
    "NG": "\u0919",  # ङ
    "NY": "\u091e",  # ञ
}
DEV_VOWEL_MAP: Dict[str, Tuple[str, str]] = {
    tok: (indep, matra) for tok, indep, matra in VOWELS
}

ROM_CONS_MAP: Dict[str, str] = {
    **dict(ROMAN_CONSONANTS),
    "NG": "\u1e45",  # ṅ
    "NY": "\u00f1",  # ñ
}
ROM_VOWEL_MAP: Dict[str, str] = dict(ROMAN_VOWELS)

RETROFLEX_FRICATIVES = {"x", "G"}
VELAR_UVULAR_CONS = {"k", "g", "kh", "khw", "gh", "q"}
PALATAL_CONS = {"ch", "j", "sh", "jz"}
RETROFLEX_CONS = {"T", "D", "R", "x", "G", "N"}
LABIODENTAL_CONS = {"f"}


def is_phonetic_col(col: str) -> bool:
    """Match 'f' and phonetic inflection/stem columns, excluding boolean flags."""
    return col == "f" or (col.endswith("f") and not col.endswith("Inf"))


def is_perso_arabic_loan(row: Dict[str, str]) -> bool:
    """Detect Perso-Arabic loanwords via broken plural, script chars, or loan phonemes."""
    p_str = row.get("p", "")
    f_str = row.get("f", "")
    has_arabic_plural = bool(row.get("app", "").strip())
    return (
        has_arabic_plural
        or any(ch in LOAN_SCRIPT_CHARS for ch in p_str)
        or any(ch in LOAN_PHONETIC_CHARS for ch in f_str)
    )


def loan_reasons(row: Dict[str, str]) -> List[str]:
    """Return human-readable reasons why a row is classified as a Perso-Arabic loan."""
    reasons = []
    p_str = row.get("p", "")
    f_str = row.get("f", "")
    if row.get("app", "").strip():
        reasons.append("Arabic broken plural")
    script_hits = sorted(set(ch for ch in p_str if ch in LOAN_SCRIPT_CHARS))
    if script_hits:
        reasons.append("Loan script letters (%s)" % "، ".join(script_hits))
    phon_hits = sorted(set(ch for ch in f_str if ch in LOAN_PHONETIC_CHARS))
    if phon_hits:
        reasons.append("Loan phonemes (%s)" % "/".join(phon_hits))
    return reasons


def tokenize_lingdocs(f_str: str) -> List[Tuple]:
    """Tokenize a LingDocs phonetic string into ('V', tok, stressed), ('C', tok), or ('P', ch)."""
    text = (
        unicodedata.normalize("NFD", f_str)
        .replace("\u200c", "")
        .replace("\u200d", "")
    )
    tokens: List[Tuple] = []
    i = 0
    n = len(text)

    while i < n:
        ch = text[i]

        if ch in ("`", "'"):
            i += 1
            continue

        if ch.isspace() or ch in "-,.;:!?()/":
            tokens.append(("P", ch))
            i += 1
            continue

        matched_vowel = None
        for v_tok, _, _ in VOWELS:
            pos = i
            stressed = False
            ok = True
            for vc in v_tok:
                if pos < n and text[pos] == vc:
                    pos += 1
                    if pos < n and text[pos] == "\u0301":
                        stressed = True
                        pos += 1
                else:
                    ok = False
                    break
            if ok:
                matched_vowel = (pos, v_tok, stressed)
                break

        if matched_vowel:
            pos, v_tok, stressed = matched_vowel
            tokens.append(("V", v_tok, stressed))
            i = pos
            continue

        matched_cons = None
        for c_tok, _ in CONSONANTS:
            if text.startswith(c_tok, i):
                matched_cons = (i + len(c_tok), c_tok)
                break

        if matched_cons:
            pos, c_tok = matched_cons
            tokens.append(("C", c_tok))
            i = pos
            continue

        tokens.append(("P", ch))
        i += 1

    return tokens


def apply_nasal_assimilation(tokens: List[Tuple]) -> List[Tuple]:
    """Apply regressive assimilation before non-dentals and progressive assimilation after retroflex fricatives."""
    out: List[Tuple] = []
    n = len(tokens)
    for i, tok in enumerate(tokens):
        if tok[0] == "C" and tok[1] == "n":
            prev_tok = tokens[i - 1] if i > 0 else None
            next_tok = tokens[i + 1] if i + 1 < n else None

            if prev_tok and prev_tok[0] == "C" and prev_tok[1] in RETROFLEX_FRICATIVES:
                out.append(("C", "N"))
                continue

            if prev_tok and prev_tok[0] == "V" and next_tok and next_tok[0] == "C":
                nc = next_tok[1]
                if nc in VELAR_UVULAR_CONS:
                    out.append(("C", "NG"))
                    continue
                if nc in PALATAL_CONS:
                    out.append(("C", "NY"))
                    continue
                if nc in RETROFLEX_CONS:
                    out.append(("C", "N"))
                    continue
                if nc in LABIODENTAL_CONS:
                    out.append(("ANUSVARA",))
                    continue

        out.append(tok)
    return out


def lingdocs_to_devanagari(f_str: str, assimilate: bool = True) -> str:
    """Convert a single LingDocs phonetic string to Devanagari."""
    tokens = tokenize_lingdocs(f_str)
    if assimilate:
        tokens = apply_nasal_assimilation(tokens)
    out: List[str] = []
    prev_was_consonant = False

    for tok in tokens:
        kind = tok[0]
        if kind == "V":
            _, v_tok, stressed = tok
            indep, matra = DEV_VOWEL_MAP[v_tok]
            out.append(matra if prev_was_consonant else indep)
            if stressed:
                out.append(UDATTA)
            prev_was_consonant = False
        elif kind == "C":
            _, c_tok = tok
            if prev_was_consonant:
                out.append(HALANT)
            out.append(DEV_CONS_MAP[c_tok])
            prev_was_consonant = True
        elif kind == "ANUSVARA":
            if out and out[-1] == UDATTA:
                out.insert(-1, ANUSVARA)
            else:
                out.append(ANUSVARA)
            prev_was_consonant = False
        else:
            _, ch = tok
            if prev_was_consonant:
                out.append(HALANT)
                prev_was_consonant = False
            out.append(ch)

    if prev_was_consonant:
        out.append(HALANT)

    return "".join(out)


def convert_cell(val: str, assimilate: bool = True) -> str:
    """Convert comma-separated LingDocs phonetic variants to Devanagari."""
    if not val or not val.strip():
        return ""
    return ", ".join(
        lingdocs_to_devanagari(part.strip(), assimilate=assimilate)
        for part in val.split(",")
    )


def lingdocs_to_roman(f_str: str, assimilate: bool = True) -> str:
    """Convert a single LingDocs phonetic string to ISO 15919 + IPA."""
    tokens = tokenize_lingdocs(f_str)
    if assimilate:
        tokens = apply_nasal_assimilation(tokens)
    out: List[str] = []

    for tok in tokens:
        kind = tok[0]
        if kind == "V":
            _, v_tok, stressed = tok
            out.append(ROM_VOWEL_MAP[v_tok])
            if stressed:
                out.append("\u0301")
        elif kind == "C":
            out.append(ROM_CONS_MAP[tok[1]])
        elif kind == "ANUSVARA":
            out.append("\u1e41")  # ṁ
        else:
            out.append(tok[1])

    return unicodedata.normalize("NFC", "".join(out))


def convert_cell_roman(val: str, assimilate: bool = True) -> str:
    """Convert comma-separated LingDocs phonetic variants to ISO 15919 + IPA romanization."""
    if not val or not val.strip():
        return ""
    return ", ".join(
        lingdocs_to_roman(part.strip(), assimilate=assimilate)
        for part in val.split(",")
    )


def classify_pos(c_val: str) -> str:
    """Map LingDocs part-of-speech tag into a clean filter bucket."""
    c = (c_val or "").strip().lower()
    if not c:
        return "other"
    if c.startswith("v."):
        if "comp." in c:
            return "verb_comp"
        if "trans." in c and "intrans." not in c:
            return "verb_trans"
        return "verb_intrans"
    if c.startswith("n. f."):
        return "noun_f"
    if c.startswith("n. m."):
        return "noun_m"
    if c.startswith("adj."):
        return "adj"
    if "adv." in c and not c.startswith("adj."):
        return "adv"
    if c.startswith("pron.") or c.startswith("adpos.") or c.startswith("conj."):
        return "pron_adpos"
    if c.startswith("num.") or c.startswith("interj."):
        return "num_interj"
    if "n. f." in c:
        return "noun_f"
    if "n. m." in c:
        return "noun_m"
    if "adj." in c:
        return "adj"
    return "other"
