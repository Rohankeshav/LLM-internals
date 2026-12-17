import assert from 'node:assert/strict'
import test from 'node:test'
import { countries, end, gains, outputs, promptFor, softmax, tokenize, trace } from '../model.js'

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} ≠ ${expected}`)
const sum = values => values.reduce((a,b) => a+b, 0)

test('tokens preserve spaces, IDs and position signals', () => {
  const tokens = tokenize(promptFor('France'))
  assert.deepEqual(tokens.map(t=>t.word), ['The',' capital',' of',' France',' is'])
  assert.deepEqual(tokens.map(t=>t.id), [0,1,2,3,6])
  for (const {vector,embedding,position} of tokens) {
    assert.deepEqual(vector.slice(0,7), embedding.slice(0,7))
    near(vector[7], embedding[7] + position*.05)
  }
  assert.throws(() => tokenize('Unknown'), /outside/)
})

test('softmax is stable and higher temperatures flatten probabilities', () => {
  const scores = [10000,9999,9998]
  near(sum(softmax(scores)), 1)
  near(softmax(scores)[0], softmax([2,1,0])[0])
  assert.ok(softmax(scores,.5)[0] > softmax(scores,2)[0])
  assert.throws(()=>softmax(scores,0), RangeError)
})

test('every attention row is causal, normalized and computed from its layer input', () => {
  const original = trace('France')
  const longer = trace('France',[' Paris','.'])
  original.layers.forEach((layer, l) => {
    assert.deepEqual(layer, longer.layers[l].slice(0,layer.length))
    layer.forEach((row,i) => {
      const { input, output, weights, context } = row
      assert.deepEqual(input, l ? original.layers[l-1][i].output : original.tokens[i].vector)
      assert.equal(weights.length,i+1)
      near(sum(weights),1)
      const exps = layer.slice(0,i+1).map(({input:x})=>Math.exp((input[5]*x[6]+input[7]*x[7])/Math.sqrt(2)))
      weights.forEach((w,k)=>near(w,exps[k]/sum(exps)))
      input.forEach((x,j) => {
        near(context[j], sum(weights.map((w,k)=>w*layer[k].input[j])))
        const residual = x + gains[l]*context[j]
        near(output[j],residual + Math.max(0,residual)*.04)
      })
    })
  })
  near(original.layers[0].at(-1).weights[3], .6642416497592261)
  near(original.ranked[0].probability, .6932337041814611)
})

test('each prompt predicts a city, punctuation and a non-printing end marker', () => {
  for (const [i,country] of countries.entries()) {
    for (const temperature of [.5,1,2]) {
      const generated = []
      for (const word of [outputs[i],'.',end]) {
        const state = trace(country,generated,temperature)
        assert.equal(state.stopped,false)
        assert.equal(state.ranked[0].word,word)
        near(sum(state.ranked.map(item=>item.probability)),1)
        generated.push(word)
      }
      const state = trace(country,generated,temperature)
      assert.equal(state.stopped,true)
      assert.equal(state.text,promptFor(country)+outputs[i]+'.')
      assert.equal(state.tokens.length,7)
    }
  }
})
