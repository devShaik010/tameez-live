import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import ar from "../src/i18n/ar.json";
import {
  DEFAULT_LOCALE,
  isLocale,
  translate,
  normalizeSearch,
} from "../src/i18n/shared";
assert.equal(DEFAULT_LOCALE, "ar");
assert.equal(normalizeSearch("أربطة"), normalizeSearch("اربطة"));
assert.equal(normalizeSearch("سْتَرَايْك"), normalizeSearch("سترايك"));
assert.equal(isLocale("ar"), true);
assert.equal(isLocale("en"), true);
assert.equal(isLocale("fr"), false);
assert.equal(translate("ar", "Products"), "المنتجات");
assert.equal(translate("ar", "products"), "منتجات");
for (const [english, arabic] of Object.entries(ar)) {
  assert.ok(arabic.trim(), `Empty Arabic translation: ${english}`);
  assert.equal(
    translate("en", english),
    english,
    `English changed: ${english}`,
  );
}
const normalize = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
const keys = new Set(Object.keys(ar).map(normalize));
const missing = new Set<string>();
function checkDirectory(directory: string) {
  for (const name of fs.readdirSync(directory)) {
    const file = path.join(directory, name);
    if (fs.statSync(file).isDirectory()) {
      checkDirectory(file);
      continue;
    }
    if (!file.endsWith(".tsx")) continue;
    const source = ts.createSourceFile(
      file,
      fs.readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    function visit(node: ts.Node) {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "t" &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0])
      ) {
        const text = normalize(node.arguments[0].text);
        if (text && !keys.has(text)) missing.add(`${file}: ${text}`);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}
checkDirectory("src/components");
checkDirectory("src/app");
assert.deepEqual([...missing], []);
assert.equal(
  translate("ar", "Quick add Strike Boxing Gloves"),
  "إضافة سريعة: قفازات سترايك للملاكمة",
);
assert.equal(
  translate("ar", "Choose Strike Boxing Gloves"),
  "اختر قفازات سترايك للملاكمة",
);
assert.equal(
  translate("ar", "Shopping bag, 2 items"),
  "حقيبة التسوّق، 2 منتجات",
);
assert.equal(
  translate("ar", "Results for “TMZ-42”"),
  "نتائج البحث عن «TMZ-42»",
);
assert.equal(translate("ar", "Gloves · Cobalt"), "قفازات · أزرق كوبالت");
assert.equal(translate("ar", "__proto__"), "__proto__");
assert.equal(translate("ar", "constructor"), "constructor");
assert.equal(
  translate("ar", "email: Invalid email address"),
  "البريد الإلكتروني: أدخل بريدًا إلكترونيًا صالحًا.",
);
assert.equal(translate("ar", "TMZ-42"), "TMZ-42");
assert.equal(translate("ar", "user@example.com"), "user@example.com");
console.log(
  `PASS ${Object.keys(ar).length} Arabic messages, English preservation, literal coverage and dynamic labels`,
);
