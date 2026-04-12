// ================================================================
// MÓDULO 5: INTERACCIONES PARA MÓVIL (TÁCTIL)
// ================================================================
(function() {
    if (!window.OlauncherCore) return;
    const core = window.OlauncherCore;
    console.log('📱 Módulo móvil cargado');

    // ------------------------------------------------------------
    // 5.1. VARIABLES DE ESTADO
    // ------------------------------------------------------------
    let lastOpenedWrapper = null;
    let draggedItem = null;
    let dropContainer = null;
    let touchStartX = 0, touchStartY = 0;
    let isDragging = false;
    let savedSectionStates = null;
    let longPressTimer = null;
    let isLongPress = false;
    const dragThreshold = 5;

    // ------------------------------------------------------------
    // 5.2. GESTIÓN DE PANELES SWIPE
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
    // 5.3. LONG PRESS
    // ------------------------------------------------------------
    function startLongPress(wrapper) {
        if (isDragging) return;
        longPressTimer = setTimeout(() => {
            isLongPress = true;
            if (navigator.vibrate) navigator.vibrate(50);
            togglePanel(wrapper);
        }, 600);
    }

    function cancelLongPress() {
        clearTimeout(longPressTimer);
        longPressTimer = null;
        isLongPress = false;
    }

    // ------------------------------------------------------------
    // 5.4. MANEJO TÁCTIL
    // ------------------------------------------------------------
    function handleTouchStart(e) {
        if (e.touches.length > 1) return;
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        isDragging = false;
        isLongPress = false;

        const handle = e.target.closest('.pro-handle-sec, .pro-handle-link');
        const link = e.target.closest('.link-item');
        const secTitle = e.target.closest('.sec-title');

        if (link || secTitle) {
            e.preventDefault(); // Evitar menú contextual del sistema
            const wrapper = (link || secTitle).closest('.swipe-wrapper');
            if (wrapper) startLongPress(wrapper);
        }

        if (handle) {
            e.preventDefault();
            if (handle.classList.contains('pro-handle-sec')) {
                draggedItem = handle.closest('.section-group');
                dropContainer = core.DOM.viewport;
            } else {
                draggedItem = handle.closest('.swipe-wrapper');
                dropContainer = draggedItem?.closest('.links-container');
            }
            if (!draggedItem || !dropContainer) draggedItem = null;
        }

        document.addEventListener('touchmove', handleTouchMove, { passive: false });
        document.addEventListener('touchend', handleTouchEnd);
        document.addEventListener('touchcancel', handleTouchCancel);
    }

    function handleTouchMove(e) {
        if (!draggedItem && !longPressTimer) return;
        const touch = e.touches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        const distance = Math.sqrt(dx*dx + dy*dy);

        if (draggedItem && !isDragging && distance > dragThreshold) {
            isDragging = true;
            cancelLongPress();
            if (draggedItem.classList.contains('section-group')) {
                savedSectionStates = { ...core.state.sectionStates };
                document.querySelectorAll('.links-container').forEach(c => c.classList.remove('active'));
                Object.keys(core.state.sectionStates).forEach(k => core.state.sectionStates[k] = false);
            }
            draggedItem.classList.add('dragging');
            draggedItem.style.transition = 'none';
            e.preventDefault();
        }

        if (longPressTimer && distance > dragThreshold) {
            cancelLongPress();
        }

        if (isDragging && draggedItem) {
            e.preventDefault();
            const after = getDragAfterElement(dropContainer, touch.clientY);
            if (after) dropContainer.insertBefore(draggedItem, after);
            else dropContainer.appendChild(draggedItem);
        }
    }

    function handleTouchEnd(e) {
        if (isLongPress) {
            cancelLongPress();
            cleanupDrag();
            removeListeners();
            return;
        }

        if (isDragging && draggedItem) {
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
        } else {
            // Si no fue arrastre ni long press, manejar clic normal (ya se maneja por delegación global)
        }

        cleanupDrag();
        removeListeners();
    }

    function handleTouchCancel(e) {
        cleanupDrag();
        removeListeners();
    }

    function removeListeners() {
        document.removeEventListener('touchmove', handleTouchMove);
        document.removeEventListener('touchend', handleTouchEnd);
        document.removeEventListener('touchcancel', handleTouchCancel);
    }

    function cleanupDrag() {
        draggedItem = null;
        isDragging = false;
        cancelLongPress();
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
    // 5.5. INICIALIZACIÓN
    // ------------------------------------------------------------
    function init() {
        document.addEventListener('touchstart', handleTouchStart, { passive: false });
        window.addEventListener('uirendered', () => {});
        console.log('✅ Eventos táctiles adjuntados');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
