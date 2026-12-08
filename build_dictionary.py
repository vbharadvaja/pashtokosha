"""Build the Devanagari Pashto CSV and web JSON dictionary from LingDocs TSV."""

import argparse
import csv
from datetime import datetime, timezone
import io
import json
import os
import re
import shutil
import subprocess
from typing import Any, Dict, List, Optional
import urllib.request

from transliterator import (
    classify_pos,
    convert_cell,
    convert_cell_roman,
    is_perso_arabic_loan,
    is_phonetic_col,
    loan_reasons,
)

LINGDOCS_TSV_URL = (
    "https://git.lingdocs.com/lingdocs/pashto-dictionary-content/"
    "raw/branch/main/dictionary.tsv"
)
DEFAULT_TSV_CACHE = os.path.join("data", "dictionary.tsv")
DEFAULT_CSV_OUT = "pashto_devanagari_dictionary.csv"
DEFAULT_JSON_OUT = os.path.join("web", "data", "dictionary.json")

STEM_PAIRS = [
    ("infa", "infap", "infaf"),
    ("infb", "infbp", "infbf"),
    ("ap", "app", "apf"),
    ("pp", "ppp", "ppf"),
    ("ps", "psp", "psf"),
    ("ss", "ssp", "ssf"),
    ("pr", "prp", "prf"),
    ("tpp", "tppp", "tppf"),
    ("pprt", "pprtp", "pprtf"),
]

ASCII_LETTER_RE = re.compile(r"[A-Za-z]")
LEFTOVER_LINGDOCS_RE = re.compile(r"[TDNRGUO'`]")


def download_tsv(cache_path: str) -> str:
    """Download the LingDocs TSV (with curl fallback) and save it locally."""
    parent = os.path.dirname(cache_path)
    if parent:
        os.makedirs(parent, exist_ok=True)

    print("Downloading %s ..." % LINGDOCS_TSV_URL)
    raw_text = None
    try:
        req = urllib.request.Request(
            LINGDOCS_TSV_URL,
            headers={"User-Agent": "Mozilla/5.0"},
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw_text = resp.read().decode("utf-8")
    except Exception as exc:
        print("urllib download failed (%s); trying curl.exe fallback..." % exc)
        res = subprocess.run(
            ["curl.exe", "-fsSL", LINGDOCS_TSV_URL],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=True,
        )
        raw_text = res.stdout.decode("utf-8")

    with open(cache_path, "w", encoding="utf-8", newline="") as f_cache:
        f_cache.write(raw_text)
    return raw_text


def load_tsv_text(input_path: Optional[str]) -> str:
    """Read TSV from --input if given, otherwise download and cache."""
    if input_path:
        with open(input_path, "r", encoding="utf-8") as f_in:
            return f_in.read()
    return download_tsv(DEFAULT_TSV_CACHE)


def parse_bool_flag(val: str) -> bool:
    """Interpret LingDocs boolean/truthy column strings."""
    cleaned = (val or "").strip().lower()
    return cleaned in ("1", "true", "yes", "y")


def build_web_entry(
    row: Dict[str, str],
    dev_cols: Dict[str, str],
    roman_cols: Dict[str, str],
) -> Dict[str, Any]:
    """Build a compact JSON entry object for the web dictionary."""
    pos_raw = (row.get("c") or "").strip()
    is_loan = bool(row["is_perso_arabic_loan"])
    entry: Dict[str, Any] = {
        "id": (row.get("ts") or "").strip(),
        "d": row["devanagari"],
        "rm": row["roman"],
        "p": (row.get("p") or "").strip(),
        "f": (row.get("f") or "").strip(),
        "e": (row.get("e") or "").strip(),
        "c": pos_raw,
        "pg": classify_pos(pos_raw),
        "ln": is_loan,
    }

    r_val = (row.get("r") or "").strip()
    if r_val.isdigit():
        entry["r"] = int(r_val)

    for src_col, out_key in (("l", "l"), ("ec", "ec"), ("ep", "ep")):
        val = (row.get(src_col) or "").strip()
        if val:
            entry[out_key] = val

    if is_loan:
        reasons = loan_reasons(row)
        if reasons:
            entry["lr"] = reasons

    for flag_col in ("noInf", "noOo", "sepOo", "shortIntrans"):
        if parse_bool_flag(row.get(flag_col, "")):
            entry[flag_col] = True

    sep_p = (row.get("separationAtP") or "").strip()
    if sep_p:
        entry["sepP"] = int(sep_p) if sep_p.isdigit() else sep_p
    sep_f = (row.get("separationAtF") or "").strip()
    if sep_f:
        entry["sepF"] = int(sep_f) if sep_f.isdigit() else sep_f

    for prefix, p_col, f_col in STEM_PAIRS:
        p_val = (row.get(p_col) or "").strip()
        f_val = (row.get(f_col) or "").strip()
        d_val = dev_cols.get(f_col, "")
        rm_val = roman_cols.get(f_col, "")
        if p_val:
            entry["%sp" % prefix] = p_val
        if f_val:
            entry["%sf" % prefix] = f_val
        if d_val:
            entry["%sd" % prefix] = d_val
        if rm_val:
            entry["%srm" % prefix] = rm_val

    return entry


def build_dictionary(
    input_path: Optional[str],
    csv_out: str,
    json_out: str,
    assimilate: bool = True,
) -> Dict[str, Any]:
    """Process TSV into CSV and web JSON dictionary, returning summary stats."""
    raw_text = load_tsv_text(input_path)
    reader = csv.DictReader(io.StringIO(raw_text), delimiter="\t")
    in_fields = list(reader.fieldnames or [])
    phonetic_cols = [c for c in in_fields if is_phonetic_col(c)]

    out_fields = ["devanagari", "roman", "is_perso_arabic_loan"]
    for col in in_fields:
        out_fields.append(col)
        if col in phonetic_cols and col != "f":
            out_fields.append("%s_dev" % col)
            out_fields.append("%s_roman" % col)

    csv_dir = os.path.dirname(csv_out)
    if csv_dir:
        os.makedirs(csv_dir, exist_ok=True)
    json_dir = os.path.dirname(json_out)
    if json_dir:
        os.makedirs(json_dir, exist_ok=True)

    entries: List[Dict[str, Any]] = []
    pos_counts: Dict[str, int] = {}
    loan_count = 0
    unconverted_ascii_hits: List[str] = []
    leftover_roman_hits: List[str] = []

    with open(csv_out, "w", encoding="utf-8-sig", newline="") as f_out:
        writer = csv.DictWriter(f_out, fieldnames=out_fields)
        writer.writeheader()

        for row in reader:
            dev_main = convert_cell(row.get("f", ""), assimilate=assimilate)
            rom_main = convert_cell_roman(row.get("f", ""), assimilate=assimilate)
            is_loan = is_perso_arabic_loan(row)
            row["devanagari"] = dev_main
            row["roman"] = rom_main
            row["is_perso_arabic_loan"] = is_loan

            dev_cols: Dict[str, str] = {"f": dev_main}
            roman_cols: Dict[str, str] = {"f": rom_main}
            for col in phonetic_cols:
                if col != "f":
                    converted = convert_cell(row.get(col, ""), assimilate=assimilate)
                    converted_rom = convert_cell_roman(
                        row.get(col, ""), assimilate=assimilate
                    )
                    row["%s_dev" % col] = converted
                    row["%s_roman" % col] = converted_rom
                    dev_cols[col] = converted
                    roman_cols[col] = converted_rom

            for col_name, dev_val in dev_cols.items():
                if dev_val and ASCII_LETTER_RE.search(dev_val):
                    unconverted_ascii_hits.append(
                        "%s (%s): %s" % (row.get("p", ""), col_name, dev_val)
                    )

            for col_name, rom_val in roman_cols.items():
                if rom_val and LEFTOVER_LINGDOCS_RE.search(rom_val):
                    leftover_roman_hits.append(
                        "%s (%s): %s" % (row.get("p", ""), col_name, rom_val)
                    )

            writer.writerow(row)

            entry = build_web_entry(row, dev_cols, roman_cols)
            entries.append(entry)
            pg = entry["pg"]
            pos_counts[pg] = pos_counts.get(pg, 0) + 1
            if is_loan:
                loan_count += 1

    payload = {
        "meta": {
            "source": "https://git.lingdocs.com/lingdocs/pashto-dictionary-content",
            "total": len(entries),
            "loanCount": loan_count,
            "posCounts": pos_counts,
            "builtAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        },
        "entries": entries,
    }

    with open(json_out, "w", encoding="utf-8") as f_json:
        json.dump(payload, f_json, ensure_ascii=False, separators=(",", ":"))

    if json_dir:
        web_csv_out = os.path.join(json_dir, "pashto_devanagari_dictionary.csv")
        if os.path.abspath(csv_out) != os.path.abspath(web_csv_out):
            shutil.copyfile(csv_out, web_csv_out)

    return {
        "total": len(entries),
        "loan_count": loan_count,
        "phonetic_cols": phonetic_cols,
        "pos_counts": pos_counts,
        "unconverted_ascii_hits": unconverted_ascii_hits,
        "leftover_roman_hits": leftover_roman_hits,
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Build Devanagari Pashto CSV and web JSON dictionary."
    )
    parser.add_argument(
        "--input",
        default=None,
        help="Path to local dictionary.tsv (downloads from LingDocs if omitted).",
    )
    parser.add_argument(
        "--csv-out",
        default=DEFAULT_CSV_OUT,
        help="Output CSV path (default: %s)." % DEFAULT_CSV_OUT,
    )
    parser.add_argument(
        "--json-out",
        default=DEFAULT_JSON_OUT,
        help="Output web JSON path (default: %s)." % DEFAULT_JSON_OUT,
    )
    parser.add_argument(
        "--no-nasal-assimilation",
        action="store_true",
        help="Disable regressive/progressive nasal assimilation in generated output.",
    )
    args = parser.parse_args()

    stats = build_dictionary(
        args.input,
        args.csv_out,
        args.json_out,
        assimilate=not args.no_nasal_assimilation,
    )
    print("Converted phonetic columns: %s" % stats["phonetic_cols"])
    print(
        "Wrote %d entries (%d Perso-Arabic loans) to %s and %s"
        % (stats["total"], stats["loan_count"], args.csv_out, args.json_out)
    )
    hits = stats["unconverted_ascii_hits"]
    print("Unexpected ASCII letters in Devanagari fields: %d" % len(hits))
    if hits:
        for sample in hits[:10]:
            print("  WARN:", sample)
    rom_hits = stats["leftover_roman_hits"]
    print("Leftover LingDocs tokens in Roman fields: %d" % len(rom_hits))
    if rom_hits:
        for sample in rom_hits[:10]:
            print("  WARN ROM:", sample)


if __name__ == "__main__":
    main()
