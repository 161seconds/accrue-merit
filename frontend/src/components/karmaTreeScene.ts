import * as THREE from 'three'
import {
    AMBIENT_COLOR, FOG_COLOR, GRASS_COLOR, createFlowers, createGrassAndReeds, createMistLayers, createMountains,
    createPond, createSun, createTemple, createWell, seededRandom
} from '@/utils/environment3D'
import { buildMeritTree } from './meritTree'

export interface TreeRenderer {
    rotate: (delta: number) => void
    zoom: (closeUp: boolean) => void
    reset: () => void
    setScore: (score: number) => void
    dispose: () => void
}

function paintedTexture(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (context) paint(context)
    return new THREE.CanvasTexture(canvas)
}

function eveningSky() {
    const texture = paintedTexture(16, 256, context => {
        const gradient = context.createLinearGradient(0, 0, 0, 256)
        gradient.addColorStop(0, '#6f524c')
        gradient.addColorStop(0.23, '#a67656')
        gradient.addColorStop(0.59, '#ddab73')
        gradient.addColorStop(1, '#e4c295')
        context.fillStyle = gradient
        context.fillRect(0, 0, 16, 256)
    })
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
}

function gardenGround(scene: THREE.Scene) {
    const terrain = new THREE.PlaneGeometry(100, 100, 36, 36)
    const vertices = terrain.getAttribute('position')
    const random = seededRandom(458)
    for (let index = 0; index < vertices.count; index++) {
        vertices.setZ(index, (random() - 0.5) * 0.34)
    }
    terrain.computeVertexNormals()
    const floor = new THREE.Mesh(terrain, new THREE.MeshStandardMaterial({ color: GRASS_COLOR, roughness: 1, flatShading: true }))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -1
    floor.receiveShadow = true
    scene.add(floor)

    const trace = new THREE.CatmullRomCurve3([
        new THREE.Vector3(4.1, -0.87, 13), new THREE.Vector3(1.4, -0.90, 7), new THREE.Vector3(-3.1, -0.9, 2.8),
        new THREE.Vector3(-7.6, -0.90, -2.2), new THREE.Vector3(-12.8, -0.87, -5.3)
    ])
    const stones = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.68, 0.10, 7),
        new THREE.MeshStandardMaterial({ roughness: 0.94, flatShading: true }), 33)
    const slab = new THREE.Object3D()
    const tint = new THREE.Color()
    for (let index = 0; index < stones.count; index++) {
        slab.position.copy(trace.getPointAt(index / (stones.count - 1)))
        slab.position.x += (random() - 0.5) * 0.38
        slab.rotation.y = random() * Math.PI
        slab.scale.set(0.8 + random() * 0.37, 0.85, 0.55 + random() * 0.42)
        slab.updateMatrix()
        stones.setMatrixAt(index, slab.matrix)
        stones.setColorAt(index, tint.setHSL(0.08 + random() * 0.05, 0.13, 0.25 + random() * 0.12))
    }
    stones.receiveShadow = true
    scene.add(stones)
}

function gardenFireflies() {
    const random = seededRandom(85)
    const points = new THREE.BufferGeometry()
    const positions: number[] = []
    for (let index = 0; index < 80; index++) {
        positions.push((random() - 0.58) * 24, random() * 5.2 + 0.15, (random() - 0.52) * 22)
    }
    points.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    const map = paintedTexture(32, 32, context => {
        const glow = context.createRadialGradient(16, 16, 0, 16, 16, 16)
        glow.addColorStop(0, 'rgba(255,230,167,1)')
        glow.addColorStop(0.21, 'rgba(255,195,100,.94)')
        glow.addColorStop(1, 'rgba(255,174,76,0)')
        context.fillStyle = glow
        context.fillRect(0, 0, 32, 32)
    })
    map.colorSpace = THREE.SRGBColorSpace
    return new THREE.Points(points, new THREE.PointsMaterial({
        map, transparent: true, opacity: 0.76, depthWrite: false, size: 0.24, blending: THREE.AdditiveBlending
    }))
}

export function mountTree(view: HTMLElement, score: number, onAvailable: (ready: boolean) => void): TreeRenderer {
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.09
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = true
    view.append(renderer.domElement)

    const scene = new THREE.Scene()
    const sky = eveningSky()
    scene.background = sky
    scene.fog = new THREE.FogExp2(FOG_COLOR, 0.013)
    scene.add(new THREE.HemisphereLight(AMBIENT_COLOR, '#4a5544', 1.65))
    const frontLight = new THREE.DirectionalLight('#e2bd8f', 1.28)
    frontLight.position.set(3, 11, 15)
    scene.add(frontLight)

    gardenGround(scene)
    const mountains = createMountains(scene)
    createTemple(scene)
    createWell(scene)
    createPond(scene)
    createGrassAndReeds(scene)
    createFlowers(scene)
    const sun = createSun(scene)
    const mistTexture = paintedTexture(16, 64, context => {
        const fade = context.createLinearGradient(0, 0, 0, 64)
        fade.addColorStop(0, '#000')
        fade.addColorStop(0.47, '#fff')
        fade.addColorStop(1, '#000')
        context.fillStyle = fade
        context.fillRect(0, 0, 16, 64)
    })
    for (const mist of createMistLayers(scene)) {
        const material = mist.material as THREE.MeshBasicMaterial
        material.alphaMap = mistTexture
        material.depthWrite = false
    }

    const tree = buildMeritTree()
    const fireflies = gardenFireflies()
    tree.update(score)
    scene.add(tree.group, fireflies)

    const camera = new THREE.PerspectiveCamera(41, 1, 0.1, 180)
    const sceneCenter = new THREE.Vector3(-4.7, 4.72, -1.8)
    const treeCenter = new THREE.Vector3(0, 4.8, 0)
    const focus = new THREE.Vector3()
    const initial = 0.19
    let yaw = initial
    let targetYaw = initial
    let zoom = 0
    let targetZoom = 0
    let frame = 0
    let lastFrame = -Infinity
    let hasSize = false
    let visible = true
    let lost = false
    let announced = false
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')

    function draw(now: number) {
        frame = 0
        if (!hasSize || lost || !visible) return
        const moving = Math.abs(targetYaw - yaw) > 0.002 || Math.abs(targetZoom - zoom) > 0.002
        if (!moving && announced && !motion.matches && now - lastFrame < 35) {
            invalidate()
            return
        }
        lastFrame = now
        const ease = motion.matches || !moving ? 1 : 0.18
        yaw = THREE.MathUtils.lerp(yaw, targetYaw, ease)
        zoom = THREE.MathUtils.lerp(zoom, targetZoom, ease)

        const fit = Math.max(1, 1.60 / camera.aspect)
        const distance = THREE.MathUtils.lerp(26.2 * fit, 18.3 * Math.max(1, 1.12 / camera.aspect), zoom)
        const pitch = THREE.MathUtils.lerp(0.14, 0.12, zoom)
        focus.copy(sceneCenter).lerp(treeCenter, zoom)
        const orbitX = Math.sin(yaw)
        const orbitZ = Math.cos(yaw)
        const radius = Math.cos(pitch) * distance
        camera.position.set(focus.x + orbitX * radius, focus.y + Math.sin(pitch) * distance, focus.z + orbitZ * radius)
        camera.lookAt(focus)

        // The near ridge crosses the garden when the camera pulls back to fit a narrow screen.
        for (const mountain of mountains) {
            const depth = (mountain.position.x - focus.x) * orbitX + (mountain.position.z - focus.z) * orbitZ
            mountain.visible = depth <= 8
        }

        if (!motion.matches) {
            tree.sway(now / 1000)
            fireflies.position.y = Math.sin(now * 0.0007) * 0.14
            fireflies.rotation.y = Math.sin(now * 0.00027) * 0.08
        }
        renderer.render(scene, camera)
        if (!announced) { announced = true; onAvailable(true) }
        if (moving || !motion.matches) invalidate()
    }

    function invalidate() {
        if (!frame && visible && !lost && hasSize) frame = window.requestAnimationFrame(draw)
    }

    function resize() {
        const { clientWidth: width, clientHeight: height } = view
        hasSize = width > 0 && height > 0
        if (!hasSize) return
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65))
        renderer.setSize(width, height, false)
        invalidate()
    }

    function lose(event: Event) {
        event.preventDefault()
        lost = true
        announced = false
        onAvailable(false)
    }

    function restore() {
        lost = false
        renderer.shadowMap.needsUpdate = true
        resize()
    }

    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(view)
    const visibility = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        if (visible) invalidate()
    })
    visibility.observe(view)
    motion.addEventListener('change', invalidate)
    renderer.domElement.addEventListener('webglcontextlost', lose)
    renderer.domElement.addEventListener('webglcontextrestored', restore)
    resize()

    return {
        rotate(delta) { targetYaw += delta; invalidate() },
        zoom(closeUp) { targetZoom = closeUp ? 1 : 0; invalidate() },
        reset() {
            targetYaw = initial + Math.round((yaw - initial) / (2 * Math.PI)) * 2 * Math.PI
            targetZoom = 0
            invalidate()
        },
        setScore(value) { tree.update(value); renderer.shadowMap.needsUpdate = true; invalidate() },
        dispose() {
            sizeObserver.disconnect()
            visibility.disconnect()
            motion.removeEventListener('change', invalidate)
            window.cancelAnimationFrame(frame)
            renderer.domElement.removeEventListener('webglcontextlost', lose)
            renderer.domElement.removeEventListener('webglcontextrestored', restore)
            const materials = new Set<THREE.Material>()
            scene.traverse(object => {
                if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return
                object.geometry.dispose()
                const items = Array.isArray(object.material) ? object.material : [object.material]
                items.forEach(material => materials.add(material))
                if (object instanceof THREE.InstancedMesh) object.dispose()
            })
            materials.forEach(material => material.dispose())
            sky.dispose()
            mistTexture.dispose()
            fireflies.material.map?.dispose()
            sun.shadow.dispose()
            renderer.dispose()
            renderer.forceContextLoss()
            renderer.domElement.remove()
        }
    }
}
