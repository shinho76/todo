/* ═══════════════════════════════════════════════════════
   My Tasks — script.js
   기능: 할 일 CRUD, 카테고리/필터/정렬, 드래그앤드롭,
         다크모드, 내보내기/가져오기, Undo, 접근성, 성능 최적화
   ═══════════════════════════════════════════════════════ */

/* ────────────────────────────────────────────────────────
   📌 상수 — localStorage 키
   ──────────────────────────────────────────────────────── */
const STORAGE_KEY        = 'my-tasks';
const STORAGE_FILTER_KEY = 'my-tasks-filter';
const STORAGE_THEME_KEY  = 'my-tasks-theme';
const STORAGE_SORT_KEY     = 'my-tasks-sort';
const STORAGE_KEYWORDS_KEY = 'my-tasks-keywords';

/* ────────────────────────────────────────────────────────
   📌 상수 — 카테고리 정의
   ──────────────────────────────────────────────────────── */
const CATEGORIES = {
  work:     { label: '업무', cls: 'cat-work'     },
  personal: { label: '개인', cls: 'cat-personal' },
  study:    { label: '공부', cls: 'cat-study'    },
  family:   { label: '가족', cls: 'cat-family'   },
  dev:      { label: '개발', cls: 'cat-dev'      },
};

/* ────────────────────────────────────────────────────────
   📌 상수 — 카테고리별 기본 키워드
   ──────────────────────────────────────────────────────── */
const DEFAULT_KEYWORDS = {
  work:     ['회의', '미팅', '보고서', '이메일', '메일', '클라이언트', '고객',
             '마감', '기획', '발표', '출장', '계약', '결재', '업무',
             '프레젠테이션', '거래처', '자료', '제안서'],
  personal: ['쇼핑', '장보기', '운동', '헬스', '친구', '병원',
             '약속', '여행', '청소', '요리', '식사', '산책', '휴가',
             '개인', '취미', '모임'],
  study:    ['공부', '강의', '시험', '책', '독서', '숙제', '과제',
             '학습', '복습', '예습', '수업', '강좌', '자격증',
             '어학', '토익', '논문', '연구'],
  family:   ['가족', '엄마', '아빠', '부모님', '아이', '자녀', '형제', '자매',
             '남편', '아내', '할머니', '할아버지', '명절', '제사', '가족행사'],
  dev:      ['개발', '코딩', '프로그래밍', '버그', '배포', '코드', 'PR', 'Git',
             '리뷰', '테스트', 'API', '데이터베이스', 'DB', '서버', '프론트',
             '백엔드', '리팩토링', '문서화'],
};

/* ────────────────────────────────────────────────────────
   📌 상수 — 정렬 함수 맵
   key: sortMode 값  |  value: Array.sort 비교 함수
   ──────────────────────────────────────────────────────── */
const SORT_FNS = {
  'date-desc': (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  'date-asc':  (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  // 예정일 순: 없음/someday는 맨 뒤, 지연 → 오늘 → 미래 → someday → null
  'due': (a, b) => {
    const rank = d => {
      if (!d) return 9999;
      if (d === 'someday') return 9998;
      const diff = Math.round((new Date(d) - new Date(new Date().toDateString())) / 86_400_000);
      return diff; // 음수(지연)가 먼저
    };
    return rank(a.dueDate) - rank(b.dueDate);
  },
  // 카테고리 선언 순서(work→personal→study) 기준 정렬
  'category':  (a, b) =>
    Object.keys(CATEGORIES).indexOf(a.category) -
    Object.keys(CATEGORIES).indexOf(b.category),
  // 한국어 로케일 기준 가나다순
  'az':        (a, b) => a.text.localeCompare(b.text, 'ko-KR'),
  // 수동 정렬: tasks 배열 순서 유지 (비교 없음)
  'manual':    () => 0,
};

/* ────────────────────────────────────────────────────────
   📌 상수 — 오늘의 격언 (날짜 기반으로 매일 자동 교체)
   ──────────────────────────────────────────────────────── */
const QUOTES = [
  { text: '천 리 길도 한 걸음부터',                     author: '노자'       },
  { text: '시작이 반이다',                               author: '아리스토텔레스' },
  { text: '오늘 할 수 있는 일을 내일로 미루지 마라',     author: '벤자민 프랭클린' },
  { text: '작은 일에 충실한 사람이 큰 일에도 충실하다', author: '성경'       },
  { text: '실패는 성공의 어머니다',                      author: '에디슨'     },
  { text: '집중력은 성공의 열쇠',                        author: '빌 게이츠'  },
  { text: '매일 조금씩 나아지는 것이 중요하다',          author: '카이젠 철학' },
  { text: '생각하는 대로 살지 않으면 사는 대로 생각하게 된다', author: '폴 부르제' },
  { text: '인내는 쓰지만 그 열매는 달다',                author: '루소'       },
  { text: '할 수 있다고 믿는 사람이 결국 해낸다',        author: '헨리 포드'  },
  { text: '지금 이 순간이 가장 중요한 순간이다',          author: '톨스토이'   },
  { text: '꿈을 꾸는 사람이 세상을 바꾼다',              author: '마틴 루터 킹' },
];

/* ────────────────────────────────────────────────────────
   📌 상수 — 완료율별 응원 메시지
   ──────────────────────────────────────────────────────── */
const ENCOURAGEMENTS = [
  { min: 100, msg: '🎉 완벽해요! 오늘 모든 할 일을 완료했어요!' },
  { min: 75,  msg: '🔥 거의 다 왔어요! 마지막 스퍼트!' },
  { min: 50,  msg: '💪 절반 이상 완료! 훌륭해요!' },
  { min: 25,  msg: '🌱 좋은 출발이에요! 계속 해봐요!' },
  { min: 1,   msg: '✨ 시작이 반! 화이팅!' },
  { min: 0,   msg: '📝 오늘의 할 일을 시작해볼까요?' },
];

/* ════════════════════════════════════════════════════════
   🗄 상태 변수
   ════════════════════════════════════════════════════════ */
let tasks           = load();           // 전체 할 일 배열
let activeFilter    = loadFilter();     // 현재 카테고리 필터
let isDark          = loadTheme();      // 다크모드 여부
let sortMode        = loadSort();       // 정렬 방식
let searchQuery     = '';               // 현재 검색어
let editingId       = null;             // 인라인 편집 중인 항목 ID
let lastAddedId     = null;             // 추가 애니메이션 대상 ID
let lastToggleId    = null;             // 토글 애니메이션 대상 ID
let lastDeletedTask = null;             // Undo용 {task, index}
let dragSrcId       = null;             // 드래그 중인 항목 ID
let toastTimer      = null;             // 토스트 자동 닫힘 타이머
let categoryKeywords    = loadKeywordsOrDefaults(); // 카테고리별 키워드 목록
let categoryManuallySet = false;                    // 사용자가 드롭다운 직접 조작 여부
let pendingDueDate  = null;             // 추가 전 선택된 예정일 (ISO string or 'someday')
let duePickerTargetId = null;           // 현재 예정일 팝업이 열려있는 task ID

/* ════════════════════════════════════════════════════════
   🔧 유틸리티 함수
   ════════════════════════════════════════════════════════ */

/**
 * 디바운스: fn을 delay ms 이후에 한 번만 실행.
 * 연속 호출 시 마지막 호출만 실행되어 불필요한 처리를 방지.
 * @param {Function} fn    - 실행할 함수
 * @param {number}   delay - 대기 시간 (ms)
 */
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * 상대 시간 문자열 반환.
 * 예: "방금 전", "5분 전", "3시간 전", "2024.01.15"
 * @param {string} isoString - ISO 8601 날짜 문자열
 */
function timeAgo(isoString) {
  const diff    = Date.now() - new Date(isoString).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1)   return '방금 전';
  if (minutes < 60)  return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24)    return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  if (days < 7)      return `${days}일 전`;
  return new Date(isoString).toLocaleDateString('ko-KR');
}

/**
 * 검색어 하이라이트 적용 후 DOM 노드를 el에 삽입.
 * innerHTML 대신 DOM API를 사용하여 XSS 방지.
 * @param {HTMLElement} el    - 대상 요소
 * @param {string}      text  - 표시할 텍스트
 * @param {string}      query - 하이라이트할 검색어
 */
function highlightText(el, text, query) {
  // 기존 자식 노드 모두 제거
  el.textContent = '';
  if (!query) { el.textContent = text; return; }

  const lower = text.toLowerCase();
  const q     = query.toLowerCase();
  let lastIdx = 0, matchIdx;

  // 모든 일치 구간을 순서대로 찾아 textNode + mark 삽입
  while ((matchIdx = lower.indexOf(q, lastIdx)) !== -1) {
    // 일치 구간 앞의 일반 텍스트
    if (matchIdx > lastIdx)
      el.appendChild(document.createTextNode(text.slice(lastIdx, matchIdx)));

    // 하이라이트 <mark>
    const mark = document.createElement('mark');
    mark.className   = 'search-highlight';
    mark.textContent = text.slice(matchIdx, matchIdx + query.length);
    el.appendChild(mark);

    lastIdx = matchIdx + query.length;
  }
  // 마지막 일치 구간 이후 남은 텍스트
  if (lastIdx < text.length)
    el.appendChild(document.createTextNode(text.slice(lastIdx)));
}

/**
 * 완료 예정일 표시 문자열 및 상태 반환.
 * @param {string|null} due - ISO 날짜 문자열 또는 'someday'
 * @returns {{ text: string, cls: string }}
 */
function formatDue(due) {
  if (!due) return null;
  if (due === 'someday') return { text: '언젠가', cls: 'due-someday' };

  const dueDate  = new Date(due);
  const today    = new Date(); today.setHours(0,0,0,0);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const nextWeekEnd = new Date(today); nextWeekEnd.setDate(today.getDate() + 7);
  dueDate.setHours(0,0,0,0);

  const diff = Math.round((dueDate - today) / 86_400_000);

  if (diff < 0)  return { text: `지연 (${dueDate.toLocaleDateString('ko-KR', {month:'short',day:'numeric'})})`, cls: 'due-overdue' };
  if (diff === 0) return { text: '오늘', cls: 'due-today' };
  if (diff === 1) return { text: '내일', cls: 'due-tomorrow' };
  if (diff <= 7)  return { text: `다음주`, cls: 'due-nextweek' };
  return { text: dueDate.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' }), cls: 'due-future' };
}

/**
 * 빠른 선택 버튼 → ISO 날짜 문자열 변환.
 * @param {string} key - 'today'|'tomorrow'|'nextweek'|'someday'
 */
function dueKeyToDate(key) {
  if (key === 'someday') return 'someday';
  const d = new Date();
  d.setHours(0,0,0,0);
  if (key === 'tomorrow') d.setDate(d.getDate() + 1);
  if (key === 'nextweek') d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}


function getDailyQuote() {
  const now       = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now - startOfYear) / 86_400_000);
  return QUOTES[dayOfYear % QUOTES.length];
}

/**
 * 완료율에 따른 응원 메시지 반환.
 * @param {number} pct   - 완료 퍼센트 (0~100)
 * @param {number} total - 전체 할 일 수
 */
function getEncouragement(pct, total) {
  if (total === 0) return '';
  return ENCOURAGEMENTS.find(e => pct >= e.min)?.msg ?? '';
}

/**
 * 중복 할 일 확인 (대소문자 무시).
 * @param {string} text - 확인할 텍스트
 * @returns {boolean}
 */
function isDuplicate(text) {
  return tasks.some(t => t.text.toLowerCase() === text.toLowerCase());
}

/* ════════════════════════════════════════════════════════
   🖥 DOM 참조
   ════════════════════════════════════════════════════════ */
const taskInput         = document.getElementById('taskInput');
const categorySelect    = document.getElementById('categorySelect');
const addBtn            = document.getElementById('addBtn');
const taskList          = document.getElementById('taskList');
const emptyMsg          = document.getElementById('emptyMsg');
const filterBtns        = document.querySelectorAll('.filter-btn');
const searchInput       = document.getElementById('searchInput');
const searchClear       = document.getElementById('searchClear');
const remainingBadge    = document.getElementById('remainingBadge');
const listFooter        = document.getElementById('listFooter');
const clearCompletedBtn = document.getElementById('clearCompletedBtn');
const themeToggle       = document.getElementById('themeToggle');
const confirmOverlay    = document.getElementById('confirmOverlay');
const confirmCancelBtn  = document.getElementById('confirmCancelBtn');
const confirmOkBtn      = document.getElementById('confirmOkBtn');
const toast             = document.getElementById('toast');
const sortSelect        = document.getElementById('sortSelect');
const exportBtn         = document.getElementById('exportBtn');
const importBtn         = document.getElementById('importBtn');
const importFile        = document.getElementById('importFile');
const encourageMsg      = document.getElementById('encourageMsg');
const progressBar       = document.getElementById('progressBar');
const keywordSettingsBtn = document.getElementById('keywordSettingsBtn');
const keywordOverlay     = document.getElementById('keywordOverlay');
const keywordCloseBtn    = document.getElementById('keywordCloseBtn');
const keywordResetBtn    = document.getElementById('keywordResetBtn');

/* ════════════════════════════════════════════════════════
   🚀 초기화
   ════════════════════════════════════════════════════════ */
applyTheme();
applyFilterBtns(activeFilter);
sortSelect.value = sortMode;
renderQuote();   // 오늘의 격언 표시
render();        // 초기 목록 렌더

/* ════════════════════════════════════════════════════════
   📡 이벤트 리스너
   ════════════════════════════════════════════════════════ */

// ── 다크 모드 토글
themeToggle.addEventListener('change', () => {
  isDark = themeToggle.checked;
  // 전환 중에만 theme-transitioning 클래스 적용 → 부드러운 색상 전환
  document.documentElement.classList.add('theme-transitioning');
  applyTheme();
  saveTheme(isDark);
  showToast(isDark ? '🌙 다크 모드로 전환했습니다.' : '☀️ 라이트 모드로 전환했습니다.');
  setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 350);
});

// ── 할 일 추가
addBtn.addEventListener('click', handleAdd);
taskInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleAdd(); });

// ── 카테고리 자동 감지 (디바운스 200ms)
const debouncedDetect = debounce(handleCategoryDetect, 200);
taskInput.addEventListener('input', debouncedDetect);

// ── 수동 변경 플래그: 사용자가 드롭다운을 직접 조작하면 자동 감지 억제
categorySelect.addEventListener('mousedown', () => { categoryManuallySet = true; });
categorySelect.addEventListener('keydown',   () => { categoryManuallySet = true; });

// ── 카테고리 필터
filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    editingId    = null; // 편집 중이면 취소
    activeFilter = btn.dataset.filter;
    saveFilter(activeFilter);
    applyFilterBtns(activeFilter);
    render();
  });
});

// ── 검색 (디바운스 150ms: 빠른 타이핑에도 부드러운 반응)
const debouncedSearchRender = debounce(render, 150);
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  searchClear.classList.toggle('hidden', !searchQuery);
  debouncedSearchRender();
});

searchClear.addEventListener('click', () => {
  searchQuery = searchInput.value = '';
  searchClear.classList.add('hidden');
  searchInput.focus();
  render();
});

// ── 정렬 변경
sortSelect.addEventListener('change', () => {
  sortMode = sortSelect.value;
  saveSort(sortMode);
  render();
  // 수동 정렬 모드 진입 시 안내
  if (sortMode === 'manual')
    showToast('↕ 드래그하여 순서를 변경할 수 있습니다.');
});

// ── 내보내기 / 가져오기
exportBtn.addEventListener('click', handleExport);
importBtn.addEventListener('click', () => importFile.click());
importFile.addEventListener('change', (e) => {
  if (e.target.files[0]) handleImport(e.target.files[0]);
  // 같은 파일 재선택 가능하도록 초기화
  importFile.value = '';
});

// ── 완료 항목 삭제 (확인 다이얼로그)
clearCompletedBtn.addEventListener('click', () => {
  confirmOverlay.classList.remove('hidden');
  // 포커스 관리: 다이얼로그 열릴 때 안전한 취소 버튼에 포커스
  confirmCancelBtn.focus();
});
confirmCancelBtn.addEventListener('click', closeConfirm);
confirmOkBtn.addEventListener('click', () => { closeConfirm(); handleClearCompleted(); });
// 오버레이 외부 클릭 → 닫기
confirmOverlay.addEventListener('click', (e) => {
  if (e.target === confirmOverlay) closeConfirm();
});

// ── 키워드 설정 모달
keywordSettingsBtn.addEventListener('click', openKeywordModal);
keywordCloseBtn.addEventListener('click', closeKeywordModal);
keywordResetBtn.addEventListener('click', resetKeywordsToDefault);
keywordOverlay.addEventListener('click', (e) => {
  const btn = e.target.closest('.kw-add-btn');
  if (btn) {
    const catKey  = btn.dataset.cat;
    const inputEl = document.getElementById(`kwInput-${catKey}`);
    if (inputEl) addKeyword(catKey, inputEl);
    return;
  }
  if (e.target === keywordOverlay) closeKeywordModal();
});
keywordOverlay.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const input = e.target.closest('.kw-add-input');
    if (input) {
      const catKey = input.id.replace('kwInput-', '');
      addKeyword(catKey, input);
    }
  }
});

// ── 키보드 단축키
document.addEventListener('keydown', handleKeyboard);

// ── 예정일 빠른 선택 바
document.querySelector('.due-quick-bar')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.due-quick-btn');
  if (!btn) return;
  const due = btn.dataset.due;
  if (due === 'pick') {
    document.getElementById('dueDatePicker')?.click();
    return;
  }
  if (due === 'clear') {
    pendingDueDate = null;
    updateDueQuickBar(null);
    return;
  }
  pendingDueDate = dueKeyToDate(due);
  updateDueQuickBar(pendingDueDate);
});

document.getElementById('dueDatePicker')?.addEventListener('change', (e) => {
  if (e.target.value) {
    pendingDueDate = e.target.value;
    updateDueQuickBar(pendingDueDate);
  }
  e.target.value = '';
});

// ── 예정일 팝업 이벤트
document.getElementById('duePicker')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.due-picker-btn');
  if (btn) {
    const pick = btn.dataset.pick;
    const dateInput = document.getElementById('duePickerDate');
    // active 상태 업데이트
    document.querySelectorAll('.due-picker-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (pick === 'custom') {
      dateInput.classList.remove('hidden');
      dateInput.focus();
    } else {
      dateInput.classList.add('hidden');
      applyDuePick(pick);
    }
    return;
  }
  if (e.target === document.getElementById('duePicker')) closeDuePicker();
});

document.getElementById('duePickerClose')?.addEventListener('click', closeDuePicker);
document.getElementById('duePickerClear')?.addEventListener('click', () => {
  if (!duePickerTargetId) return;
  tasks = tasks.map(t => t.id === duePickerTargetId ? { ...t, dueDate: null } : t);
  save();
  render();
  closeDuePicker();
});
document.getElementById('duePickerDate')?.addEventListener('change', (e) => {
  if (!e.target.value || !duePickerTargetId) return;
  tasks = tasks.map(t => t.id === duePickerTargetId ? { ...t, dueDate: e.target.value } : t);
  save();
  render();
  closeDuePicker();
});

// 팝업 외부 클릭시 닫기
document.addEventListener('click', (e) => {
  const picker = document.getElementById('duePicker');
  if (!picker?.classList.contains('hidden') && !picker?.contains(e.target)) {
    // due badge/btn 클릭은 openDuePicker가 처리하므로 여기서 닫기만
    if (!e.target.closest('.due-badge--btn') && !e.target.closest('.due-add-btn')) {
      closeDuePicker();
    }
  }
});

// Escape로 팝업 닫기 (기존 keyboard handler 보완)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.getElementById('duePicker')?.classList.contains('hidden')) {
    closeDuePicker();
  }
});

/* ════════════════════════════════════════════════════════
   ⌨️ 키보드 단축키 핸들러
   ════════════════════════════════════════════════════════ */
function handleKeyboard(e) {
  // Escape: 다이얼로그 닫기 또는 편집 취소
  if (e.key === 'Escape') {
    if (!keywordOverlay.classList.contains('hidden')) { closeKeywordModal(); return; }
    if (!confirmOverlay.classList.contains('hidden')) { closeConfirm(); return; }
    if (editingId) { handleCancelEdit(); return; }
  }

  // Alt+X 단축키 처리
  if (!e.altKey) return;
  e.preventDefault(); // 브라우저 기본 동작(예: Alt+1 주소창) 차단

  switch (e.key) {
    case 'n': case 'N':
      // Alt+N: 새 할 일 입력창 포커스
      taskInput.focus();
      taskInput.select();
      showToast('새 할 일 입력창 (Alt+N)');
      break;
    case '1': setFilter('all');      break; // Alt+1: 전체
    case '2': setFilter('work');     break; // Alt+2: 업무
    case '3': setFilter('personal'); break; // Alt+3: 개인
    case '4': setFilter('study');    break; // Alt+4: 공부
    case '5': setFilter('family');   break; // Alt+5: 가족
    case '6': setFilter('dev');      break; // Alt+6: 개발
    case 'd': case 'D':
      // Alt+D: 다크 모드 토글
      themeToggle.checked = !themeToggle.checked;
      themeToggle.dispatchEvent(new Event('change'));
      break;
  }
}

/* ════════════════════════════════════════════════════════
   ✏️ 핵심 로직 — CRUD
   ════════════════════════════════════════════════════════ */

/** 새 할 일 추가 */
function handleAdd() {
  const text     = taskInput.value.trim();
  const category = categorySelect.value;

  // 빈 텍스트 → 흔들기 애니메이션으로 피드백
  if (!text) {
    taskInput.classList.remove('shake');
    void taskInput.offsetWidth; // 리플로우 강제 → animation 재시작
    taskInput.classList.add('shake');
    taskInput.addEventListener('animationend', () => taskInput.classList.remove('shake'), { once: true });
    return;
  }

  // 중복 확인 — 차단하지 않고 경고만 표시
  if (isDuplicate(text)) {
    showToast('⚠️ 동일한 내용의 할 일이 이미 있습니다.');
  }

  const task = {
    id:        crypto.randomUUID(), // 브라우저 내장 UUID 생성
    text,
    category,
    completed: false,
    createdAt: new Date().toISOString(),
    dueDate:   pendingDueDate ?? null,
    starred:   false,
  };

  lastAddedId = task.id; // 추가 애니메이션 대상 지정
  tasks.unshift(task);   // 배열 맨 앞에 추가 (최신순 / 수동 정렬 모두 상단에 표시)
  save();
  render();

  taskInput.value = '';
  pendingDueDate  = null;
  updateDueQuickBar(null);
  categoryManuallySet = false; // 추가 완료 후 수동 플래그 초기화
  taskInput.focus();
}

/** 완료 토글 */
function handleToggle(id) {
  lastToggleId = id;
  tasks = tasks.map((t) => t.id === id ? { ...t, completed: !t.completed } : t);
  save();
  render();
}

/**
 * 항목 삭제 (애니메이션 후 제거 + Undo 지원).
 * animationend 이벤트로 CSS 애니메이션 완료 후 DOM에서 제거.
 */
function handleDelete(id) {
  const li = taskList.querySelector(`[data-id="${id}"]`);
  const taskIndex = tasks.findIndex(t => t.id === id);

  // Undo를 위해 삭제 전 정보 보관
  if (taskIndex !== -1) {
    lastDeletedTask = { task: tasks[taskIndex], index: taskIndex };
  }

  const doRemove = () => {
    if (editingId === id) editingId = null;
    tasks = tasks.filter(t => t.id !== id);
    save();
    render();
    // 삭제 완료 후 Undo 토스트 표시 (4초)
    showToast('항목을 삭제했습니다.', { label: '↩ 복구', fn: handleUndo }, 4000);
  };

  if (li) {
    // DOM 요소가 있으면 애니메이션 후 제거
    li.classList.add('removing');
    li.addEventListener('animationend', doRemove, { once: true });
  } else {
    doRemove();
  }
}

/** Undo: 마지막으로 삭제된 항목 복구 */
function handleUndo() {
  if (!lastDeletedTask) return;
  const { task, index } = lastDeletedTask;
  // 원래 위치에 삽입 (배열 범위 초과 방지)
  tasks.splice(Math.min(index, tasks.length), 0, task);
  lastDeletedTask = null;
  save();
  render();
  showToast('항목이 복구되었습니다.');
}

/** 인라인 수정 저장 */
function handleSaveEdit(id, newText, newCategory) {
  const trimmed = newText.trim();
  if (trimmed) {
    tasks = tasks.map(t =>
      t.id === id ? { ...t, text: trimmed, category: newCategory } : t
    );
    save();
    showToast('수정이 저장되었습니다.');
  }
  editingId = null;
  render();
}

/** 인라인 수정 취소 */
function handleCancelEdit() {
  editingId = null;
  render();
}

/** 별표 토글 */
function handleStar(id) {
  tasks = tasks.map(t => t.id === id ? { ...t, starred: !t.starred } : t);
  save();
  render();
}

/** 예정일 팝업 열기 */
function openDuePicker(taskId, anchorEl) {
  duePickerTargetId = taskId;
  const task = tasks.find(t => t.id === taskId);
  const picker = document.getElementById('duePicker');
  const dateInput = document.getElementById('duePickerDate');

  // 현재 예정일에 따라 active 버튼 표시
  picker.querySelectorAll('.due-picker-btn').forEach(b => b.classList.remove('active'));
  if (task?.dueDate) {
    if (task.dueDate === 'someday') {
      picker.querySelector('[data-pick="someday"]')?.classList.add('active');
    } else {
      const today = new Date(); today.setHours(0,0,0,0);
      const tomorrow = new Date(today); tomorrow.setDate(today.getDate()+1);
      const dVal = new Date(task.dueDate); dVal.setHours(0,0,0,0);
      const diff = Math.round((dVal - today) / 86_400_000);
      if (diff === 0) picker.querySelector('[data-pick="today"]')?.classList.add('active');
      else if (diff === 1) picker.querySelector('[data-pick="tomorrow"]')?.classList.add('active');
      else { picker.querySelector('[data-pick="custom"]')?.classList.add('active'); dateInput.value = task.dueDate; }
    }
  }

  // 날짜 입력 표시 여부
  const isCustom = task?.dueDate && task.dueDate !== 'someday' && (() => {
    const today = new Date(); today.setHours(0,0,0,0);
    const dVal = new Date(task.dueDate); dVal.setHours(0,0,0,0);
    const diff = Math.round((dVal - today) / 86_400_000);
    return diff !== 0 && diff !== 1;
  })();
  dateInput.classList.toggle('hidden', !isCustom);

  // 팝업 위치 계산
  const rect = anchorEl.getBoundingClientRect();
  picker.classList.remove('hidden');
  const box = picker.querySelector('.due-picker-box');
  // 화면 밖으로 나가지 않도록 조정
  let top = rect.bottom + 6;
  let left = rect.left;
  if (left + 230 > window.innerWidth) left = window.innerWidth - 238;
  if (top + 220 > window.innerHeight) top = rect.top - 226;
  box.style.position = 'fixed';
  box.style.top  = `${top}px`;
  box.style.left = `${left}px`;
}

/** 예정일 팝업 닫기 */
function closeDuePicker() {
  document.getElementById('duePicker')?.classList.add('hidden');
  duePickerTargetId = null;
}

/** 예정일 팝업에서 값 선택 시 적용 */
function applyDuePick(pick) {
  if (!duePickerTargetId) return;
  let value;
  if (pick === 'today') {
    const d = new Date(); d.setHours(0,0,0,0);
    value = d.toISOString().slice(0, 10);
  } else if (pick === 'tomorrow') {
    const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()+1);
    value = d.toISOString().slice(0, 10);
  } else if (pick === 'someday') {
    value = 'someday';
  } else {
    return; // 'custom' → date input 표시만
  }
  tasks = tasks.map(t => t.id === duePickerTargetId ? { ...t, dueDate: value } : t);
  save();
  render();
  closeDuePicker();
}

/** 빠른 날짜 선택 바 UI 업데이트 */
function updateDueQuickBar(dueValue) {
  const btns = document.querySelectorAll('.due-quick-btn[data-due]');
  const label = document.getElementById('dueSelectedLabel');
  const clearBtn = document.getElementById('dueClearBtn');

  btns.forEach(b => b.classList.remove('active'));

  if (!dueValue) {
    label?.classList.add('hidden');
    clearBtn?.classList.add('hidden');
    return;
  }

  const keyMap = {
    [new Date().toISOString().slice(0,10)]: 'today',
    [new Date(Date.now()+86400000).toISOString().slice(0,10)]: 'tomorrow',
    someday: 'someday',
  };

  let activeKey = keyMap[dueValue] ?? 'pick';
  const activeBtn = document.querySelector(`.due-quick-btn[data-due="${activeKey}"]`);
  activeBtn?.classList.add('active');

  const fmt = formatDue(dueValue);
  if (fmt && label) {
    label.textContent = fmt.text;
    label.className = `due-selected-label ${fmt.cls}`;
    label.classList.remove('hidden');
  }
  clearBtn?.classList.remove('hidden');
}


/** 완료된 항목 전체 삭제 */
function handleClearCompleted() {
  const completed = tasks.filter(t => t.completed);
  if (!completed.length) return;

  // Undo용으로 삭제 전 전체 배열 보관 (단일 항목 Undo와 다름)
  const snapshot = [...tasks];
  tasks = tasks.filter(t => !t.completed);
  save();
  render();
  showToast(
    `완료된 항목 ${completed.length}개를 삭제했습니다.`,
    { label: '↩ 복구', fn: () => { tasks = snapshot; save(); render(); showToast('되돌렸습니다.'); } },
    4000
  );
}

/**
 * 필터 변경 헬퍼 (키보드 단축키에서도 사용).
 * @param {string} filter - 'all' | 'work' | 'personal' | 'study'
 */
function setFilter(filter) {
  editingId    = null;
  activeFilter = filter;
  saveFilter(filter);
  applyFilterBtns(filter);
  render();
  const labels = { all: '전체', work: '업무', personal: '개인', study: '공부', family: '가족', dev: '개발' };
  showToast(`필터: ${labels[filter]}`);
}

/** 확인 다이얼로그 닫기 + 포커스 복구 */
function closeConfirm() {
  confirmOverlay.classList.add('hidden');
  // 트리거 버튼으로 포커스 반환 (접근성 요구사항)
  clearCompletedBtn.focus();
}

/* ════════════════════════════════════════════════════════
   🏷 카테고리 자동 감지
   ════════════════════════════════════════════════════════ */

/** 입력 텍스트에서 키워드를 감지해 카테고리 드롭다운 자동 변경 */
function handleCategoryDetect() {
  const text = taskInput.value.trim();
  if (!text) { categoryManuallySet = false; return; }
  const detected = detectCategory(text);
  if (!detected || categoryManuallySet) return;
  if (categorySelect.value !== detected) {
    categorySelect.value = detected;
    categorySelect.classList.remove('auto-detected');
    void categorySelect.offsetWidth; // 애니메이션 재시작용 reflow
    categorySelect.classList.add('auto-detected');
    setTimeout(() => categorySelect.classList.remove('auto-detected'), 600);
  }
}

/**
 * 텍스트에서 첫 번째로 매칭되는 카테고리 키를 반환.
 * 우선순위: work > personal > study (CATEGORIES 선언 순서)
 * @param {string} text
 * @returns {string|null}
 */
function detectCategory(text) {
  const lower = text.toLowerCase();
  for (const catKey of Object.keys(CATEGORIES)) {
    const keywords = categoryKeywords[catKey] ?? [];
    if (keywords.some(kw => lower.includes(kw.toLowerCase()))) return catKey;
  }
  return null;
}

/** 저장된 키워드를 불러오고, 없으면 기본값(DEFAULT_KEYWORDS) 반환 */
function loadKeywordsOrDefaults() {
  const stored = loadKeywords();
  if (!stored) return structuredClone(DEFAULT_KEYWORDS);
  const result = {};
  for (const key of Object.keys(CATEGORIES)) {
    result[key] = Array.isArray(stored[key]) ? stored[key] : [...(DEFAULT_KEYWORDS[key] ?? [])];
  }
  return result;
}

/* ════════════════════════════════════════════════════════
   ⚙️ 키워드 설정 모달
   ════════════════════════════════════════════════════════ */

function openKeywordModal() {
  renderKeywordModal();
  keywordOverlay.classList.remove('hidden');
  const firstInput = keywordOverlay.querySelector('.kw-add-input');
  if (firstInput) firstInput.focus();
}

function closeKeywordModal() {
  keywordOverlay.classList.add('hidden');
  keywordSettingsBtn.focus();
}

function resetKeywordsToDefault() {
  categoryKeywords = structuredClone(DEFAULT_KEYWORDS);
  saveKeywords(categoryKeywords);
  renderKeywordModal();
  showToast('키워드가 기본값으로 복원되었습니다.');
}

/** 모달 내 카테고리별 키워드 태그 목록 재렌더링 */
function renderKeywordModal() {
  Object.keys(CATEGORIES).forEach(catKey => {
    const listEl = document.getElementById(`kwList-${catKey}`);
    if (!listEl) return;
    listEl.innerHTML = '';
    (categoryKeywords[catKey] ?? []).forEach((kw, idx) => {
      const tag = document.createElement('span');
      tag.className = 'kw-tag';
      const label = document.createElement('span');
      label.textContent = kw;
      const removeBtn = document.createElement('button');
      removeBtn.className = 'kw-remove-btn';
      removeBtn.textContent = '×';
      removeBtn.setAttribute('aria-label', `키워드 "${kw}" 삭제`);
      removeBtn.addEventListener('click', () => removeKeyword(catKey, idx));
      tag.appendChild(label);
      tag.appendChild(removeBtn);
      listEl.appendChild(tag);
    });
  });
}

/** 키워드 추가 (중복 방지) */
function addKeyword(catKey, inputEl) {
  const kw = inputEl.value.trim();
  if (!kw) return;
  const existing = categoryKeywords[catKey] ?? [];
  if (existing.some(k => k.toLowerCase() === kw.toLowerCase())) {
    showToast(`"${kw}" 키워드가 이미 있습니다.`);
    return;
  }
  categoryKeywords[catKey] = [...existing, kw];
  saveKeywords(categoryKeywords);
  inputEl.value = '';
  renderKeywordModal();
  inputEl.focus();
}

/** 키워드 삭제 */
function removeKeyword(catKey, idx) {
  categoryKeywords[catKey] = categoryKeywords[catKey].filter((_, i) => i !== idx);
  saveKeywords(categoryKeywords);
  renderKeywordModal();
}

/* ════════════════════════════════════════════════════════
   📤 내보내기 / 📥 가져오기
   ════════════════════════════════════════════════════════ */

/** JSON 파일로 내보내기 */
function handleExport() {
  if (!tasks.length) { showToast('내보낼 할 일이 없습니다.'); return; }

  const data = {
    version:    '2.0',
    exportedAt: new Date().toISOString(),
    count:      tasks.length,
    tasks,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `my-tasks-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  // 메모리 누수 방지: URL 즉시 해제
  setTimeout(() => URL.revokeObjectURL(url), 100);
  showToast(`📤 ${tasks.length}개 항목을 내보냈습니다.`);
}

/**
 * JSON 파일 가져오기.
 * 현재 데이터는 Undo로 복구 가능한 스냅샷으로 백업.
 * @param {File} file - 사용자가 선택한 JSON 파일
 */
function handleImport(file) {
  // 파일 크기 제한 (5MB): 너무 큰 파일 방어
  if (file.size > 5 * 1024 * 1024) {
    showToast('❌ 파일이 너무 큽니다. (최대 5MB)');
    return;
  }

  const reader = new FileReader();

  reader.onload = (e) => {
    try {
      const raw = JSON.parse(e.target.result);

      // { tasks: [...] } 형식과 직접 배열 형식 모두 지원
      const imported = Array.isArray(raw) ? raw : (raw?.tasks ?? []);

      if (!Array.isArray(imported) || imported.length === 0) {
        showToast('❌ 유효한 할 일 데이터를 찾을 수 없습니다.');
        return;
      }

      // 필수 필드 검증 및 누락 필드 보완
      const valid = imported
        .filter(t => t && typeof t === 'object' && t.text)
        .map(t => ({
          id:        t.id        ?? crypto.randomUUID(),
          text:      String(t.text).slice(0, 200), // 최대 200자 제한
          category:  CATEGORIES[t.category] ? t.category : 'work', // 알 수 없는 카테고리 → work
          completed: Boolean(t.completed),
          createdAt: t.createdAt ?? new Date().toISOString(),
          dueDate:   t.dueDate ?? null,
          starred:   Boolean(t.starred),
        }));

      if (!valid.length) {
        showToast('❌ 유효한 항목이 없습니다.');
        return;
      }

      // 현재 데이터 스냅샷 (Undo용)
      const snapshot = [...tasks];
      tasks = valid;
      save();
      render();
      showToast(
        `📥 ${valid.length}개 항목을 가져왔습니다.`,
        { label: '↩ 되돌리기', fn: () => { tasks = snapshot; save(); render(); showToast('가져오기를 취소했습니다.'); } },
        5000
      );
    } catch {
      showToast('❌ 파일을 읽는 중 오류가 발생했습니다. JSON 형식인지 확인해주세요.');
    }
  };

  reader.onerror = () => showToast('❌ 파일을 읽을 수 없습니다.');
  reader.readAsText(file, 'UTF-8');
}

/* ════════════════════════════════════════════════════════
   🖱 드래그 앤 드롭 (수동 정렬 모드 전용)
   ════════════════════════════════════════════════════════ */

/** 드래그 시작 */
function onDragStart(e, id) {
  dragSrcId = id;
  e.dataTransfer.effectAllowed = 'move';
  // rAF로 다음 프레임에 적용 → 드래그 이미지에 클래스가 포함되지 않게
  requestAnimationFrame(() => e.target.classList.add('dragging'));
}

/** 드래그 중 (드롭 대상 위) */
function onDragOver(e, id) {
  e.preventDefault(); // 드롭 허용
  if (id === dragSrcId) return;
  e.dataTransfer.dropEffect = 'move';
  // 이전 drag-over 제거 후 현재 대상에만 적용
  document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
  e.currentTarget.classList.add('drag-over');
}

/** 드래그 영역 이탈 */
function onDragLeave(e) {
  // relatedTarget이 자식 노드면 무시 (false positive 방지)
  if (e.currentTarget.contains(e.relatedTarget)) return;
  e.currentTarget.classList.remove('drag-over');
}

/**
 * 드롭: tasks 배열에서 위치 교환.
 * 삭제 후 재삽입 방식으로 정확한 위치에 배치.
 */
function onDrop(e, targetId) {
  e.preventDefault();
  e.stopPropagation();
  if (!dragSrcId || dragSrcId === targetId) return;

  const srcIdx = tasks.findIndex(t => t.id === dragSrcId);
  if (srcIdx === -1) return;

  const [removed] = tasks.splice(srcIdx, 1); // 소스 제거
  const tgtIdx    = tasks.findIndex(t => t.id === targetId); // 제거 후 재계산
  tasks.splice(tgtIdx >= 0 ? tgtIdx : tasks.length, 0, removed); // 목표 위치에 삽입

  debouncedSave(); // 드래그 연속 동작 시 저장 딜레이
  render();
}

/** 드래그 종료: 시각 피드백 초기화 */
function onDragEnd(e) {
  e.target.classList.remove('dragging');
  document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
  dragSrcId = null;
}

// 드래그 시 저장 디바운스 (300ms): 빠른 드래그 연속 시 과도한 저장 방지
const debouncedSave = debounce(save, 300);

/* ════════════════════════════════════════════════════════
   🏗 DOM 생성 — 일반 항목
   ════════════════════════════════════════════════════════ */

/**
 * 일반 할 일 항목 <li> 생성.
 * DocumentFragment 방식으로 호출되므로 DOM 접근 최소화.
 * @param {Object} task - 할 일 객체
 * @returns {HTMLLIElement}
 */
function createTaskItem(task) {
  const cat = CATEGORIES[task.category] ?? CATEGORIES.work;
  const isManual = sortMode === 'manual';

  const li = document.createElement('li');
  li.className = `task-item${task.completed ? ' completed' : ''}`;
  li.dataset.id = task.id;
  // ARIA: 리스트 항목 역할과 완료 상태 표시
  li.setAttribute('aria-label', `${task.completed ? '[완료] ' : ''}${task.text}`);

  // 입장 / 토글 애니메이션 클래스
  if (task.id === lastAddedId)  li.classList.add('entering');
  if (task.id === lastToggleId) li.classList.add('toggling');

  // 드래그 앤 드롭 이벤트 (수동 정렬 모드일 때만)
  if (isManual) {
    li.draggable = true;
    li.addEventListener('dragstart',  (e) => onDragStart(e, task.id));
    li.addEventListener('dragover',   (e) => onDragOver(e, task.id));
    li.addEventListener('dragleave',  onDragLeave);
    li.addEventListener('drop',       (e) => onDrop(e, task.id));
    li.addEventListener('dragend',    onDragEnd);
  }

  // ── 드래그 핸들 (CSS로 수동 모드에서만 표시)
  const handle = document.createElement('span');
  handle.className  = 'drag-handle';
  handle.textContent = '⠿';
  handle.setAttribute('aria-hidden', 'true');
  handle.title = '드래그하여 순서 변경';

  // ── 체크박스
  const checkbox = document.createElement('input');
  checkbox.type      = 'checkbox';
  checkbox.className = 'task-checkbox';
  checkbox.checked   = task.completed;
  // ARIA: 체크박스에 작업 내용 포함
  checkbox.setAttribute('aria-label', `${task.text} ${task.completed ? '완료 취소' : '완료로 표시'}`);
  checkbox.addEventListener('change', () => handleToggle(task.id));

  // ── 카테고리 태그
  const tag = document.createElement('span');
  tag.className   = `category-tag ${cat.cls}`;
  tag.textContent = cat.label;
  tag.setAttribute('aria-label', `카테고리: ${cat.label}`);

  // ── 텍스트 + 시간 묶음
  const content = document.createElement('div');
  content.className = 'task-content';

  const textSpan = document.createElement('span');
  textSpan.className = 'task-text';
  textSpan.title     = '더블클릭하여 수정';
  textSpan.setAttribute('role', 'button');
  textSpan.setAttribute('aria-label', `${task.text} — 더블클릭하여 수정`);
  highlightText(textSpan, task.text, searchQuery); // 검색어 하이라이트 적용
  textSpan.addEventListener('dblclick', () => { editingId = task.id; render(); });

  const meta = document.createElement('span');
  meta.className   = 'task-meta';
  meta.textContent = timeAgo(task.createdAt);
  meta.setAttribute('aria-label', `생성 시간: ${new Date(task.createdAt).toLocaleString('ko-KR')}`);

  content.appendChild(textSpan);

  // ── 예정일 버튼 (있으면 배지 스타일, 없으면 작은 점선 버튼)
  const dueBtn = document.createElement('button');
  if (task.dueDate) {
    const fmt = formatDue(task.dueDate);
    dueBtn.className = `due-badge due-badge--btn ${fmt.cls}`;
    dueBtn.textContent = fmt.text;
    dueBtn.setAttribute('aria-label', `예정일: ${fmt.text}. 클릭하여 변경`);
  } else {
    dueBtn.className = 'due-add-btn';
    dueBtn.textContent = '+ 예정일';
    dueBtn.setAttribute('aria-label', '예정일 추가');
  }
  dueBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openDuePicker(task.id, dueBtn);
  });
  content.appendChild(dueBtn);

  content.appendChild(meta);

  // ── 별표 버튼
  const starBtn = document.createElement('button');
  starBtn.className = `star-btn${task.starred ? ' starred' : ''}`;
  starBtn.textContent = task.starred ? '★' : '☆';
  starBtn.setAttribute('aria-label', task.starred ? '중요 표시 해제' : '중요 표시');
  starBtn.setAttribute('aria-pressed', task.starred ? 'true' : 'false');
  starBtn.addEventListener('click', () => handleStar(task.id));

  // ── 삭제 버튼
  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'delete-btn';
  deleteBtn.textContent = '✕';
  deleteBtn.setAttribute('aria-label', `${task.text} 삭제`);
  deleteBtn.addEventListener('click', () => handleDelete(task.id));

  // 순서: 핸들 → 체크박스 → 태그 → 내용 → 별표 → 삭제
  li.appendChild(handle);
  li.appendChild(checkbox);
  li.appendChild(tag);
  li.appendChild(content);
  li.appendChild(starBtn);
  li.appendChild(deleteBtn);

  return li;
}

/* ════════════════════════════════════════════════════════
   🏗 DOM 생성 — 편집 모드 항목
   ════════════════════════════════════════════════════════ */

/**
 * 인라인 편집 <li> 생성.
 * 저장(Enter/버튼), 취소(Escape/버튼) 지원.
 * @param {Object} task - 편집할 할 일 객체
 * @returns {HTMLLIElement}
 */
function createEditItem(task) {
  const li = document.createElement('li');
  li.className = 'task-item editing';
  li.dataset.id = task.id;
  li.setAttribute('aria-label', `${task.text} 편집 중`);

  // 체크박스 (편집 중 비활성화)
  const checkbox = document.createElement('input');
  checkbox.type      = 'checkbox';
  checkbox.className = 'task-checkbox';
  checkbox.checked   = task.completed;
  checkbox.disabled  = true;
  checkbox.setAttribute('aria-label', '편집 중에는 완료 변경 불가');

  // 카테고리 변경 select
  const catSelect = document.createElement('select');
  catSelect.className = 'edit-cat-select';
  catSelect.setAttribute('aria-label', '카테고리 변경');
  Object.entries(CATEGORIES).forEach(([key, val]) => {
    const opt       = document.createElement('option');
    opt.value       = key;
    opt.textContent = val.label;
    if (key === task.category) opt.selected = true;
    catSelect.appendChild(opt);
  });

  // 텍스트 편집 input
  const input = document.createElement('input');
  input.type      = 'text';
  input.className = 'edit-input';
  input.value     = task.text;
  input.maxLength = 200;
  input.setAttribute('aria-label', '할 일 내용 수정');

  const doSave   = () => handleSaveEdit(task.id, input.value, catSelect.value);
  const doCancel = () => handleCancelEdit();
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter')  { e.preventDefault(); doSave(); }
    if (e.key === 'Escape') { e.preventDefault(); doCancel(); }
  });

  // 저장 / 취소 버튼 영역
  const actions = document.createElement('div');
  actions.className = 'edit-actions';

  const saveBtn = document.createElement('button');
  saveBtn.className   = 'save-edit-btn';
  saveBtn.textContent = '저장';
  saveBtn.setAttribute('aria-label', '수정 저장');
  saveBtn.addEventListener('click', doSave);

  const cancelBtn = document.createElement('button');
  cancelBtn.className   = 'cancel-edit-btn';
  cancelBtn.textContent = '취소';
  cancelBtn.setAttribute('aria-label', '수정 취소');
  cancelBtn.addEventListener('click', doCancel);

  actions.appendChild(saveBtn);
  actions.appendChild(cancelBtn);

  // 키보드 힌트
  const hint = document.createElement('span');
  hint.className   = 'edit-hint';
  hint.textContent = 'Enter 저장 · Esc 취소';
  hint.setAttribute('aria-hidden', 'true');

  li.appendChild(checkbox);
  li.appendChild(catSelect);
  li.appendChild(input);
  li.appendChild(actions);
  li.appendChild(hint);

  return li;
}

/* ════════════════════════════════════════════════════════
   🎨 렌더링
   ════════════════════════════════════════════════════════ */

/**
 * 전체 UI 렌더링.
 * DocumentFragment를 사용하여 DOM 조작을 한 번에 처리 → 리플로우 최소화.
 */
function render() {
  // ── 1) 카테고리 필터 적용
  const byCategory = activeFilter === 'all'
    ? tasks
    : tasks.filter(t => t.category === activeFilter);

  // ── 2) 검색 필터 적용 (대소문자 무시)
  const filtered = searchQuery
    ? byCategory.filter(t => t.text.toLowerCase().includes(searchQuery.toLowerCase()))
    : byCategory;

  // ── 3) 정렬 (수동 모드는 배열 순서 유지, 그 외에는 미완료/완료 그룹 내 정렬)
  let sorted;
  if (sortMode === 'manual') {
    // 수동 모드: 완료/미완료 구분 없이 배열 순서 그대로
    sorted = [...filtered];
  } else {
    const fn = SORT_FNS[sortMode] ?? SORT_FNS['date-desc'];
    sorted = [
      ...[...filtered.filter(t => !t.completed)].sort(fn), // 미완료 먼저
      ...[...filtered.filter(t =>  t.completed)].sort(fn), // 완료 나중
    ];
  }

  // ── 4) 수동 정렬 표시 클래스 동기화
  taskList.classList.toggle('sort-manual', sortMode === 'manual');

  // ── 5) 빈 상태 메시지 처리
  if (sorted.length === 0) {
    let msg;
    if (tasks.length === 0)    msg = '할 일이 없습니다.\n새 항목을 추가해보세요! 👆';
    else if (searchQuery)      msg = `"${searchQuery}"에 대한 검색 결과가 없습니다.`;
    else                       msg = '이 카테고리에 할 일이 없습니다.';
    emptyMsg.textContent = msg;
    emptyMsg.classList.remove('hidden');
    taskList.innerHTML = '';
  } else {
    emptyMsg.classList.add('hidden');

    // ── 6) DocumentFragment로 한 번에 DOM 삽입 (100개 이상에서 성능 유리)
    const fragment = document.createDocumentFragment();
    sorted.forEach(task => {
      const li = task.id === editingId ? createEditItem(task) : createTaskItem(task);
      fragment.appendChild(li);
    });
    taskList.innerHTML = ''; // 기존 내용 제거
    taskList.appendChild(fragment); // 한 번에 삽입

    // 편집 모드 진입 시 input으로 포커스 이동
    if (editingId) {
      const editInput = taskList.querySelector('.edit-input');
      if (editInput) { editInput.focus(); editInput.select(); }
    }
  }

  // ── 7) 애니메이션 플래그 초기화 (렌더 완료 후)
  lastAddedId  = null;
  lastToggleId = null;

  // ── 8) 완료 삭제 버튼 표시/숨김
  listFooter.classList.toggle('hidden', !tasks.some(t => t.completed));

  // ── 9) 대시보드 + 배지 + 응원 갱신
  renderDashboard();
  renderBadge();
}

/* ────────────────────────────────────────────────────────
   대시보드 갱신 (진행률 바, 카테고리별 미니 바, 응원 메시지)
   ──────────────────────────────────────────────────────── */
function renderDashboard() {
  const total = tasks.length;
  const done  = tasks.filter(t => t.completed).length;
  const pct   = total ? Math.round((done / total) * 100) : 0;

  // 전체 진행률 텍스트 + 바
  document.getElementById('overallSummary').textContent = `${done}/${total} 완료 (${pct}%)`;
  document.getElementById('overallBar').style.width     = `${pct}%`;
  // ARIA progressbar 갱신
  progressBar?.setAttribute('aria-valuenow', pct);

  // 오늘 추가된 항목 수
  const today      = new Date().toDateString();
  const todayCount = tasks.filter(t => new Date(t.createdAt).toDateString() === today).length;
  document.getElementById('todayCount').textContent = `오늘 추가: ${todayCount}개`;

  // 카테고리별 미니 진행률
  Object.keys(CATEGORIES).forEach(key => {
    const catAll   = tasks.filter(t => t.category === key);
    const catDone  = catAll.filter(t => t.completed).length;
    const catTotal = catAll.length;
    const catPct   = catTotal ? Math.round((catDone / catTotal) * 100) : 0;
    document.getElementById(`catCount-${key}`).textContent = `${catDone}/${catTotal}`;
    document.getElementById(`catBar-${key}`).style.width   = `${catPct}%`;
  });

  // 응원 메시지
  encourageMsg.textContent = getEncouragement(pct, total);
}

/* ────────────────────────────────────────────────────────
   남은 항목 배지 갱신
   ──────────────────────────────────────────────────────── */
function renderBadge() {
  const remaining = tasks.filter(t => !t.completed).length;
  if (remaining > 0) {
    remainingBadge.textContent = `${remaining}개 남음`;
    remainingBadge.classList.remove('hidden');
  } else {
    remainingBadge.classList.add('hidden');
  }
}

/* ────────────────────────────────────────────────────────
   오늘의 격언 표시
   ──────────────────────────────────────────────────────── */
function renderQuote() {
  const q    = getDailyQuote();
  const el   = document.getElementById('quoteText');
  // cite 태그를 DOM으로 생성 (innerHTML 없이)
  const text = document.createTextNode(`"${q.text}" — `);
  const cite = document.createElement('cite');
  cite.textContent = q.author;
  el.appendChild(text);
  el.appendChild(cite);
}

/* ────────────────────────────────────────────────────────
   필터 버튼 활성화 상태 동기화
   ──────────────────────────────────────────────────────── */
function applyFilterBtns(filter) {
  filterBtns.forEach(btn => {
    const isActive = btn.dataset.filter === filter;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive); // 접근성: 눌린 상태 명시
  });
}

/* ════════════════════════════════════════════════════════
   🔔 토스트 알림
   ════════════════════════════════════════════════════════ */

/**
 * 토스트 메시지 표시.
 * action이 있으면 Undo 버튼 등 액션 버튼을 함께 표시.
 * @param {string}      msg      - 표시할 메시지
 * @param {{label:string, fn:Function}|null} action - 액션 버튼 (선택)
 * @param {number}      duration - 표시 시간 (ms, 기본 2500)
 */
function showToast(msg, action = null, duration = 2500) {
  // 기존 내용 초기화 후 메시지 텍스트 삽입
  toast.textContent = '';
  const textNode = document.createTextNode(msg);
  toast.appendChild(textNode);

  // 액션 버튼 (Undo 등)
  if (action) {
    const btn = document.createElement('button');
    btn.className   = 'toast-action';
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      toast.classList.remove('show');
      action.fn();
    });
    toast.appendChild(btn);
  }

  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), duration);
}

/* ════════════════════════════════════════════════════════
   🎨 테마
   ════════════════════════════════════════════════════════ */

/** 현재 isDark 상태를 HTML 속성과 토글 체크박스에 반영 */
function applyTheme() {
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  themeToggle.checked = isDark;
}

/* ════════════════════════════════════════════════════════
   💾 localStorage — 영속성
   ════════════════════════════════════════════════════════ */

/** 할 일 배열 저장 */
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (e) {
    // localStorage 용량 초과 시 (5MB 한계) 경고
    if (e.name === 'QuotaExceededError')
      showToast('⚠️ 저장 공간이 부족합니다. 완료된 항목을 삭제해보세요.');
  }
}

/** 할 일 배열 불러오기 (파싱 실패 시 빈 배열 반환) */
function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []; }
  catch { return []; }
}

/** 카테고리 필터 저장 / 불러오기 */
function saveFilter(f) { localStorage.setItem(STORAGE_FILTER_KEY, f); }
function loadFilter()  { return localStorage.getItem(STORAGE_FILTER_KEY) ?? 'all'; }

/** 다크모드 설정 저장 / 불러오기 (OS 설정 자동 감지 포함) */
function saveTheme(dark) { localStorage.setItem(STORAGE_THEME_KEY, dark ? 'dark' : 'light'); }
function loadTheme() {
  const saved = localStorage.getItem(STORAGE_THEME_KEY);
  if (saved) return saved === 'dark';
  // 저장된 설정 없으면 OS 다크모드 설정 따름
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** 정렬 방식 저장 / 불러오기 */
function saveSort(s) { localStorage.setItem(STORAGE_SORT_KEY, s); }
function loadSort()  { return localStorage.getItem(STORAGE_SORT_KEY) ?? 'date-desc'; }

/** 키워드 설정 저장 / 불러오기 */
function saveKeywords(kw) {
  try { localStorage.setItem(STORAGE_KEYWORDS_KEY, JSON.stringify(kw)); }
  catch (e) {
    if (e.name === 'QuotaExceededError') showToast('⚠️ 저장 공간이 부족합니다.');
  }
}
function loadKeywords() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYWORDS_KEY));
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : null;
  } catch { return null; }
}
