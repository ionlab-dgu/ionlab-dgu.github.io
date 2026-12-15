#!/usr/bin/env node
// Notion의 11개 데이터베이스를 notion/schema.mjs와 비교한다.
// 속성 이름·유형·선택지, relation 대상과 반대쪽 이름을 확인하고 불일치를 보고한다.
//   node scripts/notion-setup/verify-databases.mjs
// 환경 변수: NOTION_SETUP_TOKEN (.env에서 읽음, 출력하지 않음)

import { readFileSync } from 'node:fs';
import { Client } from '@notionhq/client';
import { databases, relations, views } from '../../notion/schema.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
try {
  process.loadEnvFile(`${ROOT}.env`);
} catch {
  /* 환경 변수로 줄 수도 있다 */
}
if (!process.env.NOTION_SETUP_TOKEN) {
  console.error('NOTION_SETUP_TOKEN이 필요합니다.');
  process.exit(1);
}
const notion = new Client({ auth: process.env.NOTION_SETUP_TOKEN });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ids = JSON.parse(readFileSync(`${ROOT}notion/database-ids.json`, 'utf8')).databases;
const byKey = Object.fromEntries(databases.map((d) => [d.key, d]));
const keyOfDs = Object.fromEntries(Object.entries(ids).map(([k, v]) => [v.data_source_id, k]));

const problems = [];
const bad = (msg) => problems.push(msg);

const actual = {};
for (const db of databases) {
  const entry = ids[db.key];
  if (!entry) {
    bad(`${db.title}: database-ids.json에 없음`);
    continue;
  }
  await sleep(380);
  const ds = await notion.dataSources.retrieve({ data_source_id: entry.data_source_id });
  actual[db.key] = ds.properties;
}

for (const db of databases) {
  const props = actual[db.key];
  if (!props) continue;
  for (const [name, type, options] of db.props) {
    const p = props[name];
    if (!p) {
      bad(`${db.title}.${name}: 속성 없음`);
      continue;
    }
    if (p.type !== type) bad(`${db.title}.${name}: 유형 ${p.type} (기대 ${type})`);
    if (type === 'select') {
      const got = p.select.options.map((o) => o.name);
      if (JSON.stringify(got) !== JSON.stringify(options)) {
        bad(`${db.title}.${name}: 선택지 [${got.join(', ')}] (기대 [${options.join(', ')}])`);
      }
    }
  }
}

for (const r of relations) {
  const label = `${byKey[r.from].title}.${r.name}`;
  const p = actual[r.from]?.[r.name];
  if (!p) {
    bad(`${label}: relation 없음`);
    continue;
  }
  if (p.type !== 'relation') {
    bad(`${label}: 유형 ${p.type} (기대 relation)`);
    continue;
  }
  const rel = p.relation;
  if (rel.data_source_id !== ids[r.to].data_source_id) {
    bad(`${label}: 대상 ${byKey[keyOfDs[rel.data_source_id]]?.title ?? rel.data_source_id} (기대 ${byKey[r.to].title})`);
  }
  if (r.reverse) {
    if (rel.type !== 'dual_property') {
      bad(`${label}: 단방향임 (기대 양방향)`);
      continue;
    }
    const synced = Object.values(actual[r.to] ?? {}).find((x) => x.id === rel.dual_property.synced_property_id);
    if (!synced) bad(`${label}: 반대쪽 속성을 찾지 못함`);
    else if (synced.name !== r.reverse) bad(`${label}: 반대쪽 이름 "${synced.name}" (기대 "${r.reverse}")`);
  } else if (rel.type !== 'single_property') {
    bad(`${label}: 양방향임 (기대 단방향)`);
  }
}

// 보기: 학회·저널을 뺀 DB마다 schema.mjs의 보기가 정확히 1개씩 있어야 한다 (중복 포함 검출).
for (const db of databases.filter((d) => !d.noCommon)) {
  const entry = ids[db.key];
  if (!entry) continue;
  await sleep(380);
  const listed = await notion.views.list({ database_id: entry.database_id });
  const names = [];
  for (const { id } of listed.results ?? []) {
    await sleep(380);
    names.push((await notion.views.retrieve({ view_id: id })).name);
  }
  for (const v of views) {
    const n = names.filter((x) => x === v.name).length;
    if (n !== 1) bad(`${db.title}: 보기 "${v.name}" ${n}개 (기대 1개)`);
  }
}

const relCount = relations.length;
console.log(`데이터베이스 ${Object.keys(actual).length}/${databases.length}개, relation ${relCount}개, 보기 ${databases.filter((d) => !d.noCommon).length * views.length}개 확인`);
if (problems.length) {
  console.log(`\n불일치 ${problems.length}건:`);
  for (const p of problems) console.log(`  - ${p}`);
  process.exit(1);
}
console.log('불일치 0건');
