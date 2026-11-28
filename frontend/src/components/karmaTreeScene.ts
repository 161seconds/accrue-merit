import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { treeGrowth } from './treeGrowth.js'

export interface TreeRenderer {
    rotate: (delta: number) => void
    reset: () => void
    setScore: (score: number) => void
    dispose: () => void
}

type Vec = [number, number, number]
type Canopy = { center: THREE.Vector3; width: number; height: number }

function seededRandom(seed: number) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 4294967296
    }
}

function taperedWood(points: Vec[], widths: number[], segments: number) {
    const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)))
    const frames = curve.computeFrenetFrames(segments, false)
    const ring = 9
    const vertices: number[] = []
    const colors: number[] = []
    const indices: number[] = []
    const bark = new THREE.Color('#5e432d')
    const ridges = new THREE.Color('#97724a')

    for (let step = 0; step <= segments; step++) {
        const t = step / segments
        const point = curve.getPointAt(t)
        const index = t * (widths.length - 1)
        const low = Math.floor(index)
        const radius = THREE.MathUtils.lerp(widths[low], widths[Math.min(low + 1, widths.length - 1)], index - low)
        for (let side = 0; side < ring; side++) {
            const phi = side / ring * Math.PI * 2
            const groove = Math.sin(phi * 5 + t * 7) * 0.065 + Math.cos(phi * 3) * 0.07
            const r = radius * (1 + groove)
            const vertex = point.clone().addScaledVector(frames.normals[step], r * Math.cos(phi))
                .addScaledVector(frames.binormals[step], r * Math.sin(phi))
            const tint = bark.clone().lerp(ridges, 0.34 + groove * 2.1 + t * 0.2)
            vertices.push(vertex.x, vertex.y, vertex.z)
            colors.push(tint.r, tint.g, tint.b)

            if (step < segments) {
                const a = step * ring + side
                const d = step * ring + (side + 1) % ring
                indices.push(a, d, a + ring, d, d + ring, a + ring)
            }
        }
    }
    const mesh = new THREE.BufferGeometry()
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    return mesh
}

function buildBranches(random: () => number) {
    const trunk: Vec[] = [[0, -0.16, 0], [-0.15, 0.47, 0.11], [0.03, 1.1, 0.06], [0.32, 1.8, 0],
        [0.16, 2.48, -0.07], [0.34, 3.09, 0.04], [0.15, 3.7, 0.05], [0.18, 4.36, 0.02]]
    const limbs: { points: Vec[]; width: number }[] = [
        { points: [[0.15, 1.38, 0.08], [-0.65, 1.81, 0.22], [-1.40, 2.19, 0.35], [-1.94, 2.57, 0.39]], width: 0.135 },
        { points: [[0.30, 1.77, 0], [0.93, 2.10, 0.19], [1.57, 2.37, 0.44], [2.08, 2.68, 0.37]], width: 0.122 },
        { points: [[0.19, 2.15, -0.03], [-0.49, 2.48, -0.51], [-1.01, 2.87, -0.62], [-1.47, 3.22, -0.65]], width: 0.10 },
        { points: [[0.20, 2.55, -0.07], [0.90, 2.88, -0.30], [1.24, 3.19, -0.50], [1.53, 3.56, -0.45]], width: 0.095 },
        { points: [[0.25, 2.96, 0.06], [-0.29, 3.23, 0.39], [-0.69, 3.57, 0.50], [-0.90, 3.95, 0.44]], width: 0.081 },
        { points: [[0.24, 3.49, 0.03], [0.65, 3.68, 0.21], [0.96, 3.84, 0.36], [1.03, 4.16, 0.38]], width: 0.064 },
    ]
    const geometry = [taperedWood(trunk, [0.33, 0.25, 0.19, 0.13, 0.085, 0.011], 36)]
    const canopies: Canopy[] = [{ center: new THREE.Vector3(0, 4.42, -0.02), width: 0.88, height: 0.42 }]

    for (const { points, width } of limbs) {
        geometry.push(taperedWood(points, [width, width * 0.67, width * 0.39, 0.012], 22))
        const end = points[3]
        canopies.push({ center: new THREE.Vector3(end[0], end[1] + 0.15, end[2]), width: 0.82, height: 0.36 })
        for (const side of [-1, 1]) {
            const start = points[2]
            const tip: Vec = [end[0] + side * (0.25 + random() * 0.26), end[1] + 0.21 + random() * 0.35, end[2] + side * 0.65]
            geometry.push(taperedWood([start, [start[0] + (tip[0] - start[0]) * 0.55, start[1] + 0.13, tip[2] * 0.78], tip],
                [width * 0.52, width * 0.29, 0.007], 12))
            canopies.push({ center: new THREE.Vector3(tip[0], tip[1] + 0.08, tip[2]), width: 0.54, height: 0.28 })
        }
    }

    for (let index = 0; index < 7; index++) {
        const angle = index / 7 * Math.PI * 2 + random() * 0.32
        const x = Math.cos(angle)
        const z = Math.sin(angle)
        const reach = 0.95 + random() * 0.55
        geometry.push(taperedWood([[-0.13, 0.35, 0.04], [x * 0.39, 0.17, z * 0.32],
            [x * 0.73, 0.08, z * 0.66], [x * reach, -0.04, z * reach]], [0.15, 0.105, 0.06, 0.009], 13))
    }

    const wood = new THREE.Mesh(mergeGeometries(geometry)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }))
    geometry.forEach(item => item.dispose())
    wood.castShadow = true
    wood.receiveShadow = true
    return { wood, canopies }
}

function buildLeaves(canopies: Canopy[], random: () => number) {
    const leaf = new THREE.BufferGeometry()
    leaf.setAttribute('position', new THREE.Float32BufferAttribute([
        0, 0, 0, -0.32, 0.28, -0.03, -0.47, 0.56, -0.05, -0.27, 0.81, -0.02,
        0, 1, -0.015, 0.27, 0.81, -0.02, 0.47, 0.56, -0.05, 0.32, 0.28, -0.03, 0.02, 0.49, 0.14
    ], 3))
    leaf.setIndex([0, 1, 8, 1, 2, 8, 2, 3, 8, 3, 4, 8, 4, 5, 8, 5, 6, 8, 6, 7, 8, 7, 0, 8])
    leaf.computeVertexNormals()
    const count = 2900
    const mesh = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.76 }), count)
    const pivot = new THREE.Object3D()
    const tones: number[] = []
    for (let index = 0; index < count; index++) {
        const canopy = canopies[index % canopies.length]
        const angle = random() * Math.PI * 2
        const radius = Math.sqrt(random())
        pivot.position.copy(canopy.center)
        pivot.position.x += Math.cos(angle) * radius * canopy.width
        pivot.position.y += (random() - 0.46) * canopy.height * (1.65 - radius * 0.55)
        pivot.position.z += Math.sin(angle) * radius * canopy.width * 0.84
        pivot.rotation.set((random() - 0.5) * 2.5, random() * Math.PI * 2, random() * Math.PI * 2)
        pivot.scale.setScalar(0.12 + random() * 0.16)
        pivot.updateMatrix()
        mesh.setMatrixAt(index, pivot.matrix)
        tones.push(random() * 0.87 + Math.max(pivot.position.y - 3, 0) * 0.08)
    }
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    return {
        mesh,
        setScore(score: number) {
            const growth = treeGrowth(score)
            const palette = growth.colors.map(color => new THREE.Color(color))
            const tone = new THREE.Color()
            mesh.count = Math.round(count * growth.density)
            for (let index = 0; index < mesh.count; index++) {
                const value = Math.min(tones[index], 0.999)
                const low = value < 0.52 ? 0 : 1
                tone.copy(palette[low]).lerp(palette[low + 1], low === 0 ? value / 0.52 : (value - 0.52) / 0.48)
                mesh.setColorAt(index, tone)
            }
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        }
    }
}

function buildGround(random: () => number) {
    const shape = new THREE.CylinderGeometry(1.82, 1.55, 0.43, 62, 4)
    shape.translate(0, -0.23, 0)
    const positions = shape.getAttribute('position')
    const shades: number[] = []
    const loam = new THREE.Color('#443323')
    const moss = new THREE.Color('#637043')
    for (let index = 0; index < positions.count; index++) {
        const x = positions.getX(index), y = positions.getY(index), z = positions.getZ(index)
        const angle = Math.atan2(z, x)
        const rim = 1 + 0.034 * Math.sin(angle * 7) + 0.022 * Math.cos(angle * 11)
        positions.setXYZ(index, x * rim, y + 0.016 * Math.sin(x * 8 + z * 6), z * rim)
        const tint = loam.clone().lerp(moss, THREE.MathUtils.clamp((y + 0.4) / 0.55 + 0.10 * Math.sin(x * 12 + z * 7), 0, 1))
        shades.push(tint.r, tint.g, tint.b)
    }
    shape.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3))
    shape.computeVertexNormals()
    const soil = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))
    soil.receiveShadow = true
    const flecks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
        new THREE.MeshStandardMaterial({ roughness: 0.93 }), 380)
    const pivot = new THREE.Object3D()
    const color = new THREE.Color()
    for (let index = 0; index < flecks.count; index++) {
        const angle = random() * Math.PI * 2
        const radius = Math.sqrt(random()) * 1.78
        const scale = 0.02 + random() * (index % 7 === 0 ? 0.11 : 0.048)
        pivot.position.set(Math.cos(angle) * radius, -0.016 + 0.016 * Math.sin(9 * radius), Math.sin(angle) * radius)
        pivot.scale.set(scale * 1.45, scale * 0.60, scale)
        pivot.rotation.y = angle
        pivot.updateMatrix()
        flecks.setMatrixAt(index, pivot.matrix)
        color.setHSL(0.17 + random() * 0.08, 0.27 + random() * 0.28, 0.20 + random() * 0.21)
        flecks.setColorAt(index, color)
    }
    flecks.receiveShadow = true
    const shadowCanvas = document.createElement('canvas')
    shadowCanvas.width = shadowCanvas.height = 64
    const ctx = shadowCanvas.getContext('2d')
    if (ctx) {
        const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 32)
        gradient.addColorStop(0, 'rgba(2, 13, 7, .86)')
        gradient.addColorStop(0.57, 'rgba(2, 13, 7, .48)')
        gradient.addColorStop(1, 'rgba(2, 13, 7, 0)')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, 64, 64)
    }
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 5.3),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = -0.46
    return { soil, flecks, shadow }
}

export function mountTree(view: HTMLElement, score: number, onAvailable: (ready: boolean) => void): TreeRenderer {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    renderer.setClearColor(0, 0)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    view.append(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 45)
    const stand = new THREE.Group()
    const random = seededRandom(84)
    const { wood, canopies } = buildBranches(random)
    const leaves = buildLeaves(canopies, random)
    const { soil, flecks, shadow } = buildGround(random)
    leaves.setScore(score)
    stand.add(soil, flecks, wood, leaves.mesh)
    scene.add(stand, shadow, new THREE.HemisphereLight('#e5f0d6', '#384538', 1.8))

    const sun = new THREE.DirectionalLight('#ffe2a5', 3.4)
    sun.position.set(-3.8, 6.4, 4.5)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left = sun.shadow.camera.bottom = -4
    sun.shadow.camera.right = sun.shadow.camera.top = 4
    sun.shadow.normalBias = 0.025
    sun.shadow.bias = -0.00015
    const rim = new THREE.DirectionalLight('#b9e8da', 1.45)
    rim.position.set(3, 4, -5)
    scene.add(sun, rim)

    const initial = -0.15
    stand.rotation.y = initial
    let target = initial
    let frame = 0
    let lost = false
    let hasSize = false
    let announced = false
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    function draw() {
        frame = 0
        if (lost || !hasSize) return
        const remainder = target - stand.rotation.y
        stand.rotation.y += reduceMotion.matches || Math.abs(remainder) < 0.002 ? remainder : remainder * 0.20
        renderer.render(scene, camera)
        if (!announced) {
            announced = true
            onAvailable(true)
        }
        if (!reduceMotion.matches && Math.abs(target - stand.rotation.y) > 0.002) requestDraw()
    }

    function requestDraw() {
        if (!frame && !lost) frame = window.requestAnimationFrame(draw)
    }

    function resize() {
        const { clientWidth: width, clientHeight: height } = view
        hasSize = width > 0 && height > 0
        if (!hasSize) return
        camera.aspect = width / height
        const distance = 11.6 * Math.max(1, 1.05 / camera.aspect)
        const viewOffset = camera.aspect > 1.12 ? -0.22 : 0
        camera.position.set(viewOffset, 4.92, distance)
        camera.lookAt(viewOffset, 2.17, 0)
        camera.updateProjectionMatrix()
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7))
        renderer.setSize(width, height, false)
        requestDraw()
    }

    function lose(event: Event) {
        event.preventDefault()
        lost = true
        announced = false
        onAvailable(false)
    }

    function restore() {
        lost = false
        resize()
    }

    const observer = new ResizeObserver(resize)
    observer.observe(view)
    renderer.domElement.addEventListener('webglcontextlost', lose)
    renderer.domElement.addEventListener('webglcontextrestored', restore)
    resize()

    return {
        rotate(delta) { target += delta; requestDraw() },
        reset() { target = initial + Math.round((stand.rotation.y - initial) / (2 * Math.PI)) * 2 * Math.PI; requestDraw() },
        setScore(value) { leaves.setScore(value); requestDraw() },
        dispose() {
            observer.disconnect()
            window.cancelAnimationFrame(frame)
            renderer.domElement.removeEventListener('webglcontextlost', lose)
            renderer.domElement.removeEventListener('webglcontextrestored', restore)
            scene.traverse(object => {
                if (!(object instanceof THREE.Mesh)) return
                object.geometry.dispose()
                const materials = Array.isArray(object.material) ? object.material : [object.material]
                materials.forEach(material => material.dispose())
                if (object instanceof THREE.InstancedMesh) object.dispose()
            })
            shadow.material.map?.dispose()
            sun.shadow.dispose()
            renderer.dispose()
            renderer.forceContextLoss()
            renderer.domElement.remove()
        }
    }
}
