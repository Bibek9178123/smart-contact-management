/* ==========================================================================
   SMART CONTACT MANAGEMENT - SPA CORE INTERACTIVE ENGINE (app.js)
   ========================================================================== */

const API_BASE = '/api';

// Core State Container
const state = {
    token: localStorage.getItem('token') || null,
    user: null,
    contacts: [],
    trashContacts: [],
    pagination: {
        page: 0,
        size: 6,
        totalPages: 0,
        totalElements: 0,
        sortBy: 'name',
        direction: 'asc'
    },
    trashPagination: {
        page: 0,
        size: 6,
        totalPages: 0,
        totalElements: 0
    },
    query: '',
    filter: 'all', // 'all' or 'favorite'
    categoryFilter: 'ALL', // 'ALL', 'WORK', 'PERSONAL', 'FAMILY', 'OTHER'
    currentSection: 'dashboard',
    activeContactId: null // tracks contact currently open in detail modal
};

// Global chart instances
let categoryChartInstance = null;
let professionChartInstance = null;

// ==========================================================================
// TOAST NOTIFICATIONS SYSTEM
// ==========================================================================
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast glass-panel toast-${type}`;
    
    const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation';
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
    
    container.appendChild(toast);
    
    // Animate removal
    setTimeout(() => {
        toast.style.animation = 'slideUp 0.3s reverse forwards';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 4000);
}

// ==========================================================================
// CENTRALIZED REST API CLIENT
// ==========================================================================
async function apiCall(endpoint, method = 'GET', body = null, authenticated = true) {
    const headers = {
        'Content-Type': 'application/json'
    };
    
    if (authenticated) {
        if (!state.token) {
            handleLogout();
            throw new Error('User not authenticated.');
        }
        headers['Authorization'] = `Bearer ${state.token}`;
    }
    
    const config = {
        method,
        headers
    };
    
    if (body) {
        config.body = JSON.stringify(body);
    }
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, config);
        
        // Handle unauthorized status (Token expired/Invalid)
        if (response.status === 401 && authenticated) {
            handleLogout();
            showToast('Session expired. Please login again.', 'error');
            throw new Error('Session unauthorized.');
        }
        
        // Handle deletion return or empty body
        if (response.status === 204) {
            return null;
        }
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || 'API request failed.');
        }
        
        return data;
    } catch (error) {
        console.error(`API Error [${method} ${endpoint}]:`, error);
        throw error;
    }
}

// ==========================================================================
// APPLICATION INITIALIZATION & SECURITY ROUTING
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    // Check dark mode preference
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    if (state.token) {
        try {
            await fetchUserProfile();
            switchView('app');
            switchSection('dashboard');
        } catch (error) {
            handleLogout();
        }
    } else {
        switchView('landing');
    }
}

function switchView(viewName) {
    // Hide all root views
    document.querySelectorAll('.view-container').forEach(view => {
        view.classList.remove('active');
    });
    
    // Show target view
    const target = document.getElementById(`${viewName}-view`);
    if (target) {
        target.classList.add('active');
    }
}

function switchSection(sectionId) {
    state.currentSection = sectionId;
    
    // Update sidebar menus
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    
    const activeMenuItem = document.querySelector(`.menu-item[onclick*="${sectionId}"]`);
    if (activeMenuItem) {
        activeMenuItem.classList.add('active');
    }
    
    // Toggle active screen panel
    document.querySelectorAll('.app-section').forEach(section => {
        section.classList.remove('active');
    });
    
    const activeSection = document.getElementById(`${sectionId}-section`);
    if (activeSection) {
        activeSection.classList.add('active');
    }
    
    // Header Title mappings
    const titles = {
        'dashboard': { title: 'Workspace Dashboard', desc: 'Welcome to your smart connection console.' },
        'add-contact': { title: 'Create Connection', desc: 'Add contact profiles to your optimized database.' },
        'edit-contact': { title: 'Modify Connection', desc: 'Update details of your saved contacts.' },
        'all-contacts': { title: 'Rolodex Directory', desc: 'Filter, search, toggle, and manage contacts.' },
        'trash-bin': { title: 'Trash Bin Archive', desc: 'Manage or restore soft deleted contacts.' },
        'profile': { title: 'Account Settings', desc: 'Review your registered digital card metadata.' }
    };
    
    const info = titles[sectionId] || titles['dashboard'];
    document.getElementById('active-title').innerText = info.title;
    document.getElementById('active-desc').innerText = info.desc;
    
    // Dynamic trigger loaders
    if (sectionId === 'dashboard') {
        loadDashboardMetrics();
    } else if (sectionId === 'all-contacts') {
        state.pagination.page = 0;
        state.query = '';
        state.categoryFilter = 'ALL';
        updateCategoryTabsUI();
        document.getElementById('search-input').value = '';
        document.getElementById('filter-favorite').value = 'all';
        state.filter = 'all';
        fetchContacts();
    } else if (sectionId === 'trash-bin') {
        state.trashPagination.page = 0;
        fetchTrashContacts();
    } else if (sectionId === 'add-contact') {
        document.getElementById('add-contact-form').reset();
        document.getElementById('add-avatar-preview').src = 'https://cdn.pixabay.com/photo/2020/07/01/12/58/icon-5359553_1280.png';
    }

    // Auto-close sidebar on mobile devices
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        sidebar.classList.remove('active');
    }
}

function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        sidebar.classList.toggle('active');
    }
}

// ==========================================================================
// USER ONBOARDING (SIGNUP & SIGN IN)
// ==========================================================================
function showAuthView(isSignup = false) {
    switchView('auth');
    toggleAuthForms(isSignup);
}

function toggleAuthForms(showRegister) {
    const loginCard = document.getElementById('login-card');
    const registerCard = document.getElementById('register-card');
    
    if (showRegister) {
        loginCard.style.display = 'none';
        registerCard.style.display = 'block';
    } else {
        loginCard.style.display = 'block';
        registerCard.style.display = 'none';
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    try {
        const data = await apiCall('/auth/login', 'POST', { email, password }, false);
        state.token = data.token;
        state.user = data.user;
        
        localStorage.setItem('token', data.token);
        
        updateSidebarUserProfile();
        showToast('Login successful! Welcome back.');
        switchView('app');
        switchSection('dashboard');
    } catch (error) {
        showToast(error.message || 'Invalid email or password!', 'error');
    }
}

async function handleRegister(event) {
    event.preventDefault();
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const bio = document.getElementById('register-bio').value;
    
    try {
        const data = await apiCall('/auth/register', 'POST', { name, email, password, bio }, false);
        showToast(data.message || 'Registration successful! You can login now.');
        toggleAuthForms(false);
    } catch (error) {
        showToast(error.message || 'Registration failed. Try again.', 'error');
    }
}

function handleLogout() {
    state.token = null;
    state.user = null;
    localStorage.removeItem('token');
    showToast('Logged out successfully.');
    
    // Destroy charts
    if (categoryChartInstance) {
        categoryChartInstance.destroy();
        categoryChartInstance = null;
    }
    if (professionChartInstance) {
        professionChartInstance.destroy();
        professionChartInstance = null;
    }
    
    switchView('landing');
}

async function fetchUserProfile() {
    try {
        const data = await apiCall('/user/profile', 'GET', null, true);
        state.user = data;
        updateSidebarUserProfile();
        updateProfileTab();
    } catch (error) {
        throw error;
    }
}

function updateSidebarUserProfile() {
    if (state.user) {
        document.getElementById('user-name').innerText = state.user.name;
        document.getElementById('user-email').innerText = state.user.email;
        document.getElementById('user-avatar').src = state.user.profilePic;
    }
}

function updateProfileTab() {
    if (state.user) {
        document.getElementById('profile-avatar-display').src = state.user.profilePic;
        document.getElementById('profile-name-display').innerText = state.user.name;
        document.getElementById('profile-bio-display').innerText = state.user.bio || 'No bio written yet. Fill details to showcase your tagline!';
        document.getElementById('profile-full-name').innerText = state.user.name;
        document.getElementById('profile-email-addr').innerText = state.user.email;
    }
}

// ==========================================================================
// CONTACT MANAGEMENT ACTIONS (ADD, EDIT, DELETE, TOGGLE FAVORITE)
// ==========================================================================
function updateAvatarPreview(prefix) {
    const urlInput = document.getElementById(`${prefix}-avatar`).value;
    const preview = document.getElementById(`${prefix}-avatar-preview`);
    
    if (urlInput && urlInput.trim() !== '') {
        preview.src = urlInput;
    } else {
        preview.src = prefix === 'add' 
            ? 'https://cdn.pixabay.com/photo/2020/07/01/12/58/icon-5359553_1280.png'
            : 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png';
    }
}

async function handleAddContact(event) {
    event.preventDefault();
    
    const contactPayload = {
        name: document.getElementById('add-name').value,
        nickname: document.getElementById('add-nickname').value,
        email: document.getElementById('add-email').value,
        phone: document.getElementById('add-phone').value,
        work: document.getElementById('add-work').value,
        category: document.getElementById('add-category').value,
        address: document.getElementById('add-address').value,
        description: document.getElementById('add-description').value,
        avatar: document.getElementById('add-avatar').value,
        favorite: document.getElementById('add-favorite').checked
    };
    
    try {
        await apiCall('/contacts', 'POST', contactPayload, true);
        showToast('Contact added successfully!');
        switchSection('all-contacts');
    } catch (error) {
        showToast(error.message || 'Error occurred while saving contact.', 'error');
    }
}

async function handleEditContactClick(id) {
    try {
        const contact = await apiCall(`/contacts/${id}`, 'GET', null, true);
        
        document.getElementById('edit-id').value = contact.id;
        document.getElementById('edit-name').value = contact.name;
        document.getElementById('edit-nickname').value = contact.nickname || '';
        document.getElementById('edit-email').value = contact.email || '';
        document.getElementById('edit-phone').value = contact.phone;
        document.getElementById('edit-work').value = contact.work || '';
        document.getElementById('edit-category').value = contact.category || 'OTHER';
        document.getElementById('edit-address').value = contact.address || '';
        document.getElementById('edit-description').value = contact.description || '';
        document.getElementById('edit-avatar').value = contact.avatar || '';
        document.getElementById('edit-favorite').checked = contact.favorite;
        
        updateAvatarPreview('edit');
        switchSection('edit-contact');
    } catch (error) {
        showToast('Unable to fetch contact details for editing.', 'error');
    }
}

async function handleEditContactSubmit(event) {
    event.preventDefault();
    const id = document.getElementById('edit-id').value;
    
    const contactPayload = {
        name: document.getElementById('edit-name').value,
        nickname: document.getElementById('edit-nickname').value,
        email: document.getElementById('edit-email').value,
        phone: document.getElementById('edit-phone').value,
        work: document.getElementById('edit-work').value,
        category: document.getElementById('edit-category').value,
        address: document.getElementById('edit-address').value,
        description: document.getElementById('edit-description').value,
        avatar: document.getElementById('edit-avatar').value,
        favorite: document.getElementById('edit-favorite').checked
    };
    
    try {
        await apiCall(`/contacts/${id}`, 'PUT', contactPayload, true);
        showToast('Contact details updated successfully!');
        switchSection('all-contacts');
    } catch (error) {
        showToast(error.message || 'Failed to update contact.', 'error');
    }
}

async function handleDeleteContact(id) {
    if (confirm('Move this contact to the Trash Bin? You can restore it later.')) {
        try {
            await apiCall(`/contacts/${id}`, 'DELETE', null, true);
            showToast('Contact moved to Trash Bin.');
            
            // Reload lists
            if (state.currentSection === 'all-contacts') {
                fetchContacts();
            } else if (state.currentSection === 'dashboard') {
                loadDashboardMetrics();
            }
        } catch (error) {
            showToast('Failed to delete contact.', 'error');
        }
    }
}

async function toggleFavoriteStatus(id, event) {
    if (event) event.stopPropagation();
    
    try {
        const contact = await apiCall(`/contacts/${id}/favorite`, 'PATCH', null, true);
        const term = contact.favorite ? 'starred' : 'unstarred';
        showToast(`Contact successfully ${term}!`);
        
        if (state.currentSection === 'all-contacts') {
            fetchContacts();
        } else if (state.currentSection === 'dashboard') {
            loadDashboardMetrics();
        }
    } catch (error) {
        showToast('Error modifying favorite status.', 'error');
    }
}

// ==========================================================================
// DIRECTORY RENDERING, SEARCH DEBOUNCER & PAGINATION
// ==========================================================================
async function fetchContacts() {
    const page = state.pagination.page;
    const size = state.pagination.size;
    const sortBy = state.pagination.sortBy;
    const direction = state.pagination.direction;
    const category = state.categoryFilter === 'ALL' ? '' : state.categoryFilter;
    
    let endpoint = `/contacts?page=${page}&size=${size}&sortBy=${sortBy}&direction=${direction}`;
    if (category) {
        endpoint += `&category=${category}`;
    }
    
    // Check search queries
    if (state.query && state.query.trim() !== '') {
        endpoint = `/contacts/search?query=${encodeURIComponent(state.query)}&page=${page}&size=${size}&sortBy=${sortBy}&direction=${direction}`;
        if (category) {
            endpoint += `&category=${category}`;
        }
    }
    
    try {
        const data = await apiCall(endpoint, 'GET', null, true);
        
        let filteredContent = data.content;
        
        // Handle client-side filters (Favorites)
        if (state.filter === 'favorite') {
            filteredContent = filteredContent.filter(c => c.favorite);
        }
        
        state.contacts = filteredContent;
        state.pagination.totalPages = data.totalPages;
        state.pagination.totalElements = data.totalElements;
        
        renderContactsGrid();
        updatePaginationControls();
    } catch (error) {
        showToast('Failed to load connection rolodex.', 'error');
    }
}

function renderContactsGrid() {
    const grid = document.getElementById('contacts-grid');
    grid.innerHTML = '';
    
    if (state.contacts.length === 0) {
        grid.innerHTML = `
            <div class="glass-panel" style="grid-column: 1/-1; padding: 4rem; text-align: center; color: var(--text-secondary);">
                <i class="fa-solid fa-face-meh" style="font-size: 3rem; margin-bottom: 1.5rem; display: block; color: var(--accent-primary);"></i>
                <h2>No Contacts Found</h2>
                <p style="margin-top: 0.5rem;">Create a connection or expand your search keyword to view records!</p>
            </div>
        `;
        return;
    }
    
    state.contacts.forEach(contact => {
        const card = document.createElement('div');
        card.className = 'contact-card glass-panel';
        
        const favClass = contact.favorite ? 'active' : '';
        const favIcon = contact.favorite ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
        
        const badgeClass = `badge-${contact.category ? contact.category.toLowerCase() : 'other'}`;
        const badgeLabel = contact.category || 'OTHER';
        
        card.innerHTML = `
            <i class="${favIcon} contact-fav-toggle ${favClass}" onclick="toggleFavoriteStatus(${contact.id}, event)"></i>
            <img src="${contact.avatar || 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png'}" alt="${contact.name}" class="card-avatar">
            <h3 class="card-name">${contact.name}</h3>
            ${contact.nickname ? `<div class="card-nickname">@${contact.nickname}</div>` : ''}
            <div class="card-work">${contact.work || 'No Work Profile'}</div>
            <div><span class="category-badge ${badgeClass}">${badgeLabel}</span></div>
            
            <div class="card-info-item" style="margin-top: 1rem;">
                <i class="fa-solid fa-phone"></i> <span>${contact.phone}</span>
            </div>
            ${contact.email ? `
            <div class="card-info-item">
                <i class="fa-solid fa-envelope"></i> <span>${contact.email}</span>
            </div>` : ''}
            
            <div class="card-actions">
                <button class="card-btn card-btn-view" onclick="openDetailModal(${contact.id})">Details</button>
                <button class="card-btn card-btn-edit" onclick="handleEditContactClick(${contact.id})" title="Edit Contact"><i class="fa-solid fa-pen-to-square"></i></button>
                <button class="card-btn card-btn-delete" onclick="handleDeleteContact(${contact.id})" title="Delete Contact"><i class="fa-solid fa-trash-can"></i></button>
            </div>
        `;
        
        grid.appendChild(card);
    });
}

function updatePaginationControls() {
    const prevBtn = document.getElementById('prev-page-btn');
    const nextBtn = document.getElementById('next-page-btn');
    const display = document.getElementById('page-display');
    
    const currentPage = state.pagination.page;
    const totalPages = Math.max(state.pagination.totalPages, 1);
    
    prevBtn.disabled = currentPage === 0;
    nextBtn.disabled = currentPage >= totalPages - 1;
    
    display.innerText = `Page ${currentPage + 1} of ${totalPages}`;
}

function changePage(direction) {
    const targetPage = state.pagination.page + direction;
    if (targetPage >= 0 && targetPage < state.pagination.totalPages) {
        state.pagination.page = targetPage;
        fetchContacts();
    }
}

// Debounce search handler
let searchTimeout = null;
function handleSearchInput(val) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        state.query = val;
        state.pagination.page = 0; // reset to first page
        fetchContacts();
    }, 400);
}

function handleFavoriteFilter(val) {
    state.filter = val;
    state.pagination.page = 0;
    fetchContacts();
}

function setCategoryFilter(cat) {
    state.categoryFilter = cat;
    state.pagination.page = 0;
    updateCategoryTabsUI();
    fetchContacts();
}

function updateCategoryTabsUI() {
    document.querySelectorAll('.category-tab').forEach(tab => {
        if (tab.getAttribute('data-category') === state.categoryFilter) {
            tab.classList.add('active');
        } else {
            tab.classList.remove('active');
        }
    });
}

// ==========================================================================
// TRASH BIN CRUD & RENDERING
// ==========================================================================
async function fetchTrashContacts() {
    const page = state.trashPagination.page;
    const size = state.trashPagination.size;
    
    try {
        const data = await apiCall(`/contacts/trash?page=${page}&size=${size}`, 'GET', null, true);
        state.trashContacts = data.content;
        state.trashPagination.totalPages = data.totalPages;
        state.trashPagination.totalElements = data.totalElements;
        
        renderTrashGrid();
        updateTrashPaginationControls();
    } catch (error) {
        showToast('Failed to load Trash Bin archive.', 'error');
    }
}

function renderTrashGrid() {
    const grid = document.getElementById('trash-grid');
    grid.innerHTML = '';
    
    if (state.trashContacts.length === 0) {
        grid.innerHTML = `
            <div class="glass-panel" style="grid-column: 1/-1; padding: 4rem; text-align: center; color: var(--text-secondary);">
                <i class="fa-solid fa-trash-arrow-up" style="font-size: 3rem; margin-bottom: 1.5rem; display: block; color: var(--success);"></i>
                <h2>Trash Bin Empty</h2>
                <p style="margin-top: 0.5rem;">Soft deleted contacts will appear here for restoration or deletion.</p>
            </div>
        `;
        return;
    }
    
    state.trashContacts.forEach(contact => {
        const card = document.createElement('div');
        card.className = 'contact-card glass-panel';
        
        const badgeClass = `badge-${contact.category ? contact.category.toLowerCase() : 'other'}`;
        const badgeLabel = contact.category || 'OTHER';
        
        card.innerHTML = `
            <img src="${contact.avatar || 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png'}" alt="${contact.name}" class="card-avatar" style="filter: grayscale(80%);">
            <h3 class="card-name">${contact.name}</h3>
            ${contact.nickname ? `<div class="card-nickname">@${contact.nickname}</div>` : ''}
            <div class="card-work">${contact.work || 'No Work Profile'}</div>
            <div><span class="category-badge ${badgeClass}">${badgeLabel}</span></div>
            
            <div class="card-actions" style="margin-top: 1.5rem; gap: 0.8rem; width: 100%;">
                <button class="btn btn-secondary" onclick="restoreContact(${contact.id})" style="flex-grow: 1; padding: 0.6rem; border-radius: 10px; font-size: 0.85rem;">
                    <i class="fa-solid fa-rotate-left"></i> Restore
                </button>
                <button class="btn btn-primary" onclick="permanentlyDeleteContact(${contact.id})" style="flex-grow: 1; padding: 0.6rem; border-radius: 10px; font-size: 0.85rem; background: var(--danger); box-shadow: none;">
                    <i class="fa-solid fa-trash"></i> Purge
                </button>
            </div>
        `;
        
        grid.appendChild(card);
    });
}

function updateTrashPaginationControls() {
    const prevBtn = document.getElementById('trash-prev-page-btn');
    const nextBtn = document.getElementById('trash-next-page-btn');
    const display = document.getElementById('trash-page-display');
    
    const currentPage = state.trashPagination.page;
    const totalPages = Math.max(state.trashPagination.totalPages, 1);
    
    prevBtn.disabled = currentPage === 0;
    nextBtn.disabled = currentPage >= totalPages - 1;
    
    display.innerText = `Page ${currentPage + 1} of ${totalPages}`;
}

function changeTrashPage(direction) {
    const targetPage = state.trashPagination.page + direction;
    if (targetPage >= 0 && targetPage < state.trashPagination.totalPages) {
        state.trashPagination.page = targetPage;
        fetchTrashContacts();
    }
}

async function restoreContact(id) {
    try {
        await apiCall(`/contacts/${id}/restore`, 'PUT', null, true);
        showToast('Contact successfully restored to active directory!');
        fetchTrashContacts();
    } catch (error) {
        showToast('Error restoring contact.', 'error');
    }
}

async function permanentlyDeleteContact(id) {
    if (confirm('WARNING: This will permanently delete the contact from the cloud. This action is irreversible.')) {
        try {
            await apiCall(`/contacts/${id}/permanent`, 'DELETE', null, true);
            showToast('Contact permanently deleted from database.', 'error');
            fetchTrashContacts();
        } catch (error) {
            showToast('Error executing permanent deletion.', 'error');
        }
    }
}

// ==========================================================================
// CSV DOWNLOAD UTILITY
// ==========================================================================
async function exportContactsToCSV() {
    try {
        showToast('Formatting CSV export package...');
        const response = await fetch(`${API_BASE}/contacts/export/csv`, {
            headers: {
                'Authorization': `Bearer ${state.token}`
            }
        });
        
        if (!response.ok) {
            throw new Error('CSV stream failed.');
        }
        
        const blob = await response.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        
        const anchor = document.createElement('a');
        anchor.href = downloadUrl;
        anchor.download = `contacts_export_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        
        window.URL.revokeObjectURL(downloadUrl);
        showToast('CSV Export completed and downloaded!');
    } catch (error) {
        showToast('Failed to export CSV archive.', 'error');
    }
}

// ==========================================================================
// DETAILS DIALOGS & NOTES TIMELINE SYSTEM
// ==========================================================================
async function openDetailModal(id) {
    try {
        const contact = await apiCall(`/contacts/${id}`, 'GET', null, true);
        state.activeContactId = id;
        
        document.getElementById('modal-avatar').src = contact.avatar || 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png';
        document.getElementById('modal-name').innerText = contact.name;
        document.getElementById('modal-nickname').innerText = contact.nickname ? `@${contact.nickname}` : '';
        document.getElementById('modal-email').innerText = contact.email || 'N/A';
        document.getElementById('modal-phone').innerText = contact.phone;
        document.getElementById('modal-work').innerText = contact.work || 'N/A';
        document.getElementById('modal-address').innerText = contact.address || 'No location address added';
        document.getElementById('modal-description').innerText = contact.description || 'No custom description or notes recorded.';
        
        // Category Badge
        const badge = document.getElementById('modal-category');
        badge.innerText = contact.category || 'OTHER';
        badge.className = `category-badge badge-${contact.category ? contact.category.toLowerCase() : 'other'}`;
        
        // Reset note input
        document.getElementById('modal-new-note').value = '';
        
        // Fetch notes timeline
        await fetchNotesForContact(id);
        
        document.getElementById('detail-modal').classList.add('active');
    } catch (error) {
        showToast('Error opening detail modal', 'error');
    }
}

function closeDetailModal(event) {
    if (!event || event.target === document.getElementById('detail-modal') || event.target.classList.contains('modal-close-btn')) {
        document.getElementById('detail-modal').classList.remove('active');
        state.activeContactId = null;
    }
}

async function fetchNotesForContact(contactId) {
    const listContainer = document.getElementById('modal-notes-list');
    listContainer.innerHTML = '<div style="color: var(--text-secondary); text-align: center; padding: 1rem;">Loading notes...</div>';
    
    try {
        const notes = await apiCall(`/contacts/${contactId}/notes`, 'GET', null, true);
        listContainer.innerHTML = '';
        
        if (notes.length === 0) {
            listContainer.innerHTML = '<div style="color: var(--text-secondary); text-align: center; padding: 1.5rem; font-size: 0.9rem;">No interaction notes recorded yet.</div>';
            return;
        }
        
        notes.forEach(note => {
            const item = document.createElement('div');
            item.className = 'timeline-note-item';
            
            // Format Time
            const date = new Date(note.timestamp);
            const timeStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
            
            item.innerHTML = `
                <div class="note-header">
                    <span class="note-time"><i class="fa-regular fa-clock"></i> ${timeStr}</span>
                    <i class="fa-solid fa-trash-can note-delete-btn" onclick="deleteContactNote(${note.id})" title="Delete log entry"></i>
                </div>
                <div class="note-text">${escapeHTML(note.content)}</div>
            `;
            
            listContainer.appendChild(item);
        });
    } catch (error) {
        listContainer.innerHTML = '<div style="color: var(--danger); text-align: center; padding: 1rem;">Failed to fetch timeline logs.</div>';
    }
}

async function addContactNote() {
    const input = document.getElementById('modal-new-note');
    const content = input.value;
    
    if (!content || content.trim() === '') {
        showToast('Please type a note first.', 'error');
        return;
    }
    
    try {
        await apiCall(`/contacts/${state.activeContactId}/notes`, 'POST', { content }, true);
        input.value = '';
        showToast('Interaction note saved successfully!');
        await fetchNotesForContact(state.activeContactId);
    } catch (error) {
        showToast('Failed to save interaction note.', 'error');
    }
}

async function deleteContactNote(noteId) {
    if (confirm('Delete this timeline log entry?')) {
        try {
            await apiCall(`/contacts/notes/${noteId}`, 'DELETE', null, true);
            showToast('Timeline note deleted.');
            await fetchNotesForContact(state.activeContactId);
        } catch (error) {
            showToast('Failed to delete note entry.', 'error');
        }
    }
}

function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}

// ==========================================================================
// DASHBOARD STATS METRICS, FAVORITE PREVIEWS & CHART.JS DRAWING
// ==========================================================================
async function loadDashboardMetrics() {
    try {
        // Fetch aggregated dashboard analytics metrics
        const data = await apiCall('/user/analytics', 'GET', null, true);
        
        // Update stats boxes
        document.getElementById('stat-total').innerText = data.active;
        document.getElementById('stat-favorites').innerText = data.favorites;
        document.getElementById('stat-trash').innerText = data.trash;
        
        // Render Starred list
        const favPanel = document.getElementById('fav-contacts-list');
        favPanel.innerHTML = '';
        
        // Fetch paginated active contacts sorted by name to retrieve favorite previews
        const contactsResponse = await apiCall('/contacts?size=1000', 'GET', null, true);
        const starred = contactsResponse.content.filter(c => c.favorite).slice(0, 4);
        
        if (starred.length === 0) {
            favPanel.innerHTML = `
                <div class="fav-contact-item" style="border:none; background:transparent; padding:0; justify-content:center; color:var(--text-secondary); text-align:center;">
                    No starred contacts yet.<br>Mark favorites to see them here!
                </div>
            `;
        } else {
            starred.forEach(c => {
                const item = document.createElement('div');
                item.className = 'fav-contact-item';
                item.style.cursor = 'pointer';
                item.onclick = () => openDetailModal(c.id);
                
                item.innerHTML = `
                    <img src="${c.avatar || 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png'}" alt="${c.name}" class="fav-contact-avatar">
                    <div class="fav-contact-info" style="flex-grow:1;">
                        <div class="fav-contact-name">${c.name}</div>
                        <div class="fav-contact-work">${c.work || 'No Work Profile'}</div>
                    </div>
                    <i class="fa-solid fa-heart" style="color:var(--danger);" onclick="toggleFavoriteStatus(${c.id}, event)"></i>
                `;
                favPanel.appendChild(item);
            });
        }
        
        // Redraw dynamic Chart.js canvases
        drawAnalyticsCharts(data);
    } catch (error) {
        console.error('Error fetching dashboard statistics:', error);
    }
}

function drawAnalyticsCharts(analytics) {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.05)';
    const textColor = isDark ? '#9f9baa' : '#64748b';
    
    // -- 1. Category Doughnut Chart --
    const catCanvas = document.getElementById('category-chart');
    if (categoryChartInstance) {
        categoryChartInstance.destroy();
    }
    
    const catData = analytics.categories;
    const catLabels = ['Work', 'Personal', 'Family', 'Other'];
    const catValues = [
        catData.WORK || 0,
        catData.PERSONAL || 0,
        catData.FAMILY || 0,
        catData.OTHER || 0
    ];
    
    // Hide wrapper if no category counts exist
    const hasCatData = catValues.some(val => val > 0);
    if (!hasCatData) {
        catValues[3] = 1; // display a placeholder item
        catLabels[3] = 'No contacts saved yet';
    }
    
    categoryChartInstance = new Chart(catCanvas, {
        type: 'doughnut',
        data: {
            labels: catLabels,
            datasets: [{
                data: catValues,
                backgroundColor: [
                    'rgba(59, 130, 246, 0.7)',  // Blue
                    'rgba(16, 185, 129, 0.7)',  // Emerald
                    'rgba(249, 115, 22, 0.7)',  // Sunset Orange
                    hasCatData ? 'rgba(156, 163, 175, 0.7)' : 'rgba(156, 163, 175, 0.15)'
                ],
                borderColor: [
                    '#3b82f6', '#10b981', '#f97316', '#9ca3af'
                ],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: textColor,
                        font: { family: 'Outfit', size: 12, weight: '500' },
                        padding: 15
                    }
                },
                tooltip: {
                    enabled: hasCatData
                }
            },
            cutout: '65%'
        }
    });
    
    // -- 2. Professions Bar Chart --
    const profCanvas = document.getElementById('profession-chart');
    if (professionChartInstance) {
        professionChartInstance.destroy();
    }
    
    const profData = analytics.professions;
    // Sort and get top 5 professions
    const sortedProfs = Object.entries(profData)
        .filter(([name]) => name !== 'Unspecified')
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
        
    const profLabels = sortedProfs.map(([name]) => name);
    const profValues = sortedProfs.map(([, val]) => val);
    
    // Add unspecified if any exist and we have slots
    if (analytics.active > 0 && profLabels.length < 5 && profData.Unspecified > 0) {
        profLabels.push('Unspecified');
        profValues.push(profData.Unspecified);
    }
    
    if (profLabels.length === 0) {
        profLabels.push('None Recorded');
        profValues.push(0);
    }
    
    professionChartInstance = new Chart(profCanvas, {
        type: 'bar',
        data: {
            labels: profLabels,
            datasets: [{
                label: 'Contacts count',
                data: profValues,
                backgroundColor: 'rgba(168, 85, 247, 0.65)', // purple tint
                borderColor: '#a855f7',
                borderWidth: 1,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        color: textColor,
                        font: { family: 'Outfit', size: 11, weight: '600' }
                    }
                },
                y: {
                    grid: { color: gridColor },
                    border: { dash: [4, 4] },
                    ticks: {
                        color: textColor,
                        font: { family: 'Outfit', size: 11 },
                        stepSize: 1
                    }
                }
            }
        }
    });
}

// ==========================================================================
// COLOR THEMES MANAGER (DARK & LIGHT TOGGLING)
// ==========================================================================
function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const targetTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', targetTheme);
    localStorage.setItem('theme', targetTheme);
    updateThemeIcon(targetTheme);
    
    // Redraw charts to update text colors
    if (state.currentSection === 'dashboard') {
        loadDashboardMetrics();
    }
    
    showToast(`Switched to ${targetTheme} theme mode!`);
}

function updateThemeIcon(theme) {
    const icon = document.getElementById('theme-icon');
    if (icon) {
        if (theme === 'dark') {
            icon.className = 'fa-solid fa-moon';
        } else {
            icon.className = 'fa-solid fa-sun';
        }
    }
}

// Landing View Scroll animation helper
function scrollToFeatures() {
    const feat = document.getElementById('features-section');
    if (feat) {
        feat.scrollIntoView({ behavior: 'smooth' });
    }
}
