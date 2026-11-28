export function enableSmoothWheel() {
    const page = document.scrollingElement
    if (!page) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const listeners = new AbortController()
    let frame = 0
    let destination = 0
    let previous = 0
    let lastTime = 0

    function cancel() {
        window.cancelAnimationFrame(frame)
        frame = 0
    }

    /** @param {number} now */
    function scroll(now) {
        frame = 0
        if (motion.matches || page.scrollTop !== previous) return

        const distance = destination - previous
        const fraction = 1 - Math.exp(-(now - lastTime) / 68)
        const step = Math.min(Math.abs(distance), Math.max(1, Math.round(Math.abs(distance) * fraction)))
        page.scrollTop = previous + Math.sign(distance) * step

        const position = page.scrollTop
        if (position === previous || position === destination) return
        previous = position
        lastTime = now
        frame = window.requestAnimationFrame(scroll)
    }

    /** @param {WheelEvent} event */
    function wheel(event) {
        const { deltaMode, deltaX, deltaY } = event
        if (motion.matches || event.defaultPrevented || !event.cancelable || event.ctrlKey || event.shiftKey || Math.abs(deltaY) <= Math.abs(deltaX)) return
        if (event.target instanceof Element && event.target.closest('dialog, textarea, select, input[type="number"], [contenteditable]')) return
        if (event.composedPath().some(node => node instanceof HTMLElement && node !== page && node !== document.body
            && node.scrollHeight > node.clientHeight && /^(auto|scroll)$/.test(getComputedStyle(node).overflowY))) return

        const { scrollTop, scrollHeight, clientHeight } = page
        const start = frame && scrollTop === previous ? destination : scrollTop
        const pixels = deltaY * (deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : deltaMode === WheelEvent.DOM_DELTA_PAGE ? clientHeight : 1)
        destination = Math.round(Math.max(0, Math.min(scrollHeight - clientHeight, start + pixels)))
        if (!frame && destination === scrollTop) return
        event.preventDefault()
        previous = scrollTop
        if (!frame) {
            lastTime = performance.now()
            frame = window.requestAnimationFrame(scroll)
        }
    }

    const { signal } = listeners
    window.addEventListener('wheel', wheel, { passive: false, signal })
    window.addEventListener('pointerdown', cancel, { passive: true, signal })
    window.addEventListener('keydown', cancel, { signal })
    return () => { listeners.abort(); cancel() }
}
