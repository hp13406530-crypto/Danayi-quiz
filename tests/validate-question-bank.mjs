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
assert.equal(counts.grade3to5, 600, 'grade 3–5 bank count');
assert.equal(grade3Categories['ریاضی'], 100, 'grade 3–5 mathematics count');
assert.equal(grade3Categories['علوم'], 100, 'grade 3–5 science count');
assert.equal(grade3Categories['فارسی'], 100, 'grade 3–5 Persian count');
assert.equal(grade3Categories['دینی'], 100, 'grade 3–5 religious studies count');
assert.equal(grade3Categories['مطالعات اجتماعی'], 100, 'grade 3–5 social studies target count');
assert.equal(grade3Categories['هوش و منطق'], 100, 'expanded logic bank count');

assert.equal(counts.preschool, 544, 'preschool bank count');
const preschoolCategories = countByCategory(PRESCHOOL_QUESTIONS);
for (const [category, expected] of Object.entries({"شکل‌ها":35,"حروف فارسی":38,"عددها":42,"رنگ‌ها":33,"حیوانات":37,"طبیعت":35,"وسایل":33,"پیش‌دبستانی":33,"الگوها":33,"اندازه‌ها":32,"جهت‌ها":32,"بهداشت":32,"خوراکی‌ها":32,"ایمنی":33,"احساسات":33,"زندگی روزمره":31})) assert.equal(preschoolCategories[category], expected, 'preschool category count: ' + category);
for (const category of ["شکل‌ها","حروف فارسی","عددها","رنگ‌ها","حیوانات","طبیعت","وسایل","پیش‌دبستانی","الگوها","اندازه‌ها","جهت‌ها","بهداشت","خوراکی‌ها","ایمنی","احساسات","زندگی روزمره"]) {
  assert.ok(preschoolCategories[category] > 0, 'missing preschool category: ' + category);
}

const grade57Categories = countByCategory(GRADE_5_7_QUESTIONS);
assert.equal(counts.grade5to7, 582, 'grade 5–7 bank count');
for (const category of ['ریاضی', 'علوم', 'فارسی', 'مطالعات اجتماعی', 'دینی', 'انگلیسی', 'عربی', 'کار و فناوری', 'تفکر و پژوهش', 'هوش و منطق']) {
  assert.equal(grade57Categories[category], {"ریاضی":63,"علوم":62,"فارسی":59,"مطالعات اجتماعی":60,"دینی":57,"انگلیسی":57,"عربی":55,"کار و فناوری":55,"تفکر و پژوهش":57,"هوش و منطق":57}[category], 'grade 5–7 category count: ' + category);
}

const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
assert.match(app, /function shuffle\(a\).*for\(let i=out\.length-1;i>0;i--\)/s, 'Fisher–Yates shuffle must be used');
assert.match(app, /warmQuestionBank\(\)/, 'question bank must be warmed before start');
assert.match(app, /previousIndex>=0&&newCorrectIndex===previousIndex/, 'repeated question answer position must rotate');
assert.doesNotMatch(html, /age-over8|نسخه آزمایشی ۰٫۳/, 'obsolete age and footer labels must be removed');
assert.match(sw, /danayi-pwa-v31-push-20261222/, 'service worker cache version must match the v31 push build');
assert.match(app, /under7:\[\['شکل‌ها'/, 'preschool age group must expose its dedicated category set');
assert.match(app, /grade3_5:\[\['هوش و منطق'/, 'grades 3–5 must expose their category set');
assert.match(app, /grade5_7:\[\['هوش و منطق'/, 'grades 5–7 must expose their category set');
assert.match(app, /ageGroup==='under7'\?bankModule\.PRESCHOOL_QUESTIONS:ageGroup==='grade5_7'\?bankModule\.GRADE_5_7_QUESTIONS:bankModule\.QUESTIONS/, 'selected age group must load its own bank');
assert.match(app, /const historyKey='danayi_recent_'\+ageGroup/, 'question history must be separated by age group');
assert.match(app, /if\(fresh\.length===0\)/, 'a new question cycle must start only after the current source is exhausted');
assert.match(app, /matchQuestions=shuffle\(matchQuestions\)/, 'questions from different categories must be interleaved');
assert.match(app, /startTransitionCountdown\(3,true\)/, 'next question must wait for the three-second transition');
assert.match(app, /if\(!online\)\{\s*if\(!options\.practice\)return;\s*isHost=true;players\[playerId\]/, 'offline practice mode must assign the local player as host');
assert.match(app, /kind:'room'.*status:'waiting'/, 'created rooms must advertise themselves in the shared directory');
assert.match(app, /quiz-room-directory-v1/, 'all devices must subscribe to the shared room directory');
assert.match(app, /event:'room-join-request'/, 'players must send a join request instead of joining immediately');
assert.match(app, /event:'room-join-decision'/, 'host approval or rejection must be broadcast to the requesting player');
assert.match(app, /await joinRoom\(\{approved:true,room:info\}\)/, 'players must join the game channel only after host approval');
assert.match(html, /id="joinBtn">🏡 ساخت اتاق/, 'the primary setup action must create a room');
assert.match(html, /id="practiceBtn">🎯 تمرین انفرادی/, 'solo practice must remain available');
assert.match(html, /id="roomDirectory"/, 'the shared room list must be visible on the setup screen');
assert.doesNotThrow(() => new Function(app.replace(/^export function startApp/, 'function startApp')), 'app.js must parse as valid JavaScript');

assert.match(app, /if\(!online\)\{players\[playerId\]\.score=scores\[playerId\];renderScores\(\);questionAnswers\.add\(playerId\);checkAllPlayersAnswered\(\);return;\}/, 'practice timer expiry must enter the shared three-second transition');
assert.match(app, /if\(!online\)\{\s*\/\/ Practice mode has exactly one required responder: the local player\.\s*requiredAnswerIds=\[playerId\];/, 'practice mode must only wait for the local player');
assert.match(app, /const required=online\?\(requiredAnswerIds\.length\?requiredAnswerIds:\[playerId\]\):\[playerId\]/, 'practice completion must not wait for remote players');
assert.match(app, /channel\.send\(\{type:'broadcast',event:'answered',payload:\{id:playerId,index:qIndex\}\}\);\s*if\(isHost\)\{players\[playerId\]\.score=scores\[playerId\]\|\|0;renderScores\(\);questionAnswers\.add\(playerId\);checkAllPlayersAnswered\(\);\}/, 'online answers must be broadcast and host answers must enter the shared transition');

assert.match(html, /modulepreload[^>]+app\.js/, 'application module should be preloaded');

console.log('Question bank and PWA checks passed:', JSON.stringify(counts));
