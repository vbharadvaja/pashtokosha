import unittest

from transliterator import (
    HALANT,
    UDATTA,
    classify_pos,
    convert_cell,
    convert_cell_roman,
    is_perso_arabic_loan,
    is_phonetic_col,
    lingdocs_to_devanagari,
    lingdocs_to_roman,
)


class TestTransliterator(unittest.TestCase):
    def test_multi_char_and_single_consonants(self):
        self.assertEqual(lingdocs_to_devanagari("khwaa"), "ख़्वा")
        self.assertEqual(lingdocs_to_devanagari("khabar"), "ख़बर्")
        self.assertEqual(lingdocs_to_devanagari("ghal"), "ग़ल्")
        self.assertEqual(lingdocs_to_devanagari("tsok"), "च़ोक्")
        self.assertEqual(lingdocs_to_devanagari("dzaan"), "द्ज़ान्")
        self.assertEqual(lingdocs_to_devanagari("shpa"), "श्प")
        self.assertEqual(lingdocs_to_devanagari("jzoond"), "झ़ून्द्")
        self.assertEqual(lingdocs_to_devanagari("chaa"), "चा")
        self.assertEqual(lingdocs_to_devanagari("xaa"), "षा")
        self.assertEqual(lingdocs_to_devanagari("GwaG"), "ष़्वष़्")
        self.assertEqual(lingdocs_to_devanagari("TaTTu"), "टट्टऺ")
        self.assertEqual(lingdocs_to_devanagari("DaD"), "डड्")
        self.assertEqual(lingdocs_to_devanagari("maNaa"), "मणा")
        self.assertEqual(lingdocs_to_devanagari("laaR"), "लाड़्")

    def test_vowels_independent_matra_and_schwa(self):
        self.assertEqual(lingdocs_to_devanagari("aab"), "आब्")
        self.assertEqual(lingdocs_to_devanagari("ee"), "ई")
        self.assertEqual(lingdocs_to_devanagari("oo"), "ऊ")
        self.assertEqual(lingdocs_to_devanagari("a"), "अ")
        self.assertEqual(lingdocs_to_devanagari("u"), "ॳ")
        self.assertEqual(lingdocs_to_devanagari("zu"), "ज़ऺ")
        self.assertEqual(lingdocs_to_devanagari("U"), "उ")
        self.assertEqual(lingdocs_to_devanagari("kU"), "कु")
        self.assertEqual(lingdocs_to_devanagari("e"), "ए")
        self.assertEqual(lingdocs_to_devanagari("o"), "ओ")

    def test_stress_udatta(self):
        self.assertEqual(lingdocs_to_devanagari("aabáad"), "आबा" + UDATTA + "द्")
        self.assertEqual(lingdocs_to_devanagari("aá"), "आ" + UDATTA)
        self.assertEqual(lingdocs_to_devanagari("kée"), "की" + UDATTA)
        self.assertEqual(lingdocs_to_devanagari("óo"), "ऊ" + UDATTA)
        self.assertEqual(lingdocs_to_devanagari("gUmrÚk"), "गुम्रु" + UDATTA + "क्")

    def test_clusters_and_final_halant(self):
        self.assertEqual(lingdocs_to_devanagari("droond"), "द्रून्द्")
        self.assertEqual(lingdocs_to_devanagari("khUdaay"), "ख़ुदाय्")
        self.assertEqual(lingdocs_to_devanagari("khudaay"), "ख़ऺदाय्")
        self.assertTrue(lingdocs_to_devanagari("kitab").endswith(HALANT))

    def test_punctuation_quotes_and_comma_cells(self):
        self.assertEqual(lingdocs_to_devanagari("wáz'a"), "व" + UDATTA + "ज़")
        self.assertEqual(lingdocs_to_devanagari("nunawÚ`oodz"), "नऺनवु" + UDATTA + "ऊद्ज़्")
        self.assertEqual(convert_cell("gUmrÚk, gUmrík"), "गुम्रु" + UDATTA + "क्, गुम्रि" + UDATTA + "क्")
        self.assertEqual(convert_cell("   "), "")

    def test_bug_fixes_zwnj_zwj_and_capital_o(self):
        self.assertEqual(
            lingdocs_to_devanagari("takha\u200dyUlée"),
            "तख़युली" + UDATTA,
        )
        self.assertEqual(
            lingdocs_to_devanagari("\u200cwurledúl"),
            "वऺर्लेदऺ" + UDATTA + "ल्",
        )
        self.assertEqual(
            convert_cell("tUhmát, tOhmát"),
            "तुह्म" + UDATTA + "त्, तोह्म" + UDATTA + "त्",
        )

    def test_helpers(self):
        self.assertTrue(is_phonetic_col("f"))
        self.assertTrue(is_phonetic_col("infaf"))
        self.assertTrue(is_phonetic_col("pprtf"))
        self.assertFalse(is_phonetic_col("noInf"))
        self.assertFalse(is_phonetic_col("p"))

        self.assertTrue(is_perso_arabic_loan({"p": "کتاب", "f": "kitáab", "app": "کتب"}))
        self.assertTrue(is_perso_arabic_loan({"p": "علم", "f": "ilm", "app": ""}))
        self.assertTrue(is_perso_arabic_loan({"p": "فکر", "f": "fikr", "app": ""}))
        self.assertFalse(is_perso_arabic_loan({"p": "سړی", "f": "saRáy", "app": ""}))

        self.assertEqual(classify_pos("n. m."), "noun_m")
        self.assertEqual(classify_pos("n. f."), "noun_f")
        self.assertEqual(classify_pos("adj."), "adj")
        self.assertEqual(classify_pos("v. stat. comp. trans."), "verb_comp")
        self.assertEqual(classify_pos("v. trans."), "verb_trans")
        self.assertEqual(classify_pos("v. intrans."), "verb_intrans")

    def test_romanization_iso15919_ipa(self):
        self.assertEqual(lingdocs_to_roman("puxtó"), "pəṣtṓ")
        self.assertEqual(lingdocs_to_roman("khoG"), "xōẓ")
        self.assertEqual(lingdocs_to_roman("khwaaGu"), "xvāẓə")
        self.assertEqual(lingdocs_to_roman("droond"), "drūnd")
        self.assertEqual(lingdocs_to_roman("draanu"), "drānə")
        self.assertEqual(lingdocs_to_roman("jzwand"), "źvand")
        self.assertEqual(lingdocs_to_roman("jzoond"), "źūnd")
        self.assertEqual(lingdocs_to_roman("ghwUxtúl"), "ɣvuṣtə́l")
        self.assertEqual(lingdocs_to_roman("tsalór"), "tsalṓr")
        self.assertEqual(lingdocs_to_roman("dzaan"), "dzān")
        self.assertEqual(lingdocs_to_roman("gUmrÚk"), "gumrúk")
        self.assertEqual(lingdocs_to_roman("páaNa"), "pā́ṇa")
        self.assertEqual(lingdocs_to_roman("aabáad"), "ābā́d")
        self.assertEqual(lingdocs_to_roman("kedúl"), "kēdə́l")
        self.assertEqual(lingdocs_to_roman("taase"), "tāsē")
        self.assertEqual(lingdocs_to_roman("wáz'a"), "váza")
        self.assertEqual(convert_cell_roman("tUhmát, tOhmát"), "tuhmát, tōhmát")
        self.assertEqual(lingdocs_to_roman("takha\u200dyUlée"), "taxayulī́")

    def test_nasal_assimilation(self):
        # Velars and uvular -> ङ् / ṅ
        self.assertEqual(lingdocs_to_devanagari("aahang"), "आहङ्ग्")
        self.assertEqual(lingdocs_to_roman("aahang"), "āhaṅg")
        self.assertEqual(lingdocs_to_devanagari("baankée"), "बाङ्की" + UDATTA)
        self.assertEqual(lingdocs_to_roman("baankée"), "bāṅkī́")
        self.assertEqual(lingdocs_to_devanagari("inqiláab"), "इङ्क़िला" + UDATTA + "ब्")
        self.assertEqual(lingdocs_to_roman("inqiláab"), "iṅqilā́b")

        # Palatals / postalveolars -> ञ् / ñ
        self.assertEqual(lingdocs_to_devanagari("ganjáy"), "गञ्ज" + UDATTA + "य्")
        self.assertEqual(lingdocs_to_roman("ganjáy"), "gañjáy")
        self.assertEqual(lingdocs_to_devanagari("anjéer"), "अञ्जी" + UDATTA + "र्")
        self.assertEqual(lingdocs_to_roman("anjéer"), "añjī́r")

        # Retroflexes -> ण् / ṇ
        self.assertEqual(lingdocs_to_devanagari("ghoonD"), "ग़ूण्ड्")
        self.assertEqual(lingdocs_to_roman("ghoonD"), "ɣūṇḍ")
        self.assertEqual(lingdocs_to_devanagari("barbúnD"), "बर्बऺ" + UDATTA + "ण्ड्")
        self.assertEqual(lingdocs_to_roman("barbúnD"), "barbə́ṇḍ")

        # Pre-bilabial clusters stay न् / n (no bilabial assimilation)
        self.assertEqual(lingdocs_to_devanagari("tanbál"), "तन्ब" + UDATTA + "ल्")
        self.assertEqual(lingdocs_to_roman("tanbál"), "tanbál")
        self.assertEqual(lingdocs_to_devanagari("speenpóst"), "स्पीन्पो" + UDATTA + "स्त्")
        self.assertEqual(lingdocs_to_roman("speenpóst"), "spīnpṓst")
        self.assertEqual(lingdocs_to_devanagari("dzaanmárgay"), "द्ज़ान्म" + UDATTA + "र्गय्")
        self.assertEqual(lingdocs_to_roman("dzaanmárgay"), "dzānmárgay")

        # Post-vocalic labiodental f ONLY -> anusvara (ं / ṁ), with ं before ॑
        self.assertEqual(lingdocs_to_devanagari("manfée"), "मंफ़ी" + UDATTA)
        self.assertEqual(lingdocs_to_roman("manfée"), "maṁfī́")
        self.assertEqual(lingdocs_to_devanagari("mánfee"), "मं" + UDATTA + "फ़ी")
        self.assertEqual(lingdocs_to_roman("mánfee"), "máṁfī")

        # Pre-v clusters stay न् / n (no anusvara before v)
        self.assertEqual(lingdocs_to_devanagari("puxtoonwalée"), "पऺष्तून्वली" + UDATTA)
        self.assertEqual(lingdocs_to_roman("puxtoonwalée"), "pəṣtūnvalī́")
        self.assertEqual(lingdocs_to_devanagari("dzaanwajzóonkay"), "द्ज़ान्वझ़ू" + UDATTA + "ङ्कय्")
        self.assertEqual(lingdocs_to_roman("dzaanwajzóonkay"), "dzānvaźū́ṅkay")

        # Word-initial n+C onset guards (must NOT assimilate)
        self.assertEqual(lingdocs_to_devanagari("nmar"), "न्मर्")
        self.assertEqual(lingdocs_to_roman("nmar"), "nmar")
        self.assertEqual(lingdocs_to_devanagari("njulúy"), "न्जऺलऺ" + UDATTA + "य्")
        self.assertEqual(lingdocs_to_roman("njulúy"), "njələ́y")
        self.assertEqual(lingdocs_to_devanagari("ngharáy"), "न्ग़र" + UDATTA + "य्")
        self.assertEqual(lingdocs_to_roman("ngharáy"), "nɣaráy")
        self.assertEqual(lingdocs_to_devanagari("nGor"), "न्ष़ोर्")
        self.assertEqual(lingdocs_to_roman("nGor"), "nẓōr")
        self.assertEqual(lingdocs_to_devanagari("nwar"), "न्वर्")
        self.assertEqual(lingdocs_to_roman("nwar"), "nvar")
        self.assertEqual(lingdocs_to_devanagari("nwása"), "न्व" + UDATTA + "स")
        self.assertEqual(lingdocs_to_roman("nwása"), "nvása")

        # Progressive assimilation ONLY after retroflex fricatives (x / G)
        self.assertEqual(lingdocs_to_devanagari("andexná"), "अन्देष्ण" + UDATTA)
        self.assertEqual(lingdocs_to_roman("andexná"), "andēṣṇá")
        self.assertEqual(lingdocs_to_devanagari("brexnaayée"), "ब्रेष्णायी" + UDATTA)
        self.assertEqual(lingdocs_to_roman("brexnaayée"), "brēṣṇāyī́")
        self.assertEqual(lingdocs_to_devanagari("boGnwáRay"), "बोष़्ण्व" + UDATTA + "ड़य्")
        self.assertEqual(lingdocs_to_roman("boGnwáRay"), "bōẓṇváṛay")

        # Non-assimilating controls (dentals, glides, post-velar)
        self.assertEqual(lingdocs_to_devanagari("droond"), "द्रून्द्")
        self.assertEqual(lingdocs_to_roman("droond"), "drūnd")
        self.assertEqual(lingdocs_to_devanagari("jzwand"), "झ़्वन्द्")
        self.assertEqual(lingdocs_to_roman("jzwand"), "źvand")
        self.assertEqual(lingdocs_to_devanagari("dUnyáa"), "दुन्या" + UDATTA)
        self.assertEqual(lingdocs_to_roman("dUnyáa"), "dunyā́")
        self.assertEqual(lingdocs_to_devanagari("taknéek"), "तक्नी" + UDATTA + "क्")
        self.assertEqual(lingdocs_to_roman("taknéek"), "taknī́k")

    def test_nasal_assimilation_toggle(self):
        # assimilate=False disables both regressive and progressive nasal assimilation
        self.assertEqual(lingdocs_to_devanagari("aahang", assimilate=False), "आहन्ग्")
        self.assertEqual(lingdocs_to_roman("aahang", assimilate=False), "āhang")
        self.assertEqual(lingdocs_to_devanagari("baankée", assimilate=False), "बान्की" + UDATTA)
        self.assertEqual(lingdocs_to_roman("baankée", assimilate=False), "bānkī́")
        self.assertEqual(lingdocs_to_devanagari("inqiláab", assimilate=False), "इन्क़िला" + UDATTA + "ब्")
        self.assertEqual(lingdocs_to_roman("inqiláab", assimilate=False), "inqilā́b")
        self.assertEqual(lingdocs_to_devanagari("ganjáy", assimilate=False), "गन्ज" + UDATTA + "य्")
        self.assertEqual(lingdocs_to_roman("ganjáy", assimilate=False), "ganjáy")
        self.assertEqual(lingdocs_to_devanagari("ghoonD", assimilate=False), "ग़ून्ड्")
        self.assertEqual(lingdocs_to_roman("ghoonD", assimilate=False), "ɣūnḍ")
        self.assertEqual(lingdocs_to_devanagari("manfée", assimilate=False), "मन्फ़ी" + UDATTA)
        self.assertEqual(lingdocs_to_roman("manfée", assimilate=False), "manfī́")
        self.assertEqual(lingdocs_to_devanagari("andexná", assimilate=False), "अन्देष्न" + UDATTA)
        self.assertEqual(lingdocs_to_roman("andexná", assimilate=False), "andēṣná")
        self.assertEqual(lingdocs_to_devanagari("boGnwáRay", assimilate=False), "बोष़्न्व" + UDATTA + "ड़य्")
        self.assertEqual(lingdocs_to_roman("boGnwáRay", assimilate=False), "bōẓnváṛay")
        self.assertEqual(
            convert_cell_roman("puxtó, ganjáy", assimilate=False),
            "pəṣtṓ, ganjáy",
        )


if __name__ == "__main__":
    unittest.main()
