import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enableSmoothWheel } from '../src/utils/smoothWheel.js'

test('vertical wheels accumulate with easing and honor reduced motion', context => {
    const page = { scrollTop: 0, scrollHeight: 1200, clientHeight: 600 }
    const motion = { matches: false }
    let draw
    const browser = {
        document: { scrollingElement: page },
        Element: class {},
        HTMLElement: class {},
        WheelEvent: { DOM_DELTA_LINE: 1, DOM_DELTA_PAGE: 2 },
        window: Object.assign(new EventTarget(), {
            matchMedia: () => motion,
            requestAnimationFrame(callback) { draw = callback; return 1 },
            cancelAnimationFrame() { draw = undefined }
        })
    }
    Object.assign(globalThis, browser)
    context.after(() => { for (const name of Object.keys(browser)) delete globalThis[name] })
    const cleanup = enableSmoothWheel()
    const wheel = deltaY => window.dispatchEvent(Object.assign(new Event('wheel', { cancelable: true }), { deltaY, deltaX: 0 }))

    assert.equal(wheel(80), false)
    assert.equal(wheel(64), false)
    assert.equal(page.scrollTop, 0)
    let now = performance.now() + 16
    draw(now)
    assert.ok(page.scrollTop > 0 && page.scrollTop < 144)
    for (let frame = 0; frame < 60 && page.scrollTop < 144; frame++) draw(now += 16)
    assert.equal(page.scrollTop, 144)
    motion.matches = true
    assert.equal(wheel(120), true)
    cleanup()
})
