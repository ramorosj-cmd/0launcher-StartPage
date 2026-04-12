// ================================================================
// MÓDULO 4: INTERACCIONES PARA ESCRITORIO
// ================================================================
(function() {
    if (!window.OlauncherCore) return;
    const core = window.OlauncherCore;
    console.log('💻 Módulo escritorio cargado');

    // ------------------------------------------------------------
    // 4.1. VARIABLES DE ESTADO
    // ------------------------------------------------------------
    let lastOpenedWrapper = null;
    let draggedItem = null;
    let dropContainer = null;
    let dragStartX = 0, dragStartY = 0;
    let isDragging = false;
    let savedSectionStates = null;
    const dragThreshold = 5;

    // ------------------------------------------------------------
    // 4.2. GESTIÓN DE PANELES SWIPE
    // ------------------------------------------------------------
    function togglePanel(wrapper) {
        if (!wrapper) return;
        const isOpen = wrapper.dataset.isSwiped === 'true';
        if (isOpen) {
            wrapper.style.transform = 'translateX(0)';
            delete wrapper.dataset.isSwiped;
            if (lastOpenedWrapper === wrapper) lastOpenedWrapper = null;
        } else {
            if (lastOpenedWrapper && lastOpenedWrapper !== wrapper) {
                lastOpenedWrapper.style.transform = 'translateX(0)';
                delete lastOpenedWrapper.dataset.isSwiped;
            }
            wrapper.style.transform = 'translateX(-100vw)';
            wrapper.dataset.isSwiped = 'true';
            lastOpenedWrapper = wrapper;
        }
    }

    // ------------------------------------------------------------
    // 4.3. MENÚ CONTEXTUAL
    // ------------------------------------------------------------
    function createContextMenu() {
        if (document.getElementById('desktop-context-menu')) return;
        const menu = document.createElement('div');
        menu.id = 'desktop-context-menu';
        menu.className = 'context-menu';
        menu.innerHTML = `
            <div class="context-menu-item" data-action="reload">🔄 Recargar</div>
            <div class="context-menu-item" data-action="settings">⚙️ Ajustes</div>
        `;
        document.body.appendChild(menu);
    }

    function hideContextMenu() {
        const menu = document.getElementById('desktop-context-menu');
        if (menu) menu.style.display = 'none';
    }

    function handleContextMenu(e) {
        const wrapper = e.target.closest('.swipe-wrapper');
        if (wrapper) {
            if (wrapper.dataset.isSwiped === 'true') {
                e.preventDefault();
                togglePanel(wrapper);
                return;
            }
            if (e.target.closest('.sec-title, .link-item')) {
                e.preventDefault();
                togglePanel(wrapper);
                return;
            }
        }
        e.preventDefault();
        createContextMenu();
        const menu = document.getElementById('desktop-context-menu');
        menu.style.left = e.pageX + 'px';
        menu.style.top = e.pageY + 'px';
        menu.style.display = 'block';
        const rect = menu.getBoundingClientRect();
        if (rect.right > window.innerWidth) menu.style.left = (window.innerWidth - rect.width - 10) + 'px';
        if (rect.bottom > window.innerHeight) menu.style.top = (window.innerHeight - rect.height - 10) + 'px';
    }

    // ------------------------------------------------------------
    // 4.4. DRAG & DROP
    // ------------------------------------------------------------
    function onMouseDown(e) {
        if (e.button !== 0) return;
        const handle = e.target.closest('.pro-handle-sec, .pro-handle-link');
        if (!handle) return;
        e.preventDefault();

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

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    }

    function onMouseMove(e) {
        if (!draggedItem) return;
        if (e.buttons === 0) return onMouseUp(e);

        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        const distance = Math.sqrt(dx*dx + dy*dy);

        if (!isDragging && distance > dragThreshold) {
            isDragging = true;
            if (draggedItem.classList.contains('section-group')) {
                savedSectionStates = { ...core.state.sectionStates };
                document.querySelectorAll('.links-container').forEach(c => c.classList.remove('active'));
                Object.keys(core.state.sectionStates).forEach(k => core.state.sectionStates[k] = false);
            }
            draggedItem.classList.add('dragging');
            draggedItem.style.transition = 'none';
        }

        if (isDragging) {
            const after = getDragAfterElement(dropContainer, e.clientY);
            if (after) dropContainer.insertBefore(draggedItem, after);
            else dropContainer.appendChild(draggedItem);
        }
    }

    function onMouseUp(e) {
        if (!draggedItem) return;

        if (isDragging) {
            if (savedSectionStates) {
                document.querySelectorAll('.section-group').forEach(section => {
                    const title = section.querySelector('.sec-title')?.textContent.trim();
                    if (title && savedSectionStates[title]) {
                        section.querySelector('.links-container')?.classList.add('active');
                    }
                });
                core.state.sectionStates = savedSectionStates;
                savedSectionStates = null;
            }
            draggedItem.style.transition = '';
            draggedItem.classList.remove('dragging');
            core.updateOrder();
        }

        draggedItem = null;
        isDragging = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }

    function getDragAfterElement(container, y) {
        const elements = [...container.querySelectorAll('.section-group:not(.dragging), .swipe-wrapper:not(.dragging)')];
        return elements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            return (offset < 0 && offset > closest.offset) ? { offset, element: child } : closest;
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    // ------------------------------------------------------------
    // 4.5. INICIALIZACIÓN
    // ------------------------------------------------------------
    function init() {
        document.addEventListener('contextmenu', handleContextMenu);
        document.addEventListener('click', hideContextMenu);
        document.addEventListener('mousedown', onMouseDown);
        window.addEventListener('uirendered', () => {});
        console.log('✅ Eventos de escritorio adjuntados');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
