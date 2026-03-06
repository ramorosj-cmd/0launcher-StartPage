// ================================================================
// desktop.js - Comportamientos específicos para escritorio
// ================================================================

(function() {
    if (!window.OlauncherCore) {
        console.error('❌ desktop.js: OlauncherCore no encontrado');
        return;
    }

    const core = window.OlauncherCore;
    console.log('💻 Módulo escritorio cargado');

    // ================================================================
    // VARIABLES DE ESTADO
    // ================================================================
    let lastOpenedWrapper = null;
    let draggedItem = null;
    let dropContainer = null;
    let dragStartX = 0, dragStartY = 0;
    const dragThreshold = 5; // píxeles de movimiento para iniciar arrastre
    let isDragging = false;
    let savedSectionStates = null; // Guarda el estado de las secciones antes del drag

    // ================================================================
    // FUNCIONES PARA ABRIR/CERRAR PANEL DE CONFIGURACIÓN
    // ================================================================
    function togglePanel(wrapper) {
        if (!wrapper) return;
        const isOpen = wrapper.dataset.isSwiped === "true";
        if (isOpen) {
            wrapper.style.transition = 'transform 0.35s cubic-bezier(0.2, 1, 0.3, 1)';
            wrapper.style.transform = 'translateX(0)';
            delete wrapper.dataset.isSwiped;
            if (lastOpenedWrapper === wrapper) lastOpenedWrapper = null;
        } else {
            if (lastOpenedWrapper && lastOpenedWrapper !== wrapper) {
                lastOpenedWrapper.style.transition = 'transform 0.35s cubic-bezier(0.2, 1, 0.3, 1)';
                lastOpenedWrapper.style.transform = 'translateX(0)';
                delete lastOpenedWrapper.dataset.isSwiped;
            }
            wrapper.style.transition = 'transform 0.35s cubic-bezier(0.2, 1, 0.3, 1)';
            wrapper.style.transform = 'translateX(-100vw)';
            wrapper.dataset.isSwiped = "true";
            lastOpenedWrapper = wrapper;
        }
    }

    // ================================================================
    // SISTEMA DE RASTREO DE TECLAS
    // ================================================================
    const pressedKeys = {
        _keys: new Set(),
        add(keyCode) { this._keys.add(keyCode); },
        delete(keyCode) { this._keys.delete(keyCode); },
        has(keyCode) { return this._keys.has(keyCode); },
        getAll() { return Array.from(this._keys); },
        clear() { this._keys.clear(); }
    };

    // ================================================================
    // MANEJO DE TECLADO
    // ================================================================
    function handleKeyDown(e) {
        pressedKeys.add(e.code);
        if (e.key === 'Escape') {
            e.preventDefault();
            if (lastOpenedWrapper) {
                togglePanel(lastOpenedWrapper);
            } else {
                hideContextMenu();
                if (core.DOM.modal.style.display === 'flex') core.closeM();
            }
        }
        if (e.key === 'Tab' && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) {
            e.preventDefault();
            core.toggleSettings();
        }
        if (e.ctrlKey && (e.key === 'b' || e.key === 'f')) {
            e.preventDefault();
            document.getElementById('search-input')?.focus();
        }
    }

    function handleKeyUp(e) {
        pressedKeys.delete(e.code);
    }

    // ================================================================
    // MENÚ CONTEXTUAL PERSONALIZADO
    // ================================================================
    function createContextMenu() {
        if (document.getElementById('desktop-context-menu')) return;
        const menu = document.createElement('div');
        menu.id = 'desktop-context-menu';
        menu.className = 'context-menu';
        menu.style.cssText = `
            position: fixed; display: none; z-index: 10000; min-width: 200px;
            padding: 8px 0; background: rgba(20,20,20,0.8); backdrop-filter: blur(15px);
            border: 1px solid rgba(255,255,255,0.15); border-radius: 8px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.5); color: #fff; font-size: 14px;
        `;
        menu.innerHTML = `
            <div class="context-menu-item" data-action="reload">🔄 Recargar</div>
            <div class="context-menu-item" data-action="inspector">🔍 Inspeccionar</div>
            <div class="context-menu-divider"></div>
            <div class="context-menu-item" data-action="settings">⚙️ Ajustes</div>
        `;
        document.body.appendChild(menu);
        const style = document.createElement('style');
        style.textContent = `
            .context-menu-item { padding: 8px 20px; cursor: pointer; }
            .context-menu-item:hover { background: rgba(255,255,255,0.1); }
            .context-menu-divider { height: 1px; margin: 8px 0; background: rgba(255,255,255,0.1); }
        `;
        document.head.appendChild(style);
    }

    function hideContextMenu() {
        const menu = document.getElementById('desktop-context-menu');
        if (menu) menu.style.display = 'none';
    }

    function handleContextMenuClick(e) {
        const target = e.target.closest('.context-menu-item');
        if (!target) return;
        const action = target.dataset.action;
        if (action === 'reload') window.location.reload();
        else if (action === 'inspector') alert('Abre herramientas con F12');
        else if (action === 'settings') core.toggleSettings();
        hideContextMenu();
    }

    // ================================================================
    // MANEJO UNIFICADO DE CONTEXTMENU
    // ================================================================
    function handleContextMenu(e) {
        const wrapper = e.target.closest('.swipe-wrapper');
        if (wrapper) {
            if (wrapper.dataset.isSwiped === "true") {
                e.preventDefault();
                togglePanel(wrapper);
                return;
            } else {
                const target = e.target.closest('.sec-title, .link-item');
                if (target) {
                    e.preventDefault();
                    togglePanel(wrapper);
                    return;
                }
            }
        }
        e.preventDefault();
        createContextMenu();
        const menu = document.getElementById('desktop-context-menu');
        if (!menu) return;
        menu.style.left = e.pageX + 'px';
        menu.style.top = e.pageY + 'px';
        menu.style.display = 'block';
        const rect = menu.getBoundingClientRect();
        if (rect.right > window.innerWidth) menu.style.left = (window.innerWidth - rect.width - 10) + 'px';
        if (rect.bottom > window.innerHeight) menu.style.top = (window.innerHeight - rect.height - 10) + 'px';
    }

    // ================================================================
    // DRAG & DROP MEJORADO (SOLO EN HANDLES Y BOTÓN IZQUIERDO)
    // CON CIERRE TEMPORAL DE SECCIONES Y RESTAURACIÓN VISUAL
    // ================================================================
    function onMouseDown(e) {
        // Solo botón izquierdo del ratón
        if (e.button !== 0) return;

        const handle = e.target.closest('.pro-handle-sec, .pro-handle-link');
        if (!handle) return;

        e.preventDefault(); // Evita selección de texto

        dragStartX = e.clientX;
        dragStartY = e.clientY;
        isDragging = false;

        if (handle.classList.contains('pro-handle-sec')) {
            draggedItem = handle.closest('.section-group');
            dropContainer = core.DOM.viewport;
        } else {
            draggedItem = handle.closest('.swipe-wrapper');
            dropContainer = draggedItem?.closest('.links-container');
        }

        if (!draggedItem || !dropContainer) {
            draggedItem = null;
            return;
        }

        // Añadir listeners globales
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        window.addEventListener('mouseleave', onWindowMouseLeave);
    }

    function onMouseMove(e) {
        if (!draggedItem) return;
        e.preventDefault();

        // Si el botón ya no está presionado, finalizar
        if (e.buttons === 0) {
            onMouseUp(e);
            return;
        }

        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (!isDragging && distance > dragThreshold) {
            isDragging = true;

            // --- Guardar estado de secciones y cerrarlas todas ---
            savedSectionStates = { ...core.state.sectionStates };
            // Cerrar visualmente todas las secciones
            document.querySelectorAll('.links-container').forEach(container => {
                container.classList.remove('active');
            });
            // Actualizar el estado para que coincida
            Object.keys(core.state.sectionStates).forEach(key => {
                core.state.sectionStates[key] = false;
            });

            // Añadir clase dragging al elemento arrastrado
            draggedItem.classList.add('dragging');
            draggedItem.style.transition = 'none';
        }

        if (isDragging) {
            const after = getDragAfterElement(dropContainer, e.clientY, '.section-group, .swipe-wrapper');
            if (after) dropContainer.insertBefore(draggedItem, after);
            else dropContainer.appendChild(draggedItem);
        }
    }

    function onMouseUp(e) {
        if (!draggedItem) return;
        e.preventDefault();

        if (isDragging) {
            // Restaurar el estado de las secciones visualmente
            if (savedSectionStates) {
                // Recorrer todas las secciones y aplicar la clase active según el estado guardado
                document.querySelectorAll('.section-group').forEach(section => {
                    const title = section.querySelector('.sec-title')?.innerText.trim();
                    if (title && savedSectionStates.hasOwnProperty(title)) {
                        const container = section.querySelector('.links-container');
                        if (container) {
                            if (savedSectionStates[title]) {
                                container.classList.add('active');
                            } else {
                                container.classList.remove('active');
                            }
                        }
                    }
                });
                // Restaurar el estado en el core
                core.state.sectionStates = savedSectionStates;
                savedSectionStates = null;
            }
            // Quitar estilos de arrastre
            draggedItem.style.transition = '';
            draggedItem.classList.remove('dragging');
            // Actualizar el orden en el estado (sin re-renderizar)
            core.updateOrder();
        }

        // Limpiar estado
        draggedItem = null;
        dropContainer = null;
        isDragging = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        window.removeEventListener('mouseleave', onWindowMouseLeave);
    }

    function onWindowMouseLeave() {
        if (draggedItem) {
            onMouseUp(new MouseEvent('mouseup'));
        }
    }

    function getDragAfterElement(container, y, selector) {
        const elements = [...container.querySelectorAll(`${selector}:not(.dragging)`)];
        return elements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            return (offset < 0 && offset > closest.offset) ? { offset, element: child } : closest;
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    function attachDragDrop() {
        document.removeEventListener('mousedown', onMouseDown);
        document.addEventListener('mousedown', onMouseDown);
    }

    // ================================================================
    // CLICK EN ENLACES
    // ================================================================
    function attachClickToLinks() {
        document.querySelectorAll('.link-item').forEach(el => {
            el.removeEventListener('click', desktopClickHandler);
            el.addEventListener('click', desktopClickHandler);
        });
    }

    function desktopClickHandler(e) {
        e.preventDefault();
        const url = e.currentTarget.dataset.url;
        if (url) {
            let targetUrl = url.trim();
            if (!/^https?:\/\//i.test(targetUrl)) targetUrl = 'https://' + targetUrl;
            window.location.href = targetUrl;
        }
    }

    // ================================================================
    // INICIALIZACIÓN
    // ================================================================
    function initDesktopEvents() {
        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('keyup', handleKeyUp);
        window.addEventListener('blur', () => pressedKeys.clear());
        document.addEventListener('contextmenu', handleContextMenu);
        document.addEventListener('click', hideContextMenu);
        document.addEventListener('scroll', hideContextMenu);
        document.addEventListener('click', handleContextMenuClick);
        attachDragDrop();
        attachClickToLinks();
        const style = document.createElement('style');
        style.textContent = `
            .link-item:hover { background: rgba(255,255,255,0.1); }
            .opt-btn:hover { opacity: 1; transform: scale(1.1); }
        `;
        document.head.appendChild(style);
    }

    window.addEventListener('uirendered', () => {
        attachClickToLinks();
    });

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(initDesktopEvents, 50);
    } else {
        document.addEventListener('DOMContentLoaded', initDesktopEvents);
    }
})();
