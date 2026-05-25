/**
 * TaskMaster - Kanban Application Logic
 * Build for Azure Static Web Apps
 */

class TaskMaster {
    constructor() {
        this.tasks = JSON.parse(localStorage.getItem('tm_tasks')) || [];
        this.user = null;
        this.draggedTaskId = null;
        this.filters = {
            search: '',
            priority: 'all'
        };

        // DOM elements
        this.initDOMElements();
        // Event Listeners
        this.initEventListeners();
        // Initial load
        this.initApp();
    }

    initDOMElements() {
        this.todoList = document.getElementById('todo-list');
        this.progressList = document.getElementById('inprogress-list');
        this.doneList = document.getElementById('done-list');
        
        this.taskModal = document.getElementById('task-modal');
        this.viewModal = document.getElementById('view-modal');
        this.taskForm = document.getElementById('task-form');
        
        this.stats = {
            total: document.getElementById('stat-total'),
            completed: document.getElementById('stat-completed'),
            percent: document.getElementById('stat-percent'),
            overdue: document.getElementById('stat-overdue'),
            progressInner: document.getElementById('stat-progress-inner')
        };
    }

    initEventListeners() {
        // Theme Toggle
        document.getElementById('theme-toggle').addEventListener('click', () => this.toggleTheme());

        // Modals
        document.getElementById('add-task-btn').addEventListener('click', () => this.showTaskModal());
        document.querySelectorAll('.close-modal, .cancel-btn').forEach(btn => {
            btn.addEventListener('click', () => this.closeModals());
        });

        // Form Submit
        this.taskForm.addEventListener('submit', (e) => this.handleTaskSubmit(e));

        // Delete & Edit from View Modal
        document.getElementById('delete-task-btn').addEventListener('click', () => this.deleteTask(this.currentViewingTaskId));
        document.getElementById('edit-task-btn').addEventListener('click', () => this.editTask(this.currentViewingTaskId));

        // Drag & Drop for Columns
        document.querySelectorAll('.column').forEach(column => {
            column.addEventListener('dragover', (e) => this.handleDragOver(e));
            column.addEventListener('drop', (e) => this.handleDrop(e));
        });

        // Search & Filters
        document.getElementById('task-search').addEventListener('input', (e) => {
            this.filters.search = e.target.value.toLowerCase();
            this.render();
        });
        document.getElementById('filter-priority').addEventListener('change', (e) => {
            this.filters.priority = e.target.value;
            this.render();
        });

        // Import/Export
        document.getElementById('export-json').addEventListener('click', () => this.exportData());
        document.getElementById('import-json-trigger').addEventListener('click', () => {
            document.getElementById('import-json-input').click();
        });
        document.getElementById('import-json-input').addEventListener('change', (e) => this.importData(e));

        // Auth
        document.getElementById('login-btn').addEventListener('click', () => this.login());
    }

    async initApp() {
        this.checkAuth();
        this.loadSampleDataIfEmpty();
        this.render();
        this.checkNotifications();
    }

    // --- Authentication ---
    async checkAuth() {
        try {
            // Azure Static Web Apps provides user info at this endpoint
            const response = await fetch('/.auth/me');
            const payload = await response.json();
            const { clientPrincipal } = payload;

            if (clientPrincipal) {
                this.user = clientPrincipal;
                document.getElementById('auth-section').innerHTML = `
                    <div class="user-profile">
                        <span class="user-name">${this.user.userDetails}</span>
                        <button id="logout-btn" class="secondary-btn">Logout</button>
                    </div>
                `;
                document.getElementById('logout-btn').addEventListener('click', () => this.logout());
                document.getElementById('welcome-msg').innerText = `Welcome, ${this.user.userDetails.split('@')[0]}!`;
            }
        } catch (err) {
            console.warn('Auth check failed or not in Azure environment. Local mode active.');
        }
    }

    login() {
        // Redirect to Azure AD B2C login
        window.location.href = '/.auth/login/aad';
    }

    logout() {
        window.location.href = '/.auth/logout';
    }

    // --- Theme ---
    toggleTheme() {
        const body = document.body;
        const icon = document.querySelector('#theme-toggle i');
        if (body.classList.contains('light-mode')) {
            body.classList.replace('light-mode', 'dark-mode');
            icon.classList.replace('fa-moon', 'fa-sun');
        } else {
            body.classList.replace('dark-mode', 'light-mode');
            icon.classList.replace('fa-sun', 'fa-moon');
        }
    }

    // --- Task Logic ---
    render() {
        const filteredTasks = this.tasks.filter(task => {
            const matchesSearch = task.title.toLowerCase().includes(this.filters.search) || 
                                 task.description.toLowerCase().includes(this.filters.search);
            const matchesPriority = this.filters.priority === 'all' || task.priority === this.filters.priority;
            return matchesSearch && matchesPriority;
        });

        // Priority sorting (High > Medium > Low)
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        filteredTasks.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

        // Clear lists
        this.todoList.innerHTML = '';
        this.progressList.innerHTML = '';
        this.doneList.innerHTML = '';

        let counts = { todo: 0, inprogress: 0, done: 0 };

        filteredTasks.forEach(task => {
            const card = this.createTaskCard(task);
            if (task.status === 'todo') {
                this.todoList.appendChild(card);
                counts.todo++;
            } else if (task.status === 'inprogress') {
                this.progressList.appendChild(card);
                counts.inprogress++;
            } else if (task.status === 'done') {
                this.doneList.appendChild(card);
                counts.done++;
            }
        });

        // Update counts in headers
        document.querySelector('#todo-column .task-count').innerText = counts.todo;
        document.querySelector('#inprogress-column .task-count').innerText = counts.inprogress;
        document.querySelector('#done-column .task-count').innerText = counts.done;

        this.updateDashboard(counts);
        this.saveState();
    }

    createTaskCard(task) {
        const card = document.createElement('div');
        card.className = `task-card priority-${task.priority}`;
        card.draggable = true;
        card.dataset.id = task.id;

        const dateStatus = this.getDateStatus(task.dueDate);
        const dateHtml = task.dueDate ? `
            <div class="task-date ${dateStatus}" title="${this.getDaysRemainingTooltip(task.dueDate)}">
                <i class="far fa-calendar"></i> ${task.dueDate}
            </div>
        ` : '';

        card.innerHTML = `
            <span class="task-card-title">${task.title}</span>
            <p class="task-card-desc">${task.description || 'No description'}</p>
            <div class="task-card-footer">
                ${dateHtml}
                <span class="priority-badge badge-${task.priority}">
                    ${task.priority === 'high' ? '🔴' : task.priority === 'medium' ? '🟠' : '🟢'} ${task.priority}
                </span>
            </div>
        `;

        card.addEventListener('dragstart', (e) => {
            this.draggedTaskId = task.id;
            card.classList.add('dragging');
            e.dataTransfer.setData('text/plain', task.id);
        });

        card.addEventListener('dragend', () => {
            card.classList.remove('dragging');
        });

        card.addEventListener('click', () => this.showViewModal(task.id));

        return card;
    }

    getDateStatus(dateStr) {
        if (!dateStr) return '';
        const today = new Date();
        today.setHours(0,0,0,0);
        const due = new Date(dateStr);
        due.setHours(0,0,0,0);

        if (due < today) return 'overdue';
        if (due.getTime() === today.getTime()) return 'due-today';
        return '';
    }

    getDaysRemainingTooltip(dateStr) {
        const today = new Date();
        const due = new Date(dateStr);
        const diffDays = Math.ceil((due - today) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) return `Overdue by ${Math.abs(diffDays)} days`;
        if (diffDays === 0) return 'Due today';
        return `Due in ${diffDays} days`;
    }

    // --- Drag & Drop ---
    handleDragOver(e) {
        e.preventDefault();
        const column = e.currentTarget;
        column.classList.add('drag-over');
    }

    handleDrop(e) {
        e.preventDefault();
        const column = e.currentTarget;
        column.classList.remove('drag-over');
        
        const taskId = e.dataTransfer.getData('text/plain');
        const newStatus = column.dataset.status;

        const task = this.tasks.find(t => t.id === taskId);
        if (task && task.status !== newStatus) {
            const oldStatus = task.status;
            task.status = newStatus;
            this.showToast(`Moved to ${newStatus.replace('inprogress', 'In Progress')}`, 'info');
            this.render();
        }
    }

    // --- CRUD ---
    showTaskModal(taskId = null) {
        this.taskForm.reset();
        document.getElementById('task-id').value = '';
        document.getElementById('modal-title').innerText = 'Add New Task';
        
        if (taskId) {
            const task = this.tasks.find(t => t.id === taskId);
            if (task) {
                document.getElementById('task-id').value = task.id;
                document.getElementById('title').value = task.title;
                document.getElementById('description').value = task.description;
                document.getElementById('due-date').value = task.dueDate;
                document.getElementById('priority').value = task.priority;
                document.getElementById('modal-title').innerText = 'Edit Task';
            }
        }
        
        this.taskModal.style.display = 'block';
    }

    showViewModal(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        this.currentViewingTaskId = taskId;
        document.getElementById('view-task-title').innerText = task.title;
        document.getElementById('view-status').innerText = task.status.replace('inprogress', 'In Progress');
        document.getElementById('view-status').className = `status-badge ${task.status}`;
        document.getElementById('view-priority').innerText = task.priority;
        document.getElementById('view-priority').className = `priority-badge badge-${task.priority}`;
        document.getElementById('view-due-date').innerText = task.dueDate || 'No date set';
        document.getElementById('view-description').innerText = task.description || 'No description provided.';
        
        this.viewModal.style.display = 'block';
    }

    closeModals() {
        this.taskModal.style.display = 'none';
        this.viewModal.style.display = 'none';
    }

    handleTaskSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('task-id').value;
        const taskData = {
            title: document.getElementById('title').value,
            description: document.getElementById('description').value,
            dueDate: document.getElementById('due-date').value,
            priority: document.getElementById('priority').value
        };

        if (id) {
            // Update
            const index = this.tasks.findIndex(t => t.id === id);
            this.tasks[index] = { ...this.tasks[index], ...taskData };
            this.showToast('Task updated successfully', 'success');
        } else {
            // Create
            const newTask = {
                id: Date.now().toString(),
                status: 'todo',
                ...taskData
            };
            this.tasks.push(newTask);
            this.showToast('Task added successfully', 'success');
        }

        this.closeModals();
        this.render();
    }

    deleteTask(id) {
        if (confirm('Are you sure you want to delete this task?')) {
            this.tasks = this.tasks.filter(t => t.id !== id);
            this.showToast('Task deleted', 'error');
            this.closeModals();
            this.render();
        }
    }

    editTask(id) {
        this.closeModals();
        this.showTaskModal(id);
    }

    // --- Dashboard & Stats ---
    updateDashboard(counts) {
        const total = this.tasks.length;
        const completed = counts.done || 0;
        const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
        
        const overdue = this.tasks.filter(t => t.status !== 'done' && this.getDateStatus(t.dueDate) === 'overdue').length;

        // Animate values
        this.animateValue(this.stats.total, total);
        this.animateValue(this.stats.completed, completed);
        this.stats.percent.innerText = `${percentage}%`;
        this.animateValue(this.stats.overdue, overdue);
        
        this.stats.progressInner.style.width = `${percentage}%`;

        // Bar Chart
        this.updateBarChart(counts, total);
    }

    animateValue(el, val) {
        if (!el) return;
        const start = parseInt(el.innerText) || 0;
        const duration = 500;
        let startTime = null;

        const animate = (timestamp) => {
            if (!startTime) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / duration, 1);
            el.innerText = Math.floor(progress * (val - start) + start);
            if (progress < 1) requestAnimationFrame(animate);
        };
        requestAnimationFrame(animate);
    }

    updateBarChart(counts, total) {
        const bars = {
            todo: document.querySelector('.todo-bar'),
            inprogress: document.querySelector('.progress-bar-css'),
            done: document.querySelector('.done-bar')
        };

        Object.keys(bars).forEach(key => {
            const count = counts[key] || 0;
            const height = total === 0 ? 0 : (count / total) * 100;
            bars[key].style.height = `${Math.max(height, 5)}%`; // Min height for visibility
            bars[key].querySelector('span').innerText = count;
        });
    }

    // --- Notifications ---
    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = type === 'success' ? 'fa-check-circle' : 
                     type === 'error' ? 'fa-exclamation-circle' : 
                     type === 'warning' ? 'fa-exclamation-triangle' : 'fa-info-circle';
        
        toast.innerHTML = `
            <i class="fas ${icon}"></i>
            <span>${message}</span>
        `;
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    checkNotifications() {
        // Find tasks due today or overdue
        const pending = this.tasks.filter(t => t.status !== 'done');
        const dueToday = pending.filter(t => this.getDateStatus(t.dueDate) === 'due-today');
        const overdue = pending.filter(t => this.getDateStatus(t.dueDate) === 'overdue');

        if (dueToday.length > 0) {
            this.showToast(`You have ${dueToday.length} task(s) due today!`, 'warning');
        }
        if (overdue.length > 0) {
            this.showToast(`${overdue.length} task(s) are overdue!`, 'error');
        }
    }

    // --- Data Management ---
    saveState() {
        localStorage.setItem('tm_tasks', JSON.stringify(this.tasks));
    }

    exportData() {
        const dataStr = JSON.stringify(this.tasks, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        
        const exportFileDefaultName = 'taskmaster_backup.json';
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
    }

    importData(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const importedTasks = JSON.parse(event.target.result);
                if (Array.isArray(importedTasks)) {
                    this.tasks = importedTasks;
                    this.render();
                    this.showToast('Data imported successfully', 'success');
                } else {
                    throw new Error('Invalid format');
                }
            } catch (err) {
                this.showToast('Failed to import: Invalid JSON file', 'error');
            }
        };
        reader.readAsText(file);
    }

    loadSampleDataIfEmpty() {
        if (this.tasks.length === 0) {
            const today = new Date();
            const formatDate = (date) => date.toISOString().split('T')[0];
            
            const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
            const in2Days = new Date(today); in2Days.setDate(today.getDate() + 2);
            const nextWeek = new Date(today); nextWeek.setDate(today.getDate() + 7);
            const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);

            this.tasks = [
                {
                    id: '1',
                    title: 'Review Azure deployment',
                    description: 'Finalize the static web app configuration and check routes.',
                    dueDate: formatDate(in2Days),
                    priority: 'high',
                    status: 'inprogress'
                },
                {
                    id: '2',
                    title: 'Write documentation',
                    description: 'Complete the README and Azure AD B2C setup guide.',
                    dueDate: formatDate(tomorrow),
                    priority: 'medium',
                    status: 'todo'
                },
                {
                    id: '3',
                    title: 'Test drag and drop',
                    description: 'Verify smooth transitions and state persistence across reloads.',
                    dueDate: formatDate(nextWeek),
                    priority: 'low',
                    status: 'done'
                },
                {
                    id: '4',
                    title: 'Fix authentication bug',
                    description: 'Resolve the redirect issue when user cancels login.',
                    dueDate: formatDate(yesterday),
                    priority: 'high',
                    status: 'todo'
                }
            ];
            this.saveState();
        }
    }
}

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    window.App = new TaskMaster();
});
