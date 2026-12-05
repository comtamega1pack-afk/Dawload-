// =========================================================
// 🚀 Bot VIP Mini App - Versão Estática (GitHub Pages)
// Funciona 100% no navegador, sem servidor Python
// =========================================================

/* global Telegram, VIP_CONFIG, vipLog */

// =========================================================
// 🔧 UTILITÁRIOS
// =========================================================
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const escapeHtml = (str) => String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const getFileIcon = (file) => {
    const type = file.file_type || 'document';
    const mime = file.mime_type || '';
    const cfg = VIP_CONFIG.SUPPORTED_TYPES[type] || VIP_CONFIG.SUPPORTED_TYPES.document;

    if (type === 'document') {
        if (mime.includes('pdf')) return '<i class="fas fa-file-pdf text-6xl text-red-500"></i>';
        if (mime.includes('zip') || mime.includes('compressed')) return '<i class="fas fa-file-archive text-6xl text-yellow-500"></i>';
    }
    return `<i class="fas ${cfg.icon} text-6xl ${cfg.color}"></i>`;
};

const getFilePreview = (file, botToken) => {
    const type = file.file_type || 'document';
    const fileUrl = `https://api.telegram.org/file/bot${botToken}/${file.file_id}`;

    if (type === 'photo') {
        return `<img src="${fileUrl}" alt="${escapeHtml(file.file_name)}" class="w-full h-full object-cover" loading="lazy" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 x=%2250%25%22 text-anchor=%22middle%22 font-size=%2240%22>📷</text></svg>'">`;
    }
    if (type === 'video') {
        return `
            <video src="${fileUrl}" class="w-full h-full object-cover" muted loop playsinline></video>
            <div class="absolute inset-0 bg-black/30 flex items-center justify-center">
                <i class="fas fa-play-circle text-6xl text-white/90"></i>
            </div>
        `;
    }
    if (type === 'animation') {
        return `<img src="${fileUrl}" alt="${escapeHtml(file.file_name)}" class="w-full h-full object-cover" loading="lazy">`;
    }
    return `
        <div class="w-full h-full flex flex-col items-center justify-center p-4 text-center">
            ${getFileIcon(file)}
            <span class="mt-2 text-xs text-gray-500 dark:text-gray-400 truncate max-w-[80%]">${escapeHtml(file.file_name)}</span>
        </div>
    `;
};

// =========================================================
// 🔐 AUTENTICAÇÃO TELEGRAM WEB APP
// =========================================================
class TelegramAuth {
    constructor() {
        this.initData = null;
        this.user = null;
        this.hashValid = false;
    }

    init() {
        const tg = window.Telegram.WebApp;
        this.initData = tg.initData;
        this.user = tg.initDataUnsafe?.user || null;

        // Valida HMAC se tiver BOT_TOKEN
        if (VIP_CONFIG.BOT_TOKEN && this.initData) {
            this.hashValid = this.validateHash();
        } else {
            this.hashValid = true; // Sem token, confia no Telegram
        }

        vipLog('Auth init:', { user: this.user, hashValid: this.hashValid });
        return this.hashValid && this.user;
    }

    validateHash() {
        // Validação simples: verifica se initData existe
        // Validação HMAC completa precisaria de crypto.subtle (complexo no browser)
        // Para produção, use Edge Function no Supabase para validar
        return !!this.initData;
    }

    getAuthHeaders() {
        return {
            'Authorization': `tma ${this.initData}`,
            'X-Telegram-Init-Data': this.initData,
        };
    }

    getUserId() {
        return this.user?.id;
    }
}

// =========================================================
// 🗄️ SUPABASE CLIENT (REST API direto)
// =========================================================
class SupabaseClient {
    constructor() {
        this.baseUrl = VIP_CONFIG.SUPABASE_URL.replace(/\/$/, '');
        this.anonKey = VIP_CONFIG.SUPABASE_ANON_KEY;
        this.auth = new TelegramAuth();
    }

    async request(path, options = {}) {
        const url = `${this.baseUrl}/rest/v1/${path}`;
        const headers = {
            'apikey': this.anonKey,
            'Authorization': `Bearer ${this.anonKey}`,
            'Content-Type': 'application/json',
            'Prefer': 'count=exact',
            ...this.auth.getAuthHeaders(),
            ...options.headers,
        };

        vipLog('Supabase request:', { path, method: options.method || 'GET' });

        const response = await fetch(url, { ...options, headers });

        if (!response.ok) {
            const error = await response.text();
            vipLog('Supabase error:', { status: response.status, error });
            throw new Error(`Supabase ${response.status}: ${error}`);
        }

        if (response.status === 204) return null;
        return response.json();
    }

    // Tópicos
    async getTopics(userId) {
        // Tópicos ativos + contagem de arquivos
        return this.request(`topics?is_active=eq.true&select=topic_id,name,chat_id,created_by,topic_files(count)`);
    }

    async getTopic(topicId) {
        const res = await this.request(`topics?topic_id=eq.${topicId}&select=*`);
        return res?.[0];
    }

    // Arquivos
    async getFiles(topicId, page = 0, limit = VIP_CONFIG.ITEMS_PER_PAGE) {
        const offset = page * limit;
        return this.request(
            `topic_files?topic_id=eq.${topicId}&order=created_at.desc&limit=${limit}&offset=${offset}&select=*`
        );
    }

    async getFile(fileId) {
        const res = await this.request(`topic_files?file_id=eq.${fileId}&select=*`);
        return res?.[0];
    }

    // Conexão do usuário
    async getUserConnection(userId) {
        const res = await this.request(`user_connections?user_id=eq.${userId}&select=*`);
        return res?.[0];
    }

    // Download request
    async createDownloadRequest(userId, fileIds, topicId) {
        return this.request('download_requests', {
            method: 'POST',
            body: JSON.stringify({
                user_id: userId,
                file_ids: fileIds,
                topic_id: topicId,
                status: 'pending',
            }),
        });
    }
}

// =========================================================
// 📱 APP PRINCIPAL
// =========================================================
class VIPApp {
    constructor() {
        this.tg = window.Telegram.WebApp;
        this.supabase = new SupabaseClient();
        this.userId = null;
        this.topics = [];
        this.currentTopicId = null;
        this.files = [];
        this.selectedFiles = new Set();
        this.currentPage = 0;
        this.loading = false;
        this.hasMore = true;
    }

    async init() {
        this.tg.expand();
        this.tg.ready();
        this.tg.onEvent('viewportChanged', () => this.checkInfiniteScroll());

        // Autenticação
        const authed = this.supabase.auth.init();
        this.userId = this.supabase.auth.getUserId();

        if (!authed || !this.userId) {
            this.showNotConnected();
            return;
        }

        // Verifica conexão no banco
        const connection = await this.supabase.getUserConnection(this.userId);
        if (!connection?.is_connected) {
            this.showNotConnected();
            return;
        }

        this.userId = connection.user_id;
        this.showApp();
        await this.loadTopics();
    }

    // =========================================================
    // 🎨 UI STATES
    // =========================================================
    showLoading() {
        $('#loading-state').classList.remove('hidden');
        $('#error-state').classList.add('hidden');
        $('#not-connected-state').classList.add('hidden');
        $('#app-content').classList.add('hidden');
    }

    showError(title, message) {
        $('#loading-state').classList.add('hidden');
        $('#error-state').classList.remove('hidden');
        $('#error-title').textContent = title;
        $('#error-message').textContent = message;
    }

    showNotConnected() {
        $('#loading-state').classList.add('hidden');
        $('#error-state').classList.add('hidden');
        $('#not-connected-state').classList.remove('hidden');
        $('#app-content').classList.add('hidden');

        $('#connect-btn').onclick = () => {
            window.location.href = `https://t.me/${VIP_CONFIG.BOT_USERNAME}?start=vip`;
        };
    }

    showApp() {
        $('#loading-state').classList.add('hidden');
        $('#error-state').classList.add('hidden');
        $('#not-connected-state').classList.add('hidden');
        $('#app-content').classList.remove('hidden');
        $('#user-info').textContent = this.supabase.auth.user?.first_name || 'Usuário';
        $('#user-info').classList.remove('hidden');
    }

    // =========================================================
    // 📁 TÓPICOS
    // =========================================================
    async loadTopics() {
        try {
            this.topics = await this.supabase.getTopics(this.userId);
            this.renderTopics();

            // Auto-seleciona primeiro tópico
            if (this.topics.length > 0) {
                const firstTopic = this.topics[0];
                const urlParams = new URLSearchParams(window.location.search);
                const topicId = urlParams.get('topic_id');
                const targetTopic = topicId
                    ? this.topics.find(t => t.topic_id == topicId)
                    : firstTopic;
                this.selectTopic(targetTopic.topic_id);
            }
        } catch (error) {
            vipLog('Error loading topics:', error);
            this.showError('Erro ao carregar tópicos', error.message);
        }
    }

    renderTopics() {
        const container = $('#topics-tabs');
        container.innerHTML = this.topics.map(topic => `
            <button
                class="topic-btn px-4 py-2 rounded-full text-sm font-medium bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600"
                role="tab"
                data-topic-id="${topic.topic_id}"
                aria-selected="false"
                onclick="app.selectTopic(${topic.topic_id})"
            >
                ${escapeHtml(topic.name)} (${topic.topic_files?.[0]?.count || 0})
            </button>
        `).join('');
    }

    async selectTopic(topicId) {
        if (this.currentTopicId === topicId) return;

        // Atualiza UI tabs
        $$('[role="tab"]').forEach(btn => {
            btn.classList.remove('active');
            btn.setAttribute('aria-selected', 'false');
        });
        const activeBtn = $(`[data-topic-id="${topicId}"]`);
        if (activeBtn) {
            activeBtn.classList.add('active');
            activeBtn.setAttribute('aria-selected', 'true');
        }

        this.currentTopicId = topicId;
        this.currentPage = 0;
        this.files = [];
        this.selectedFiles.clear();
        this.hasMore = true;

        // Atualiza URL
        const url = new URL(window.location);
        url.searchParams.set('topic_id', topicId);
        window.history.replaceState({}, '', url);

        await this.loadFiles();
    }

    // =========================================================
    // 📄 ARQUIVOS
    // =========================================================
    async loadFiles(append = false) {
        if (this.loading || !this.hasMore) return;
        this.loading = true;

        try {
            const newFiles = await this.supabase.getFiles(this.currentTopicId, this.currentPage);
            if (!append) this.files = [];
            this.files.push(...newFiles);
            this.hasMore = newFiles.length >= VIP_CONFIG.ITEMS_PER_PAGE;
            this.currentPage++;

            this.renderFiles();
            this.updateDownloadButton();
        } catch (error) {
            vipLog('Error loading files:', error);
            this.showError('Erro ao carregar arquivos', error.message);
        } finally {
            this.loading = false;
        }
    }

    renderFiles() {
        const topic = this.topics.find(t => t.topic_id === this.currentTopicId);
        const topicName = topic?.name || 'Tópico';
        const section = $('#files-section');

        if (this.files.length === 0 && this.currentPage === 1) {
            section.innerHTML = this.getEmptyTopicHTML(topicName);
            return;
        }

        const filesHtml = this.files.map(file => this.createFileCard(file)).join('');

        section.innerHTML = `
            <div class="mb-4 flex items-center justify-between">
                <h2 class="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <i class="fas fa-folder-open text-blue-500"></i>
                    ${escapeHtml(topicName)}
                    <span class="text-sm font-normal text-gray-500 dark:text-gray-400">(${this.files.length} arquivos)</span>
                </h2>
                <div class="flex items-center gap-2">
                    <button id="select-all-btn" onclick="app.toggleSelectAll()" class="px-3 py-1 text-sm bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600">
                        <i class="fas fa-check-square"></i> Selecionar Todos
                    </button>
                    <button id="download-btn" onclick="app.downloadSelected()" class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed" disabled>
                        <i class="fas fa-download"></i> Baixar Selecionados
                    </button>
                </div>
            </div>
            <div id="files-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                ${filesHtml}
            </div>
        `;
    }

    getEmptyTopicHTML(topicName) {
        return `
            <div class="mb-4 flex items-center justify-between">
                <h2 class="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <i class="fas fa-folder-open text-blue-500"></i>
                    ${escapeHtml(topicName)}
                    <span class="text-sm font-normal text-gray-500 dark:text-gray-400">(0 arquivos)</span>
                </h2>
            </div>
            <div class="text-center py-12">
                <i class="fas fa-folder-open text-6xl text-gray-300 dark:text-gray-600 mb-4"></i>
                <p class="text-gray-500 dark:text-gray-400">Nenhum arquivo neste tópico</p>
            </div>
        `;
    }

    createFileCard(file) {
        const botToken = VIP_CONFIG.BOT_TOKEN; // Para preview
        return `
            <div class="file-card bg-white dark:bg-gray-800 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 cursor-pointer" data-file-id="${escapeHtml(file.file_id)}" onclick="app.toggleFileSelection('${escapeHtml(file.file_id)}')">
                <div class="aspect-square relative overflow-hidden bg-gray-100 dark:bg-gray-700">
                    ${getFilePreview(file, botToken)}
                    <div class="absolute inset-0 bg-blue-600/50 flex items-center justify-center opacity-0 pointer-events-none transition-opacity" id="overlay-${escapeHtml(file.file_id)}">
                        <i class="fas fa-check-circle text-4xl text-white"></i>
                    </div>
                </div>
                <div class="p-3">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0 flex-1">
                            <p class="text-sm font-medium text-gray-900 dark:text-white truncate" title="${escapeHtml(file.file_name)}">${escapeHtml(file.file_name)}</p>
                            <p class="text-xs text-gray-500 dark:text-gray-400">${formatFileSize(file.file_size)} • ${file.file_type}</p>
                        </div>
                        <input type="checkbox" class="w-5 h-5 accent-blue-600 cursor-pointer" id="checkbox-${escapeHtml(file.file_id)}" onchange="event.stopPropagation(); app.toggleFileSelection('${escapeHtml(file.file_id)}')">
                    </div>
                    ${file.caption ? `<p class="mt-2 text-xs text-gray-600 dark:text-gray-400 line-clamp-2">${escapeHtml(file.caption)}</p>` : ''}
                </div>
            </div>
        `;
    }

    // =========================================================
    // ✅ SELEÇÃO
    // =========================================================
    toggleFileSelection(fileId) {
        const card = $(`[data-file-id="${fileId}"]`);
        const checkbox = $(`#checkbox-${fileId}`);
        const overlay = $(`#overlay-${fileId}`);

        if (this.selectedFiles.has(fileId)) {
            this.selectedFiles.delete(fileId);
            card?.classList.remove('selected');
            if (checkbox) checkbox.checked = false;
            overlay?.classList.add('opacity-0');
        } else {
            this.selectedFiles.add(fileId);
            card?.classList.add('selected');
            if (checkbox) checkbox.checked = true;
            overlay?.classList.remove('opacity-0');
        }
        this.updateDownloadButton();
    }

    toggleSelectAll() {
        const cards = $$('[data-file-id]');
        const selectAllBtn = $('#select-all-btn');
        const allSelected = this.selectedFiles.size === cards.length;

        cards.forEach(card => {
            const fileId = card.dataset.fileId;
            const checkbox = $(`#checkbox-${fileId}`);
            const overlay = $(`#overlay-${fileId}`);

            if (allSelected) {
                this.selectedFiles.delete(fileId);
                card.classList.remove('selected');
                if (checkbox) checkbox.checked = false;
                overlay?.classList.add('opacity-0');
            } else {
                this.selectedFiles.add(fileId);
                card.classList.add('selected');
                if (checkbox) checkbox.checked = true;
                overlay?.classList.remove('opacity-0');
            }
        });

        selectAllBtn.innerHTML = allSelected
            ? '<i class="fas fa-check-square"></i> Selecionar Todos'
            : '<i class="fas fa-square"></i> Desselecionar Todos';

        this.updateDownloadButton();
    }

    updateDownloadButton() {
        const btn = $('#download-btn');
        if (btn) {
            btn.disabled = this.selectedFiles.size === 0;
            btn.innerHTML = `<i class="fas fa-download"></i> Baixar ${this.selectedFiles.size} Selecionado${this.selectedFiles.size !== 1 ? 's' : ''}`;
        }
    }

    // =========================================================
    // ⬇️ DOWNLOAD NATIVO (Telegram WebApp API)
    // =========================================================
    async downloadSelected() {
        if (this.selectedFiles.size === 0) return;

        const fileIds = Array.from(this.selectedFiles);
        this.showDownloadOverlay(fileIds);

        let successCount = 0;
        let errorCount = 0;

        for (const fileId of fileIds) {
            try {
                await this.downloadFileNative(fileId);
                successCount++;
                this.updateDownloadProgress(fileId, 'success');
            } catch (error) {
                vipLog('Download error:', error);
                errorCount++;
                this.updateDownloadProgress(fileId, 'error');
            }
        }

        this.hideDownloadOverlay(successCount, errorCount);
        this.selectedFiles.clear();
        this.updateDownloadButton();
        this.renderFiles(); // Re-render para limpar seleção visual
    }

    async downloadFileNative(fileId) {
        return new Promise((resolve, reject) => {
            // Telegram Web App API - downloadFile
            // Disponível no Telegram 8.0+
            if (!this.tg.downloadFile) {
                reject(new Error('Seu Telegram não suporta download nativo. Atualize o app.'));
                return;
            }

            this.tg.downloadFile(fileId, {
                onProgress: (progress) => {
                    this.updateDownloadProgress(fileId, 'progress', progress);
                },
                onComplete: (filePath) => {
                    vipLog('Download complete:', filePath);
                    resolve(filePath);
                },
                onError: (error) => {
                    vipLog('Download error:', error);
                    reject(new Error(error || 'Erro no download'));
                },
            });
        });
    }

    showDownloadOverlay(fileIds) {
        const overlay = $('#download-overlay');
        const list = $('#download-progress-list');
        const summary = $('#download-summary');

        list.innerHTML = fileIds.map(id => `
            <div class="flex items-center justify-between gap-3 p-3 bg-gray-100 dark:bg-gray-700 rounded-lg" id="progress-${id}">
                <div class="flex-1 text-left min-w-0">
                    <p class="font-medium text-sm truncate" id="progress-name-${id}">Arquivo ${id.slice(0, 20)}...</p>
                    <div class="progress-bar mt-1"><div class="fill" id="progress-bar-${id}"></div></div>
                </div>
                <span class="text-sm text-gray-500" id="progress-status-${id}">Aguardando...</span>
            </div>
        `).join('');

        summary.textContent = `0/${fileIds.length} concluídos`;
        overlay.classList.remove('hidden');
    }

    updateDownloadProgress(fileId, status, progress = null) {
        const statusEl = $(`#progress-status-${fileId}`);
        const barEl = $(`#progress-bar-${fileId}`);
        const cardEl = $(`#progress-${fileId}`);

        if (status === 'progress' && progress) {
            const pct = progress.total > 0 ? (progress.loaded / progress.total) * 100 : 0;
            if (barEl) barEl.style.width = `${pct}%`;
            if (statusEl) statusEl.textContent = `${Math.round(pct)}%`;
        } else if (status === 'success') {
            if (statusEl) { statusEl.textContent = '✅ Concluído'; statusEl.className = 'text-sm text-green-600'; }
            if (barEl) barEl.style.width = '100%';
            if (cardEl) cardEl.classList.add('opacity-50');
        } else if (status === 'error') {
            if (statusEl) { statusEl.textContent = '❌ Erro'; statusEl.className = 'text-sm text-red-600'; }
        }
    }

    hideDownloadOverlay(successCount, errorCount) {
        const overlay = $('#download-overlay');
        const summary = $('#download-summary');
        summary.textContent = `✅ ${successCount} concluído${successCount !== 1 ? 's' : ''}${errorCount > 0 ? ` • ❌ ${errorCount} erro${errorCount !== 1 ? 's' : ''}` : ''}`;

        setTimeout(() => {
            overlay.classList.add('hidden');
            this.tg.showAlert(
                `✅ Download finalizado!\n${successCount} arquivo(s) salvo(s) na sua pasta de downloads.`
            );
        }, 2000);
    }

    // =========================================================
    // ♾️ SCROLL INFINITO
    // =========================================================
    checkInfiniteScroll() {
        if (this.loading || !this.hasMore) return;

        const viewport = this.tg.viewportHeight || window.innerHeight;
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const docHeight = document.documentElement.scrollHeight;

        // Carrega mais quando faltam 500px pro fim
        if (scrollTop + viewport >= docHeight - 500) {
            this.loadFiles(true); // append = true
        }
    }
}

// =========================================================
// 🚀 INICIALIZAÇÃO
// =========================================================
let app;

document.addEventListener('DOMContentLoaded', async () => {
    app = new VIPApp();
    await app.init();

    // Expõe globalmente para onclick inline
    window.app = app;
});

// Tratamento de erros globais
window.addEventListener('error', (e) => {
    vipLog('Global error:', e.error);
});
window.addEventListener('unhandledrejection', (e) => {
    vipLog('Unhandled rejection:', e.reason);
});