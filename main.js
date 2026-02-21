/* ===================================
   Franklin Diary — Application Logic
   =================================== */

(function () {
    'use strict';

    // ====== State ======
    const STORAGE_KEY = 'franklin-diary';
    let currentDate = new Date();
    let state = {};

    // ====== Helpers ======
    function dateKey(date) {
        const d = date || currentDate;
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            state = raw ? JSON.parse(raw) : {};
        } catch {
            state = {};
        }
    }

    function saveState() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function getDayData() {
        const key = dateKey();
        if (!state[key]) {
            state[key] = {
                tasks: [],
                schedule: {},
                notes: { gratitude: '', reflection: '', free: '' },
                score: 0,
            };
        }
        return state[key];
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    }

    // ====== Date Navigation ======
    const WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    const MONTHS = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];

    function renderDate() {
        const wd = document.getElementById('date-weekday');
        const df = document.getElementById('date-full');
        wd.textContent = WEEKDAYS[currentDate.getDay()];
        df.textContent = `${currentDate.getFullYear()}년 ${currentDate.getMonth() + 1}월 ${currentDate.getDate()}일`;
    }

    function changeDay(delta) {
        currentDate.setDate(currentDate.getDate() + delta);
        renderAll();
    }

    function goToday() {
        currentDate = new Date();
        renderAll();
    }

    // ====== Theme ======
    function initTheme() {
        const saved = localStorage.getItem('franklin-theme');
        if (saved === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
        }
    }

    function toggleTheme() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        if (isDark) {
            document.documentElement.removeAttribute('data-theme');
            localStorage.setItem('franklin-theme', 'light');
        } else {
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('franklin-theme', 'dark');
        }
    }

    // ====== Schedule ======
    function renderSchedule() {
        const container = document.getElementById('schedule-body');
        container.innerHTML = '';
        const data = getDayData();
        const now = new Date();
        const isToday = dateKey() === dateKey(now);
        const currentHour = now.getHours();

        for (let h = 6; h <= 22; h++) {
            const slot = document.createElement('div');
            slot.className = 'schedule-slot';
            if (isToday && h === currentHour) {
                slot.classList.add('is-now');
            }

            const period = h < 12 ? '오전' : '오후';
            const displayHour = h <= 12 ? h : h - 12;
            const timeLabel = h === 12 ? '오후 12' : `${period} ${displayHour}`;

            slot.innerHTML = `
                <div class="schedule-time ${isToday && h === currentHour ? 'schedule-time-now' : ''}">${timeLabel}</div>
                <div class="schedule-divider"></div>
                <input type="text" class="schedule-input" data-hour="${h}" placeholder="일정 입력..."
                    value="${data.schedule[h] || ''}" autocomplete="off">
            `;
            container.appendChild(slot);
        }

        // Listen for input changes
        container.querySelectorAll('.schedule-input').forEach(input => {
            input.addEventListener('input', (e) => {
                const hour = e.target.dataset.hour;
                getDayData().schedule[hour] = e.target.value;
                saveState();
            });
        });
    }

    // ====== Tasks ======
    function addTask(priority, text) {
        if (!text.trim()) return;
        const data = getDayData();
        data.tasks.push({
            id: generateId(),
            priority: priority,
            text: text.trim(),
            done: false,
            createdAt: Date.now(),
        });
        saveState();
        renderTasks();
    }

    function toggleTask(id) {
        const data = getDayData();
        const task = data.tasks.find(t => t.id === id);
        if (task) {
            task.done = !task.done;
            saveState();
            renderTasks();
        }
    }

    function deleteTask(id) {
        const data = getDayData();
        data.tasks = data.tasks.filter(t => t.id !== id);
        saveState();
        renderTasks();
    }

    function renderTaskItem(task) {
        const li = document.createElement('li');
        li.className = 'task-item';
        li.dataset.id = task.id;

        li.innerHTML = `
            <div class="task-checkbox ${task.done ? 'checked' : ''}" data-id="${task.id}" role="checkbox" aria-checked="${task.done}" tabindex="0"></div>
            <span class="task-text ${task.done ? 'completed' : ''}">${escapeHtml(task.text)}</span>
            <button class="task-delete" data-id="${task.id}" aria-label="삭제">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
        `;

        // Events
        li.querySelector('.task-checkbox').addEventListener('click', () => toggleTask(task.id));
        li.querySelector('.task-checkbox').addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleTask(task.id); }
        });
        li.querySelector('.task-delete').addEventListener('click', () => deleteTask(task.id));

        return li;
    }

    function renderTasks() {
        const data = getDayData();
        const tasks = data.tasks || [];

        ['A', 'B', 'C'].forEach(p => {
            const list = document.getElementById(`tasks-${p.toLowerCase()}`);
            const count = document.getElementById(`count-${p.toLowerCase()}`);
            const filtered = tasks.filter(t => t.priority === p);
            list.innerHTML = '';

            if (filtered.length === 0) {
                const empty = document.createElement('li');
                empty.className = 'task-empty';
                empty.textContent = '할 일이 없습니다';
                list.appendChild(empty);
            } else {
                filtered.forEach(t => list.appendChild(renderTaskItem(t)));
            }
            count.textContent = filtered.length;
        });

        // Progress
        const total = tasks.length;
        const done = tasks.filter(t => t.done).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        document.getElementById('progress-pct').textContent = `${pct}%`;
        document.getElementById('progress-fill').style.width = `${pct}%`;
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ====== Notes ======
    function renderNotes() {
        const data = getDayData();
        document.getElementById('gratitude-input').value = data.notes.gratitude || '';
        document.getElementById('reflection-input').value = data.notes.reflection || '';
        document.getElementById('freenotes-input').value = data.notes.free || '';
    }

    function setupNotesListeners() {
        const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

        const save = debounce(() => saveState(), 400);

        document.getElementById('gratitude-input').addEventListener('input', (e) => {
            getDayData().notes.gratitude = e.target.value;
            save();
        });
        document.getElementById('reflection-input').addEventListener('input', (e) => {
            getDayData().notes.reflection = e.target.value;
            save();
        });
        document.getElementById('freenotes-input').addEventListener('input', (e) => {
            getDayData().notes.free = e.target.value;
            save();
        });
    }

    // ====== Score ======
    function renderScore() {
        const data = getDayData();
        const stars = document.querySelectorAll('.star-btn');
        stars.forEach(s => {
            const val = parseInt(s.dataset.score);
            s.classList.toggle('active', val <= (data.score || 0));
        });
    }

    function setupScoreListeners() {
        document.querySelectorAll('.star-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const val = parseInt(btn.dataset.score);
                const data = getDayData();
                data.score = data.score === val ? 0 : val;
                saveState();
                renderScore();
            });

            btn.addEventListener('mouseenter', () => {
                const val = parseInt(btn.dataset.score);
                document.querySelectorAll('.star-btn').forEach(s => {
                    s.classList.toggle('active', parseInt(s.dataset.score) <= val);
                });
            });

            btn.addEventListener('mouseleave', () => {
                renderScore();
            });
        });
    }

    // ====== Render All ======
    function renderAll() {
        renderDate();
        renderSchedule();
        renderTasks();
        renderNotes();
        renderScore();
    }

    // ====== Init ======
    function init() {
        initTheme();
        loadState();

        // Navigation
        document.getElementById('prev-day').addEventListener('click', () => changeDay(-1));
        document.getElementById('next-day').addEventListener('click', () => changeDay(1));
        document.getElementById('today-btn').addEventListener('click', goToday);
        document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

        // Add task form
        document.getElementById('add-task-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const input = document.getElementById('task-input');
            const priority = document.getElementById('task-priority').value;
            addTask(priority, input.value);
            input.value = '';
            input.focus();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            if (e.key === 'ArrowLeft') changeDay(-1);
            if (e.key === 'ArrowRight') changeDay(1);
            if (e.key === 't' || e.key === 'T') goToday();
        });

        setupNotesListeners();
        setupScoreListeners();
        renderAll();

        // Auto-refresh schedule current hour every minute
        setInterval(() => {
            const now = new Date();
            if (dateKey() === dateKey(now)) {
                renderSchedule();
            }
        }, 60000);
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
