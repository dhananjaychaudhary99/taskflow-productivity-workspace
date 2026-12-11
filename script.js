
"use strict";

/* =========================================================
   TASKFLOW — PRODUCTIVITY WORKSPACE
   Vanilla JavaScript | LocalStorage | No external libraries
   ========================================================= */

(() => {
    /* ---------- CONSTANTS AND HELPERS ---------- */

    const STORAGE_KEYS = {
        tasks: "taskflow_tasks",
        projects: "taskflow_projects",
        settings: "taskflow_settings",
        feedback: "taskflow_feedback"
    };

    const $ = (selector, parent = document) => parent.querySelector(selector);
    const $$ = (selector, parent = document) =>
        Array.from(parent.querySelectorAll(selector));

    const pad = value => String(value).padStart(2, "0");

    function localDateKey(date = new Date()) {
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    function parseLocalDate(value) {
        if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);

        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) return null;

        return date;
    }

    function createId() {
        if (window.crypto?.randomUUID) {
            return window.crypto.randomUUID();
        }

        return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function safeArray(value) {
        return Array.isArray(value) ? value : [];
    }

    function setText(selector, value) {
        const element = $(selector);
        if (element) element.textContent = String(value);
    }

    function setVisible(element, visible) {
        if (element) element.hidden = !visible;
    }

    function formatDate(value) {
        const date = parseLocalDate(value);
        if (!date) return "No due date";

        const formats = {
            "DD/MM/YYYY": `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`,
            "MM/DD/YYYY": `${pad(date.getMonth() + 1)}/${pad(date.getDate())}/${date.getFullYear()}`,
            "YYYY-MM-DD": localDateKey(date)
        };

        return formats[state.settings.dateFormat] || formats["DD/MM/YYYY"];
    }

    function formatLongDate(value) {
        const date = parseLocalDate(value);
        if (!date) return "Selected date";

        return new Intl.DateTimeFormat("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(date);
    }

    function loadStoredValue(key, fallback) {
        try {
            const value = localStorage.getItem(key);
            return value === null ? fallback : JSON.parse(value);
        } catch (error) {
            console.error(`Unable to read ${key}:`, error);
            return fallback;
        }
    }

    function saveStoredValue(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            updateStorageStatus(true);
            return true;
        } catch (error) {
            console.error(`Unable to save ${key}:`, error);
            showToast("Could not save data. Browser storage may be full or unavailable.", "error");
            updateStorageStatus(false);
            return false;
        }
    }

    function showToast(message, type = "success") {
        const container = $("#toast-container");
        if (!container) return;

        const toast = document.createElement("div");
        toast.className = `toast ${type}`;
        toast.textContent = message;
        container.appendChild(toast);

        window.setTimeout(() => toast.remove(), 3200);
    }

    /* ---------- DEFAULT SETTINGS ---------- */

    const defaultSettings = {
        profileName: "Your Name",
        profileEmail: "",
        theme: "light",
        language: "en",
        dateFormat: "DD/MM/YYYY",
        weekStart: 0,
        dailyGoal: 5,
        remindersEnabled: true
    };

    /* ---------- APPLICATION STATE ---------- */

    const state = {
        tasks: safeArray(loadStoredValue(STORAGE_KEYS.tasks, [])),
        projects: safeArray(loadStoredValue(STORAGE_KEYS.projects, [])),
        settings: {
            ...defaultSettings,
            ...(loadStoredValue(STORAGE_KEYS.settings, {}) || {})
        },
        page: "dashboard",
        taskFilter: "all",
        categoryFilter: "all",
        sortOrder: "newest",
        calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        selectedDate: localDateKey(),
        dismissedNotifications: new Set(),
        searchQuery: ""
    };

    /* ---------- DATA NORMALIZATION ---------- */

    state.tasks = state.tasks
        .filter(task => task && typeof task === "object" && task.id)
        .map(task => ({
            id: String(task.id),
            title: String(task.title || "Untitled task"),
            description: String(task.description || ""),
            category: ["Personal", "Work", "Study", "Other"].includes(task.category)
                ? task.category : "Other",
            priority: ["low", "medium", "high"].includes(task.priority)
                ? task.priority : "medium",
            status: ["pending", "in-progress", "completed"].includes(task.status)
                ? task.status
                : (task.completed ? "completed" : "pending"),
            dueDate: parseLocalDate(task.dueDate) ? task.dueDate : "",
            dueTime: /^\d{2}:\d{2}$/.test(task.dueTime || "") ? task.dueTime : "",
            projectId: String(task.projectId || ""),
            createdAt: Number(task.createdAt) || Date.now(),
            completedAt: Number(task.completedAt) || 0
        }));

    state.projects = state.projects
        .filter(project => project && typeof project === "object" && project.id)
        .map(project => ({
            id: String(project.id),
            name: String(project.name || "Untitled project"),
            description: String(project.description || ""),
            dueDate: parseLocalDate(project.dueDate) ? project.dueDate : "",
            createdAt: Number(project.createdAt) || Date.now()
        }));

    state.settings.profileName = String(state.settings.profileName || "Your Name").trim().slice(0, 60) || "Your Name";
    state.settings.profileEmail = String(state.settings.profileEmail || "").trim();
    state.settings.language = state.settings.language === "en" ? "en" : "en";
    state.settings.dateFormat = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"].includes(state.settings.dateFormat)
        ? state.settings.dateFormat : "DD/MM/YYYY";
    state.settings.weekStart = Number(state.settings.weekStart) === 1 ? 1 : 0;
    state.settings.dailyGoal = Math.min(100, Math.max(1, Number(state.settings.dailyGoal) || 5));
    state.settings.remindersEnabled = typeof state.settings.remindersEnabled === "boolean"
        ? state.settings.remindersEnabled : true;

    state.settings.theme = ["light", "dark", "system"].includes(state.settings.theme)
        ? state.settings.theme : "light";

    /* ---------- PERSISTENCE ---------- */

    function saveTasks() {
        return saveStoredValue(STORAGE_KEYS.tasks, state.tasks);
    }

    function saveProjects() {
        return saveStoredValue(STORAGE_KEYS.projects, state.projects);
    }

    function saveSettings() {
        return saveStoredValue(STORAGE_KEYS.settings, state.settings);
    }

    /* ---------- TASK DATA ---------- */

    function getProject(projectId) {
        return state.projects.find(project => project.id === projectId) || null;
    }

    function getTasksForCalendarDate(dateKey) {
        return state.tasks.filter(task => task.dueDate === dateKey);
    }

    function getFilteredTasks() {
        let tasks = [...state.tasks];

        if (state.categoryFilter !== "all") {
            tasks = tasks.filter(task => task.category === state.categoryFilter);
        }

        if (state.searchQuery) {
            const query = state.searchQuery.toLowerCase();
            tasks = tasks.filter(task =>
                task.title.toLowerCase().includes(query) ||
                task.description.toLowerCase().includes(query)
            );
        }

        const priorityRank = { high: 3, medium: 2, low: 1 };

        tasks.sort((a, b) => {
            switch (state.sortOrder) {
                case "oldest":
                    return a.createdAt - b.createdAt;

                case "priority":
                    return priorityRank[b.priority] - priorityRank[a.priority] ||
                        b.createdAt - a.createdAt;

                case "due-date":
                    if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
                    if (!a.dueDate) return 1;
                    if (!b.dueDate) return -1;
                    return a.dueDate.localeCompare(b.dueDate);

                case "newest":
                default:
                    return b.createdAt - a.createdAt;
            }
        });

        return tasks;
    }

    function getDashboardTasks() {
        const tasks = [...state.tasks].sort((a, b) => b.createdAt - a.createdAt);

        if (state.taskFilter === "all") return tasks;
        return tasks.filter(task => task.status === state.taskFilter);
    }

    /* ---------- TASK HTML ---------- */

    function taskMarkup(task) {
        const project = getProject(task.projectId);
        const dueDate = task.dueDate ? formatDate(task.dueDate) : "No due date";

        const isOverdue = task.dueDate &&
            task.dueDate < localDateKey() &&
            task.status !== "completed";

        const statusLabel = {
            pending: "To-Do",
            "in-progress": "In Progress",
            completed: "Completed"
        }[task.status];

        return `
            <article class="task-item ${task.status === "completed" ? "completed" : ""}"
                data-task-id="${escapeHTML(task.id)}">

                <input
                    class="task-checkbox"
                    type="checkbox"
                    data-action="toggle-task"
                    data-id="${escapeHTML(task.id)}"
                    aria-label="Mark ${escapeHTML(task.title)} as completed"
                    ${task.status === "completed" ? "checked" : ""}
                >

                <div class="task-content">
                    <div class="task-title">${escapeHTML(task.title)}</div>

                    ${task.description
                        ? `<p class="task-description">${escapeHTML(task.description)}</p>`
                        : ""}

                    <div class="task-meta">
                        <span>${escapeHTML(task.category)}</span>
                        <span class="priority-${task.priority}">
                            ${escapeHTML(task.priority.toUpperCase())}
                        </span>
                        <span>${escapeHTML(statusLabel)}</span>
                        <span class="${isOverdue ? "priority-high" : ""}">
                            ${isOverdue ? "Overdue · " : "Due · "}${escapeHTML(dueDate)}
                        </span>
                        ${task.dueTime ? `<span>${escapeHTML(task.dueTime)}</span>` : ""}
                        ${project ? `<span>${escapeHTML(project.name)}</span>` : ""}
                    </div>
                </div>

                <div class="task-actions">
                    ${task.status !== "completed"
                        ? `<button class="task-action-btn" type="button"
                            data-action="cycle-status" data-id="${escapeHTML(task.id)}"
                            title="Change status" aria-label="Change task status">↻</button>`
                        : `<button class="task-action-btn" type="button"
                            data-action="restore-task" data-id="${escapeHTML(task.id)}"
                            title="Restore task" aria-label="Restore task">↶</button>`}

                    <button class="task-action-btn" type="button"
                        data-action="edit-task" data-id="${escapeHTML(task.id)}"
                        title="Edit task" aria-label="Edit task">✎</button>

                    <button class="task-action-btn delete" type="button"
                        data-action="delete-task" data-id="${escapeHTML(task.id)}"
                        title="Delete task" aria-label="Delete task">×</button>
                </div>
            </article>
        `;
    }

    function renderTaskContainer(selector, tasks, emptySelector) {
        const container = $(selector);
        if (!container) return;

        container.innerHTML = tasks.map(taskMarkup).join("");

        if (emptySelector) {
            setVisible($(emptySelector), tasks.length === 0);
        }
    }

    /* ---------- DASHBOARD ---------- */

    function renderDashboard() {
        const total = state.tasks.length;
        const completed = state.tasks.filter(task => task.status === "completed").length;
        const ongoing = total - completed;
        const percentage = total ? Math.round((completed / total) * 100) : 0;

        setText("#total-tasks", total);
        setText("#total-projects", state.projects.length);
        setText("#ongoing-tasks", ongoing);
        setText("#completed-tasks", completed);

        setText("#productivity-pending", ongoing);
        setText("#productivity-completed", completed);
        setText("#completion-percentage", `${percentage}%`);

        const circle = $("#productivity-circle");
        if (circle) {
            circle.style.background =
                `conic-gradient(var(--primary) ${percentage * 3.6}deg, var(--border) 0deg)`;
            circle.setAttribute(
                "aria-label",
                `${percentage}% completed (${completed} of ${total} tasks)`
            );
        }

        const todayCompleted = state.tasks.filter(task =>
            task.status === "completed" &&
            task.completedAt &&
            localDateKey(new Date(task.completedAt)) === localDateKey()
        ).length;

        const goal = state.settings.dailyGoal;
        const goalPercentage = Math.min(100, Math.round((todayCompleted / goal) * 100));

        setText("#daily-goal-label", `${todayCompleted} / ${goal}`);

        const goalProgress = $("#daily-goal-progress");
        if (goalProgress) goalProgress.style.width = `${goalPercentage}%`;

        const goalTrack = $(".progress-track");
        if (goalTrack) goalTrack.setAttribute("aria-valuenow", String(goalPercentage));

        const hour = new Date().getHours();
        const greeting = hour < 12 ? "Good morning!" :
            hour < 17 ? "Good afternoon!" : "Good evening!";

        setText("#greeting-title", greeting);

        setText("#current-date", new Intl.DateTimeFormat("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(new Date()));

        renderTaskContainer(
            "#dashboard-task-list",
            getDashboardTasks().slice(0, 6),
            "#dashboard-empty"
        );

        $$("[data-task-filter]").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.taskFilter === state.taskFilter
            );
        });
    }

    /* ---------- MY TASKS ---------- */

    function renderTasks() {
        const tasks = getFilteredTasks();

        const pending = tasks.filter(task => task.status === "pending");
        const inProgress = tasks.filter(task => task.status === "in-progress");
        const completed = tasks.filter(task => task.status === "completed");

        renderTaskContainer("#pending-list", pending, "#pending-empty");
        renderTaskContainer("#in-progress-list", inProgress, "#in-progress-empty");
        renderTaskContainer("#completed-list", completed, "#completed-empty");

        setText("#pending-count", pending.length);
        setText("#in-progress-count", inProgress.length);
        setText("#completed-count", completed.length);
    }

    /* ---------- TASK MODAL ---------- */

    function openTaskModal(dateKey = "", task = null) {
        const modal = $("#task-modal");
        const form = $("#task-form");

        if (!modal || !form) return;

        form.reset();

        $("#task-id").value = task ? task.id : "";
        $("#task-input").value = task ? task.title : "";
        $("#task-description").value = task ? task.description : "";
        $("#task-category").value = task ? task.category : "Personal";
        $("#task-priority").value = task ? task.priority : "medium";
        $("#task-due-date").value = task ? task.dueDate : (dateKey || "");
        $("#task-due-time").value = task ? task.dueTime : "";

        updateProjectOptions();
        $("#task-project").value = task ? task.projectId : "";

        setText("#task-modal-title", task ? "Edit Task" : "Create New Task");
        setText("#save-task-btn", task ? "Update Task" : "Save Task");
        setText("#form-message", "");

        modal.hidden = false;
        document.body.classList.add("modal-open");
        $("#task-input").focus();
    }

    function closeTaskModal() {
        const modal = $("#task-modal");
        if (modal) modal.hidden = true;
        document.body.classList.remove("modal-open");
    }

    function saveTask(event) {
        event.preventDefault();

        const id = $("#task-id").value;
        const title = $("#task-input").value.trim();
        const description = $("#task-description").value.trim();
        const category = $("#task-category").value;
        const priority = $("#task-priority").value;
        const dueDate = $("#task-due-date").value;
        const dueTime = $("#task-due-time").value;
        const projectId = $("#task-project").value;

        const message = $("#form-message");
        message.textContent = "";

        if (!title) {
            message.textContent = "Please enter a task title.";
            $("#task-input").focus();
            return;
        }

        if (title.length > 120 || description.length > 1000) {
            message.textContent = "Please check the allowed text length.";
            return;
        }

        if (dueDate && !parseLocalDate(dueDate)) {
            message.textContent = "Please enter a valid due date.";
            return;
        }

        if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(dueTime) && dueTime) {
            message.textContent = "Please enter a valid due time.";
            return;
        }

        if (!["Personal", "Work", "Study", "Other"].includes(category)) {
            message.textContent = "Please select a valid category.";
            return;
        }

        if (!["low", "medium", "high"].includes(priority)) {
            message.textContent = "Please select a valid priority.";
            return;
        }

        if (projectId && !getProject(projectId)) {
            message.textContent = "The selected project no longer exists.";
            return;
        }

        const existing = state.tasks.find(task => task.id === id);
        const previousTask = existing ? { ...existing } : null;
        const isNewTask = !existing;

        if (existing) {
            Object.assign(existing, {
                title, description, category, priority, dueDate, dueTime, projectId
            });
        } else {
            state.tasks.push({
                id: createId(),
                title,
                description,
                category,
                priority,
                status: "pending",
                dueDate,
                dueTime,
                projectId,
                createdAt: Date.now(),
                completedAt: 0
            });
        }

        if (!saveTasks()) {
            if (existing) Object.assign(existing, previousTask);
            if (isNewTask) state.tasks.pop();
            return;
        }

        closeTaskModal();
        renderAll();
        showToast(existing ? "Task updated successfully." : "Task created successfully.");
    }

    /* ---------- TASK ACTIONS ---------- */

    function findTask(id) {
        return state.tasks.find(task => task.id === id);
    }

    function toggleTask(id, checked) {
        const task = findTask(id);
        if (!task) return;

        const previousStatus = task.status;
        const previousCompletedAt = task.completedAt;

        task.status = checked ? "completed" : "pending";
        task.completedAt = checked ? Date.now() : 0;

        state.dismissedNotifications.delete(id);

        if (!saveTasks()) {
            task.status = previousStatus;
            task.completedAt = previousCompletedAt;
            return;
        }

        renderAll();
        showToast(checked ? "Task completed!" : "Task moved to To-Do.");
    }

    function cycleTaskStatus(id) {
        const task = findTask(id);
        if (!task) return;

        const previousStatus = task.status;
        const previousCompletedAt = task.completedAt;

        task.status = task.status === "pending" ? "in-progress" : "completed";
        task.completedAt = task.status === "completed" ? Date.now() : 0;

        state.dismissedNotifications.delete(id);

        if (!saveTasks()) {
            task.status = previousStatus;
            task.completedAt = previousCompletedAt;
            return;
        }

        renderAll();
        showToast(`Task status: ${task.status}.`);
    }

    function restoreTask(id) {
        const task = findTask(id);
        if (!task) return;

        const previousStatus = task.status;
        const previousCompletedAt = task.completedAt;

        task.status = "pending";
        task.completedAt = 0;

        if (!saveTasks()) {
            task.status = previousStatus;
            task.completedAt = previousCompletedAt;
            return;
        }

        renderAll();
        showToast("Task restored.");
    }

    function deleteTask(id) {
        const task = findTask(id);
        if (!task) return;

        if (!window.confirm(`Delete "${task.title}" permanently?`)) return;
        const previousTasks = state.tasks.map(item => ({ ...item }));

        state.tasks = state.tasks.filter(item => item.id !== id);
        state.dismissedNotifications.delete(id);

        if (!saveTasks()) {
            state.tasks = previousTasks;
            return;
        }

        renderAll();
        showToast("Task deleted.");
    }

    function editTask(id) {
        const task = findTask(id);
        if (task) openTaskModal("", task);
    }

    /* ---------- PROJECTS ---------- */

    function renderProjects() {
        const container = $("#projects-grid");
        if (!container) return;

        const visibleProjects = state.searchQuery
            ? state.projects.filter(project =>
                project.name.toLowerCase().includes(state.searchQuery) ||
                project.description.toLowerCase().includes(state.searchQuery)
            )
            : state.projects;

        const completedCount = state.tasks.filter(
            task => task.status === "completed"
        ).length;

        setText("#project-total-count", state.projects.length);
        setText("#project-active-count", state.projects.length);
        setText("#project-completed-count", completedCount);

        setVisible(
            $("#projects-empty"),
            visibleProjects.length === 0
        );

        container.innerHTML = visibleProjects.map(project => {
            const tasks = state.tasks.filter(task => task.projectId === project.id);
            const completed = tasks.filter(task => task.status === "completed").length;
            const percentage = tasks.length
                ? Math.round((completed / tasks.length) * 100) : 0;

            return `
                <article class="project-card" data-project-id="${escapeHTML(project.id)}">
                    <h3>${escapeHTML(project.name)}</h3>
                    <p>${escapeHTML(project.description || "No project description.")}</p>

                    <div class="project-progress">
                        <span style="width:${percentage}%"></span>
                    </div>

                    <div class="project-card-footer">
                        <span>${completed} / ${tasks.length} tasks completed</span>
                        <span>${percentage}%</span>
                    </div>

                    ${project.dueDate
                        ? `<p>Target: ${escapeHTML(formatDate(project.dueDate))}</p>`
                        : ""}

                    <div class="project-card-footer">
                        <span>Created ${escapeHTML(formatDate(
                            localDateKey(new Date(project.createdAt))
                        ))}</span>

                        <div class="project-actions">
                            <button class="task-action-btn" type="button"
                                data-action="edit-project" data-id="${escapeHTML(project.id)}"
                                aria-label="Edit project" title="Edit project">✎</button>

                            <button class="task-action-btn delete" type="button"
                                data-action="delete-project" data-id="${escapeHTML(project.id)}"
                                aria-label="Delete project" title="Delete project">×</button>
                        </div>
                    </div>
                </article>
            `;
        }).join("");

        updateProjectOptions();
    }

    function updateProjectOptions() {
        const select = $("#task-project");
        if (!select) return;

        const currentValue = select.value;

        select.innerHTML = `
            <option value="">No Project</option>
            ${state.projects.map(project => `
                <option value="${escapeHTML(project.id)}">
                    ${escapeHTML(project.name)}
                </option>
            `).join("")}
        `;

        if (state.projects.some(project => project.id === currentValue)) {
            select.value = currentValue;
        }
    }

    function openProjectModal(project = null) {
        const modal = $("#project-modal");
        const form = $("#project-form");

        if (!modal || !form) return;

        form.reset();

        $("#project-id").value = project ? project.id : "";
        $("#project-name").value = project ? project.name : "";
        $("#project-description").value = project ? project.description : "";
        $("#project-due-date").value = project ? project.dueDate : "";

        setText("#project-modal-title", project ? "Edit Project" : "Create Project");
        setText("#save-project-btn", project ? "Update Project" : "Save Project");
        setText("#project-form-message", "");

        modal.hidden = false;
        document.body.classList.add("modal-open");
        $("#project-name").focus();
    }

    function closeProjectModal() {
        const modal = $("#project-modal");
        if (modal) modal.hidden = true;
        document.body.classList.remove("modal-open");
    }

    function saveProject(event) {
        event.preventDefault();

        const id = $("#project-id").value;
        const name = $("#project-name").value.trim();
        const description = $("#project-description").value.trim();
        const dueDate = $("#project-due-date").value;
        const message = $("#project-form-message");

        message.textContent = "";

        if (!name) {
            message.textContent = "Please enter a project name.";
            $("#project-name").focus();
            return;
        }

        if (name.length > 100 || description.length > 1000) {
            message.textContent = "Please check the allowed text length.";
            return;
        }

        if (dueDate && !parseLocalDate(dueDate)) {
            message.textContent = "Please enter a valid target date.";
            return;
        }

        const duplicate = state.projects.some(project =>
            project.name.toLowerCase() === name.toLowerCase() && project.id !== id
        );

        if (duplicate) {
            message.textContent = "A project with this name already exists.";
            return;
        }

        const existing = state.projects.find(project => project.id === id);
        const previousProject = existing ? { ...existing } : null;
        const isNewProject = !existing;

        if (existing) {
            Object.assign(existing, { name, description, dueDate });
        } else {
            state.projects.push({
                id: createId(),
                name,
                description,
                dueDate,
                createdAt: Date.now()
            });
        }

        if (!saveProjects()) {
            if (existing) Object.assign(existing, previousProject);
            if (isNewProject) state.projects.pop();
            return;
        }

        closeProjectModal();
        renderAll();
        showToast(existing ? "Project updated." : "Project created.");
    }

    function deleteProject(id) {
        const project = getProject(id);
        if (!project) return;

        if (!window.confirm(
            `Delete project "${project.name}"? Its tasks will be kept without project assignment.`
        )) return;

        const previousProjects = state.projects;
        const previousTasks = state.tasks.map(task => ({ ...task }));

        state.projects = state.projects.filter(item => item.id !== id);
        state.tasks.forEach(task => {
            if (task.projectId === id) task.projectId = "";
        });

        if (!saveTasks()) {
            state.projects = previousProjects;
            state.tasks = previousTasks;
            return;
        }

        if (!saveProjects()) {
            state.projects = previousProjects;
            state.tasks = previousTasks;
            saveTasks();
            return;
        }

        renderAll();
        showToast("Project deleted. Its tasks have been preserved.");
    }

    /* ---------- CALENDAR ---------- */

    const WEEKDAYS = [
        "Sunday", "Monday", "Tuesday", "Wednesday",
        "Thursday", "Friday", "Saturday"
    ];

    function getCalendarCells(year, month, weekStart = state.settings.weekStart) {
        const firstDate = new Date(year, month, 1);
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const offset = (firstDate.getDay() - weekStart + 7) % 7;
        const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;

        return Array.from({ length: totalCells }, (_, index) => {
            const dayNumber = index - offset + 1;

            if (dayNumber < 1 || dayNumber > daysInMonth) return null;

            return new Date(year, month, dayNumber);
        });
    }

    function getCalendarWeekdayLabels() {
        const start = state.settings.weekStart;

        return Array.from({ length: 7 }, (_, index) =>
            WEEKDAYS[(start + index) % 7]
        );
    }

    function renderCalendarMarkup() {
        const year = state.calendarMonth.getFullYear();
        const month = state.calendarMonth.getMonth();

        const cells = getCalendarCells(year, month);
        const weekdays = getCalendarWeekdayLabels();

        const todayKey = localDateKey();
        const selectedKey = state.selectedDate;

        const heading = new Intl.DateTimeFormat("en-IN", {
            month: "long",
            year: "numeric"
        }).format(state.calendarMonth);

        const weekdayMarkup = weekdays.map(day => `
            <div class="calendar-weekday" aria-label="${day}">
                ${day.slice(0, 3)}
            </div>
        `).join("");

        const dateMarkup = cells.map(date => {
            if (!date) {
                return `<div class="calendar-day empty-day" aria-hidden="true"></div>`;
            }

            const dateKey = localDateKey(date);
            const tasks = getTasksForCalendarDate(dateKey);

            const isToday = dateKey === todayKey;
            const isSelected = dateKey === selectedKey;

            const classes = [
                "calendar-day",
                isToday ? "today" : "",
                isSelected ? "selected" : ""
            ].filter(Boolean).join(" ");

            const dots = tasks.slice(0, 4).map(() =>
                `<span class="calendar-task-dot"></span>`
            ).join("");

            const extra = tasks.length > 4
                ? `<span class="calendar-more-indicator">+${tasks.length - 4}</span>`
                : "";

            return `
                <button
                    type="button"
                    class="${classes}"
                    data-calendar-date="${dateKey}"
                    aria-label="${escapeHTML(formatLongDate(dateKey))}, ${tasks.length} tasks"
                    aria-pressed="${isSelected}"
                    title="${escapeHTML(formatLongDate(dateKey))} — ${tasks.length} task(s)"
                >
                    <span class="calendar-day-number">${date.getDate()}</span>
                    <span class="calendar-task-indicators">${dots}${extra}</span>
                </button>
            `;
        }).join("");

        return { heading, markup: weekdayMarkup + dateMarkup };
    }

    function renderOneCalendar(prefix) {
        const isDashboard = prefix === "dashboard";

        const grid = isDashboard
            ? $("#dashboard-calendar-grid")
            : $("#calendar-grid");

        if (!grid) return;

        const { heading, markup } = renderCalendarMarkup();

        setText(
            isDashboard ? "#dashboard-month-label" : "#calendar-month-label",
            heading
        );

        grid.innerHTML = markup;

        const selectedHeading = isDashboard
            ? "#dashboard-selected-date"
            : "#calendar-selected-date";

        const taskList = isDashboard
            ? "#dashboard-calendar-task-list"
            : "#calendar-day-task-list";

        const emptyState = isDashboard
            ? "#dashboard-calendar-empty"
            : "#calendar-day-empty";

        setText(selectedHeading, formatLongDate(state.selectedDate));

        renderTaskContainer(
            taskList,
            getTasksForCalendarDate(state.selectedDate),
            emptyState
        );
    }

    function renderCalendars() {
        renderOneCalendar("dashboard");
        renderOneCalendar("calendar");
    }

    function changeCalendarMonth(amount) {
        const year = state.calendarMonth.getFullYear();
        const month = state.calendarMonth.getMonth();

        state.calendarMonth = new Date(year, month + amount, 1);
        renderCalendars();
    }

    function goToToday() {
        const today = new Date();

        state.calendarMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        state.selectedDate = localDateKey(today);

        renderCalendars();
    }

    function selectCalendarDate(dateKey) {
        if (!parseLocalDate(dateKey)) return;

        state.selectedDate = dateKey;

        const date = parseLocalDate(dateKey);
        state.calendarMonth = new Date(date.getFullYear(), date.getMonth(), 1);

        renderCalendars();
    }

    /* ---------- PRODUCTIVITY INSIGHTS ---------- */

    function renderInsights() {
        const container = $("#insights-results");
        if (!container) return;

        const total = state.tasks.length;
        const completed = state.tasks.filter(task => task.status === "completed").length;
        const pending = state.tasks.filter(task => task.status === "pending").length;
        const inProgress = state.tasks.filter(task => task.status === "in-progress").length;

        const percentage = total ? Math.round((completed / total) * 100) : 0;

        const overdue = state.tasks.filter(task =>
            task.dueDate &&
            task.dueDate < localDateKey() &&
            task.status !== "completed"
        ).length;

        const highPriority = state.tasks.filter(task =>
            task.priority === "high" && task.status !== "completed"
        ).length;

        const categoryCounts = ["Personal", "Work", "Study", "Other"].map(category => ({
            category,
            count: state.tasks.filter(task => task.category === category).length
        }));

        const mostUsedCategory = [...categoryCounts].sort(
            (a, b) => b.count - a.count
        )[0];

        let recommendation = "Create your first task to start tracking your productivity.";

        if (total > 0 && percentage === 100) {
            recommendation = "Excellent work! All your saved tasks are completed.";
        } else if (overdue > 0) {
            recommendation = `Review your ${overdue} overdue task(s) and update their deadlines or status.`;
        } else if (highPriority > 0) {
            recommendation = `Focus on your ${highPriority} high-priority task(s) first.`;
        } else if (pending > 0) {
            recommendation = "Break pending tasks into smaller steps and work through them consistently.";
        } else if (inProgress > 0) {
            recommendation = "Continue working on your in-progress tasks.";
        }

        container.innerHTML = `
            <div class="insight-grid">
                <article class="insight-card">
                    <p>Total Tasks</p>
                    <strong>${total}</strong>
                </article>
                <article class="insight-card">
                    <p>Completion Rate</p>
                    <strong>${percentage}%</strong>
                </article>
                <article class="insight-card">
                    <p>Overdue Tasks</p>
                    <strong>${overdue}</strong>
                </article>
                <article class="insight-card">
                    <p>Completed</p>
                    <strong>${completed}</strong>
                </article>
                <article class="insight-card">
                    <p>In Progress</p>
                    <strong>${inProgress}</strong>
                </article>
                <article class="insight-card">
                    <p>High Priority Pending</p>
                    <strong>${highPriority}</strong>
                </article>
            </div>

            <div class="insight-section">
                <h3>Category Breakdown</h3>
                ${categoryCounts.map(item => `
                    <p>${escapeHTML(item.category)}:
                        <strong>${item.count}</strong> task(s)
                    </p>
                `).join("")}
                <p>Most-used category:
                    <strong>${mostUsedCategory.count
                        ? escapeHTML(mostUsedCategory.category)
                        : "None yet"}</strong>
                </p>
            </div>

            <div class="insight-section">
                <h3>Productivity Recommendation</h3>
                <p>${escapeHTML(recommendation)}</p>
            </div>
        `;
    }

    /* ---------- SEARCH ---------- */

    function createSearchResultsPanel() {
        const searchBox = $(".search-box");
        if (!searchBox || $("#search-results")) return;

        const panel = document.createElement("div");
        panel.id = "search-results";
        panel.className = "search-results";
        panel.hidden = true;

        searchBox.appendChild(panel);
    }

    function renderSearchResults(query) {
        const panel = $("#search-results");
        if (!panel) return;

        if (!query.trim()) {
            panel.hidden = true;
            panel.innerHTML = "";
            return;
        }

        const normalized = query.toLowerCase();

        const tasks = state.tasks.filter(task =>
            task.title.toLowerCase().includes(normalized) ||
            task.description.toLowerCase().includes(normalized)
        ).slice(0, 8);

        const projects = state.projects.filter(project =>
            project.name.toLowerCase().includes(normalized) ||
            project.description.toLowerCase().includes(normalized)
        ).slice(0, 5);

        const results = [
            ...tasks.map(task => ({
                type: "task",
                id: task.id,
                title: task.title,
                subtitle: `Task · ${task.status}`
            })),
            ...projects.map(project => ({
                type: "project",
                id: project.id,
                title: project.name,
                subtitle: "Project"
            }))
        ];

        panel.hidden = false;

        panel.innerHTML = results.length
            ? results.map(result => `
                <button type="button" class="search-result-item"
                    data-action="open-search-result"
                    data-type="${result.type}"
                    data-id="${escapeHTML(result.id)}">
                    <strong>
                        ${escapeHTML(result.title)}
                    </strong>
                    <small>
                        ${escapeHTML(result.subtitle)}
                    </small>
                </button>
            `).join("")
            : `<div class="empty-state">No matching tasks or projects.</div>`;
    }

    function openSearchResult(type, id) {
        if (type === "task") {
            const task = findTask(id);
            if (!task) return;

            state.categoryFilter = "all";
            state.sortOrder = "newest";

            $("#task-filter").value = "all";
            $("#task-sort").value = "newest";

            navigate("my-tasks");

            state.searchQuery = task.title.toLowerCase();
            $("#global-search").value = task.title;

            renderTasks();
        } else if (type === "project") {
            const project = state.projects.find(item => item.id === id);
            if (!project) return;

            state.searchQuery = project.name.toLowerCase();
            $("#global-search").value = project.name;
            setVisible($("#clear-search"), true);
            navigate("projects");
            renderProjects();
        }

        const panel = $("#search-results");
        if (panel) panel.hidden = true;
    }

    /* ---------- NOTIFICATIONS ---------- */

    function getNotifications() {
        if (!state.settings.remindersEnabled) return [];

        const today = localDateKey();

        return state.tasks
            .filter(task =>
                task.status !== "completed" &&
                task.dueDate &&
                task.dueDate <= today &&
                !state.dismissedNotifications.has(task.id)
            )
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    }

    function renderNotifications() {
        const list = $("#notification-list");
        if (!list) return;

        const notifications = getNotifications();

        list.innerHTML = notifications.map(task => {
            const overdue = task.dueDate < localDateKey();

            return `
                <div class="notification-item">
                    <strong>${overdue ? "Overdue task" : "Due today"}:
                        ${escapeHTML(task.title)}</strong>
                    <p>${escapeHTML(formatDate(task.dueDate))}
                        ${task.dueTime ? ` · ${escapeHTML(task.dueTime)}` : ""}
                    </p>
                </div>
            `;
        }).join("");

        setVisible($("#notification-empty"), notifications.length === 0);
        setVisible($("#notification-dot"), notifications.length > 0);
    }

    function clearNotifications() {
        getNotifications().forEach(task =>
            state.dismissedNotifications.add(task.id)
        );

        renderNotifications();
        showToast("Notifications cleared.");
    }

    function toggleNotificationPanel(force) {
        const panel = $("#notification-panel");
        const button = $("#notification-btn");

        if (!panel) return;

        const shouldOpen = typeof force === "boolean" ? force : panel.hidden;

        panel.hidden = !shouldOpen;

        if (button) {
            button.setAttribute("aria-expanded", String(shouldOpen));
        }

        if (shouldOpen) renderNotifications();
    }

    /* ---------- SETTINGS ---------- */

    function applyTheme() {
        let theme = state.settings.theme;

        if (theme === "system") {
            theme = window.matchMedia &&
                window.matchMedia("(prefers-color-scheme: dark)").matches
                ? "dark" : "light";
        }

        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;
    }

    function loadSettingsIntoForm() {
        setText("#sidebar-profile-name", state.settings.profileName || "Your Name");

        const initial = (state.settings.profileName || "U").trim();
        const avatar = initial.charAt(0).toUpperCase() || "U";

        setText("#sidebar-avatar", avatar);
        setText("#topbar-profile", avatar);

        const fields = {
            "#profile-name": state.settings.profileName || "",
            "#profile-email": state.settings.profileEmail || "",
            "#language-setting": state.settings.language || "en",
            "#date-format": state.settings.dateFormat || "DD/MM/YYYY",
            "#week-start": String(state.settings.weekStart),
            "#daily-goal": String(state.settings.dailyGoal),
            "#theme-setting": state.settings.theme
        };

        Object.entries(fields).forEach(([selector, value]) => {
            const element = $(selector);
            if (element) element.value = value;
        });

        const reminder = $("#reminder-enabled");
        if (reminder) reminder.checked = Boolean(state.settings.remindersEnabled);

        applyTheme();
    }

    function saveProfile() {
        const name = $("#profile-name").value.trim();
        const email = $("#profile-email").value.trim();

        if (!name || name.length > 60) {
            showToast("Please enter a valid name (1–60 characters).", "error");
            $("#profile-name").focus();
            return;
        }

        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showToast("Please enter a valid email address.", "error");
            $("#profile-email").focus();
            return;
        }

        state.settings.profileName = name;
        state.settings.profileEmail = email;

        if (!saveSettings()) return;

        loadSettingsIntoForm();
        showToast("Profile saved.");
    }

    function handleSettingChange(element) {
        switch (element.id) {
            case "language-setting":
                state.settings.language = element.value;
                break;

            case "date-format":
                if (!["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"].includes(element.value)) return;
                state.settings.dateFormat = element.value;
                break;

            case "week-start":
                state.settings.weekStart = Number(element.value) === 1 ? 1 : 0;
                break;

            case "daily-goal": {
                const goal = Number(element.value);

                if (!Number.isInteger(goal) || goal < 1 || goal > 100) {
                    showToast("Daily goal must be between 1 and 100.", "error");
                    element.value = String(state.settings.dailyGoal);
                    return;
                }

                state.settings.dailyGoal = goal;
                break;
            }

            case "reminder-enabled":
                state.settings.remindersEnabled = element.checked;
                break;

            case "theme-setting":
                if (!["light", "dark", "system"].includes(element.value)) return;
                state.settings.theme = element.value;
                applyTheme();
                break;

            default:
                return;
        }

        if (!saveSettings()) return;

        renderAll();
        showToast("Setting saved.");
    }

    function openSettings(tab = "account") {
        navigate("settings");

        const button = $(`[data-settings-tab="${tab}"]`);
        if (button) button.click();
    }

    function checkStorageStatus() {
        let status = "Browser storage is available.";

        try {
            const testKey = "__taskflow_storage_test__";
            localStorage.setItem(testKey, "ok");
            localStorage.removeItem(testKey);
        } catch (error) {
            status = "Browser storage is unavailable. Data may not be saved.";
        }

        setText("#settings-sync-status", status);
        setText("#storage-status", status);

        showToast(status, status.includes("unavailable") ? "error" : "success");
    }

    function updateStorageStatus(saved = true) {
        const status = $("#storage-status");
        if (status) {
            status.textContent = saved
                ? "Saved locally in this browser"
                : "Browser storage is unavailable. Data may not be saved.";
        }
    }

    /* ---------- FEEDBACK ---------- */

    function submitFeedback() {
        const textarea = $("#feedback-message");
        const status = $("#feedback-message-status");

        if (!textarea || !status) return;

        const message = textarea.value.trim();

        if (!message) {
            status.textContent = "Please enter your feedback first.";
            status.classList.remove("success");
            textarea.focus();
            return;
        }

        if (message.length > 1000) {
            status.textContent = "Feedback cannot exceed 1000 characters.";
            status.classList.remove("success");
            return;
        }

        const feedback = safeArray(loadStoredValue(STORAGE_KEYS.feedback, []));
        const saved = saveStoredValue(STORAGE_KEYS.feedback, [
            ...feedback,
            {
                message,
                createdAt: Date.now()
            }
        ]);

        if (!saved) {
            status.textContent = "Feedback could not be saved locally.";
            status.classList.remove("success");
            return;
        }

        status.textContent =
            "Thank you! Your feedback was handled locally. It was not sent to a server.";
        status.classList.add("success");

        textarea.value = "";
    }

    /* ---------- NAVIGATION ---------- */

    const PAGE_NAMES = {
        dashboard: "Dashboard",
        "my-tasks": "My Tasks",
        projects: "Projects",
        calendar: "Calendar",
        "ai-insights": "Productivity Insights",
        settings: "Settings",
        help: "Help & Feedback"
    };

    function navigate(page) {
        if (!Object.prototype.hasOwnProperty.call(PAGE_NAMES, page)) return;

        state.page = page;

        const searchPanel = $("#search-results");
        if (searchPanel) searchPanel.hidden = true;

        toggleNotificationPanel(false);

        $$(".page").forEach(section => {
            section.classList.toggle("active", section.id === `${page}-page`);
        });

        $$(".nav-link").forEach(button => {
            button.classList.toggle("active", button.dataset.page === page);
        });

        setText("#breadcrumb-page", PAGE_NAMES[page]);

        const sidebar = $("#sidebar");
        if (sidebar) sidebar.classList.remove("open");

        if (page === "ai-insights") renderInsights();
        if (page === "calendar") renderOneCalendar("calendar");
        if (page === "my-tasks") renderTasks();
        if (page === "projects") renderProjects();

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    /* ---------- SETTINGS TABS ---------- */

    function setupSettingsTabs() {
        $$("[data-settings-tab]").forEach(button => {
            button.addEventListener("click", () => {
                const tab = button.dataset.settingsTab;

                $$("[data-settings-tab]").forEach(item => {
                    item.classList.toggle("active", item === button);
                });

                $$("[data-settings-panel]").forEach(panel => {
                    const active = panel.dataset.settingsPanel === tab;
                    panel.classList.toggle("active", active);
                    panel.hidden = !active;
                });
            });
        });
    }

    /* ---------- MODAL HELPERS ---------- */

    function closeAllModals() {
        closeTaskModal();
        closeProjectModal();
    }

    /* ---------- EVENT HANDLERS ---------- */

    function setupEvents() {
        /* Navigation and action buttons */
        document.addEventListener("click", event => {
            const target = event.target instanceof Element ? event.target : null;
            if (!target) return;

            const pageButton = target.closest("[data-page]");
            if (pageButton) {
                event.preventDefault();
                navigate(pageButton.dataset.page);
                return;
            }

            const actionButton = target.closest("[data-action]");
            if (!actionButton) return;

            const { action, id, type } = actionButton.dataset;

            switch (action) {
                case "edit-task":
                    editTask(id);
                    break;

                case "delete-task":
                    deleteTask(id);
                    break;

                case "cycle-status":
                    cycleTaskStatus(id);
                    break;

                case "restore-task":
                    restoreTask(id);
                    break;

                case "edit-project": {
                    const project = getProject(id);
                    if (project) openProjectModal(project);
                    break;
                }

                case "delete-project":
                    deleteProject(id);
                    break;

                case "open-search-result":
                    openSearchResult(type, id);
                    break;
            }
        });

        /* Task checkbox */
        document.addEventListener("change", event => {
            const target = event.target instanceof Element ? event.target : null;
            const checkbox = target?.closest('[data-action="toggle-task"]');

            if (checkbox) {
                toggleTask(checkbox.dataset.id, checkbox.checked);
            }
        });

        /* Add task buttons */
        $("#dashboard-add-task")?.addEventListener("click", () => openTaskModal());
        $("#my-tasks-add-task")?.addEventListener("click", () => openTaskModal());
        $("#calendar-add-task")?.addEventListener("click", () => openTaskModal(state.selectedDate));

        $("#dashboard-calendar-add-task")?.addEventListener("click", () =>
            openTaskModal(state.selectedDate)
        );

        /* Task modal */
        $("#task-form")?.addEventListener("submit", saveTask);
        $("#close-task-modal")?.addEventListener("click", closeTaskModal);
        $("#cancel-task-btn")?.addEventListener("click", closeTaskModal);

        $("#task-modal")?.addEventListener("click", event => {
            if (event.target === $("#task-modal")) closeTaskModal();
        });

        /* Project modal */
        $("#add-project-btn")?.addEventListener("click", () => openProjectModal());
        $("#project-form")?.addEventListener("submit", saveProject);
        $("#close-project-modal")?.addEventListener("click", closeProjectModal);
        $("#cancel-project-btn")?.addEventListener("click", closeProjectModal);

        $("#project-modal")?.addEventListener("click", event => {
            if (event.target === $("#project-modal")) closeProjectModal();
        });

        /* Escape key */
        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                closeAllModals();
                toggleNotificationPanel(false);

                const results = $("#search-results");
                if (results) results.hidden = true;
            }
        });

        /* Dashboard task filters */
        $$("[data-task-filter]").forEach(button => {
            button.addEventListener("click", () => {
                const filter = button.dataset.taskFilter;
                if (!["all", "pending", "in-progress", "completed"].includes(filter)) return;

                state.taskFilter = filter;
                renderDashboard();
            });
        });

        /* My Tasks filters */
        $("#task-filter")?.addEventListener("change", event => {
            state.categoryFilter = event.target.value;
            renderTasks();
        });

        $("#task-sort")?.addEventListener("change", event => {
            state.sortOrder = event.target.value;
            renderTasks();
        });

        /* Calendar controls */
        $("#dashboard-calendar-previous")?.addEventListener("click", () => changeCalendarMonth(-1));
        $("#dashboard-calendar-next")?.addEventListener("click", () => changeCalendarMonth(1));
        $("#dashboard-calendar-today")?.addEventListener("click", goToToday);

        $("#calendar-previous")?.addEventListener("click", () => changeCalendarMonth(-1));
        $("#calendar-next")?.addEventListener("click", () => changeCalendarMonth(1));
        $("#calendar-today")?.addEventListener("click", goToToday);

        document.addEventListener("click", event => {
            const target = event.target instanceof Element ? event.target : null;
            const dateButton = target?.closest("[data-calendar-date]");

            if (dateButton) {
                selectCalendarDate(dateButton.dataset.calendarDate);
            }
        });

        /* Productivity insights */
        $("#generate-insights-btn")?.addEventListener("click", () => {
            renderInsights();
            showToast("Productivity insights updated.");
        });

        /* Settings */
        setupSettingsTabs();

        $("#save-profile-btn")?.addEventListener("click", saveProfile);

        [
            "#language-setting",
            "#date-format",
            "#week-start",
            "#daily-goal",
            "#reminder-enabled",
            "#theme-setting"
        ].forEach(selector => {
            $(selector)?.addEventListener("change", event =>
                handleSettingChange(event.target)
            );
        });

        $("#sync-status-btn")?.addEventListener("click", checkStorageStatus);

        /* Feedback */
        $("#submit-feedback-btn")?.addEventListener("click", submitFeedback);

        /* Notifications */
        $("#notification-btn")?.addEventListener("click", () =>
            toggleNotificationPanel()
        );

        $("#clear-notifications")?.addEventListener("click", clearNotifications);

        document.addEventListener("click", event => {
            const wrapper = $(".notification-wrapper");
            if (wrapper && !wrapper.contains(event.target)) {
                toggleNotificationPanel(false);
            }
        });

        /* Search */
        createSearchResultsPanel();

        $("#global-search")?.addEventListener("input", event => {
            const query = event.target.value.trim();

            state.searchQuery = query.toLowerCase();
            setVisible($("#clear-search"), Boolean(query));

            renderSearchResults(query);
            renderTasks();
            renderProjects();
        });

        $("#clear-search")?.addEventListener("click", () => {
            $("#global-search").value = "";
            state.searchQuery = "";
            setVisible($("#clear-search"), false);

            const panel = $("#search-results");
            if (panel) panel.hidden = true;

            renderTasks();
            renderProjects();
        });

        /* Topbar profile */
        $("#topbar-profile")?.addEventListener("click", () => openSettings("account"));

        /* Mobile sidebar */
        $("#mobile-menu-btn")?.addEventListener("click", () => {
            $("#sidebar")?.classList.toggle("open");
        });

        document.addEventListener("click", event => {
            const sidebar = $("#sidebar");
            const menuButton = $("#mobile-menu-btn");

            if (
                window.innerWidth <= 680 &&
                sidebar &&
                menuButton &&
                sidebar.classList.contains("open") &&
                !sidebar.contains(event.target) &&
                !menuButton.contains(event.target)
            ) {
                sidebar.classList.remove("open");
            }
        });

        /* System theme changes */
        if (window.matchMedia) {
            const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

            const handleThemeChange = () => {
                if (state.settings.theme === "system") applyTheme();
            };

            if (mediaQuery.addEventListener) {
                mediaQuery.addEventListener("change", handleThemeChange);
            } else {
                mediaQuery.addListener?.(handleThemeChange);
            }
        }
    }

    /* ---------- INITIAL RENDER ---------- */

    function renderAll() {
        renderDashboard();
        renderTasks();
        renderProjects();
        renderCalendars();
        renderNotifications();
        loadSettingsIntoForm();
    }

    function initialize() {
        setText("#footer-year", new Date().getFullYear());

        loadSettingsIntoForm();
        updateProjectOptions();

        setupEvents();
        renderAll();

        updateStorageStatus();

        console.info("TaskFlow initialized successfully.");
    }

    /* ---------- START APPLICATION ---------- */

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize);
    } else {
        initialize();
    }
})();
