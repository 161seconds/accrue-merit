import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fruitClusterCount, treeGrowth } from '../src/components/treeGrowth.js'

test('tree foliage grows with net merit and handles a missing score', () => {
    const scores = [-1, 0, 25, 80]
    const stages = scores.map(treeGrowth)
    assert.deepEqual(stages.map(stage => stage.label), ['Tán thưa', 'Chớm lá', 'Đâm chồi', 'Tán xanh'])
    assert.ok(stages.every((stage, index) => index === 0 || stage.density > stages[index - 1].density))
    assert.equal(treeGrowth(Number.NaN), stages[1])
})

test('the original fruit clusters return every ten net merit points', () => {
    assert.deepEqual([-15, 0, 9.99, 10, 27, 200].map(score => fruitClusterCount(score, 5)), [0, 0, 0, 1, 2, 5])
    assert.equal(fruitClusterCount(Number.NaN, 5), 0)
})
