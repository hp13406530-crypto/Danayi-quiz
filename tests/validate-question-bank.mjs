import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { QUESTIONS, PRESCHOOL_QUESTIONS, GRADE_5_7_QUESTIONS } from '../question-bank-balanced-v1.js';

const normalize = value => String(value ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

function validateBank(name, questions) {
  assert.ok(Array.isArray(questions) && questions.length > 0, name + ': bank must not be empty');
  const seen = new Set();
  for (const [index, q] of questions.entries()) {
    assert.ok(Array.isArray(q) && q.length >= 6, name + ': malformed question at ' + index);
    assert.ok(typeof q[0] === 'string' && q[0].trim(), name + ': missing category at ' + index);
    assert.ok(typeof q[2] === 'string' && q[2].trim(), name + ': missing prompt at ' + index);
    assert.ok(Array.isArray(q[3]) && q[3].length === 4, name + ': each question must have four options at ' + index);
    assert.ok(q[3].every(option => typeof option === 'string' && option.trim()), name + ': empty option at ' + index);
    assert.equal(new Set(q[3].map(normalize)).size, 4, name + ': duplicate options at ' + index);
    assert.ok(Number.isInteger(q[4]) && q[4] >= 0 && q[4] < 4, name + ': invalid answer index at ' + index);
    assert.ok(['easy', 'medium', 'hard'].includes(q[5]), name + ': missing or invalid difficulty at ' + index);
    const key = normalize(q[2]);
    assert.ok(!seen.has(key), name + ': duplicate prompt "' + q[2] + '"');
    seen.add(key);
  }
  return questions.length;
}

const counts = {
  grade3to5: validateBank('grade3to5', QUESTIONS),
  preschool: validateBank('preschool', PRESCHOOL_QUESTIONS),
  grade5to7: validateBank('grade5to7', GRADE_5_7_QUESTIONS)
};

const countByCategory = list => list.reduce((out, q) => {
  out[q[0]] = (out[q[0]] || 0) + 1;
  return out;
}, {});

const grade3Categories = countByCategory(QUESTIONS);
assert.equal(counts.grade3to5, 527, 'grade 3–5 bank count');
assert.equal(grade3Categories['ریاضی'], 87, 'grade 3–5 mathematics count');
assert.equal(grade3Categories['علوم'], 89, 'grade 3–5 science count');
assert.equal(grade3Categories['فارسی'], 76, 'grade 3–5 Persian count');
assert.equal(grade3Categories['دینی'], 75, 'grade 3–5 religious studies count');
assert.equal(grade3Categories['مطالعات اجتماعی'], 100, 'grade 3–5 social studies target count');
assert.equal(grade3Categories['هوش و منطق'], 100, 'expanded logic bank count');

assert.equal(counts.preschool, 368, 'preschool bank count');
const preschoolCategories = countByCategory(PRESCHOOL_QUESTIONS);
for (const [category, expected] of Object.entries({"شکل‌ها":24,"حروف فارسی":27,"عددها":31,"رنگ‌ها":22,"حیوانات":26,"طبیعت":24,"وسایل":21,"پیش‌دبستانی":22,"الگوها":23,"اندازه‌ها":21,"جهت‌ها":21,"بهداشت":21,"خوراکی‌ها":21,"ایمنی":22,"احساسات":22,"زندگی روزمره":20})) assert.equal(preschoolCategories[category], expected, 'preschool category count: ' + category);
for (const category of ["شکل‌ها","حروف فارسی","عددها","رنگ‌ها","حیوانات","طبیعت","وسایل","پیش‌دبستانی","الگوها","اندازه‌ها","جهت‌ها","بهداشت","خوراکی‌ها","ایمنی","احساسات","زندگی روزمره"]) {
  assert.ok(preschoolCategories[category] > 0, 'missing preschool category: ' + category);
}

const grade57Categories = countByCategory(GRADE_5_7_QUESTIONS);
assert.equal(counts.grade5to7, 464, 'grade 5–7 bank count');
for (const category of ['ریاضی', 'علوم', 'فارسی', 'مطالعات اجتماعی', 'دینی', 'انگلیسی', 'عربی', 'کار و فناوری', 'تفکر و پژوهش', 'هوش و منطق']) {
  assert.equal(grade57Categories[category], {"ریاضی":51,"علوم":50,"فارسی":47,"مطالعات اجتماعی":48,"دینی":45,"انگلیسی":46,"عربی":44,"کار و فناوری":43,"تفکر و پژوهش":45,"هوش و منطق":45}[category], 'grade 5–7 category count: ' + category);
}

const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
assert.match(app, /function shuffle\(a\).*for\(let i=out\.length-1;i>0;i--\)/s, 'Fisher–Yates shuffle must be used');
assert.match(app, /warmQuestionBank\(\)/, 'question bank must be warmed before start');
assert.match(app, /previousIndex>=0&&newCorrectIndex===previousIndex/, 'repeated question answer position must rotate');
assert.doesNotMatch(html, /age-over8|نسخه آزمایشی ۰٫۳/, 'obsolete age and footer labels must be removed');
assert.match(sw, /danayi-pwa-v26-modular-app-shell-20261220/, 'service worker cache version must be refreshed');
assert.match(html, /modulepreload[^>]+app\.js/, 'application module should be preloaded');

console.log('Question bank and PWA checks passed:', JSON.stringify(counts));
