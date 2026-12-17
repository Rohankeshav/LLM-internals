// A deliberately small, hand-set decoder. All panels read from the same trace.
export const countries = ['France', 'Italy', 'Japan']
export const end = '<end>'
export const outputs = [' Paris', ' Rome', ' Tokyo', '.', end]
export const promptFor = country => `The capital of ${country} is`
export const label = token => token.replace(/^ /, '·')

// Index in this table = vocabulary ID. Columns 0–2 carry country features,
// 3–4 flag a city or a period, and 5–7 help form queries and keys.
const vocabulary = [
  ['The',      [0.04, 0.02, 0.05, 0.00, 0.01, 0.32, -0.4, 0.52]],
  [' capital', [0.16, 0.09, 0.11, 0.02, 0.00, 0.82, 0.74, 0.71]],
  [' of',      [0.01, 0.03, 0.01, 0.01, 0.03, 0.63, 0.15, -0.4]],
  [' France',  [0.83, 0.36, 0.14, 0.00, 0.02, 0.78, 1.85, 0.38]],
  [' Italy',   [0.36, 0.83, 0.14, 0.00, 0.02, 0.78, 1.85, 0.38]],
  [' Japan',   [0.36, 0.14, 0.83, 0.00, 0.02, 0.78, 1.85, 0.38]],
  [' is',      [0.04, 0.02, 0.01, 0.01, 0.00, 1.86, 0.27, 0.24]],
  [' Paris',   [0.54, 0.09, 0.00, 1.25, 0.02, 0.65, 0.23, 0.76]],
  [' Rome',    [0.07, 0.54, 0.01, 1.25, 0.02, 0.65, 0.23, 0.76]],
  [' Tokyo',   [0.00, 0.09, 0.54, 1.25, 0.02, 0.65, 0.23, 0.76]],
  ['.',        [0.01, 0.01, 0.01, 0.04, 1.75, 0.47, 0.61, -0.3]],
  [end,        [0, 0, 0, 0, 0, 0, 0, 0]],
]

export function tokenize(text) {
  const tokens = []
  while (text) {
    const id = vocabulary.findIndex(([word]) => text.startsWith(word))
    if (id === -1) throw new Error('Text outside the toy vocabulary')
    const [word, embedding] = vocabulary[id]
    const position = tokens.length
    // Add a simple positional signal in the last coordinate.
    const vector = embedding.map((x, j) => j === 7 ? x + position * 0.05 : x)
    tokens.push({ id, word, position, embedding, vector })
    text = text.slice(word.length)
  }
  return tokens
}

export function softmax(scores, temperature = 1) {
  if (!(temperature > 0)) throw new RangeError('Temperature must be positive')
  const peak = Math.max(...scores)
  const exps = scores.map(score => Math.exp((score - peak) / temperature))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map(value => value / sum)
}

export const gains = [0.36, 0.30, 0.24]

function block(vectors, gain) {
  return vectors.map((input, i) => {
    const query = [input[5], input[7]]
    const visible = vectors.slice(0, i + 1)
    const keys = visible.map(x => [x[6], x[7]])
    const scores = keys.map(k => (query[0] * k[0] + query[1] * k[1]) / Math.sqrt(2))
    const weights = softmax(scores)
    const context = input.map((_, j) => visible.reduce((sum, x, t) => sum + weights[t] * x[j], 0))
    const residual = input.map((x, j) => x + gain * context[j])
    const output = residual.map(x => x + 0.04 * Math.max(0, x))
    return { input, query, keys, scores, weights, context, residual, output }
  })
}

export const scales = [3, 3, 3, 4, 3.5]
export const biases = [0, 0, 0, -0.55, -1]
export const limit = 6

export function trace(country, generated = [], temperature = 1) {
  const prompt = promptFor(country)
  const text = prompt + generated.filter(token => token !== end).join('')
  const tokens = tokenize(text)
  let vectors = tokens.map(token => token.vector)
  const layers = gains.map(gain => {
    const layer = block(vectors, gain)
    vectors = layer.map(row => row.output)
    return layer
  })
  const hidden = vectors.at(-1)
  const logits = outputs.map((_, j) => scales[j] * hidden[j] + biases[j])
  const probabilities = softmax(logits, temperature)
  const ranked = outputs.map((word, j) => ({
    word, j, logit: logits[j], probability: probabilities[j]
  })).sort((a, b) => b.probability - a.probability)
  const stopped = generated.at(-1) === end || generated.length >= limit
  return { tokens, prompt, text, layers, hidden, ranked, temperature, generated, stopped }
}
