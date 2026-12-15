// Notion 데이터 모델의 단일 기준 (HANDOFF v4.10 §5).
// 생성 스크립트·검증 스크립트·이후 Astro content schema가 모두 이 파일을 읽습니다.
// 속성 형식: [이름, 유형, 선택지?]  (선택지는 select만)

const T = {
  title: 'title',
  text: 'rich_text',
  select: 'select',
  number: 'number',
  date: 'date',
  files: 'files',
  url: 'url',
  check: 'checkbox',
  people: 'people',
  editor: 'last_edited_by',
};

/** 공통 속성 (학회·저널 제외). 제목 속성은 데이터베이스마다 다르므로 여기 없다. */
export const commonProps = [
  ['slug', T.text],
  ['공개 범위', T.select, ['공개', '내부']],
  ['공개 승인', T.select, ['작성 중', '승인 요청', '승인', '보류']],
  ['마지막 수정자', T.editor],
  ['대표 표시', T.check],
  ['표시 순서', T.number],
];

const withCommon = (own) => [...own, ...commonProps];

export const databases = [
  {
    key: 'people',
    title: '사람',
    props: withCommon([
      ['이름', T.title],
      ['영문 이름', T.text],
      ['Notion 계정', T.people],
      ['구분', T.select, ['교수', '박사', '석박통합', '석사', '학석사연계', '학부연구생', '인턴']],
      ['재학 상태', T.select, ['재학', '휴학', '졸업']],
      ['입학일', T.date],
      ['졸업일', T.date],
      ['사진', T.files],
      ['소개', T.text],
      ['GitHub', T.url],
      ['Scholar', T.url],
      ['홈페이지', T.url],
      ['졸업 후 진로', T.text],
      ['사진 공개 동의', T.check],
      ['진로 공개 동의', T.check],
    ]),
  },
  {
    key: 'papers',
    title: '논문',
    props: withCommon([
      ['제목', T.title],
      ['저자 목록', T.text],
      ['연도', T.number],
      ['상태', T.select, ['심사 중', 'preprint', '채택', '게재']],
      ['발표 형태', T.select, ['Oral', 'Spotlight', 'Poster']],
      ['색인', T.select, ['SCIE', 'SSCI', 'ESCI', 'SCOPUS', 'KCI']],
      ['JCR 분위', T.select, ['Q1', 'Q2', 'Q3', 'Q4']],
      ['JCR 상위 백분율', T.number],
      ['Impact Factor', T.number],
      ['지표 기준연도', T.number],
      ['PDF', T.url],
      ['arXiv', T.url],
      ['Code', T.url],
      ['DOI', T.url],
      ['Poster', T.url],
      ['Slides', T.url],
      ['초안 링크', T.url],
      ['BibTeX', T.text],
      ['수상', T.text],
      ['한 줄 요약', T.text],
      ['Abstract', T.text],
      ['대표 그림', T.files],
    ]),
  },
  {
    key: 'orgs',
    title: '기관',
    props: withCommon([
      ['기관명', T.title],
      ['영문명', T.text],
      ['로고', T.files],
      ['유형', T.select, ['정부', '기업', '연구소', '대학']],
      ['웹사이트', T.url],
      ['Collaborators 표시', T.check],
    ]),
  },
  {
    key: 'grants',
    title: '과제', // 금액 속성은 만들지 않는다
    props: withCommon([
      ['과제명', T.title],
      ['영문명', T.text],
      ['사업명', T.text],
      ['기간', T.date],
      ['연구실의 역할', T.select, ['책임', '공동']],
      ['진행 상태', T.select, ['예정', '진행', '종료']],
      ['공개 요약', T.text],
      ['대표 이미지', T.files],
    ]),
  },
  {
    key: 'milestones',
    title: '이정표',
    props: withCommon([
      ['제목', T.title],
      ['날짜', T.date],
      ['유형', T.select, ['입학', '졸업', '채택', '게재', '과제 선정', '수상', '취업', '행사']],
      ['본문', T.text],
      ['외부 링크', T.url],
      ['상단 고정', T.check],
      ['대표 사진', T.files],
      ['News 제외', T.check],
    ]),
  },
  {
    key: 'topics',
    title: '연구 주제',
    props: withCommon([
      ['주제명', T.title],
      ['구분', T.select, ['분야', '세부 주제']],
      ['영문명', T.text],
      ['한 줄 소개', T.text],
      ['대표 이미지', T.files],
      ['대표 미디어', T.files],
      ['키워드', T.text],
    ]),
  },
  {
    key: 'courses',
    title: '강의',
    props: withCommon([
      ['과목명', T.title],
      ['영문명', T.text],
      ['학기', T.text],
      ['수준', T.select, ['학부', '대학원']],
      ['설명', T.text],
      ['자료 링크', T.url],
    ]),
  },
  {
    key: 'ip',
    title: '지식재산',
    props: withCommon([
      ['명칭', T.title],
      ['유형', T.select, ['특허 출원', '특허 등록', '프로그램 등록', '기술이전']],
      ['번호', T.text],
      ['출원일', T.date],
      ['등록일·계약일', T.date],
      ['발명자·참여자', T.text],
    ]),
  },
  {
    key: 'albums',
    title: '앨범',
    props: withCommon([
      ['행사명', T.title],
      ['날짜', T.date],
      ['사진', T.files],
      ['캡션', T.text],
      ['공개 동의 확인', T.check],
    ]),
  },
  {
    // 참조 데이터: 공통 속성 중 마지막 수정자만 둔다.
    key: 'venues',
    title: '학회·저널',
    noCommon: true,
    props: [
      ['정식 명칭', T.title],
      ['약칭', T.text],
      ['유형', T.select, ['학회', '저널', '워크숍', '프리프린트']],
      ['구분', T.select, ['국제', '국내']],
      ['등급·비고', T.text],
      ['웹사이트', T.url],
      ['마지막 수정자', T.editor],
    ],
  },
  {
    key: 'pages',
    title: '고정 페이지',
    props: withCommon([['페이지 이름', T.title]]),
  },
];

/**
 * relation (2차). reverse가 null이면 단방향.
 * 속성 이름이 곧 키이므로 각 데이터베이스 안에서 중복되면 안 된다 (검증 스크립트가 확인).
 */
export const relations = [
  { from: 'people', name: '연구 주제', to: 'topics', reverse: '관련 구성원' },
  { from: 'papers', name: '연구실 저자', to: 'people', reverse: '논문' },
  { from: 'papers', name: '연구 주제', to: 'topics', reverse: '관련 논문' },
  { from: 'papers', name: '학회·저널', to: 'venues', reverse: '논문' },
  { from: 'papers', name: '사사 과제', to: 'grants', reverse: '관련 논문' },
  { from: 'grants', name: '지원 기관', to: 'orgs', reverse: '과제' },
  { from: 'grants', name: '참여 인원', to: 'people', reverse: '참여 과제' },
  { from: 'milestones', name: '관련 사람', to: 'people', reverse: '이정표' },
  { from: 'milestones', name: '관련 논문', to: 'papers', reverse: '이정표' },
  { from: 'milestones', name: '관련 과제', to: 'grants', reverse: '이정표' },
  { from: 'milestones', name: '관련 앨범', to: 'albums', reverse: '관련 이정표' },
  { from: 'topics', name: '대표 논문', to: 'papers', reverse: null },
  { from: 'topics', name: '상위 분야', to: 'topics', reverse: '하위 주제', selfReference: true },
  { from: 'ip', name: '연구실 참여자', to: 'people', reverse: '지식재산' },
  { from: 'ip', name: '관련 과제', to: 'grants', reverse: '지식재산' },
  { from: 'ip', name: '관련 논문', to: 'papers', reverse: '지식재산' },
  { from: 'ip', name: '이전 대상', to: 'orgs', reverse: '기술이전' },
];

/** 학회·저널을 제외한 DB마다 만드는 보기. {PI}는 NOTION_PI_USER_ID로 치환. */
export const views = [
  {
    name: '승인 요청',
    filter: { property: '공개 승인', select: { equals: '승인 요청' } },
  },
  {
    name: '재승인 필요',
    filter: {
      and: [
        { property: '공개 승인', select: { equals: '승인' } },
        { property: '마지막 수정자', last_edited_by: { does_not_contain: '{PI}' } },
      ],
    },
  },
];

// ── 초기 항목 ────────────────────────────────────────────────

// 분야 3개와 세부 주제 12개 (PI 확정). 세부 주제의 한 줄 소개는 비워 둔다.
export const topicFields = [
  {
    id: 'gen',
    title: '제어 가능한 생성 모델',
    en: 'Controllable Generative Models',
    intro: '이미지, 영상, 언어, 시계열을 원하는 조건대로 생성하고, 그 과정을 이해하고 제어하는 방법을 연구합니다.',
  },
  {
    id: 'eff',
    title: '효율적·온디바이스 AI',
    en: 'Efficient & On-Device AI',
    intro: '대규모 모델과 local SLM을 적은 연산과 메모리로 학습하고, 기기 위에서 실행하는 방법을 연구합니다.',
  },
  {
    id: 'net',
    title: '그래프·네트워크 지능',
    en: 'Graph & Networked Intelligence',
    intro: '여러 모델과 장치가 그래프와 네트워크로 연결되어 협업하고 학습하는 방법을 연구합니다.',
  },
];

// [분야 id, 주제명, 영문명, 키워드]
export const topicSubjects = [
  ['gen', '다중 이벤트·속성 전이 영상 생성', 'Multi-Event & Attribute-Transition Video Generation', 'video, text-to-video, multi-event, temporal'],
  ['gen', '이미지 편집·스타일 전이·가상 착용', 'Image Editing, Style Transfer & Virtual Try-On', 'image-to-image, editing, style, try-on'],
  ['gen', '조건부 시계열 생성', 'Conditional Time-Series Generation', 'time series, financial, volatility'],
  ['gen', '확산 언어 모델', 'Diffusion Language Models', 'diffusion language, diffusion llm'],
  ['eff', 'Local SLM', 'Local Small Language Models', 'small language model, slm, on-device'],
  ['eff', '모델 압축 (양자화·희소화)', 'Model Compression (Quantization & Sparsification)', 'quantization, compression, pruning, sparsification, distillation'],
  ['eff', '생성 모델 가속 (sparse cache·attention)', 'Accelerating Generative Models', 'cache, caching, sparse attention, acceleration'],
  ['eff', '뉴로모픽·SNN', 'Neuromorphic Computing & SNNs', 'spiking, neuromorphic, snn'],
  ['net', 'Local SLM 멀티에이전트 협업', 'Multi-Agent Collaboration of Local SLMs', 'multi-agent, agent, collaboration, communication'],
  ['net', '그래프 학습·인과 그래프', 'Graph Learning & Causal Graphs', 'graph, gnn, causal'],
  ['net', '연합·분산 학습', 'Federated & Distributed Learning', 'federated, distributed, split learning'],
  ['net', '무선·UAV 네트워크', 'Wireless & UAV Networks', 'uav, wireless, fanet'],
];

export const fixedPages = [
  ['Home 소개', 'home-intro'],
  ['Research 소개', 'research-intro'],
  ['Contact', 'contact'],
  ['Join Us', 'join'],
];
