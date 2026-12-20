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
assert.equal(counts.grade3to5, 417, 'grade 3–5 bank should include four curated expansion batches');
assert.equal(grade3Categories['مطالعات اجتماعی'], 96, 'grade 3–5 social studies expansion count');
assert.equal(grade3Categories['هوش و منطق'], 100, 'expanded logic bank count');

assert.equal(counts.preschool, 201, 'preschool bank should include four curated expansions');
const preschoolCategories = countByCategory(PRESCHOOL_QUESTIONS);
for (const category of ['خوراکی‌ها', 'ایمنی', 'احساسات', 'زندگی روزمره']) {
  assert.ok(preschoolCategories[category] > 0, 'missing preschool category: ' + category);
}

const grade57Categories = countByCategory(GRADE_5_7_QUESTIONS);
assert.equal(counts.grade5to7, 330, 'grade 5–7 bank should include two curated expansion batches');
for (const category of ['ریاضی', 'علوم', 'فارسی', 'مطالعات اجتماعی', 'دینی', 'انگلیسی', 'عربی', 'کار و فناوری', 'تفکر و پژوهش', 'هوش و منطق']) {
  assert.equal(grade57Categories[category], 33, 'grade 5–7 category must contain 33 questions after four batches: ' + category);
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
