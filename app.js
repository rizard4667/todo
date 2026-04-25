const STORAGE_KEY = "todo-app:v1";

/** @typedef {{ id: string, title: string, detail: string, date: string, done: boolean, createdAt: number }} Todo */

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toISODate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatKoreanDate(iso) {
  const [y, m, d] = iso.split("-").map((x) => Number(x));
  return `${y}년 ${m}월 ${d}일`;
}

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `id_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

/** @returns {Todo[]} */
function loadTodos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t) => t && typeof t === "object")
      .map((t) => ({
        id: String(t.id ?? createId()),
        title: String(t.title ?? ""),
        detail: String(t.detail ?? ""),
        date: String(t.date ?? ""),
        done: Boolean(t.done),
        createdAt: Number.isFinite(t.createdAt) ? t.createdAt : Date.now(),
      }))
      .filter((t) => t.title.trim() && /^\d{4}-\d{2}-\d{2}$/.test(t.date));
  } catch {
    return [];
  }
}

/** @param {Todo[]} todos */
function saveTodos(todos) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

function sortTodos(a, b) {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.done !== b.done) return Number(a.done) - Number(b.done);
  return a.createdAt - b.createdAt;
}

function groupByDate(todos) {
  /** @type {Map<string, Todo[]>} */
  const map = new Map();
  for (const t of todos) {
    const key = t.date;
    const arr = map.get(key) ?? [];
    arr.push(t);
    map.set(key, arr);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = String(v);
    else if (k === "dataset") {
      for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
    } else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2), v);
    } else if (v === false || v == null) {
      // skip
    } else if (k in node) {
      // @ts-ignore
      node[k] = v;
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const c of children) {
    if (c == null) continue;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

function renderEmpty(text) {
  return el("div", { class: "empty" }, [text]);
}

function openDetailModal(todoId) {
  const t = state.todos.find((x) => x.id === todoId);
  if (!t) return;
  closeCalendarDayModal();
  state.detailTodoId = todoId;
  state.detailEditMode = false;

  $("#detailDateText").textContent = formatKoreanDate(t.date);
  $("#detailTaskTitle").textContent = t.title;
  $("#detailTaskDetail").textContent = t.detail?.trim() ? t.detail.trim() : "상세내용 없음";
  $("#detailStatusBadge").textContent = t.done ? "완료됨" : "진행중";
  $("#detailToggleDoneBtn").textContent = t.done ? "완료 취소" : "완료";

  $("#editTitleInput").value = t.title;
  $("#editDetailInput").value = t.detail ?? "";
  $("#editDateInput").value = t.date;

  $("#detailView").classList.remove("hidden");
  $("#detailEditForm").classList.add("hidden");
  $("#detailEditBtn").classList.remove("hidden");
  $("#detailCloseBtn").classList.remove("hidden");
  $("#detailCancelEditBtn").classList.add("hidden");
  $("#detailSaveBtn").classList.add("hidden");

  $("#modalOverlay").classList.remove("hidden");
  $("#detailModal").classList.remove("hidden");
  $("#modalOverlay").setAttribute("aria-hidden", "false");
}

function closeDetailModal() {
  $("#detailModal").classList.add("hidden");
  $("#modalOverlay").classList.add("hidden");
  $("#modalOverlay").setAttribute("aria-hidden", "true");
  state.detailTodoId = "";
  state.detailEditMode = false;
}

function closeCalendarDayModal() {
  $("#calendarDayModal").classList.add("hidden");
  state.calendarDayModalOpen = false;
  if ($("#todoModal").classList.contains("hidden") && $("#detailModal").classList.contains("hidden")) {
    $("#modalOverlay").classList.add("hidden");
    $("#modalOverlay").setAttribute("aria-hidden", "true");
  }
}

function renderCalendarDayModalContent() {
  const iso = state.selectedDateISO || state.todayISO;
  $("#calendarDayModalTitle").textContent = `${formatKoreanDate(iso)} 할 일`;
  const list = $("#calendarDayList");
  list.innerHTML = "";
  const items = state.todos.filter((t) => t.date === iso).sort(sortTodos);
  if (!items.length) {
    list.appendChild(renderEmpty("이 날짜에 할 일이 없습니다."));
    return;
  }
  for (const t of items) {
    list.appendChild(renderTodoCard(t, { showDateBadge: false, isToday: iso === state.todayISO }));
  }
}

function openCalendarDayModal() {
  state.calendarDayModalOpen = true;
  $("#modalOverlay").classList.remove("hidden");
  $("#calendarDayModal").classList.remove("hidden");
  $("#modalOverlay").setAttribute("aria-hidden", "false");
  renderCalendarDayModalContent();
}

/** @param {Todo} t */
function renderTodoCard(t, { showDateBadge = true, isToday = false } = {}) {
  const check = el("button", {
    type: "button",
    class: "todo__check",
    dataset: { checked: String(t.done) },
    ariaLabel: t.done ? "완료 해제" : "완료",
  });
  check.textContent = t.done ? "✓" : "";

  const titleRow = el("div", { class: "todo__titleRow" }, [
    el("div", { class: "todo__title" }, [t.title]),
  ]);

  if (showDateBadge) {
    titleRow.appendChild(el("span", { class: `badge ${isToday ? "badge--today" : ""}` }, [t.date]));
  }

  const detail = t.detail?.trim()
    ? el("div", { class: "todo__detail" }, [t.detail.trim()])
    : el("div", { class: "todo__detail" }, ["상세내용 없음"]);

  const doneBtn = el(
    "button",
    { type: "button", class: "ghost", ariaLabel: t.done ? "완료 취소" : "완료" },
    [t.done ? "완료 취소" : "완료"],
  );
  const delBtn = el("button", { type: "button", class: "ghost danger", ariaLabel: "삭제" }, ["삭제"]);

  const body = el("div", {}, [titleRow, detail]);
  const actions = el("div", { class: "todo__actions" }, [doneBtn, delBtn]);

  const card = el("div", { class: `todo ${t.done ? "todo--done" : ""}` }, [check, body, actions]);

  check.addEventListener("click", () => {
    state.todos = state.todos.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x));
    persistAndRender();
  });

  doneBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    state.todos = state.todos.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x));
    persistAndRender();
  });

  delBtn.addEventListener("click", () => {
    const ok = confirm("이 할 일을 삭제할까요?");
    if (!ok) return;
    state.todos = state.todos.filter((x) => x.id !== t.id);
    persistAndRender();
  });

  delBtn.addEventListener("click", (e) => e.stopPropagation());
  check.addEventListener("click", (e) => e.stopPropagation());

  card.addEventListener("click", () => {
    openDetailModal(t.id);
  });

  return card;
}

function setView(view) {
  state.view = view;
  document.querySelectorAll(".tab").forEach((b) => {
    b.classList.toggle("tab--active", b.dataset.view === view);
  });
  $("#listView").classList.toggle("hidden", view !== "list");
  $("#calendarView").classList.toggle("hidden", view !== "calendar");
  if (view !== "calendar") closeCalendarDayModal();
  if (view === "calendar") {
    renderCalendar();
  }
}

/** @param {string} [prefillDateISO] 일자(YYYY-MM-DD). 생략 시 오늘 */
function openModal(prefillDateISO) {
  closeCalendarDayModal();
  $("#todoForm").reset();
  $("#dateInput").value = prefillDateISO ?? state.todayISO;
  $("#modalOverlay").classList.remove("hidden");
  $("#todoModal").classList.remove("hidden");
  $("#modalOverlay").setAttribute("aria-hidden", "false");
  $("#titleInput").focus();
}

function closeModal() {
  $("#modalOverlay").classList.add("hidden");
  $("#todoModal").classList.add("hidden");
  $("#modalOverlay").setAttribute("aria-hidden", "true");
  $("#todoForm").reset();
  $("#dateInput").value = state.todayISO;
}

function clampMonth(year, monthIndex) {
  const d = new Date(year, monthIndex, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
}

function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function weekday0MonToSun(date) {
  const day = date.getDay(); // 0 Sun..6 Sat
  return (day + 6) % 7; // 0 Mon..6 Sun
}

function startOfWeekISO(iso) {
  const [y, m, d] = iso.split("-").map((x) => Number(x));
  const dt = new Date(y, m - 1, d);
  const delta = weekday0MonToSun(dt); // days since Monday
  dt.setDate(dt.getDate() - delta);
  return toISODate(dt);
}

function endOfWeekISO(iso) {
  const [y, m, d] = iso.split("-").map((x) => Number(x));
  const dt = new Date(y, m - 1, d);
  const delta = 6 - weekday0MonToSun(dt);
  dt.setDate(dt.getDate() + delta);
  return toISODate(dt);
}

function renderCalendar() {
  const { y, m } = state.calYM;
  const first = new Date(y, m, 1);
  const startOffset = weekday0MonToSun(first);
  const total = daysInMonth(y, m);

  const monthText = `${y}년 ${m + 1}월`;
  $("#calTitle").textContent = monthText;
  syncCalendarSelectors();

  const grid = $("#calendarGrid");
  grid.innerHTML = "";

  const head = el("div", { class: "calHead", role: "row" }, ["월", "화", "수", "목", "금", "토", "일"].map((d) => el("div", { role: "columnheader" }, [d])));
  grid.appendChild(head);

  const byDate = new Map();
  for (const t of state.todos) {
    const arr = byDate.get(t.date) ?? [];
    arr.push(t);
    byDate.set(t.date, arr);
  }

  const cells = startOffset + total;
  const weeks = Math.ceil(cells / 7);

  for (let w = 0; w < weeks; w++) {
    const row = el("div", { class: "calRow", role: "row" });
    for (let i = 0; i < 7; i++) {
      const idx = w * 7 + i;
      const dayNum = idx - startOffset + 1;
      const inMonth = dayNum >= 1 && dayNum <= total;

      let cellDateISO = "";
      if (inMonth) cellDateISO = `${y}-${pad2(m + 1)}-${pad2(dayNum)}`;

      const top = el("div", { class: "calCell__top" }, [
        el("div", { class: "calCell__day" }, [inMonth ? String(dayNum) : ""]),
        el("div", { class: "badge" }, [inMonth ? String((byDate.get(cellDateISO) ?? []).length) : ""]),
      ]);

      const tasksWrap = el("div", { class: "calCell__tasks" });
      if (inMonth) {
        const items = byDate.get(cellDateISO) ?? [];
        const maxShow = 4;
        for (const t of items.slice(0, maxShow)) {
          const row = el("div", { class: `calTask ${t.done ? "calTask--done" : ""}` }, [
            el("span", { class: `calTask__dot ${t.done ? "calTask__dot--done" : ""}` }),
            el("span", { class: "calTask__title", title: t.title }, [t.title]),
          ]);
          row.addEventListener("click", (e) => {
            e.stopPropagation();
            openDetailModal(t.id);
          });
          tasksWrap.appendChild(row);
        }
        if (items.length > maxShow) {
          tasksWrap.appendChild(
            el("div", { class: "calTaskMore" }, [`+${items.length - maxShow}개 더`]),
          );
        }
      }

      const cell = el("div", {
        class: `calCell ${inMonth ? "" : "calCell--muted"} ${cellDateISO === state.todayISO ? "calCell--today" : ""} ${
          cellDateISO && cellDateISO === state.selectedDateISO ? "calCell--selected" : ""
        }`,
        role: "gridcell",
        tabIndex: inMonth ? 0 : -1,
        dataset: { date: cellDateISO },
      }, [top, tasksWrap]);

      cell.addEventListener("click", () => {
        if (!inMonth) return;
        state.selectedDateISO = cellDateISO;
        renderCalendar();
        openCalendarDayModal();
      });

      row.appendChild(cell);
    }
    grid.appendChild(row);
  }

  if (!state.selectedDateISO) state.selectedDateISO = state.todayISO;
  if (state.calendarDayModalOpen) renderCalendarDayModalContent();
}

function ensureCalendarSelectors() {
  const yearSel = $("#yearSelect");
  const monthSel = $("#monthSelect");
  if (yearSel.options.length && monthSel.options.length) return;

  const thisYear = new Date().getFullYear();
  const startYear = thisYear - 10;
  const endYear = thisYear + 10;
  yearSel.innerHTML = "";
  for (let y = startYear; y <= endYear; y++) {
    yearSel.appendChild(el("option", { value: String(y) }, [`${y}년`]));
  }

  monthSel.innerHTML = "";
  for (let m = 1; m <= 12; m++) {
    monthSel.appendChild(el("option", { value: String(m) }, [`${m}월`]));
  }
}

function syncCalendarSelectors() {
  ensureCalendarSelectors();
  const yearSel = $("#yearSelect");
  const monthSel = $("#monthSelect");
  yearSel.value = String(state.calYM.y);
  monthSel.value = String(state.calYM.m + 1);
}

function renderList() {
  const todayItems = state.todos.filter((t) => t.date === state.todayISO).sort(sortTodos);
  const todayList = $("#todayList");
  todayList.innerHTML = "";
  $("#todayCount").textContent = todayItems.length ? `${todayItems.length}개` : "";
  if (!todayItems.length) {
    todayList.appendChild(renderEmpty("오늘 할 일이 없습니다. 상단 버튼으로 추가해보세요."));
  } else {
    for (const t of todayItems) todayList.appendChild(renderTodoCard(t, { showDateBadge: false, isToday: true }));
  }

  const q = state.listFilter.q.trim().toLowerCase();
  const weekStart = startOfWeekISO(state.todayISO);
  const weekEnd = endOfWeekISO(state.todayISO);

  const filtered = state.todos.filter((t) => {
    if (state.listFilter.status === "active" && t.done) return false;
    if (state.listFilter.status === "done" && !t.done) return false;
    if (state.listFilter.range === "today" && t.date !== state.todayISO) return false;
    if (state.listFilter.range === "week" && (t.date < weekStart || t.date > weekEnd)) return false;
    if (q) {
      const hay = `${t.title}\n${t.detail ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort(sortTodos);
  const list = $("#todoList");
  list.innerHTML = "";
  $("#listMeta").textContent = state.todos.length
    ? `표시 ${sorted.length}개 / 전체 ${state.todos.length}개`
    : "";

  if (!state.todos.length) {
    list.appendChild(renderEmpty("할 일이 없습니다. “새로운 할 일 추가하기”로 시작해보세요."));
    return;
  }

  if (!sorted.length) {
    list.appendChild(renderEmpty("필터 조건에 맞는 할 일이 없습니다."));
    return;
  }

  const grouped = groupByDate(sorted);
  for (const [date, items] of grouped) {
    const group = el("div", { class: "group" }, [
      el("div", { class: "groupTitle" }, [date === state.todayISO ? "오늘" : date]),
    ]);
    for (const t of items) group.appendChild(renderTodoCard(t, { showDateBadge: false, isToday: date === state.todayISO }));
    list.appendChild(group);
  }
}

function persistAndRender() {
  state.todos.sort(sortTodos);
  saveTodos(state.todos);
  renderList();
  if (state.view === "calendar") renderCalendar();
}

function $(sel) {
  const node = document.querySelector(sel);
  if (!node) throw new Error(`Missing element: ${sel}`);
  return node;
}

const state = {
  /** @type {Todo[]} */
  todos: [],
  todayISO: toISODate(new Date()),
  view: "list",
  calYM: { y: new Date().getFullYear(), m: new Date().getMonth() },
  selectedDateISO: "",
  detailTodoId: "",
  detailEditMode: false,
  calendarDayModalOpen: false,
  listFilter: { status: "all", range: "all", q: "" },
};

function init() {
  state.todayISO = toISODate(new Date());
  $("#todayText").textContent = `오늘: ${formatKoreanDate(state.todayISO)}`;

  state.todos = loadTodos().sort(sortTodos);

  $("#dateInput").value = state.todayISO;

  $("#addBtn").addEventListener("click", () => openModal());
  $("#closeModalBtn").addEventListener("click", () => closeModal());
  $("#cancelBtn").addEventListener("click", () => closeModal());
  $("#modalOverlay").addEventListener("click", () => {
    if (!$("#calendarDayModal").classList.contains("hidden")) {
      closeCalendarDayModal();
      return;
    }
    if (!$("#todoModal").classList.contains("hidden")) closeModal();
    if (!$("#detailModal").classList.contains("hidden")) closeDetailModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("#calendarDayModal").classList.contains("hidden")) {
      closeCalendarDayModal();
      return;
    }
    if (!$("#todoModal").classList.contains("hidden")) closeModal();
    if (!$("#detailModal").classList.contains("hidden")) closeDetailModal();
  });

  $("#closeCalendarDayBtn").addEventListener("click", () => closeCalendarDayModal());
  $("#calendarDayAddBtn").addEventListener("click", () => {
    const iso = state.selectedDateISO || state.todayISO;
    openModal(iso);
  });

  $("#closeDetailBtn").addEventListener("click", () => closeDetailModal());
  $("#detailCloseBtn").addEventListener("click", () => closeDetailModal());
  $("#detailToggleDoneBtn").addEventListener("click", () => {
    const id = state.detailTodoId;
    if (!id) return;
    state.todos = state.todos.map((x) => (x.id === id ? { ...x, done: !x.done } : x));
    persistAndRender();
    openDetailModal(id);
  });
  $("#detailEditBtn").addEventListener("click", () => {
    const id = state.detailTodoId;
    const t = state.todos.find((x) => x.id === id);
    if (!t) return;
    state.detailEditMode = true;
    $("#editTitleInput").value = t.title;
    $("#editDetailInput").value = t.detail ?? "";
    $("#editDateInput").value = t.date;

    $("#detailView").classList.add("hidden");
    $("#detailEditForm").classList.remove("hidden");
    $("#detailEditBtn").classList.add("hidden");
    $("#detailCloseBtn").classList.add("hidden");
    $("#detailCancelEditBtn").classList.remove("hidden");
    $("#detailSaveBtn").classList.remove("hidden");
    $("#editTitleInput").focus();
  });
  $("#detailCancelEditBtn").addEventListener("click", () => {
    const id = state.detailTodoId;
    if (!id) return;
    openDetailModal(id);
  });
  $("#detailSaveBtn").addEventListener("click", () => {
    const id = state.detailTodoId;
    if (!id) return;
    const title = $("#editTitleInput").value.trim();
    const detail = $("#editDetailInput").value.trim();
    const date = $("#editDateInput").value;
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    state.todos = state.todos.map((x) => (x.id === id ? { ...x, title, detail, date } : x));
    persistAndRender();
    openDetailModal(id);
  });
  $("#detailDeleteBtn").addEventListener("click", () => {
    const id = state.detailTodoId;
    if (!id) return;
    const ok = confirm("이 할 일을 삭제할까요?");
    if (!ok) return;
    state.todos = state.todos.filter((x) => x.id !== id);
    closeDetailModal();
    persistAndRender();
  });

  $("#todoForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = $("#titleInput").value.trim();
    const detail = $("#detailInput").value.trim();
    const date = $("#dateInput").value;
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;

    /** @type {Todo} */
    const todo = {
      id: createId(),
      title,
      detail,
      date,
      done: false,
      createdAt: Date.now(),
    };
    state.todos = [...state.todos, todo].sort(sortTodos);
    closeModal();
    persistAndRender();
  });

  document.querySelectorAll(".tab").forEach((b) => {
    b.addEventListener("click", () => setView(b.dataset.view));
  });

  document.querySelectorAll("[data-filter-kind]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const kind = btn.dataset.filterKind;
      const value = btn.dataset.filterValue;
      if (!kind || !value) return;
      if (kind === "status") state.listFilter.status = value;
      if (kind === "range") state.listFilter.range = value;

      document.querySelectorAll(`[data-filter-kind="${kind}"]`).forEach((b) => {
        b.classList.toggle("seg__btn--active", b === btn);
      });
      renderList();
    });
  });

  $("#listSearchInput").addEventListener("input", (e) => {
    // @ts-ignore
    state.listFilter.q = e.target?.value ?? "";
    renderList();
  });

  $("#prevMonthBtn").addEventListener("click", () => {
    const next = clampMonth(state.calYM.y, state.calYM.m - 1);
    state.calYM = next;
    renderCalendar();
  });
  $("#nextMonthBtn").addEventListener("click", () => {
    const next = clampMonth(state.calYM.y, state.calYM.m + 1);
    state.calYM = next;
    renderCalendar();
  });

  $("#yearSelect").addEventListener("change", () => {
    const y = Number($("#yearSelect").value);
    if (!Number.isFinite(y)) return;
    state.calYM = clampMonth(y, state.calYM.m);
    renderCalendar();
  });
  $("#monthSelect").addEventListener("change", () => {
    const month1 = Number($("#monthSelect").value);
    if (!Number.isFinite(month1)) return;
    state.calYM = clampMonth(state.calYM.y, month1 - 1);
    renderCalendar();
  });

  state.selectedDateISO = state.todayISO;
  persistAndRender();
}

init();

