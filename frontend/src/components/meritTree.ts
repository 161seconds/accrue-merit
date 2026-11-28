import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { seededRandom } from '@/utils/environment3D'
import { fruitClusterCount, treeGrowth } from './treeGrowth.js'

// Keep the original branch and root layout from 15b8f16.
interface RootData {
    start: THREE.Vector3;
    end: THREE.Vector3;
    radius: number;
}

function generateTreeRoots(): RootData[] {
    const roots: RootData[] = [];
    const rand = seededRandom(99);

    function addRoot(start: THREE.Vector3, direction: THREE.Vector3, length: number, radius: number, depth: number) {
        if (depth > 3 || radius < 0.02) return;
        const end = start.clone().add(direction.clone().multiplyScalar(length));

        // Đảm bảo rễ cây luôn bò trên mặt đất (mặt đất ở y = -1) để người dùng có thể thấy rõ
        if (end.y < -0.98) {
            end.y = -0.98;
        }

        roots.push({ start: start.clone(), end: end.clone(), radius });

        const numChildren = 2;
        for (let i = 0; i < numChildren; i++) {
            const spreadAngle = 0.3 + rand() * 0.4;
            const rotAngle = ((Math.PI * 2) / numChildren) * i + (rand() - 0.5) * 1.0;
            const newDir = direction.clone();
            const axis = new THREE.Vector3(Math.cos(rotAngle), 0, Math.sin(rotAngle)).normalize();
            newDir.applyAxisAngle(axis, spreadAngle);
            newDir.y = -0.15 - rand() * 0.2; // xuôi nhẹ xuống mặt đất
            newDir.normalize();

            const newLength = length * (0.7 + rand() * 0.2);
            const newRadius = radius * (0.65 + rand() * 0.1);
            addRoot(end.clone(), newDir, newLength, newRadius, depth + 1);
        }
    }

    const numRoots = 7; // tăng số nhánh rễ cây lớn tỏa ra các hướng
    for (let i = 0; i < numRoots; i++) {
        const angle = (i / numRoots) * Math.PI * 2 + (rand() - 0.5) * 0.2;
        // Bắt đầu trên gốc thân một chút (ở y = -0.4) để thấy rễ cắm xuống đất
        const startPos = new THREE.Vector3(Math.cos(angle) * 0.25, -0.4, Math.sin(angle) * 0.25);
        const dir = new THREE.Vector3(Math.cos(angle), -0.6, Math.sin(angle)).normalize();

        // Chiều dài gốc rễ ngắn hơn, bằng khoảng 1/3 cành chính (khoảng 0.8 đến 1.2)
        addRoot(startPos, dir, 0.8 + rand() * 0.4, 0.35, 0);
    }
    return roots;
}

// ─── TREE GEOMETRY GENERATION ───
interface BranchData {
    start: THREE.Vector3;
    end: THREE.Vector3;
    radius: number;
    depth: number;
}

function generateTreeBranches(): BranchData[] {
    const branches: BranchData[] = [];
    const rand = seededRandom(42);

    function addBranch(start: THREE.Vector3, direction: THREE.Vector3, length: number, radius: number, depth: number) {
        if (depth > 5 || radius < 0.02) return;
        const end = start.clone().add(direction.clone().multiplyScalar(length));
        branches.push({ start: start.clone(), end: end.clone(), radius, depth });
        const numChildren = depth < 2 ? 3 + Math.floor(rand() * 2) : 2 + Math.floor(rand() * 2);

        for (let i = 0; i < numChildren; i++) {
            const spreadAngle = 0.3 + rand() * 0.6;
            const rotAngle = ((Math.PI * 2) / numChildren) * i + (rand() - 0.5) * 1.2;
            const newDir = direction.clone();
            const axis1 = new THREE.Vector3(Math.cos(rotAngle), 0, Math.sin(rotAngle)).normalize();
            newDir.applyAxisAngle(axis1, spreadAngle);
            if (depth < 2) newDir.y = Math.max(newDir.y, 0.15);

            const newLength = length * (0.55 + rand() * 0.25);
            const newRadius = radius * (0.5 + rand() * 0.2);
            addBranch(end.clone(), newDir.normalize(), newLength, newRadius, depth + 1);
        }
    }

    const trunkTop = new THREE.Vector3(0.15, 3.5, -0.1);
    branches.push({ start: new THREE.Vector3(0, -1, 0), end: trunkTop.clone(), radius: 0.65, depth: 0 });

    const mainDirs = [
        new THREE.Vector3(-0.7, 0.6, 0.3), new THREE.Vector3(0.8, 0.5, -0.2),
        new THREE.Vector3(-0.3, 0.7, -0.6), new THREE.Vector3(0.4, 0.55, 0.7),
        new THREE.Vector3(-0.5, 0.8, 0.1), new THREE.Vector3(0.6, 0.45, -0.5),
    ];
    mainDirs.forEach((dir) => {
        addBranch(trunkTop.clone(), dir.normalize(), 2.2 + rand() * 1.2, 0.28 + rand() * 0.12, 1);
    });

    return branches;
}

const leafColors = ['#2d5a27', '#3b7a33', '#4c9a41', '#244c1e', '#5cb85c', '#1e3f20', '#163822', '#22543d', '#276749', '#2f855a']
const fruitColors = ['#b88a49', '#d9a55e', '#796c34', '#8b973c', '#ae854b']

function woodShape(segments: RootData[], material: THREE.Material, sides: number, taper: number) {
    const up = new THREE.Vector3(0, 1, 0)
    const parts = segments.map(({ start, end, radius }) => {
        const axis = end.clone().sub(start)
        const length = axis.length()
        const part = new THREE.CylinderGeometry(radius * taper, radius, length, sides, 1)
        part.translate(0, length / 2, 0)
        part.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()))
        part.translate(start.x, start.y, start.z)
        return part
    })
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, material)
    parts.forEach(part => part.dispose())
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
}

function buildFoliage(branches: BranchData[]) {
    const positions = branches.filter(branch => branch.depth >= 3).map(branch => branch.end)
    const geometry = new THREE.SphereGeometry(0.14, 5, 4)
    geometry.scale(1, 0.32, 1.2)
    const capacity = 8500
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), capacity)
    const random = seededRandom(12345)
    const leaf = new THREE.Object3D()
    const colors = leafColors.map(color => new THREE.Color(color))
    const gold = new THREE.Color('#dca83f')
    const stageColor = new THREE.Color()
    const tone = new THREE.Color()
    const tints: THREE.Color[] = []

    for (let index = 0; index < capacity; index++) {
        leaf.position.copy(positions[index % positions.length])
        leaf.position.x += (random() - 0.5) * 1.52
        leaf.position.y += (random() - 0.4) * 1.44
        leaf.position.z += (random() - 0.5) * 1.52
        leaf.rotation.set((random() - 0.5) * Math.PI, random() * Math.PI * 2, (random() - 0.5) * Math.PI)
        leaf.scale.setScalar(0.67 + random() * 0.58)
        leaf.updateMatrix()
        mesh.setMatrixAt(index, leaf.matrix)
        tints.push(random() < 0.035 ? gold : colors[Math.floor(random() * colors.length)])
    }
    mesh.computeBoundingSphere()
    mesh.castShadow = true
    mesh.receiveShadow = true
    return {
        mesh,
        update(score: number) {
            const growth = treeGrowth(score)
            stageColor.set(growth.colors[1])
            const warmth = score < 0 ? 0.46 : 0.19
            mesh.count = Math.round(capacity * growth.density)
            for (let index = 0; index < mesh.count; index++) {
                mesh.setColorAt(index, tone.copy(tints[index]).lerp(stageColor, warmth))
            }
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        }
    }
}

function buildFruit(branches: BranchData[]) {
    const anchors = branches.filter(branch => branch.depth >= 2 && branch.depth <= 3)
    const geometry = new THREE.SphereGeometry(0.065, 6, 5)
    geometry.scale(0.9, 1.42, 0.9)
    const fruit = new THREE.InstancedMesh(geometry,
        new THREE.MeshStandardMaterial({ roughness: 0.66, flatShading: true }), anchors.length * 56)
    const offsets = [0]
    const bead = new THREE.Object3D()
    const tint = new THREE.Color()
    let slot = 0
    for (const [index, branch] of anchors.entries()) {
        const random = seededRandom(index * 137 + 42)
        const strands = 4 + Math.floor(random() * 3)
        for (let strand = 0; strand < strands; strand++) {
            const height = 1.6 + random() * 1.75
            const x = (random() - 0.5) * 0.88
            const z = (random() - 0.5) * 0.88
            for (let point = 0; point < 8; point++) {
                const t = point / 7
                bead.position.copy(branch.end)
                bead.position.x += x + Math.sin(t * 6.3 + strand) * 0.09
                bead.position.y -= t * height
                bead.position.z += z + Math.cos(t * 4.7 + strand) * 0.08
                bead.scale.setScalar(0.67 + random() * 0.56)
                bead.updateMatrix()
                fruit.setMatrixAt(slot, bead.matrix)
                fruit.setColorAt(slot, tint.set(fruitColors[(point + strand) % fruitColors.length]))
                slot++
            }
        }
        offsets.push(slot)
    }
    fruit.count = slot
    fruit.computeBoundingSphere()
    return {
        mesh: fruit,
        update(score: number) { fruit.count = offsets[fruitClusterCount(score, anchors.length)] }
    }
}

export function buildMeritTree() {
    const branches = generateTreeBranches()
    const group = new THREE.Group()
    const foliage = buildFoliage(branches)
    const fruit = buildFruit(branches)
    group.add(
        woodShape([branches[0], ...generateTreeRoots()], new THREE.MeshStandardMaterial({ color: '#4b3221', roughness: 0.96 }), 8, 0.55),
        woodShape(branches.slice(1), new THREE.MeshStandardMaterial({ color: '#593a25', roughness: 0.96 }), 6, 0.60),
        foliage.mesh, fruit.mesh
    )

    const ribbonRandom = seededRandom(1128)
    const ribbonMaterial = new THREE.MeshStandardMaterial({ color: '#993426', roughness: 0.85, side: THREE.DoubleSide })
    const ribbons = branches.filter(branch => branch.depth >= 2 && branch.depth <= 4 && ribbonRandom() > 0.74)
        .slice(0, 34).map(branch => {
            const length = 0.92 + ribbonRandom() * 1.8
            const geometry = new THREE.PlaneGeometry(0.13, length, 1, 5)
            geometry.translate(0, -length / 2, 0)
            const vertices = geometry.getAttribute('position')
            for (let index = 0; index < vertices.count; index++) {
                const t = -vertices.getY(index) / length
                vertices.setZ(index, Math.sin(t * 4.3) * t * 0.17)
            }
            geometry.computeVertexNormals()
            const ribbon = new THREE.Mesh(geometry, ribbonMaterial)
            ribbon.position.copy(branch.end)
            ribbon.rotation.y = ribbonRandom() * Math.PI
            group.add(ribbon)
            return ribbon
        })

    return {
        group,
        sway(time: number) { ribbons.forEach((ribbon, index) => { ribbon.rotation.x = Math.sin(time * 1.35 + index) * 0.2 }) },
        update(score: number) { foliage.update(score); fruit.update(score) }
    }
}
