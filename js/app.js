// ================================================================
// MÓDULO 1: CORE PRINCIPAL (OlauncherCore)
// ================================================================
const OlauncherCore = (function() {
    // ------------------------------------------------------------
    // 1.1. PROPIEDADES PRIVADAS
    // ------------------------------------------------------------
    const DOM = {
        viewport: document.getElementById('viewport'),
        modal: document.getElementById('modal-container'),
        historyList: document.getElementById('history-list'),
        confirmPanel: document.getElementById('confirm-panel'),
        delTargetName: document.getElementById('del-target-name'),
        jsonNav: document.getElementById('json-nav'),
        jsonHist: document.getElementById('json-hist'),
        jsonCache: document.getElementById('json-cache')
    };

    const state = {
        data: [],
        deletedItems: [],
        sectionStates: {},
        itemPendingDel: null,
        deviceType: 'desktop'
    };

    const STORAGE_KEYS = {
        CFG: 'olauncher_cfg',
        DELETED: 'olauncher_deleted',
        STATES: 'olauncher_states'
    };

    const defaultData = [
        { title: 'SOCIAL', links: [{ n: 'WhatsApp', u: 'https://web.whatsapp.com' }, { n: 'Instagram', u: 'https://instagram.com' }] },
        { title: 'TRABAJO', links: [{ n: 'Correo', u: 'https://mail.google.com' }] }
    ];

    // ------------------------------------------------------------
    // 1.2. INICIALIZACIÓN
    // ------------------------------------------------------------
    function init(deviceType) {
        state.deviceType = deviceType;
        loadFromStorage();
        renderUI();
        attachGlobalListeners();
        exposePublicMethods();
        console.log(`⚙️ Core iniciado para ${deviceType}`);
    }

    function loadFromStorage() {
        try {
            state.data = JSON.parse(localStorage.getItem(STORAGE_KEYS.CFG)) || defaultData;
            state.deletedItems = JSON.parse(localStorage.getItem(STORAGE_KEYS.DELETED)) || [];
            state.sectionStates = JSON.parse(localStorage.getItem(STORAGE_KEYS.STATES)) || {};
        } catch (e) {
            console.warn('Error al cargar storage, usando defaults');
            state.data = defaultData;
            state.deletedItems = [];
            state.sectionStates = {};
        }
    }

    function save() {
        localStorage.setItem(STORAGE_KEYS.CFG, JSON.stringify(state.data));
        localStorage.setItem(STORAGE_KEYS.DELETED, JSON.stringify(state.deletedItems));
        localStorage.setItem(STORAGE_KEYS.STATES, JSON.stringify(state.sectionStates));
    }

    // ------------------------------------------------------------
    // 1.3. RENDERIZADO DE UI
    // ------------------------------------------------------------
    function renderUI() {
        if (!DOM.viewport) return;
        DOM.viewport.innerHTML = state.data.map(sec => renderSection(sec)).join('');
        window.dispatchEvent(new CustomEvent('uirendered'));
    }

    function renderSection(sec) {
        const sectionId = `sec-${sec.title.replace(/\s+/g, '-')}`;
        return `
            <div class="section-group" data-section-title="${sec.title}">
                <div class="swipe-wrapper">
                    <div class="content-box">
                        <div class="sec-title" data-section-toggle="${sec.title}">${sec.title}</div>
                    </div>
                    <div class="glass-panel">
                        <div class="opt-btn" data-action="delete-section" data-section="${sec.title}">✕</div>
                        <div class="opt-btn" data-action="new-link" data-section="${sec.title}">＋</div>
                        <div class="opt-btn" data-action="edit-section" data-section="${sec.title}"><span class="pencil-mod">✐</span></div>
                        <div class="opt-btn pro-handle-sec">⠿</div>
                        <div class="opt-btn" data-action="reset-swipe">—</div>
                    </div>
                </div>
                <div class="links-container ${state.sectionStates[sec.title] ? 'active' : ''}" data-section-links="${sec.title}">
                    ${sec.links.map(link => renderLink(sec.title, link)).join('')}
                </div>
            </div>
        `;
    }

    function renderLink(secTitle, link) {
        return `
            <div class="swipe-wrapper" data-link-wrapper="${secTitle}::${link.n}">
                <div class="content-box">
                    <div class="link-item" data-url="${link.u}" data-link-name="${link.n}" data-section="${secTitle}">${link.n}</div>
                </div>
                <div class="glass-panel">
                    <div class="opt-btn" data-action="delete-link" data-section="${secTitle}" data-link="${link.n}">✕</div>
                    <div class="opt-btn" data-action="edit-link" data-section="${secTitle}" data-link="${link.n}" data-url="${link.u}"><span class="pencil-mod">✐</span></div>
                    <div class="opt-btn pro-handle-link">⠿</div>
                    <div class="opt-btn" data-action="reset-swipe">—</div>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // 1.4. ACTUALIZACIÓN DE ORDEN (DRAG & DROP)
    // ------------------------------------------------------------
    function updateOrder() {
        const newData = [];
        const sectionGroups = document.querySelectorAll('#viewport > .section-group');
        
        sectionGroups.forEach(group => {
            const titleEl = group.querySelector('.sec-title');
            if (!titleEl) return;
            const title = titleEl.textContent.trim();
            
            const originalSec = state.data.find(s => s.title === title);
            if (!originalSec) return;
            
            const newSec = { title, links: [] };
            const linkWrappers = group.querySelectorAll('.links-container .swipe-wrapper');
            
            linkWrappers.forEach(wrapper => {
                const linkEl = wrapper.querySelector('.link-item');
                if (linkEl) {
                    const linkName = linkEl.dataset.linkName || linkEl.textContent.trim();
                    const linkUrl = linkEl.dataset.url;
                    newSec.links.push({ n: linkName, u: linkUrl });
                }
            });
            
            newData.push(newSec);
        });
        
        if (newData.length > 0) {
            state.data = newData;
            save();
        }
    }

    // ------------------------------------------------------------
    // 1.5. GESTIÓN DE MODALES
    // ------------------------------------------------------------
    function openModal(type, ...args) {
        document.body.classList.add('modal-open');
        let html = '';
        const [v1, v2, v3] = args;
        
        switch (type) {
            case 'newSec':
                html = `<div class="modal-card"><h3>NUEVA SECCIÓN</h3><input id="modal-input-1" placeholder="Nombre"><div class="modal-actions"><span data-action="close-modal">ATRÁS</span><span data-action="confirm-new-section">CREAR</span></div></div>`;
                break;
            case 'newLink':
                html = `<div class="modal-card"><h3>LINK EN ${v1}</h3><input id="modal-input-1" placeholder="NOMBRE"><input id="modal-input-2" placeholder="URL"><div class="modal-actions"><span data-action="close-modal">ATRÁS</span><span data-action="confirm-new-link" data-section="${v1}">AÑADIR</span></div></div>`;
                break;
            case 'editSec':
                html = `<div class="modal-card"><h3>RENOMBRAR</h3><input id="modal-input-1" value="${v1}"><div class="modal-actions"><span data-action="close-modal">ATRÁS</span><span data-action="confirm-edit-section" data-old="${v1}">OK</span></div></div>`;
                break;
            case 'editLink':
                html = `<div class="modal-card"><h3>EDITAR</h3><input id="modal-input-1" value="${v2}"><input id="modal-input-2" value="${v3}"><div class="modal-actions"><span data-action="close-modal">ATRÁS</span><span data-action="confirm-edit-link" data-section="${v1}" data-old="${v2}">OK</span></div></div>`;
                break;
            case 'delSec':
                html = `<div class="modal-card"><h3>¿BORRAR ${v1}?</h3><div class="modal-actions"><span data-action="close-modal">NO</span><span data-action="confirm-delete-section" data-section="${v1}">SÍ</span></div></div>`;
                break;
            case 'delLink':
                html = `<div class="modal-card"><h3>¿BORRAR ${v2}?</h3><div class="modal-actions"><span data-action="close-modal">NO</span><span data-action="confirm-delete-link" data-section="${v1}" data-link="${v2}">SÍ</span></div></div>`;
                break;
        }
        
        DOM.modal.innerHTML = html;
        DOM.modal.style.display = 'flex';
        setTimeout(() => document.getElementById('modal-input-1')?.focus(), 50);
    }

    function closeModal() {
        DOM.modal.style.display = 'none';
        DOM.modal.innerHTML = '';
        document.body.classList.remove('modal-open');
    }

    // ------------------------------------------------------------
    // 1.6. OPERACIONES CRUD
    // ------------------------------------------------------------
    function addSection() {
        const input = document.getElementById('modal-input-1');
        if (input && input.value.trim()) {
            state.data.push({ title: input.value.trim(), links: [] });
            finishModal();
        }
    }

    function addLink(sectionTitle) {
        const nameInput = document.getElementById('modal-input-1');
        const urlInput = document.getElementById('modal-input-2');
        if (nameInput && urlInput && nameInput.value.trim() && urlInput.value.trim()) {
            const sec = state.data.find(s => s.title === sectionTitle);
            if (sec) sec.links.push({ n: nameInput.value.trim(), u: urlInput.value.trim() });
            finishModal();
        }
    }

    function editSection(oldTitle) {
        const input = document.getElementById('modal-input-1');
        if (input && input.value.trim()) {
            const sec = state.data.find(s => s.title === oldTitle);
            if (sec) sec.title = input.value.trim();
            finishModal();
        }
    }

    function editLink(sectionTitle, oldName) {
        const nameInput = document.getElementById('modal-input-1');
        const urlInput = document.getElementById('modal-input-2');
        if (nameInput && urlInput && nameInput.value.trim() && urlInput.value.trim()) {
            const sec = state.data.find(s => s.title === sectionTitle);
            if (sec) {
                const link = sec.links.find(l => l.n === oldName);
                if (link) {
                    link.n = nameInput.value.trim();
                    link.u = urlInput.value.trim();
                }
            }
            finishModal();
        }
    }

    function deleteSection(title) {
        const index = state.data.findIndex(s => s.title === title);
        if (index !== -1) {
            state.deletedItems.unshift({ type: 'sec', content: state.data[index] });
            state.data.splice(index, 1);
            finishModal();
        }
    }

    function deleteLink(sectionTitle, linkName) {
        const sec = state.data.find(s => s.title === sectionTitle);
        if (sec) {
            const index = sec.links.findIndex(l => l.n === linkName);
            if (index !== -1) {
                state.deletedItems.unshift({ type: 'link', content: sec.links[index], parent: sectionTitle });
                sec.links.splice(index, 1);
                finishModal();
            }
        }
    }

    function finishModal() {
        save();
        closeModal();
        renderUI();
        updateSettingsView();
    }

    // ------------------------------------------------------------
    // 1.7. GESTIÓN DE AJUSTES E HISTORIAL
    // ------------------------------------------------------------
    function toggleSettings() {
        const isOpen = document.body.classList.toggle('settings-open');
        if (isOpen) updateSettingsView();
    }

    function updateSettingsView() {
        if (DOM.jsonNav) DOM.jsonNav.textContent = JSON.stringify(state.data, null, 2);
        if (DOM.jsonHist) DOM.jsonHist.textContent = JSON.stringify(state.deletedItems, null, 2);
        
        if (DOM.historyList) {
            if (state.deletedItems.length === 0) {
                DOM.historyList.innerHTML = '<div class="empty-msg">VACÍO</div>';
            } else {
                DOM.historyList.innerHTML = state.deletedItems.map((item, idx) => {
                    const tag = item.type === 'sec' ? '(SEC)' : '(ENL)';
                    const name = item.content.title || item.content.n || '?';
                    return `
                        <div class="hist-row">
                            <div class="hist-info">
                                <span class="hist-tag">${tag}</span>
                                <span class="hist-name">${name}</span>
                            </div>
                            <div class="hist-opts">
                                <span class="hist-action-btn" data-action="restore-item" data-index="${idx}">restaurar</span>
                                <span class="hist-action-btn" data-action="ask-delete" data-index="${idx}">borrar</span>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }
    }

    function restoreItem(index) {
        const item = state.deletedItems[index];
        if (!item) return;
        if (item.type === 'sec') {
            state.data.push(item.content);
        } else {
            let parentSec = state.data.find(s => s.title === item.parent);
            if (!parentSec) {
                parentSec = { title: item.parent, links: [] };
                state.data.push(parentSec);
            }
            parentSec.links.push(item.content);
        }
        state.deletedItems.splice(index, 1);
        save();
        renderUI();
        updateSettingsView();
    }

    function askDelete(index) {
        state.itemPendingDel = index;
        const item = state.deletedItems[index];
        const name = item.content.title || item.content.n;
        DOM.delTargetName.textContent = name.toUpperCase();
        DOM.confirmPanel.style.display = 'block';
    }

    function confirmDelete(confirmed) {
        DOM.confirmPanel.style.display = 'none';
        if (confirmed && state.itemPendingDel !== null) {
            state.deletedItems.splice(state.itemPendingDel, 1);
            save();
            updateSettingsView();
        }
        state.itemPendingDel = null;
    }

    // ------------------------------------------------------------
    // 1.8. IMPORTAR/EXPORTAR JSON
    // ------------------------------------------------------------
    function exportJSON(type) {
        const content = type === 'cfg' ? state.data : state.deletedItems;
        const name = type === 'cfg' ? 'olauncher_nav.json' : 'olauncher_hist.json';
        const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
    }

    function importJSON(type) {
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
                    if (!Array.isArray(parsed)) throw new Error('Se esperaba un array');
                    
                    if (type === 'cfg') {
                        if (!parsed.every(item => item.title && Array.isArray(item.links))) {
                            throw new Error('Estructura de navegación inválida');
                        }
                        state.data = parsed;
                    } else {
                        state.deletedItems = parsed;
                    }
                    save();
                    renderUI();
                    updateSettingsView();
                    alert('✅ Importación exitosa');
                } catch (err) {
                    alert(`❌ Error: ${err.message}`);
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }

    function saveJSONFromEditor(type) {
        const editorId = type === 'cfg' ? 'json-nav' : 'json-hist';
        const editor = document.getElementById(editorId);
        if (!editor) return;
        try {
            const parsed = JSON.parse(editor.textContent.trim());
            if (!Array.isArray(parsed)) throw new Error('Se esperaba un array');
            
            if (type === 'cfg') {
                if (!parsed.every(item => item.title && Array.isArray(item.links))) {
                    throw new Error('Estructura inválida');
                }
                state.data = parsed;
            } else {
                state.deletedItems = parsed;
            }
            save();
            renderUI();
            updateSettingsView();
            alert('✅ JSON guardado');
        } catch (err) {
            alert(`❌ Error: ${err.message}`);
        }
    }

    function copyToClipboard(editorId) {
        const editor = document.getElementById(editorId);
        if (!editor) return;
        navigator.clipboard.writeText(editor.textContent)
            .then(() => alert('📋 Copiado al portapapeles'))
            .catch(() => alert('❌ No se pudo copiar'));
    }

    // ------------------------------------------------------------
    // 1.9. MANEJO DE EVENTOS GLOBALES (DELEGACIÓN)
    // ------------------------------------------------------------
    function attachGlobalListeners() {
        // Click general para acciones con data-action
        document.addEventListener('click', (e) => {
            const target = e.target.closest('[data-action]');
            if (!target) return;
            const action = target.dataset.action;
            
            // Acciones del launcher
            if (action === 'toggle-settings') toggleSettings();
            else if (action === 'new-section') openModal('newSec');
            else if (action === 'delete-section') openModal('delSec', target.dataset.section);
            else if (action === 'edit-section') openModal('editSec', target.dataset.section);
            else if (action === 'new-link') openModal('newLink', target.dataset.section);
            else if (action === 'delete-link') openModal('delLink', target.dataset.section, target.dataset.link);
            else if (action === 'edit-link') openModal('editLink', target.dataset.section, target.dataset.link, target.dataset.url);
            else if (action === 'reset-swipe') resetSwipe(target);
            
            // Modal
            else if (action === 'close-modal') closeModal();
            else if (action === 'confirm-new-section') addSection();
            else if (action === 'confirm-new-link') addLink(target.dataset.section);
            else if (action === 'confirm-edit-section') editSection(target.dataset.old);
            else if (action === 'confirm-edit-link') editLink(target.dataset.section, target.dataset.old);
            else if (action === 'confirm-delete-section') deleteSection(target.dataset.section);
            else if (action === 'confirm-delete-link') deleteLink(target.dataset.section, target.dataset.link);
            
            // Ajustes
            else if (action === 'restore-item') restoreItem(parseInt(target.dataset.index));
            else if (action === 'ask-delete') askDelete(parseInt(target.dataset.index));
            else if (action === 'confirm-del-yes') confirmDelete(true);
            else if (action === 'confirm-del-no') confirmDelete(false);
            else if (action === 'export-nav') exportJSON('cfg');
            else if (action === 'import-nav') importJSON('cfg');
            else if (action === 'save-nav') saveJSONFromEditor('cfg');
            else if (action === 'copy-nav') copyToClipboard('json-nav');
            else if (action === 'export-hist') exportJSON('hist');
            else if (action === 'import-hist') importJSON('hist');
            else if (action === 'save-hist') saveJSONFromEditor('hist');
            else if (action === 'copy-hist') copyToClipboard('json-hist');
        });

        // Toggle de sección
        document.addEventListener('click', (e) => {
            const toggle = e.target.closest('[data-section-toggle]');
            if (toggle) {
                const title = toggle.dataset.sectionToggle;
                state.sectionStates[title] = !state.sectionStates[title];
                save();
                renderUI();
            }
        });

        // Clic en enlaces
        document.addEventListener('click', (e) => {
            const link = e.target.closest('.link-item');
            if (link && link.dataset.url) {
                e.preventDefault();
                let url = link.dataset.url.trim();
                if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
                window.location.href = url;
            }
        });

        // Teclado: Escape para cerrar modales, Tab para ajustes
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && DOM.modal.style.display === 'flex') {
                closeModal();
            }
            if (e.key === 'Tab' && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) {
                e.preventDefault();
                toggleSettings();
            }
        });
    }

    function resetSwipe(btn) {
        const wrapper = btn.closest('.swipe-wrapper');
        if (wrapper) {
            wrapper.style.transition = 'transform 0.35s cubic-bezier(0.2, 1, 0.3, 1)';
            wrapper.style.transform = 'translateX(0)';
            delete wrapper.dataset.isSwiped;
        }
    }

    // ------------------------------------------------------------
    // 1.10. EXPOSICIÓN PÚBLICA
    // ------------------------------------------------------------
    function exposePublicMethods() {
        window.OlauncherCore = {
            // Necesarios para módulos externos
            DOM,
            state,
            STORAGE_KEYS,
            updateOrder,
            toggleSettings,
            openModal,
            closeModal,
            updateSettingsView,
            resetSwipe,
            // Para suggestions.js
            getState: () => state
        };
    }

    return { init };
})();

// ================================================================
// MÓDULO 2: DETECCIÓN DE DISPOSITIVO Y CARGA DE MÓDULOS
// ================================================================
(function() {
    const ua = navigator.userAgent;
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet|Silk/i.test(ua);
    const deviceType = isMobile ? 'mobile' : 'desktop';
    console.log(`📱 Dispositivo: ${deviceType}`);
    document.body.classList.add(`device-${deviceType}`);
    OlauncherCore.init(deviceType);
})();
