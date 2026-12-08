# Devanagari Pashto Dictionary (पष्तो देवनागरी कोश)

An interactive Devanagari Pashto Dictionary and data pipeline powered by the [LingDocs Pashto Dictionary](https://git.lingdocs.com/lingdocs/pashto-dictionary-content) dataset, with ISO 15919 + IPA velar fricative romanization, Common Core Pashto inflections/conjugations, and toggleable nasal assimilation.

## Files

- `transliterator.py` — LingDocs-to-Devanagari and ISO 15919 + IPA transliterator, nasal assimilation, Perso-Arabic loanword detector, and POS classifier.
- `build_dictionary.py` — Builds `pashto_devanagari_dictionary.csv`, `web/data/dictionary.json`, and `web/data/pashto_devanagari_dictionary.csv`.
- `web/` — Static web dictionary (multi-script search, filters, Script Guide, nasal assimilation toggle, noun/adjective inflections, and split-ergative verb conjugations).

## Local Development

1. **Build the CSV and web JSON dictionary:**

   ```bash
   python build_dictionary.py --input data/dictionary.tsv
   ```

   Or download the latest TSV from LingDocs:

   ```bash
   python build_dictionary.py
   ```

## Attribution

Lexical data is sourced from the [LingDocs Pashto Dictionary](https://git.lingdocs.com/lingdocs/pashto-dictionary-content).
