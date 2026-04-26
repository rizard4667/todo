const firebaseConfig = {
  apiKey: "AIzaSyDB6Xh_tFYSSv_ImTZYI6_TJuap4NiZcHM",
  authDomain: "todo-38bdd.firebaseapp.com",
  databaseURL: "https://todo-38bdd-default-rtdb.firebaseio.com",
  projectId: "todo-38bdd",
  storageBucket: "todo-38bdd.firebasestorage.app",
  messagingSenderId: "826449368306",
  appId: "1:826449368306:web:b5a459fcaa5f55d2bcec6b"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

const state = {
  todos: [],
  currentDate: new Date(),
  view: 'list',
  todayISO: new Date().toISOString().split('T')[0],
  editingId: null
};

const $ = (s) => document.querySelector(s);

function init() {
  db.ref('todos').on('value', (snap) => {
      const val = snap.val();
      state.todos = val ? Object.entries(val).map(([id, data]) => ({ id, ...data })) : [];
      render();
  });
  setupSelects();
  $("#todayText").textContent = state.todayISO;
}

function setupSelects() {
  const yearSelect = $("#yearSelect");
  const monthSelect = $("#monthSelect");
  const currentYear = new Date().getFullYear();
  for (let i = currentYear - 5; i <= currentYear + 5; i++) {
      const opt = document.createElement("option");
      opt.value = i; opt.textContent = i + "년";
      if (i === currentYear) opt.selected = true;
      yearSelect.append(opt);
  }
  for (let i = 1; i <= 12; i++) {
      const opt = document.createElement("option");
      opt.value = i - 1; opt.textContent = i + "월";
      if (i === (new Date().getMonth() + 1)) opt.selected = true;
      monthSelect.append(opt);
  }
  yearSelect.onchange = (e) => { state.currentDate.setFullYear(e.target.value); renderCalendar(); };
  monthSelect.onchange = (e) => { state.currentDate.setMonth(e.target.value); renderCalendar(); };
}

// 할 일 완료 토글 기능 추가
async function toggleDone(id, currentStatus) {
  try {
      await db.ref(`todos/${id}`).update({ Done: !currentStatus });
  } catch (err) { alert("상태 변경 실패"); }
}

function openModal(todo = null) {
  state.editingId = todo ? todo.id : null;
  $(".modal__title").textContent = todo ? "할 일 수정하기" : "새로운 할 일 등록";
  if (todo) {
      $("#todoForm").title.value = todo.Title;
      $("#todoForm").description.value = todo.Description || "";
      $("#todoForm").date.value = todo.Date;
  } else {
      $("#todoForm").reset();
      $("#todoForm").date.value = state.todayISO;
  }
  $("#todoModal").classList.remove("hidden");
  $("#modalOverlay").classList.remove("hidden");
}

function closeModal() {
  $("#todoModal").classList.add("hidden");
  $("#modalOverlay").classList.add("hidden");
  state.editingId = null;
}

$("#todoForm").onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = {
      Title: fd.get('title'),
      Description: fd.get('description'),
      Date: fd.get('date'),
      Done: false // 기본값은 미완료
  };
  try {
      if (state.editingId) {
          // 수정 시에는 기존의 Done 상태를 유지하거나 필요시 업데이트 가능 (여기선 유지)
          const existing = state.todos.find(t => t.id === state.editingId);
          data.Done = existing ? existing.Done : false;
          await db.ref(`todos/${state.editingId}`).update(data);
      } else {
          await db.ref('todos').push(data);
      }
      closeModal();
  } catch (err) { alert("저장 실패"); }
};

function render() {
  const listCont = $("#todoList");
  listCont.innerHTML = "";
  
  state.todos.sort((a,b) => b.Date.localeCompare(a.Date)).forEach(t => {
      const el = document.createElement("div");
      el.className = `todo ${t.Done ? 'todo--done' : ''}`;
      el.onclick = () => openModal(t); 
      
      el.innerHTML = `
          <div class="checkbox" onclick="event.stopPropagation(); toggleDone('${t.id}', ${t.Done})"></div>
          <div class="todo__content">
              <div class="todo__title">${t.Title}</div>
              <div class="todo__desc">${t.Description || ''}</div>
              <div style="margin-top:8px;">
                  <span class="badge" style="font-size:11px; color:#5b4bff; background:#eeebff; padding:4px 10px; border-radius:8px; font-weight:700;">${t.Date}</span>
              </div>
          </div>
          <button class="ghost" style="color:#ef4444; background:#fff1f2; font-size:12px;" onclick="event.stopPropagation(); deleteTodo('${t.id}')">삭제</button>
      `;
      listCont.append(el);
  });
  
  $("#listMeta").textContent = `총 ${state.todos.length}개`;
  if(state.view === 'calendar') renderCalendar();
}

function renderCalendar() {
  const grid = $("#calendarGrid");
  grid.innerHTML = "";
  const y = state.currentDate.getFullYear();
  const m = state.currentDate.getMonth();
  $("#calMonthText").textContent = `${y}년 ${m + 1}월`;
  $("#yearSelect").value = y;
  $("#monthSelect").value = m;

  ['일','월','화','수','목','금','토'].forEach(d => {
      const h = document.createElement("div");
      h.className = "cal-day-head"; h.textContent = d;
      grid.append(h);
  });

  const firstDay = new Date(y, m, 1).getDay();
  const lastDate = new Date(y, m + 1, 0).getDate();
  for (let i = 0; i < firstDay; i++) grid.append(document.createElement("div"));
  for (let d = 1; d <= lastDate; d++) {
      const dateStr = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const dayTodos = state.todos.filter(t => t.Date === dateStr);
      const cell = document.createElement("div");
      cell.className = "cal-cell";
      cell.innerHTML = `<div class="cal-date">${d}</div>`;
      dayTodos.forEach(t => {
          const dot = document.createElement("span");
          dot.className = `cal-dot ${t.Done ? 'cal-dot--done' : ''}`;
          dot.onclick = (e) => { e.stopPropagation(); openModal(t); };
          cell.append(dot);
      });
      grid.append(cell);
  }
}

async function deleteTodo(id) {
  if(confirm("삭제할까요?")) await db.ref(`todos/${id}`).remove();
}

$("#addBtn").onclick = () => openModal();
$("#closeModal").onclick = closeModal;
$("#cancelBtn").onclick = closeModal;
$("#modalOverlay").onclick = closeModal;

$("#tabList").onclick = () => {
  state.view = 'list';
  $("#listView").classList.remove("hidden"); $("#calendarView").classList.add("hidden");
  $("#tabList").classList.add("tab--active"); $("#tabCalendar").classList.remove("tab--active");
};
$("#tabCalendar").onclick = () => {
  state.view = 'calendar';
  $("#listView").classList.add("hidden"); $("#calendarView").classList.remove("hidden");
  $("#tabCalendar").classList.add("tab--active"); $("#tabList").classList.remove("tab--active");
  renderCalendar();
};

$("#prevMonth").onclick = () => { state.currentDate.setMonth(state.currentDate.getMonth()-1); renderCalendar(); };
$("#nextMonth").onclick = () => { state.currentDate.setMonth(state.currentDate.getMonth()+1); renderCalendar(); };

init();