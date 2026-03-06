// ================================================================
// mobile.js - Comportamientos específicos para dispositivos táctiles
// ================================================================

(function() {
    if (!window.OlauncherCore) {
        console.error('❌ mobile.js: OlauncherCore no encontrado');
        return;
    }

    const core = window.OlauncherCore;
    console.log('📱 Módulo móvil cargado');

    // ================================================================
    // VARIABLES DE ESTADO
    // ================================================================
    let lastOpenedWrapper = null;
    let draggedItem = null;
    let dropContainer = null;
    let touchStartX = 0, touchStartY = 0;
    const dragThreshold = 5; // píxeles de movimiento para iniciar arrastre
    let isDragging = false;
    let savedSectionStates = null;
    let longPressTimer = null;
    let isLongPress = false;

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
    // FUNCIONES PARA LONG PRESS
    // ================================================================
    function startLongPress(wrapper) {
        if (isDragging) return;
        longPressTimer = setTimeout(() => {
            isLongPress = true;
            if (navigator.vibrate) navigator.vibrate(50);
            if (wrapper) {
                wrapper.style.transition = 'transform 0.35s cubic-bezier(0.2, 1, 0.3, 1)';
                wrapper.style.transform = 'translateX(-100vw)';
                wrapper.dataset.isSwiped = "true";
            }
        }, 600);
    }

    function cancelLongPress() {
        if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
        }
        isLongPress = false;
    }

    // ================================================================
    // MANEJO DE EVENTOS TÁCTILES
    // ================================================================
    function handleTouchStart(e) {
        // Ignorar si hay múltiples toques
        if (e.touches.length > 1) return;

        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        isDragging = false;
        isLongPress = false;

        // Detectar si es un handle de arrastre
        const handle = e.target.closest('.pro-handle-sec, .pro-handle-link');
        const link = e.target.closest('.link-item');
        const secTitle = e.target.closest('.sec-title');

        // Si es un handle, preparamos el arrastre
        if (handle) {
            e.preventDefault(); // Evita scroll mientras se arrastra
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
        }

        // Si es un enlace o título, preparamos long press
        if (link || secTitle) {
            const wrapper = (link || secTitle).closest('.swipe-wrapper');
            if (wrapper) {
                startLongPress(wrapper);
            }
        }

        // Añadir listeners globales
        document.addEventListener('touchmove', handleTouchMove, { passive: false });
        document.addEventListener('touchend', handleTouchEnd);
        document.addEventListener('touchcancel', handleTouchCancel);
    }

    function handleTouchMove(e) {
        if (!draggedItem && !longPressTimer) return;

        const touch = e.touches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // Si hay un handle y se supera el umbral, iniciamos arrastre
        if (draggedItem && !isDragging && distance > dragThreshold) {
            isDragging = true;
            cancelLongPress(); // Cancelar posible long press

            // Guardar estado de secciones y cerrarlas todas (solo para arrastre de secciones)
            if (draggedItem.classList.contains('section-group')) {
                savedSectionStates = { ...core.state.sectionStates };
                document.querySelectorAll('.links-container').forEach(container => {
                    container.classList.remove('active');
                });
                Object.keys(core.state.sectionStates).forEach(key => {
                    core.state.sectionStates[key] = false;
                });
            }

            draggedItem.classList.add('dragging');
            draggedItem.style.transition = 'none';
            e.preventDefault(); // Evita scroll mientras arrastra
        }

        // Si hay un long press en curso, cancelamos si hay movimiento
        if (longPressTimer && distance > dragThreshold) {
            cancelLongPress();
        }

        // Si estamos arrastrando, movemos el elemento
        if (isDragging && draggedItem) {
            e.preventDefault();
            const after = getDragAfterElement(dropContainer, touch.clientY, '.section-group, .swipe-wrapper');
            if (after) dropContainer.insertBefore(draggedItem, after);
            else dropContainer.appendChild(draggedItem);
        }
    }

    function handleTouchEnd(e) {
        // Si había un long press y no se canceló, ya se abrió el panel, no hacemos nada
        if (isLongPress) {
            cancelLongPress();
            // Limpiar estado de arrastre si lo hubiera
            if (draggedItem) {
                draggedItem.classList.remove('dragging');
                draggedItem = null;
            }
            removeListeners();
            return;
        }

        // Si estábamos arrastrando, finalizar
        if (isDragging && draggedItem) {
            if (savedSectionStates) {
                // Restaurar estado de secciones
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
                core.state.sectionStates = savedSectionStates;
                savedSectionStates = null;
            }
            draggedItem.style.transition = '';
            draggedItem.classList.remove('dragging');
            core.updateOrder();
        } else {
            // No fue arrastre ni long press: posible clic en enlace o título
            const link = e.target.closest('.link-item');
            const secTitle = e.target.closest('.sec-title');

            if (link) {
                e.preventDefault();
                const url = link.dataset.url;
                if (url) {
                    let targetUrl = url.trim();
                    if (!/^https?:\/\//i.test(targetUrl)) targetUrl = 'https://' + targetUrl;
                    window.location.href = targetUrl;
                }
            } else if (secTitle) {
                e.preventDefault();
                core.toggleSec(secTitle.innerText.trim());
            }
        }

        // Limpiar estado
        draggedItem = null;
        isDragging = false;
        cancelLongPress();
        removeListeners();
    }

    function handleTouchCancel(e) {
        // Similar a touchend pero sin acción
        draggedItem = null;
        isDragging = false;
        cancelLongPress();
        removeListeners();
    }

    function removeListeners() {
        document.removeEventListener('touchmove', handleTouchMove);
        document.removeEventListener('touchend', handleTouchEnd);
        document.removeEventListener('touchcancel', handleTouchCancel);
    }

    // ================================================================
    // FUNCIÓN AUXILIAR PARA DRAG & DROP
    // ================================================================
    function getDragAfterElement(container, y, selector) {
        const elements = [...container.querySelectorAll(`${selector}:not(.dragging)`)];
        return elements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            return (offset < 0 && offset > closest.offset) ? { offset, element: child } : closest;
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    // ================================================================
    // INICIALIZACIÓN DE EVENTOS TÁCTILES
    // ================================================================
    function attachTouchEvents() {
        document.removeEventListener('touchstart', handleTouchStart);
        document.addEventListener('touchstart', handleTouchStart, { passive: false });
    }

    // ================================================================
    // REACCIÓN A RENDERIZADOS DEL CORE
    // ================================================================
    window.addEventListener('uirendered', () => {
        // No es necesario reasignar nada porque el evento touchstart está en el documento
        // y los elementos nuevos serán capturados por delegación.
    });

    // ================================================================
    // INICIALIZACIÓN
    // ================================================================
    function initMobileEvents() {
        console.log('📱 Inicializando eventos táctiles');
        attachTouchEvents();
    }

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(initMobileEvents, 50);
    } else {
        document.addEventListener('DOMContentLoaded', initMobileEvents);
    }
})();
