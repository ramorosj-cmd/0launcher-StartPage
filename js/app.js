// ================================================================
// core+app.js - Núcleo unificado con detección de dispositivo
// ================================================================
const OlauncherCore = {
    // Elementos DOM
    DOM: {
        viewport: document.getElementById('viewport'),
        modal: document.getElementById('modal-container'),
        historyList: document.getElementById('history-list'),
        confirmPanel: document.getElementById('confirm-panel'),
        delTargetName: document.getElementById('del-target-name'),
        jsonNav: document.getElementById('json-nav'),
        jsonHist: document.getElementById('json-hist')
    },

    // Estado
    state: {
        data: [],
        deletedItems: [],
        sectionStates: {},
        itemPendingDel: null,
        deviceType: 'desktop' // Se actualizará desde app.js
    },

    STORAGE_KEYS: {
        CFG: 'olauncher_cfg',
        DELETED: 'olauncher_deleted',
        STATES: 'olauncher_states'
    },

    defaultData: [
        { title: 'SOCIAL', links: [{ n: 'WhatsApp', u: 'https://web.whatsapp.com' }, { n: 'Instagram', u: 'https://instagram.com' }] },
        { title: 'TRABAJO', links: [{ n: 'Correo', u: 'https://mail.google.com' }] }
    ],

    // Inicialización (llamada desde app.js)
    init(deviceType) {
        this.state.deviceType = deviceType;
        this.loadFromStorage();
        this.renderUI();
        this.exposePublicMethods();
        console.log(`⚙️ Core iniciado para ${deviceType}`);
    },

    loadFromStorage() {
        this.state.data = JSON.parse(localStorage.getItem(this.STORAGE_KEYS.CFG)) || this.defaultData;
        this.state.deletedItems = JSON.parse(localStorage.getItem(this.STORAGE_KEYS.DELETED)) || [];
        this.state.sectionStates = JSON.parse(localStorage.getItem(this.STORAGE_KEYS.STATES)) || {};
    },

    save() {
        localStorage.setItem(this.STORAGE_KEYS.CFG, JSON.stringify(this.state.data));
        localStorage.setItem(this.STORAGE_KEYS.DELETED, JSON.stringify(this.state.deletedItems));
        localStorage.setItem(this.STORAGE_KEYS.STATES, JSON.stringify(this.state.sectionStates));
    },

    exposePublicMethods() {
        const methods = [
            'toggleSettings', 'ctrlModal', 'closeM', 'opAddSec', 'opAddLink',
            'opEditSec', 'opEditLink', 'opDelSec', 'opDelLink',
            'restoreItem', 'askDel', 'confirmDel', 'exp', 'imp', 'saveJson',
            'copyToClipboard', 'toggleSec', 'resetSwipe'
        ];
        methods.forEach(m => window[m] = this[m].bind(this));
    },

    renderUI() {
        if (!this.DOM.viewport) return;
        this.DOM.viewport.innerHTML = this.state.data.map(sec => this.renderSection(sec)).join('');
        // Los eventos específicos (gestos) se adjuntan desde mobile.js o desktop.js
        // Disparamos un evento personalizado para que los módulos sepan que el UI se ha renderizado
        window.dispatchEvent(new CustomEvent('uirendered'));
    },

    renderSection(sec) {
        return `
            <div class="section-group">
                <div class="swipe-wrapper">
                    <div class="content-box">
                        <div class="sec-title"
                            onclick="window.toggleSec('${sec.title}')">
                            ${sec.title}
                        </div>
                    </div>
                    <div class="glass-panel">
                        <div class="opt-btn" onclick="window.ctrlModal('delSec', '${sec.title}')">✕</div>
                        <div class="opt-btn" onclick="window.ctrlModal('newLink', '${sec.title}')">＋</div>
                        <div class="opt-btn" onclick="window.ctrlModal('editSec', '${sec.title}')"><span class="pencil-mod">✐</span></div>
                        <div class="opt-btn pro-handle-sec">⠿</div>
                        <div class="opt-btn" onclick="window.resetSwipe(this)">—</div>
                    </div>
                </div>
                <div class="links-container ${this.state.sectionStates[sec.title] ? 'active' : ''}">
                    ${sec.links.map(l => this.renderLink(sec.title, l)).join('')}
                </div>
            </div>
        `;
    },

    renderLink(secTitle, link) {
        const linkId = `link-${Math.random().toString(36).substr(2, 9)}`;
        return `
            <div class="swipe-wrapper">
                <div class="content-box">
                    <div id="${linkId}" class="link-item" data-url="${link.u}">${link.n}</div>
                </div>
                <div class="glass-panel">
                    <div class="opt-btn" onclick="window.ctrlModal('delLink', '${secTitle}', '${link.n}')">✕</div>
                    <div class="opt-btn" onclick="window.ctrlModal('editLink', '${secTitle}', '${link.n}', '${link.u}')"><span class="pencil-mod">✐</span></div>
                    <div class="opt-btn pro-handle-link">⠿</div>
                    <div class="opt-btn" onclick="window.resetSwipe(this)">—</div>
                </div>
            </div>
        `;
    },

    // Funciones comunes (modales, ajustes, drag & drop, etc.)
    toggleSec(title) {
        this.state.sectionStates[title] = !this.state.sectionStates[title];
        this.save();
        this.renderUI();
    },

    resetSwipe(btnEl) {
        const wrapper = btnEl.closest('.swipe-wrapper');
        if (wrapper) {
            wrapper.style.transition = 'transform 0.35s cubic-bezier(0.2, 1, 0.3, 1)';
            wrapper.style.transform = 'translateX(0)';
            delete wrapper.dataset.isSwiped;
        }
    },

    ctrlModal(type, v1 = '', v2 = '', v3 = '') {
        document.body.classList.add('modal-open');
        let html = '';
        switch (type) {
            case 'newSec':
                html = `<div class="modal-card"><h3>NUEVA SECCION</h3><input id="q1"><div class="modal-actions"><span onclick="window.closeM()">ATRAS</span><span onclick="window.opAddSec()">CREAR</span></div></div>`;
                break;
            case 'newLink':
                html = `<div class="modal-card"><h3>LINK EN ${v1}</h3><input id="q1" placeholder="NOMBRE"><input id="q2" placeholder="URL"><div class="modal-actions"><span onclick="window.closeM()">ATRAS</span><span onclick="window.opAddLink('${v1}')">ANADIR</span></div></div>`;
                break;
            case 'editSec':
                html = `<div class="modal-card"><h3>RENOMBRAR</h3><input id="q1" value="${v1}"><div class="modal-actions"><span onclick="window.closeM()">ATRAS</span><span onclick="window.opEditSec('${v1}')">OK</span></div></div>`;
                break;
            case 'editLink':
                html = `<div class="modal-card"><h3>EDITAR</h3><input id="q1" value="${v2}"><input id="q2" value="${v3}"><div class="modal-actions"><span onclick="window.closeM()">ATRAS</span><span onclick="window.opEditLink('${v1}','${v2}')">OK</span></div></div>`;
                break;
            case 'delSec':
                html = `<div class="modal-card"><h3>¿BORRAR ${v1}?</h3><div class="modal-actions"><span onclick="window.closeM()">NO</span><span onclick="window.opDelSec('${v1}')">SI</span></div></div>`;
                break;
            case 'delLink':
                html = `<div class="modal-card"><h3>¿BORRAR ${v2}?</h3><div class="modal-actions"><span onclick="window.closeM()">NO</span><span onclick="window.opDelLink('${v1}','${v2}')">SI</span></div></div>`;
                break;
        }
        if (this.DOM.modal) {
            this.DOM.modal.innerHTML = html;
            this.DOM.modal.style.display = 'flex';
        }
    },

    closeM() {
        if (this.DOM.modal) {
            this.DOM.modal.style.display = 'none';
            this.DOM.modal.innerHTML = '';
        }
        document.body.classList.remove('modal-open');
    },

    opAddSec() {
        const v = document.getElementById('q1')?.value;
        if (v) {
            this.state.data.push({ title: v, links: [] });
            this.finishModal();
        }
    },

    opAddLink(secTitle) {
        const n = document.getElementById('q1')?.value;
        const u = document.getElementById('q2')?.value;
        if (n && u) {
            const sec = this.state.data.find(s => s.title === secTitle);
            if (sec) sec.links.push({ n, u });
            this.finishModal();
        }
    },

    opEditSec(oldTitle) {
        const v = document.getElementById('q1')?.value;
        if (v) {
            const sec = this.state.data.find(s => s.title === oldTitle);
            if (sec) sec.title = v;
            this.finishModal();
        }
    },

    opEditLink(secTitle, oldName) {
        const n = document.getElementById('q1')?.value;
        const u = document.getElementById('q2')?.value;
        if (n && u) {
            const sec = this.state.data.find(s => s.title === secTitle);
            if (sec) {
                const link = sec.links.find(l => l.n === oldName);
                if (link) {
                    link.n = n;
                    link.u = u;
                }
            }
            this.finishModal();
        }
    },

    opDelSec(title) {
        const index = this.state.data.findIndex(s => s.title === title);
        if (index !== -1) {
            this.state.deletedItems.unshift({ type: 'sec', content: this.state.data[index] });
            this.state.data.splice(index, 1);
            this.finishModal();
        }
    },

    opDelLink(secTitle, linkName) {
        const sec = this.state.data.find(s => s.title === secTitle);
        if (sec) {
            const index = sec.links.findIndex(l => l.n === linkName);
            if (index !== -1) {
                this.state.deletedItems.unshift({ type: 'link', content: sec.links[index], parent: secTitle });
                sec.links.splice(index, 1);
                this.finishModal();
            }
        }
    },

    finishModal() {
        this.save();
        this.closeM();
        this.renderUI();
        this.updateSettingsView();
    },

    toggleSettings() {
        const isOpen = document.body.classList.toggle('settings-open');
        if (isOpen) this.updateSettingsView();
    },

    updateSettingsView() {
        if (this.DOM.jsonNav) this.DOM.jsonNav.innerText = JSON.stringify(this.state.data, null, 2);
        if (this.DOM.jsonHist) this.DOM.jsonHist.innerText = JSON.stringify(this.state.deletedItems, null, 2);
        if (this.DOM.historyList) {
            if (this.state.deletedItems.length === 0) {
                this.DOM.historyList.innerHTML = '<div class="empty-msg" style="color:white">VACIO</div>';
            } else {
                this.DOM.historyList.innerHTML = this.state.deletedItems.map((item, idx) => {
                    if (!item || !item.content) return '';
                    const tag = item.type === 'sec' ? '(SEC)' : '(ENL)';
                    const name = item.content.title || item.content.n || '?';
                    const safeName = name.replace(/'/g, "\\'");
                    return `
                        <div class="hist-row">
                            <div class="hist-info">
                                <span class="hist-tag">${tag}</span>
                                <span class="hist-name">${name}</span>
                            </div>
                            <div class="hist-opts">
                                <span class="hist-action-btn" onclick="window.restoreItem(${idx})">restaurar</span>
                                <span class="hist-action-btn" onclick="window.askDel(${idx})">borrar</span>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }
    },

    restoreItem(index) {
        const item = this.state.deletedItems[index];
        if (item.type === 'sec') {
            this.state.data.push(item.content);
        } else {
            let parentSec = this.state.data.find(s => s.title === item.parent);
            if (!parentSec) {
                parentSec = { title: item.parent, links: [] };
                this.state.data.push(parentSec);
            }
            parentSec.links.push(item.content);
        }
        this.state.deletedItems.splice(index, 1);
        this.save();
        this.renderUI();
        this.updateSettingsView();
    },

    askDel(index) {
        this.state.itemPendingDel = index;
        const item = this.state.deletedItems[index];
        const name = item.content.title || item.content.n;
        if (this.DOM.delTargetName) this.DOM.delTargetName.innerText = name.toUpperCase();
        if (this.DOM.confirmPanel) this.DOM.confirmPanel.style.display = 'block';
    },

    confirmDel(isSure) {
        if (this.DOM.confirmPanel) this.DOM.confirmPanel.style.display = 'none';
        if (isSure && this.state.itemPendingDel !== null) {
            this.state.deletedItems.splice(this.state.itemPendingDel, 1);
            this.save();
            this.updateSettingsView();
        }
        this.state.itemPendingDel = null;
        if (this.DOM.delTargetName) this.DOM.delTargetName.innerText = '...';
    },

    exp(type) {
        const content = type === 'cfg' ? this.state.data : this.state.deletedItems;
        const name = type === 'cfg' ? 'olauncher_nav.json' : 'olauncher_hist.json';
        const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
    },

    imp(type) {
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
                    if (!Array.isArray(parsed)) throw new Error('Formato inválido (se esperaba un array)');
                    if (type === 'cfg') {
                        if (parsed.every(item => item.title !== undefined && Array.isArray(item.links))) {
                            this.state.data = parsed;
                        } else throw new Error('Estructura de navegación incorrecta');
                    } else {
                        this.state.deletedItems = parsed;
                    }
                    this.save();
                    this.renderUI();
                    this.updateSettingsView();
                    alert('IMPORTACIÓN EXITOSA');
                } catch (err) {
                    alert(`ERROR: ${err.message}`);
                }
            };
            reader.readAsText(file);
        };
        input.click();
    },

    saveJson(type) {
        const id = type === 'cfg' ? 'json-nav' : 'json-hist';
        const el = document.getElementById(id);
        if (!el) return;
        const raw = el.innerText.trim();
        try {
            const parsed = JSON.parse(raw);
            if (type === 'cfg') {
                if (!Array.isArray(parsed) || !parsed.every(item => item.title !== undefined && Array.isArray(item.links))) {
                    throw new Error('Estructura inválida');
                }
                this.state.data = parsed;
            } else {
                if (!Array.isArray(parsed)) throw new Error('Se esperaba un array');
                this.state.deletedItems = parsed;
            }
            this.save();
            this.renderUI();
            this.updateSettingsView();
            alert('JSON GUARDADO CORRECTAMENTE');
        } catch (err) {
            alert(`ERROR: ${err.message}`);
        }
    },

    copyToClipboard(id) {
        const el = document.getElementById(id);
        if (!el) return;
        navigator.clipboard.writeText(el.innerText)
            .then(() => alert('JSON COPIADO'))
            .catch(() => alert('ERROR: NO SE PUDO COPIAR'));
    }
};

window.OlauncherCore = OlauncherCore;

// ================================================================
// app.js - Detector de dispositivo y cargador de módulos (integrado)
// ================================================================
(function() {
    const ua = navigator.userAgent;
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet|Silk/i.test(ua);
    const deviceType = isMobile ? 'mobile' : 'desktop';
    console.log(`📱 Dispositivo detectado: ${deviceType === 'mobile' ? 'Móvil/Tablet' : 'Escritorio'}`);
    document.body.classList.add(`device-${deviceType}`);

    // Inicializar el core directamente (ya está definido)
    window.OlauncherCore.init(deviceType);
})();
