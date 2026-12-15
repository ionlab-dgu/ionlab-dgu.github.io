#!/usr/bin/env node
// ION Lab Hub 아래에 Notion 데이터베이스 11개와 relation, 초기 항목, 보기를 만든다.
// 기준 스키마: notion/schema.mjs (HANDOFF v4.10 §5)
//
//   node scripts/notion-setup/create-databases.mjs --dry-run   # 출력만 (토큰 불필요)
//   node scripts/notion-setup/create-databases.mjs             # 실제 생성
//
// 환경 변수 (저장소 루트 .env에서 읽는다. 값은 절대 출력하지 않는다):
//   NOTION_SETUP_TOKEN, NOTION_HUB_PAGE_ID, NOTION_PI_USER_ID(선택: "재승인 필요" 보기용)
//
// 멱등: 같은 이름의 데이터베이스·속성·항목·보기가 이미 있으면 건너뛴다. 삭제는 하지 않는다.

import { writeFileSync } from 'node:fs';
import { Client } from '@notionhq/client';
import {
  databases,
  relations,
  views,
  topicFields,
  topicSubjects,
  fixedPages,
} from '../../notion/schema.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const IDS_PATH = `${ROOT}notion/database-ids.json`;
const DRY = process.argv.includes('--dry-run');

try {
  process.loadEnvFile(`${ROOT}.env`); // 내용은 읽기만 하고 출력하지 않는다
} catch {
  /* .env가 없어도 환경 변수로 줄 수 있다 */
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const byKey = Object.fromEntries(databases.map((d) => [d.key, d]));

// ── 속성 → API 형식 ─────────────────────────────────────────
function propSpec([, type, options]) {
  if (type === 'select') return { select: { options: options.map((name) => ({ name })) } };
  return { [type]: {} };
}
function propsPayload(db) {
  return Object.fromEntries(db.props.map((p) => [p[0], propSpec(p)]));
}

// ── dry-run ────────────────────────────────────────────────
if (DRY && process.argv.includes('--only-topics')) {
  for (const f of topicFields) {
    console.log(`■ ${f.title} / ${f.en}\n    한 줄 소개: ${f.intro}`);
    for (const [fid, title, en] of topicSubjects.filter((t) => t[0] === f.id)) {
      console.log(`    └ ${title} / ${en}  (상위 분야: ${f.title}, 한 줄 소개: 비움)`);
    }
  }
  process.exit(0);
}

if (DRY) {
  console.log('[dry-run] Notion에는 아무것도 쓰지 않습니다.\n');
  console.log(`1차: Hub 아래에 데이터베이스 ${databases.length}개 (relation 없이)\n`);
  for (const db of databases) {
    console.log(`■ ${db.title}  (${db.key}) — 속성 ${db.props.length}개`);
    for (const p of db.props) {
      const opt = p[2] ? `  [${p[2].join(' | ')}]` : '';
      console.log(`    - ${p[0]}: ${p[1]}${opt}`);
    }
  }
  console.log(`\n2차: relation ${relations.length}개`);
  for (const r of relations) {
    const arrow = r.reverse ? `↔ ${byKey[r.to].title}.${r.reverse} (dual)` : `→ ${byKey[r.to].title} (단방향)`;
    console.log(`    - ${byKey[r.from].title}.${r.name} ${arrow}${r.selfReference ? ' [자기 참조]' : ''}`);
  }
  console.log(`\n초기 항목`);
  console.log(`    - 연구 주제: 분야 ${topicFields.length}개 + 세부 주제 ${topicSubjects.length}개 (공개 범위=공개, 공개 승인=승인 요청)`);
  console.log(`    - 고정 페이지: ${fixedPages.map(([n, s]) => `${n}(${s})`).join(', ')} (공개 범위=공개, 공개 승인=작성 중)`);
  const viewTargets = databases.filter((d) => !d.noCommon);
  console.log(`\n보기: ${viewTargets.length}개 DB × ${views.length}개 = ${viewTargets.length * views.length}개`);
  for (const v of views) console.log(`    - ${v.name}: ${JSON.stringify(v.filter)}`);
  console.log(`\n환경 변수 상태(값은 출력하지 않음):`);
  for (const k of ['NOTION_SETUP_TOKEN', 'NOTION_HUB_PAGE_ID', 'NOTION_PI_USER_ID']) {
    console.log(`    - ${k}: ${process.env[k] ? '설정됨' : '비어 있음'}`);
  }
  console.log(`\n저장 위치: notion/database-ids.json`);
  process.exit(0);
}

// ── 실제 실행 ──────────────────────────────────────────────
const token = process.env.NOTION_SETUP_TOKEN;
const hub = process.env.NOTION_HUB_PAGE_ID;
if (!token || !hub) {
  console.error('NOTION_SETUP_TOKEN, NOTION_HUB_PAGE_ID가 필요합니다 (.env 또는 환경 변수).');
  process.exit(1);
}
const notion = new Client({ auth: token }); // SDK 기본 Notion-Version(2025-09-03): relation은 data_source_id만
const PI_ID = process.env.NOTION_PI_USER_ID || '';

// 요청 제한(평균 초당 3회)을 넘지 않도록 호출마다 간격을 둔다.
async function api(fn) {
  await sleep(380);
  try {
    return await fn();
  } catch (e) {
    // 토큰이 메시지에 섞이지 않도록 code/status만 남긴다.
    throw new Error(`Notion API 오류: ${e.code ?? ''} ${e.status ?? ''} ${String(e.message).slice(0, 300)}`);
  }
}

const plain = (arr) => (arr ?? []).map((t) => t.plain_text).join('');

// 기존 IDs 파일이 있으면 이어서 쓴다.
const ids = { databases: {} };

async function existingChildDatabases() {
  const found = {};
  let cursor;
  do {
    const res = await api(() => notion.blocks.children.list({ block_id: hub, start_cursor: cursor }));
    for (const b of res.results) if (b.type === 'child_database') found[b.child_database.title] = b.id;
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return found;
}

async function dataSourceIdOf(databaseId) {
  const d = await api(() => notion.databases.retrieve({ database_id: databaseId }));
  return d.data_sources[0].id;
}

async function createDatabases() {
  const existing = await existingChildDatabases();
  for (const db of databases) {
    let databaseId = existing[db.title];
    let created = false;
    if (databaseId) {
      console.log(`= ${db.title}: 이미 있음, 건너뜀`);
    } else {
      const res = await api(() =>
        notion.databases.create({
          parent: { type: 'page_id', page_id: hub },
          title: [{ type: 'text', text: { content: db.title } }],
          initial_data_source: { properties: propsPayload(db) },
        }),
      );
      databaseId = res.id;
      created = true;
      console.log(`+ ${db.title}: 생성`);
    }
    ids.databases[db.key] = {
      title: db.title,
      database_id: databaseId,
      data_source_id: await dataSourceIdOf(databaseId),
      created,
    };
  }
}

async function addRelations() {
  const props = {};
  for (const db of databases) {
    const ds = await api(() => notion.dataSources.retrieve({ data_source_id: ids.databases[db.key].data_source_id }));
    props[db.key] = ds.properties;
  }
  for (const r of relations) {
    const label = `${byKey[r.from].title}.${r.name}`;
    if (props[r.from][r.name]) {
      console.log(`= relation ${label}: 이미 있음, 건너뜀`);
      continue;
    }
    const target = ids.databases[r.to].data_source_id;
    const relation = r.reverse
      ? { data_source_id: target, dual_property: { synced_property_name: r.reverse } }
      : { data_source_id: target, single_property: {} };
    await api(() =>
      notion.dataSources.update({
        data_source_id: ids.databases[r.from].data_source_id,
        properties: { [r.name]: { relation } },
      }),
    );
    console.log(`+ relation ${label}`);
  }
}

async function pageTitles(key, titleProp) {
  const titles = new Map();
  let cursor;
  do {
    const res = await api(() =>
      notion.dataSources.query({ data_source_id: ids.databases[key].data_source_id, start_cursor: cursor }),
    );
    for (const p of res.results) titles.set(plain(p.properties?.[titleProp]?.title), p.id);
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return titles;
}

const txt = (s) => ({ rich_text: [{ type: 'text', text: { content: s } }] });
const ttl = (s) => ({ title: [{ type: 'text', text: { content: s } }] });
const sel = (s) => ({ select: { name: s } });

async function seed() {
  // 연구 주제: 분야 → 세부 주제
  const have = await pageTitles('topics', '주제명');
  const fieldPageId = {};
  const topicDs = ids.databases.topics.data_source_id;
  for (const f of topicFields) {
    if (have.has(f.title)) {
      fieldPageId[f.id] = have.get(f.title);
      console.log(`= 연구 주제 "${f.title}": 이미 있음`);
      continue;
    }
    const p = await api(() =>
      notion.pages.create({
        parent: { type: 'data_source_id', data_source_id: topicDs },
        properties: {
          주제명: ttl(f.title),
          구분: sel('분야'),
          영문명: txt(f.en),
          '한 줄 소개': txt(f.intro),
          '공개 범위': sel('공개'),
          '공개 승인': sel('승인 요청'),
        },
      }),
    );
    fieldPageId[f.id] = p.id;
    console.log(`+ 연구 주제(분야) ${f.title}`);
  }
  for (const [field, title, en, keywords] of topicSubjects) {
    if (have.has(title)) {
      console.log(`= 연구 주제 "${title}": 이미 있음`);
      continue;
    }
    await api(() =>
      notion.pages.create({
        parent: { type: 'data_source_id', data_source_id: topicDs },
        properties: {
          주제명: ttl(title),
          구분: sel('세부 주제'),
          영문명: txt(en),
          키워드: txt(keywords),
          '상위 분야': { relation: [{ id: fieldPageId[field] }] },
          '공개 범위': sel('공개'),
          '공개 승인': sel('승인 요청'),
        },
      }),
    );
    console.log(`+ 연구 주제(세부) ${title}`);
  }

  // 고정 페이지
  const haveP = await pageTitles('pages', '페이지 이름');
  for (const [name, slug] of fixedPages) {
    if (haveP.has(name)) {
      console.log(`= 고정 페이지 "${name}": 이미 있음`);
      continue;
    }
    await api(() =>
      notion.pages.create({
        parent: { type: 'data_source_id', data_source_id: ids.databases.pages.data_source_id },
        properties: {
          '페이지 이름': ttl(name),
          slug: txt(slug),
          '공개 범위': sel('공개'),
          '공개 승인': sel('작성 중'),
        },
      }),
    );
    console.log(`+ 고정 페이지 ${name}`);
  }
}

function resolvePI(filter) {
  return JSON.parse(JSON.stringify(filter).replaceAll('{PI}', PI_ID));
}

async function createViews() {
  const unfilled = [];
  for (const db of databases.filter((d) => !d.noCommon)) {
    const { database_id, data_source_id } = ids.databases[db.key];
    const listed = await api(() => notion.views.list({ database_id }));
    // views.list는 ID만 돌려주므로 이름은 retrieve로 확인한다.
    const have = new Set();
    for (const { id } of listed.results ?? []) {
      const full = await api(() => notion.views.retrieve({ view_id: id }));
      have.add(full.name);
    }
    for (const v of views) {
      if (have.has(v.name)) {
        console.log(`= 보기 ${db.title}/${v.name}: 이미 있음`);
        continue;
      }
      if (JSON.stringify(v.filter).includes('{PI}') && !PI_ID) {
        unfilled.push(`${db.title}/${v.name}`);
        continue;
      }
      await api(() =>
        notion.views.create({
          database_id,
          data_source_id,
          name: v.name,
          type: 'table',
          filter: resolvePI(v.filter),
        }),
      );
      console.log(`+ 보기 ${db.title}/${v.name}`);
    }
  }
  if (unfilled.length) {
    console.log(`\n! NOTION_PI_USER_ID가 없어 건너뛴 보기 ${unfilled.length}개 (값 설정 후 다시 실행하면 만들어집니다).`);
  }
}

async function reportPICandidates() {
  // 이름과 ID만 보여준다 (이메일은 출력하지 않는다).
  const res = await api(() => notion.users.list({}));
  console.log('\nNotion 사용자 (person 유형, 이름 / ID) — PI의 ID를 .env의 NOTION_PI_USER_ID에 넣으세요:');
  for (const u of res.results.filter((x) => x.type === 'person')) console.log(`    - ${u.name} / ${u.id}`);
}

await createDatabases();
const clean = Object.fromEntries(
  Object.entries(ids.databases).map(([k, { created, ...rest }]) => [k, rest]),
);
writeFileSync(IDS_PATH, JSON.stringify({ databases: clean }, null, 2) + '\n');
await addRelations();
await seed();
await createViews();
await reportPICandidates();
console.log('\n완료: notion/database-ids.json 저장');
