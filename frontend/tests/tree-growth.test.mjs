import assert from 'node:assert/strict'
import { test } from 'node:test'
import { treeGrowth } from '../src/components/treeGrowth.js'

test('tree foliage grows with net merit and handles a missing score', () => {
    const scores = [-1, 0, 25, 80]
    const stages = scores.map(treeGrowth)
    assert.deepEqual(stages.map(stage => stage.label), ['Tán thưa', 'Chớm lá', 'Đâm chồi', 'Tán xanh'])
    assert.ok(stages.every((stage, index) => index === 0 || stage.density > stages[index - 1].density))
    assert.equal(treeGrowth(Number.NaN), stages[1])
})
