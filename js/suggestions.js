// ================================================================
// MÓDULO 3: SUGERENCIAS DE BÚSQUEDA Y CACHÉ
// ================================================================
const SuggestionManager = (function() {
    // ------------------------------------------------------------
    // 3.1. PROPIEDADES PRIVADAS
    // ------------------------------------------------------------
    const DOM = {
        searchInput: document.getElementById('search-input'),
        suggBox: document.getElementById('suggestions'),
        jsonCache: document.getElementById('json-cache'),
        confirmCachePanel: document.getElementById('confirm-cache-panel')
    };

    const state = {
        globalCounts: {},
        searchTimer: null,
        currentTerm: ''
    };

    const STORAGE_KEY = 'olauncher_global_counts';

    // ------------------------------------------------------------
    // 3.2. INICIALIZACIÓN
    // ------------------------------------------------------------
    function init() {
        loadCounts();
        attachEvents();
        exposeMethods();
        updateJsonEditor();
        console.log('🔍 SuggestionManager listo');
    }

    function loadCounts() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            state.globalCounts = stored ? JSON.parse(stored) : {};
        } catch (e) {
            state.globalCounts = {};
        }
    }

    function saveCounts() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.globalCounts));
        updateJsonEditor();
    }

    function updateJsonEditor() {
        if (DOM.jsonCache) {
            DOM.jsonCache.textContent = JSON.stringify(state.globalCounts, null, 2);
        }
    }

    // ------------------------------------------------------------
    // 3.3. EVENTOS
    // ------------------------------------------------------------
    function attachEvents() {
        DOM.searchInput.addEventListener('input', handleInput);
        DOM.searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') executeSearch(DOM.searchInput.value.trim());
        });
        
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#search-wrapper')) {
                DOM.suggBox.style.display = 'none';
            }
        });

        // Delegación para acciones de caché en ajustes
        document.addEventListener('click', (e) => {
            const action = e.target.closest('[data-action]')?.dataset.action;
            if (action === 'clear-cache') confirmClearCache();
            else if (action === 'confirm-cache-yes') confirmClearCache(true);
            else if (action === 'confirm-cache-no') confirmClearCache(false);
            else if (action === 'export-cache') exportCache();
            else if (action === 'import-cache') importCache();
            else if (action === 'save-cache') saveCacheJson();
            else if (action === 'copy-cache') copyCacheToClipboard();
        });

        // Clic en sugerencias (delegación)
        DOM.suggBox.addEventListener('click', (e) => {
            const item = e.target.closest('.sugg-item');
            if (item) selectSuggestion(item.textContent.trim());
        });
    }

    function handleInput(e) {
        const val = e.target.value.trim();
        clearTimeout(state.searchTimer);
        
        if (val.length < 2) {
            DOM.suggBox.style.display = 'none';
            return;
        }
        
        state.searchTimer = setTimeout(() => fetchSuggestions(val), 150);
    }

    // ------------------------------------------------------------
    // 3.4. OBTENCIÓN Y RENDERIZADO DE SUGERENCIAS
    // ------------------------------------------------------------
    async function fetchSuggestions(term) {
        state.currentTerm = term.toLowerCase();
        try {
            const targetUrl = `https://duckduckgo.com/ac/?q=${encodeURIComponent(term)}&type=list`;
            const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;
            const res = await fetch(proxyUrl);
            const data = await res.json();
            let suggestions = data[1] || [];
            
            if (state.currentTerm !== term.toLowerCase()) return;
            
            suggestions = sortByGlobalCount(suggestions);
            if (suggestions.length > 0) {
                renderSuggestions(suggestions.slice(0, 5));
            } else {
                DOM.suggBox.style.display = 'none';
            }
        } catch (err) {
            console.error('Error fetch sugerencias:', err);
            DOM.suggBox.style.display = 'none';
        }
    }

    function sortByGlobalCount(suggestions) {
        const counts = state.globalCounts;
        return suggestions.sort((a, b) => {
            const countA = counts[a]?.count || 0;
            const countB = counts[b]?.count || 0;
            if (countA !== countB) return countB - countA;
            const lastA = counts[a]?.lastUsed || 0;
            const lastB = counts[b]?.lastUsed || 0;
            return lastB - lastA;
        });
    }

    function renderSuggestions(suggestions) {
        DOM.suggBox.innerHTML = suggestions.map(s => `
            <div class="sugg-item">
                <span class="sugg-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="10" cy="10" r="6" stroke="currentColor" stroke-width="1.8" fill="none"/>
                        <path d="M15 15 L21 21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                    </svg>
                </span>
                ${s}
            </div>
        `).join('');
        DOM.suggBox.style.display = 'block';
    }

    function selectSuggestion(text) {
        const term = DOM.searchInput.value.trim();
        if (!term) return;
        
        const now = Date.now();
        if (!state.globalCounts[text]) {
            state.globalCounts[text] = { count: 1, lastUsed: now };
        } else {
            state.globalCounts[text].count++;
            state.globalCounts[text].lastUsed = now;
        }
        saveCounts();
        
        DOM.searchInput.value = text;
        executeSearch(text);
    }

    function executeSearch(query) {
        if (!query) return;
        if (query.includes('.') && !query.includes(' ')) {
            window.location.href = query.startsWith('http') ? query : 'https://' + query;
        } else {
            window.location.href = 'https://www.startpage.com/do/search?query=' + encodeURIComponent(query);
        }
    }

    // ------------------------------------------------------------
    // 3.5. GESTIÓN DE CACHÉ
    // ------------------------------------------------------------
    function confirmClearCache(confirmed) {
        if (confirmed === undefined) {
            DOM.confirmCachePanel.style.display = 'block';
        } else {
            DOM.confirmCachePanel.style.display = 'none';
            if (confirmed) {
                state.globalCounts = {};
                saveCounts();
                alert('🧹 Caché de búsqueda limpiada');
            }
        }
    }

    function exportCache() {
        const blob = new Blob([JSON.stringify(state.globalCounts, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'olauncher_cache.json';
        a.click();
        URL.revokeObjectURL(url);
    }

    function importCache() {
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
                        state.globalCounts = parsed;
                        saveCounts();
                        alert('✅ Caché importada');
                    } else {
                        alert('❌ Formato inválido');
                    }
                } catch (err) {
                    alert('❌ Error: ' + err.message);
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }

    function saveCacheJson() {
        if (!DOM.jsonCache) return;
        try {
            const parsed = JSON.parse(DOM.jsonCache.textContent.trim());
            if (typeof parsed === 'object' && !Array.isArray(parsed)) {
                state.globalCounts = parsed;
                saveCounts();
                alert('✅ Caché guardada');
            } else {
                alert('❌ Debe ser un objeto');
            }
        } catch (err) {
            alert('❌ Error JSON: ' + err.message);
        }
    }

    function copyCacheToClipboard() {
        if (!DOM.jsonCache) return;
        navigator.clipboard.writeText(DOM.jsonCache.textContent)
            .then(() => alert('📋 Copiado'))
            .catch(() => alert('❌ Error al copiar'));
    }

    // ------------------------------------------------------------
    // 3.6. EXPOSICIÓN PÚBLICA
    // ------------------------------------------------------------
    function exposeMethods() {
        window.SuggestionManager = { init };
    }

    return { init };
})();

document.addEventListener('DOMContentLoaded', () => SuggestionManager.init());
