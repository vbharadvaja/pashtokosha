import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const { convertCell, convertCellRoman, lingdocsToDevanagari, lingdocsToRoman } = await import(
  pathToFileURL(path.join(root, "web", "transliterator.js")).href
);
const { buildNounAdjParadigm, buildVerbConjugation, getExplicitForms } =
  await import(pathToFileURL(path.join(root, "web", "inflector.js")).href
);

const dictPath = path.join(root, "web", "data", "dictionary.json");
const data = JSON.parse(fs.readFileSync(dictPath, "utf8"));
const entries = data.entries;

assert.ok(entries.length >= 19000, `Expected >= 19,000 entries in dictionary.json, got ${entries.length}`);

// 1. Check 100% parity between Python-built Devanagari/Roman fields and JS transliterator across ALL 19,020 entries
const stemPairs = ["infa", "infb", "ap", "pp", "ps", "ss", "pr", "tpp", "pprt"];
let parityChecked = 0;

for (const entry of entries) {
  const jsMain = convertCell(entry.f);
  const jsRom = convertCellRoman(entry.f);
  assert.equal(
    jsMain,
    entry.d,
    `Parity mismatch on id=${entry.id} f=${entry.f}: js=${jsMain} py=${entry.d}`
  );
  assert.equal(
    jsRom,
    entry.rm,
    `Roman parity mismatch on id=${entry.id} f=${entry.f}: js=${jsRom} py=${entry.rm}`
  );
  assert.equal(/[A-Za-z]/.test(jsMain), false, `ASCII left in ${entry.id}: ${jsMain}`);
  assert.equal(/[TDNRGUO'`]/.test(jsRom), false, `LingDocs token left in Roman ${entry.id}: ${jsRom}`);
  parityChecked += 1;

  for (const key of stemPairs) {
    const fVal = entry[key + "f"];
    const dVal = entry[key + "d"];
    const rmVal = entry[key + "rm"];
    if (fVal) {
      const jsStem = convertCell(fVal);
      const jsStemRom = convertCellRoman(fVal);
      assert.equal(
        jsStem,
        dVal,
        `Stem parity mismatch on id=${entry.id} ${key}f=${fVal}: js=${jsStem} py=${dVal}`
      );
      assert.equal(
        jsStemRom,
        rmVal,
        `Stem Roman parity mismatch on id=${entry.id} ${key}f=${fVal}: js=${jsStemRom} py=${rmVal}`
      );
      assert.equal(/[A-Za-z]/.test(jsStem), false, `ASCII left in stem ${entry.id}.${key}: ${jsStem}`);
      assert.equal(/[TDNRGUO'`]/.test(jsStemRom), false, `LingDocs token left in stem Roman ${entry.id}.${key}: ${jsStemRom}`);
      parityChecked += 1;
    }
  }
}
console.log(`Parity verified across ${parityChecked} phonetic fields (100% Python/JS match for Devanagari + Roman).`);

function findByP(pTarget, cFilter = null) {
  return entries.find(
    (e) => e.p === pTarget && (!cFilter || (e.c || "").includes(cFilter))
  );
}

// 2. Common Core Pashto Noun/Adjective assertions
const kitab = findByP("کتاب", "n. m.");
assert.ok(kitab, "Expected کتاب");
const kitabP = buildNounAdjParadigm(kitab);
assert.equal(kitabP.rows[1].m.p, "کتابونه");
assert.equal(kitabP.rows[2].m.p, "کتاب");
assert.equal(kitabP.rows[3].m.p, "کتابونو");
assert.equal(kitabP.rows[4].m.p, "کتابه");

const baharani = findByP("بهرنی", "unisex");
assert.ok(baharani, "Expected بهرنی");
const baharaniP = buildNounAdjParadigm(baharani);
assert.equal(baharaniP.showMasc, true);
assert.equal(baharaniP.showFem, true);

const paleetee = findByP("پلیتي", "n. f.");
assert.ok(paleetee, "Expected پلیتي");
const paleeteeP = buildNounAdjParadigm(paleetee);
assert.equal(paleeteeP.rows[1].f.p, "پلیتۍ");
assert.equal(paleeteeP.rows[2].f.p, "پلیتۍ");
assert.equal(paleeteeP.rows[3].f.p, "پلیتیو");

// 3. Common Core Pashto Verb assertions
const kedul = findByP("کېدل", "v. intrans. w. compl.");
assert.ok(kedul, "Expected کېدل");
const kedulC = buildVerbConjugation(kedul);
assert.equal(kedulC.tabs.length, 6);
const kedulImpf = kedulC.tabs.find((t) => t.id === "impf_past");
const kedulPerf = kedulC.tabs.find((t) => t.id === "perf_past");
assert.equal(kedulImpf.rows[0].form.p, "کېدم");
assert.equal(kedulPerf.rows[0].form.p, "شوم");
assert.equal(kedulPerf.rows[4].form.p, "شواست");
assert.ok(kedulPerf.rows[2].form.p.startsWith("شو / "));
assert.equal(kedulPerf.rows[0].form.p.includes("لل"), false);

const dartlul = findByP("درتلل", "v. intrans.");
assert.ok(dartlul, "Expected درتلل");
const dartlulC = buildVerbConjugation(dartlul);
const dartImpf = dartlulC.tabs.find((t) => t.id === "impf_past");
const dartPerf = dartlulC.tabs.find((t) => t.id === "perf_past");
assert.equal(dartImpf.rows[0].form.p, "درتلم");
assert.equal(dartPerf.rows[0].form.p, "درغلم");
assert.ok(dartPerf.rows[2].form.p.startsWith("درغی / "));
assert.equal(dartPerf.rows[0].form.p.includes("للل"), false);

const amaliKawul = findByP("عملي کول", "stat. comp. trans.");
assert.ok(amaliKawul, "Expected عملي کول");
const amaliC = buildVerbConjugation(amaliKawul);
const amaliSubj = amaliC.tabs.find((t) => t.id === "subjunctive");
const amaliPerf = amaliC.tabs.find((t) => t.id === "perf_past");
assert.equal(amaliSubj.rows[0].form.p, "عملي کړم");
assert.equal(amaliPerf.ergative, true);
assert.equal(amaliPerf.agents[4].p, "تاسو");
assert.equal(amaliPerf.agents[4].d, "तासो");
assert.equal(amaliPerf.agents[4].rm, "tāsō");
assert.equal(amaliSubj.rows[4].pronoun.p, "تاسې");
assert.equal(amaliSubj.rows[4].pronoun.d, "तासे");
assert.equal(amaliSubj.rows[4].pronoun.rm, "tāsē");
assert.equal(amaliSubj.rows[0].form.rm, "amalī kṛəm");
assert.ok(amaliPerf.rows[2].form.p.startsWith("عملي کړه / ") || amaliPerf.rows[2].form.p.startsWith("عملي کړ"));

const badtarawul = findByP("بدترول", "stat. comp. trans.");
assert.ok(badtarawul, "Expected بدترول");
const badtarawulC = buildVerbConjugation(badtarawul);
assert.equal(badtarawulC.tabs.find((t) => t.id === "subjunctive").rows[0].form.p, "بدتر کړم");

const badtaredul = findByP("بدترېدل", "stat. comp. intrans.");
assert.ok(badtaredul, "Expected بدترېدل");
const badtaredulC = buildVerbConjugation(badtaredul);
assert.equal(badtaredulC.tabs.find((t) => t.id === "subjunctive").rows[0].form.p, "بدتر شم");

const salaamKawul = findByP("سلام کول", "dyn. comp. trans.");
assert.ok(salaamKawul, "Expected سلام کول");
const salaamC = buildVerbConjugation(salaamKawul);
assert.equal(salaamC.tabs.find((t) => t.id === "subjunctive").rows[0].form.p, "سلام وکړم");
assert.equal(salaamC.tabs.find((t) => t.id === "perf_past").ergative, true);

const arzedul = findByP("ارزېدل", "v. intrans.");
assert.ok(arzedul, "Expected ارزېدل");
const arzedulC = buildVerbConjugation(arzedul);
const arzedulSubj = arzedulC.tabs.find((t) => t.id === "subjunctive");
assert.ok(arzedulSubj.rows[0].form.p.startsWith("و "));
assert.ok(arzedulSubj.rows[0].form.p.includes(" / "));

const drond = findByP("دروند");
assert.ok(getExplicitForms(drond).length >= 2, "Expected explicit forms on دروند");
assert.equal(lingdocsToDevanagari("tOhmát"), "तोह्म\u0951त्");
assert.equal(lingdocsToRoman("puxtó"), "pəṣtṓ");
assert.equal(lingdocsToRoman("jzwand"), "źvand");
assert.equal(lingdocsToRoman("khoG"), "xōẓ");

// 3b. Verify nasal assimilation on real dictionary entries
const manfee = findByP("منفي");
assert.equal(manfee.d, "मंफ़ी\u0951");
assert.equal(manfee.rm, "maṁfī́");

const ganjay = findByP("ګنجی");
assert.equal(ganjay.d, "गञ्ज\u0951य्");
assert.equal(ganjay.rm, "gañjáy");

const bankee = findByP("بانکي");
assert.equal(bankee.d, "बाङ्की\u0951");
assert.equal(bankee.rm, "bāṅkī́");

const andexna = findByP("اندېښنه");
assert.equal(andexna.d, "अन्देष्ण\u0951");
assert.equal(andexna.rm, "andēṣṇá");

const bognwaray = findByP("بوږنوړی");
assert.ok(bognwaray.d.startsWith("बोष़्ण्व\u0951ड़य्"));
assert.ok(bognwaray.rm.startsWith("bōẓṇváṛay"));

const nwar = findByP("نور", "n. m.");
const nwarByF = entries.find((e) => e.p === "نور" && e.f === "nwar");
assert.equal(nwarByF.d, "न्वर्");
assert.equal(nwarByF.rm, "nvar");

const puxtoonwalee = findByP("پښتونولي");
assert.equal(puxtoonwalee.d, "पऺष्तून्वली\u0951");
assert.equal(puxtoonwalee.rm, "pəṣtūnvalī́");

const nmar = findByP("نمر");
assert.equal(nmar.d, "न्मर्");
assert.equal(nmar.rm, "nmar");

const njuluy = findByP("نجلۍ");
assert.equal(njuluy.d, "न्जऺलऺ\u0951य्");
assert.equal(njuluy.rm, "njələ́y");

const ngharay = findByP("نغری");
assert.equal(ngharay.d, "न्ग़र\u0951य्");
assert.equal(ngharay.rm, "nɣaráy");

const nGor = findByP("نږور");
assert.equal(nGor.d, "न्ष़ोर्");
assert.equal(nGor.rm, "nẓōr");

const tanbal = findByP("تنبل");
assert.equal(tanbal.d, "तम्ब\u0951ल्, तन्ब\u0951ल्");
assert.equal(tanbal.rm, "tambál, tanbál");

const danmark = findByP("ډنمارک");
assert.equal(danmark.d, "डन्मा\u0951र्क्");
assert.equal(danmark.rm, "ḍanmā́rk");

// 3c. Verify nasal assimilation toggle (assimilate: false vs true)
assert.equal(lingdocsToDevanagari("manfée", false), "मन्फ़ी\u0951");
assert.equal(lingdocsToRoman("manfée", false), "manfī́");
assert.equal(lingdocsToDevanagari("andexná", false), "अन्देष्न\u0951");
assert.equal(lingdocsToRoman("andexná", false), "andēṣná");

const ganjayOn = buildNounAdjParadigm(ganjay, { assimilate: true });
const ganjayOff = buildNounAdjParadigm(ganjay, { assimilate: false });
assert.equal(ganjayOn.rows[0].m.d, "गञ्ज\u0951य्");
assert.equal(ganjayOn.rows[0].m.rm, "gañjáy");
assert.equal(ganjayOff.rows[0].m.d, "गन्ज\u0951य्");
assert.equal(ganjayOff.rows[0].m.rm, "ganjáy");

const tsanDal = entries.find((e) => e.p === "څنډل" && (e.c || "").startsWith("v."));
assert.ok(tsanDal, "Expected verb څنډل");
const tsanDalOn = buildVerbConjugation(tsanDal, { assimilate: true });
const tsanDalOff = buildVerbConjugation(tsanDal, { assimilate: false });
assert.equal(tsanDalOn.tabs[0].rows[0].form.rm.includes("ṇḍ"), true);
assert.equal(tsanDalOff.tabs[0].rows[0].form.rm.includes("nḍ"), true);

const darghal = findByP("دروند");
assert.equal(getExplicitForms(darghal, { assimilate: false })[0].rm, "drānə");

// 4. Full-dataset stress test across ALL 19,020 entries
let nounCount = 0;
let verbCount = 0;
for (const entry of entries) {
  const pResult = buildNounAdjParadigm(entry);
  if (pResult) {
    nounCount += 1;
    for (const row of pResult.rows) {
      for (const side of [row.m, row.f]) {
        assert.ok(
          side.d && !/undefined|NaN|[A-Za-z]/.test(side.d),
          `Invalid noun/adj Devanagari in id=${entry.id} (${entry.p}): ${side.d}`
        );
        assert.ok(
          side.rm && !/undefined|NaN|[TDNRGUO'`]/.test(side.rm),
          `Invalid noun/adj Roman in id=${entry.id} (${entry.p}): ${side.rm}`
        );
      }
    }
  }

  const vResult = buildVerbConjugation(entry);
  if (vResult) {
    verbCount += 1;
    assert.equal(vResult.tabs.length, 6, `Expected 6 tabs on verb id=${entry.id}`);
    for (const tab of vResult.tabs) {
      if (tab.rows) {
        for (const row of tab.rows) {
          assert.ok(
            row.form.d && !/undefined|NaN|[A-Za-z]/.test(row.form.d),
            `Invalid verb Devanagari in id=${entry.id} (${entry.p}, ${tab.id}): ${row.form.d}`
          );
          assert.ok(
            row.form.rm && !/undefined|NaN|[TDNRGUO'`]/.test(row.form.rm),
            `Invalid verb Roman in id=${entry.id} (${entry.p}, ${tab.id}): ${row.form.rm}`
          );
          assert.equal(
            /ullum|لللم/.test(row.form.f) || /لللم/.test(row.form.p),
            false,
            `Doubled-l artifact in id=${entry.id} (${entry.p}, ${tab.id}): ${row.form.p} / ${row.form.f}`
          );
        }
      }
      if (tab.principalParts) {
        for (const part of tab.principalParts) {
          assert.ok(
            part.form.d && !/undefined|NaN|[A-Za-z]/.test(part.form.d),
            `Invalid principal part in id=${entry.id} (${entry.p}): ${part.form.d}`
          );
          assert.ok(
            part.form.rm && !/undefined|NaN|[TDNRGUO'`]/.test(part.form.rm),
            `Invalid principal part Roman in id=${entry.id} (${entry.p}): ${part.form.rm}`
          );
        }
      }
    }
  }
}

console.log(
  `Stress test passed across all 19,020 entries (${nounCount} noun/adj paradigms, ${verbCount} verb conjugations).`
);
