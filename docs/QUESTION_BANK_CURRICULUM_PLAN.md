# Curriculum-aligned question bank expansion

## Approved scope
- Grade band 3–5: at least 100 distinct questions in each current subject category.
- Grade band 5–7: at least 100 distinct questions in each current subject category.
- Preschool: expand separately with age-appropriate variety; no numeric minimum was specified.
- Preserve the production reference and do not merge or deploy without separate user approval.
- Do not change multiplayer room/player code, Supabase behavior, or room settings.

## Official source of truth
Use the current Iranian national textbooks for school year 1405–1406 from the Organization for Educational Research and Planning's official textbook portal:
- https://chap.sch.ir/
- https://chap.oerp.ir/

Use the books' table of contents, chapters, learning objectives, examples, and end-of-lesson activities to build an internal topic coverage map. Do not reproduce textbook passages or copyrighted questions verbatim; author original quiz questions aligned to the concepts and age level.

## Current baseline counts on this branch
Counts below are parsed from the existing question-bank arrays after the existing EXTRA_QUESTIONS merge is applied.

### Grades 3–5
| Subject | Current | Minimum | Additional needed |
|---|---:|---:|---:|
| Mathematics | 34 | 100 | 66 |
| Science | 41 | 100 | 59 |
| Persian | 26 | 100 | 74 |
| Religious education | 24 | 100 | 76 |
| Social studies | 72 | 100 | 28 |
| Logic and reasoning | 78 | 100 | 22 |

### Grades 5–7
| Subject | Current | Minimum | Additional needed |
|---|---:|---:|---:|
| Mathematics | 20 | 100 | 80 |
| Science | 20 | 100 | 80 |
| Persian | 20 | 100 | 80 |
| Social studies | 20 | 100 | 80 |
| Religious education | 20 | 100 | 80 |
| English | 20 | 100 | 80 |
| Arabic | 20 | 100 | 80 |
| Work and technology | 20 | 100 | 80 |
| Thinking and research | 20 | 100 | 80 |
| Logic and reasoning | 20 | 100 | 80 |

Total minimum new questions needed for the two school bands: 1,125.

### Preschool
Current bank: 121 questions distributed across 16 categories. Expand separately, emphasizing recognition, everyday reasoning, safety, emotions, health, nature, language, numbers, shapes, and patterns. Keep prompts short and concrete.

## Question quality requirements
1. Every question has exactly four distinct, plausible options and one unambiguous correct answer.
2. Difficulty is explicitly tagged easy, medium, or hard and is age-appropriate.
3. Coverage is balanced across the textbook's chapters/units; do not overfill a subject with generic trivia.
4. Avoid near-duplicates, paraphrase-only variants, repeated fact patterns, and answer-position patterns.
5. Use varied formats: concept understanding, application, comparison, inference, sequence, simple data interpretation, and real-life scenarios.
6. Avoid disputed, time-sensitive, culturally ambiguous, or curriculum-external facts unless clearly labeled as enrichment.
7. Validate Persian orthography, factual accuracy, answer index, distractors, and uniqueness.
8. Preserve the current six-field question tuple consumed by the app unless a separately tested schema migration is approved.

## Delivery and validation
- Add questions in subject- and grade-band-focused batches, with a source/topic coverage ledger.
- Run automated checks after every batch: per-subject minimum, exact four-option shape, distinct options, valid answer index, difficulty tag, exact and normalized near-duplicate checks.
- Add a regression assertion that room/player/Supabase functions remain unchanged from the approved baseline.
- Test the full question-selection flow and mobile performance on the isolated Render test service.
- Only after the user reviews the test build may the PR be merged to the production branch.
