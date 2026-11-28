const sparse = { label: 'Tán thưa', density: 0.30, colors: ['#526037', '#91864a', '#b99e62'] }
const early = { label: 'Chớm lá', density: 0.63, colors: ['#294f2d', '#5e853d', '#a2a95e'] }
const growing = { label: 'Đâm chồi', density: 0.82, colors: ['#235d3d', '#54934c', '#a2bb61'] }
const full = { label: 'Tán xanh', density: 1, colors: ['#21583b', '#4f9d55', '#b1c86a'] }

/** @param {number} score Điểm đức trừ điểm tội. */
export function treeGrowth(score) {
    if (!Number.isFinite(score)) return early
    if (score < 0) return sparse
    if (score < 25) return early
    return score < 80 ? growing : full
}

/** @param {number} score @param {number} available */
export function fruitClusterCount(score, available) {
    return Number.isFinite(score) ? Math.min(available, Math.max(0, Math.floor(score / 10))) : 0
}
