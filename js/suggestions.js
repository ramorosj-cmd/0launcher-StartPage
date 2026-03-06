// ================================================================
// suggestions.js - Buscador con contador global de sugerencias
// Ahora con lupa SVG y editor JSON para la caché
// ================================================================
const SuggestionManager = {
    DOM: {
        searchInput: document.getElementById('search-input'),
        suggBox: document.getElementById('suggestions')
    },

    state: {
        globalCounts: {}, // { "sugerencia": { count: número, lastUsed: timestamp } }
        searchTimer: null,
        currentTerm: ''
    },

    STORAGE_KEY: 'olauncher_global_counts',

    init() {
        console.log('🔍 SuggestionManager iniciando...');
        this.loadCounts();
        this.attachEvents();
        this.exposeMethods();
        this.updateJsonEditor();
        console.log('✅ SuggestionManager listo');
    },

    loadCounts() {
        const stored = localStorage.getItem(this.STORAGE_KEY);
        if (stored) {
            try {
                this.state.globalCounts = JSON.parse(stored);
                console.log('📦 Contadores globales cargados');
            } catch (e) {
                console.warn('⚠️ Error al parsear contadores, se crea nuevo');
                this.state.globalCounts = {};
            }
        } else {
            this.state.globalCounts = {};
            console.log('🆕 Contadores nuevos creados');
        }
    },

    saveCounts() {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state.globalCounts));
        this.updateJsonEditor();
    },

    updateJsonEditor() {
        const editor = document.getElementById('json-cache');
        if (editor) {
            editor.innerText = JSON.stringify(this.state.globalCounts, null, 2);
        }
    },

    attachEvents() {
        document.addEventListener('input', (e) => {
            if (e.target && e.target.id === 'search-input') {
                this.handleInput(e);
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.target && e.target.id === 'search-input' && e.key === 'Enter') {
                this.executeSearch(e.target.value.trim());
            }
        });
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#search-wrapper') && this.DOM.suggBox) {
                this.DOM.suggBox.style.display = 'none';
            }
        });
        console.log('🔗 Eventos delegados adjuntos');
    },

    exposeMethods() {
        window.selectSugg = (text) => this.selectSugg(text);
        window.executeSearch = (query) => this.executeSearch(query);
        window.expCache = () => this.expCache();
        window.impCache = () => this.impCache();
        window.saveCacheJson = () => this.saveCacheJson();
        window.suggestions = this;
        console.log('🌐 Métodos expuestos globalmente');
    },

    handleInput(e) {
        const val = e.target.value.trim();
        clearTimeout(this.state.searchTimer);
        console.log('✍️ Input detectado:', val);

        if (val.length < 2) {
            if (this.DOM.suggBox) this.DOM.suggBox.style.display = 'none';
            return;
        }

        if (this.DOM.suggBox) this.DOM.suggBox.style.display = 'none';

        this.state.searchTimer = setTimeout(() => {
            this.fetchSuggestions(val);
        }, 150);
    },

    async fetchSuggestions(term) {
        this.state.currentTerm = term.toLowerCase();
        console.log('🌐 Obteniendo sugerencias vía proxy para', term);

        try {
            const targetUrl = `https://duckduckgo.com/ac/?q=${encodeURIComponent(term)}&type=list`;
            const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;
            const res = await fetch(proxyUrl);
            const apiData = await res.json();
            let suggestions = apiData[1] || [];

            if (this.state.currentTerm !== term.toLowerCase()) {
                console.log('⏭️ Respuesta para término antiguo ignorada');
                return;
            }

            suggestions = this.sortByGlobalCount(suggestions);

            if (suggestions.length > 0) {
                this.renderSuggestions(suggestions.slice(0, 5));
            } else if (this.DOM.suggBox) {
                this.DOM.suggBox.style.display = 'none';
            }
        } catch (err) {
            console.error('❌ Error en fetch:', err);
            if (this.DOM.suggBox) this.DOM.suggBox.style.display = 'none';
        }
    },

    sortByGlobalCount(suggestions) {
        const counts = this.state.globalCounts;
        return suggestions.sort((a, b) => {
            const countA = counts[a]?.count || 0;
            const countB = counts[b]?.count || 0;
            if (countA !== countB) return countB - countA;
            const lastA = counts[a]?.lastUsed || 0;
            const lastB = counts[b]?.lastUsed || 0;
            return lastB - lastA;
        });
    },

    // Renderizado con lupa SVG moderna
    renderSuggestions(suggestions) {
        if (!this.DOM.suggBox) return;
        if (suggestions.length === 0) {
            this.DOM.suggBox.style.display = 'none';
            return;
        }
        console.log('🎨 Renderizando sugerencias:', suggestions);
        this.DOM.suggBox.innerHTML = suggestions.map(s => {
            const safeS = s.replace(/'/g, "\\'");
            return `
                <div class="sugg-item" onclick="window.selectSugg('${safeS}')">
                    <span class="sugg-icon" style="
                        display: inline-flex;
                        align-items: center;
                        justify-content: center;
                        margin-right: 12px;
                        width: 24px;
                        height: 24px;
                    ">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display: block;">
                            <circle cx="10" cy="10" r="6" stroke="currentColor" stroke-width="1.8" fill="none"/>
                            <path d="M15 15 L21 21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                        </svg>
                    </span>
                    ${s}
                </div>
            `;
        }).join('');
        this.DOM.suggBox.style.display = 'block';
    },

    selectSugg(text) {
        console.log('🖱️ Sugerencia seleccionada:', text);
        const input = this.DOM.searchInput;
        if (!input) return;
        const term = input.value.trim();
        if (!term) return;

        const now = Date.now();
        if (!this.state.globalCounts[text]) {
            this.state.globalCounts[text] = { count: 1, lastUsed: now };
        } else {
            this.state.globalCounts[text].count++;
            this.state.globalCounts[text].lastUsed = now;
        }
        this.saveCounts();

        input.value = text;
        this.executeSearch(text);
    },

    executeSearch(query) {
        if (!query) return;
        console.log('🔎 Ejecutando búsqueda:', query);
        if (query.includes('.') && !query.includes(' ')) {
            window.location.href = query.startsWith('http') ? query : 'https://' + query;
        } else {
            window.location.href = 'https://www.startpage.com/do/search?query=' + encodeURIComponent(query);
        }
    },

    confirmClearCache(confirmado) {
        console.log('🟢 confirmClearCache llamado con valor:', confirmado);
        const panel = document.getElementById('confirm-cache-panel');
        if (!panel) return;

        if (confirmado === undefined) {
            panel.style.display = 'block';
        } else {
            panel.style.display = 'none';
            if (confirmado === true) {
                this.realmenteBorrarCache();
            }
        }
    },

    realmenteBorrarCache() {
        this.state.globalCounts = {};
        this.saveCounts();
        alert('🧹 Contadores de búsqueda borrados');
    },

    // Funciones para el editor JSON de la caché
    expCache() {
        const content = this.state.globalCounts;
        const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'olauncher_cache.json';
        a.click();
        URL.revokeObjectURL(url);
    },

    impCache() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const parsed = JSON.parse(event.target.result);
                    if (typeof parsed === 'object' && !Array.isArray(parsed)) {
                        this.state.globalCounts = parsed;
                        this.saveCounts();
                        alert('✅ Caché importada correctamente');
                    } else {
                        alert('❌ El archivo debe ser un objeto (no un array)');
                    }
                } catch (err) {
                    alert('❌ Error al leer el archivo: ' + err.message);
                }
            };
            reader.readAsText(file);
        };
        input.click();
    },

    saveCacheJson() {
        const editor = document.getElementById('json-cache');
        if (!editor) return;
        const raw = editor.innerText.trim();
        try {
            const parsed = JSON.parse(raw);
            if (typeof parsed === 'object' && !Array.isArray(parsed)) {
                this.state.globalCounts = parsed;
                this.saveCounts();
                alert('✅ Caché guardada desde el editor');
            } else {
                alert('❌ El JSON debe ser un objeto');
            }
        } catch (err) {
            alert('❌ Error de sintaxis JSON: ' + err.message);
        }
    }
};

document.addEventListener('DOMContentLoaded', () => SuggestionManager.init());
