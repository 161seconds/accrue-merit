import * as THREE from 'three'
import {
    AMBIENT_COLOR, FOG_COLOR, GRASS_COLOR, createFlowers, createGrassAndReeds, createMistLayers, createMountains,
    createPond, createSun, createTemple, createWell, seededRandom
} from '@/utils/environment3D'
import { buildMeritTree } from './meritTree'

export type GardenView = 'overview' | 'tree' | 'temple' | 'pond'

export interface TreeRenderer {
    rotate: (delta: number) => void
    visit: (view: GardenView, keepRotation?: boolean) => void
    setScore: (score: number) => void
    setNight: (night: boolean) => void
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

function gardenSky() {
    const stops = ([
        [0, '#6f524c', '#101731'],
        [0.23, '#a67656', '#212e56'],
        [0.59, '#ddab73', '#4a5779'],
        [1, '#e4c295', '#6a6b85']
    ] as const).map(([offset, evening, night]) => ({ offset, evening: new THREE.Color(evening), night: new THREE.Color(night) }))
    const tint = new THREE.Color()
    function paint(context: CanvasRenderingContext2D, blend: number) {
        const gradient = context.createLinearGradient(0, 0, 0, 256)
        for (const { offset, evening, night } of stops) gradient.addColorStop(offset, tint.lerpColors(evening, night, blend).getStyle())
        context.fillStyle = gradient
        context.fillRect(0, 0, 16, 256)
    }
    const texture = paintedTexture(16, 256, context => paint(context, 0))
    texture.colorSpace = THREE.SRGBColorSpace
    const context = (texture.image as HTMLCanvasElement).getContext('2d')
    return {
        texture,
        update(blend: number) {
            if (context) paint(context, blend)
            texture.needsUpdate = true
        }
    }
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

function gardenStars() {
    const random = seededRandom(729)
    const positions = new Float32Array(186 * 3)
    for (let index = 0; index < positions.length; index += 3) {
        const azimuth = random() * Math.PI * 2
        positions.set([130 * Math.cos(azimuth), 19 + random() * 57, 130 * Math.sin(azimuth)], index)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const stars = new THREE.Points(geometry, new THREE.PointsMaterial({
        color: '#d9e5ff', size: 0.4, transparent: true, opacity: 0, depthWrite: false, fog: false
    }))
    stars.visible = false
    return stars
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
    const sky = gardenSky()
    const fog = new THREE.FogExp2(FOG_COLOR, 0.013)
    const ambient = new THREE.HemisphereLight(AMBIENT_COLOR, '#4a5544', 1.65)
    scene.background = sky.texture
    scene.fog = fog
    const frontLight = new THREE.DirectionalLight('#e2bd8f', 1.28)
    frontLight.position.set(3, 11, 15)
    scene.add(ambient, frontLight)

    gardenGround(scene)
    const mountains = createMountains(scene)
    const lanterns = createTemple(scene)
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
    const stars = gardenStars()
    tree.update(score)
    scene.add(tree.group, fireflies, stars)

    const lightColors = ([
        [fog.color, '#36435f'], [ambient.color, '#abc3ff'], [ambient.groundColor, '#475976'],
        [frontLight.color, '#9eb8f5'], [sun.light.color, '#bccdff'],
        [sun.disc.material.color, '#fff5d7'], [sun.halo.material.color, '#91aafd'],
        [lanterns.material.color, '#ffc576'], ...lanterns.lights.map(light => [light.color, '#ff9949'] as const)
    ] as const).map(([color, moonlight]) => ({ color, evening: color.clone(), night: new THREE.Color(moonlight) }))

    function lightGarden(blend: number) {
        const mix = THREE.MathUtils.lerp
        sky.update(blend)
        for (const { color, evening, night } of lightColors) color.lerpColors(evening, night, blend)
        ambient.intensity = mix(1.65, 0.87, blend)
        frontLight.intensity = mix(1.28, 0.59, blend)
        sun.light.intensity = mix(2.4, 1.1, blend)
        sun.disc.position.set(mix(-41, -11, blend), mix(21, 28.6, blend), mix(-65, -90, blend))
        sun.disc.scale.setScalar(mix(1, 0.58, blend))
        sun.halo.position.copy(sun.disc.position)
        sun.halo.scale.setScalar(mix(1, 0.69, blend))
        for (const light of lanterns.lights) {
            light.intensity = mix(1, 34, blend)
            light.distance = mix(4, 9, blend)
        }
        fireflies.material.opacity = mix(0.76, 0.96, blend)
        fireflies.material.size = mix(0.24, 0.43, blend)
        stars.visible = blend > 0.01
        stars.material.opacity = 0.82 * blend
    }

    const camera = new THREE.PerspectiveCamera(41, 1, 0.1, 180)
    const views = {
        overview: { focus: new THREE.Vector3(-4.7, 4.72, -1.8), yaw: 0.19, pitch: 0.14, distance: 26.2, fit: 1.6 },
        tree: { focus: new THREE.Vector3(0, 4.8, 0), yaw: 0.28, pitch: 0.12, distance: 18.3, fit: 1.12 },
        temple: { focus: new THREE.Vector3(-13.5, 3.65, -8.5), yaw: 0.14, pitch: 0.06, distance: 15.7, fit: 1.24 },
        pond: { focus: new THREE.Vector3(-11, -0.72, 3), yaw: 0.48, pitch: 0.61, distance: 11.4, fit: 1.18 }
    } satisfies Record<GardenView, { focus: THREE.Vector3; yaw: number; pitch: number; distance: number; fit: number }>
    let target = views.overview
    const focus = target.focus.clone()
    let { yaw, pitch, distance, fit } = target
    let targetYaw = yaw
    let nightBlend = 0
    let targetNight = 0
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
        const changingLight = Math.abs(targetNight - nightBlend) > 0.002
        const movingCamera = focus.distanceToSquared(target.focus) > 0.0001 || Math.abs(targetYaw - yaw) > 0.002
            || Math.abs(pitch - target.pitch) > 0.002 || Math.abs(distance - target.distance) > 0.005 || Math.abs(fit - target.fit) > 0.002
        const elapsed = now - lastFrame
        if (!movingCamera && !changingLight && announced && !motion.matches && elapsed < 35) {
            invalidate()
            return
        }
        lastFrame = now
        const ease = motion.matches || !movingCamera ? 1 : 1 - Math.exp(-elapsed / 115)
        focus.lerp(target.focus, ease)
        yaw = THREE.MathUtils.lerp(yaw, targetYaw, ease)
        pitch = THREE.MathUtils.lerp(pitch, target.pitch, ease)
        distance = THREE.MathUtils.lerp(distance, target.distance, ease)
        fit = THREE.MathUtils.lerp(fit, target.fit, ease)
        const nextNight = changingLight && !motion.matches ? THREE.MathUtils.lerp(nightBlend, targetNight, 0.14) : targetNight
        if (nextNight !== nightBlend) {
            nightBlend = nextNight
            lightGarden(nightBlend)
        }

        const cameraDistance = distance * Math.max(1, fit / camera.aspect)
        const orbitX = Math.sin(yaw)
        const orbitZ = Math.cos(yaw)
        const radius = Math.cos(pitch) * cameraDistance
        camera.position.set(focus.x + orbitX * radius, focus.y + Math.sin(pitch) * cameraDistance, focus.z + orbitZ * radius)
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
        if (movingCamera || changingLight || !motion.matches) invalidate()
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
        visit(view, keepRotation = false) {
            target = views[view]
            if (!keepRotation) {
                const turn = 2 * Math.PI
                targetYaw = target.yaw + Math.round((yaw - target.yaw) / turn) * turn
            }
            invalidate()
        },
        setScore(value) { tree.update(value); renderer.shadowMap.needsUpdate = true; invalidate() },
        setNight(enabled) { targetNight = Number(enabled); invalidate() },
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
            sky.texture.dispose()
            mistTexture.dispose()
            fireflies.material.map?.dispose()
            sun.light.shadow.dispose()
            renderer.dispose()
            renderer.forceContextLoss()
            renderer.domElement.remove()
        }
    }
}
