import React from 'react'
import { ArrowLeft, ArrowRight, CodeXml, Focus, MousePointerClick, RotateCcw, Undo2 } from 'lucide-react'
import { biases, end, gains, label, limit, scales } from './model.js'

const titles = ['Tokenization', 'Embeddings', 'Self-attention', 'Transformer layers', 'Next-token probabilities', 'Generation']
const descriptions = [
  <>The tokenizer splits the prompt into pieces called <strong>tokens</strong>. Each token gets a numeric ID from the model’s vocabulary.</>,
  <>Each ID looks up a list of numbers called an <strong>embedding</strong>. A position signal tells the model where the token sits.</>,
  <>A token mixes information from itself and earlier tokens. A larger <strong>attention weight</strong> means a larger share of the mix.</>,
  <>Three layers refine every vector. Each combines <strong>attention</strong> with a small feed-forward update, then passes the result on.</>,
  <>The last vector gives a score, or <strong>logit</strong>, to each possible output. Softmax turns these scores into probabilities.</>,
  <>Add the most likely token, then predict again with the longer input. This is called <strong>greedy decoding</strong>.</>,
]
const num = x => x.toFixed(3)
const pct = x => x < .0005 ? '<0.1%' : `${(x*100).toFixed(1)}%`
const vec = xs => `[${xs.map(num).join(', ')}]`

function Chips({ model, focus, onFocus, full }) {
  return <div className={`row chips ${full ? 'full' : ''}`} role="group" aria-label="Select a token">
    {model.tokens.map(({id, word}, i) => <button key={i} onClick={() => onFocus(i)} aria-pressed={i === focus}>
      <span>{label(word)}</span>{full && <small>ID {id}</small>}
    </button>)}
  </div>
}

function Panel({ children, title }) {
  return <aside className="panel">
    <h3 className="row"><Focus size={17}/>{title}</h3>
    {children}
  </aside>
}

function Row({ name, children }) {
  return <div className="row stat"><span>{name}</span><code>{children}</code></div>
}

function Vector({ title, data }) {
  return <div className="vector">
    <h3 className="subheading">{title}</h3>
    <div>{data.map((n, i) => <code key={i} style={{
      backgroundColor: `rgb(${n < 0 ? '54 154 255' : '142 99 238'} / ${Math.min(.34,.04 + Math.abs(n)*.19)})`
    }}>{n.toFixed(2)}</code>)}</div>
  </div>
}

function LayerSelect({ layer, onLayer }) {
  return <div className="row layer-select" role="group" aria-label="Select layer">
    {gains.map((_, i) => <button key={i} aria-pressed={layer === i} onClick={() => onLayer(i)}>Layer {i+1}</button>)}
  </div>
}

function MathDetails({ children }) {
  return <details><summary><CodeXml size={16}/> Show calculation</summary>
    <div className="math">{children}<small>Shown rounded. Computed at full precision.</small></div>
  </details>
}

function Tokenization(props) {
  const { word, position, id } = props.model.tokens[props.focus]
  return <>
    <div>
      <Chips {...props} full/>
      <p className="hint row"><MousePointerClick size={16}/>Select a token to inspect it. The dot (·) marks a leading space.</p>
    </div>
    <Panel title="Token inspector">
      <Row name="Text">{JSON.stringify(word)}</Row>
      <Row name="Token ID">{id}</Row>
      <Row name="Position (from 0)">{position}</Row>
      <Row name="Characters">{word.length}</Row>
    </Panel>
  </>
}

function Embeddings(props) {
  const token = props.model.tokens[props.focus]
  return <>
    <div>
      <Chips {...props}/>
      <Vector title="Token embedding" data={token.embedding}/>
      <Vector title="Layer input (embedding + position)" data={token.vector}/>
      <MathDetails>
        Lookup ID {token.id}: <code>{vec(token.embedding)}</code>
        Only the last coordinate changes in this toy model:
        <code>{num(token.embedding[7])} + 0.05 × {token.position} = {num(token.vector[7])}</code>
      </MathDetails>
    </div>
    <Panel title="Vector inspector">
      <Row name="Token">{label(token.word)}</Row>
      <Row name="Dimensions">{token.vector.length}</Row>
      <Row name="Position signal">+{num(token.position*.05)}</Row>
      <p>Each row in the diagram represents one token. Brighter squares show larger magnitudes; blue marks a negative value.</p>
    </Panel>
  </>
}

function Attention(props) {
  const { model, layer, focus } = props
  const { query, weights, scores, keys, context } = model.layers[layer][focus]
  const strongest = weights.indexOf(Math.max(...weights))
  return <>
    <div>
      <Chips {...props}/>
      <h3 className="subheading">What does “{label(model.tokens[focus].word)}” attend to?</h3>
      {model.tokens.map(({word}, i) => <div className="row bar" key={i}>
        <code>{label(word)}</code><span><i style={{width:`${(weights[i] || 0)*100}%`}}/></span>
        <code>{i > focus ? 'Masked' : pct(weights[i])}</code>
      </div>)}
      <MathDetails>
        Coordinates count from 1. Query = [x₆, x₈] = {vec(query)}. Key = [x₇, x₈].
        {keys.map((key, i) => <code key={i}>{label(model.tokens[i].word)}: {vec(query)} · {vec(key)} / √2 = {num(scores[i])}</code>)}
        Softmax divides each exponent by their sum. For the strongest connection:
        <code>exp({num(scores[strongest])}) / {num(scores.reduce((s,x)=>s+Math.exp(x),0))} = {pct(weights[strongest])}</code>
        The context is the weighted sum of the visible input vectors (the values).
        <code>{vec(context)}</code>
      </MathDetails>
    </div>
    <Panel title="Attention head">
      <LayerSelect {...props}/>
      <Row name="Strongest link">{label(model.tokens[strongest].word)}</Row>
      <Row name="Weight">{pct(weights[strongest])}</Row>
      <p>Links run from source tokens on the left to queries on the right. Future tokens are masked, so they can’t influence an earlier prediction.</p>
    </Panel>
  </>
}

function Layers(props) {
  const { layer, focus, model } = props
  const { input, context, residual, output } = model.layers[layer][focus]
  return <>
    <div>
      <Chips {...props}/>
      <Vector title={`Input to layer ${layer+1}`} data={input}/>
      <Vector title="After the attention update" data={residual}/>
      <Vector title="After the feed-forward update" data={output}/>
      <MathDetails>
        Multiply the context by the layer gain and add it to the input. For coordinate 1:
        <code>{num(input[0])} + {gains[layer]} × {num(context[0])} = {num(residual[0])}</code>
        This toy feed-forward function adds 4% of the positive part of each coordinate (ReLU).
        <code>{num(residual[0])} + 0.04 × max(0, {num(residual[0])}) = {num(output[0])}</code>
      </MathDetails>
    </div>
    <Panel title="Layer inspector">
      <LayerSelect {...props}/>
      <Row name="Token">{label(model.tokens[focus].word)}</Row>
      <Row name="Attention gain">{gains[layer]}</Row>
      <p>{layer < 2 ? `Layer ${layer+2} takes these output vectors as its input. Switch layers to compare them.` :
        'Only the last token’s final vector goes to the next-token prediction step.'}</p>
    </Panel>
  </>
}

function Probabilities({ model, onTemp }) {
  const { ranked, hidden, temperature } = model
  return <>
    <div>
      {ranked.map(({word,probability}) => <div className="row bar prediction" key={word}>
        <code>{label(word)}</code><span><i style={{width:`${100*probability}%`}}/></span>
        <code>{pct(probability)}</code>
      </div>)}
      <MathDetails>
        Final vector: <code>{vec(hidden)}</code>
        Score = scale × coordinate + bias. The toy output vocabulary has five entries.
        {ranked.map(({word,j,logit}) => <code key={word}>{label(word)}: {scales[j]} × {num(hidden[j])} + ({biases[j]}) = {num(logit)}</code>)}
        <code>P(token) = exp(score / T) / Σ exp(all scores / T)</code>
        <code>P({label(ranked[0].word)}) = exp({num(ranked[0].logit)} / {temperature}) / {num(ranked.reduce((s,t)=>s+Math.exp(t.logit/temperature),0))} = {pct(ranked[0].probability)}</code>
      </MathDetails>
    </div>
    <Panel title="Temperature">
      <Row name="Temperature (T)">{temperature.toFixed(1)}</Row>
      <input aria-label="Temperature" type="range" min=".5" max="2" step=".1" value={temperature}
        onChange={e=>onTemp(Number(e.target.value))}/>
      <p>Raise the temperature to spread probability more evenly. Greedy decoding still chooses the highest score. The diagram scales bars to the leader.</p>
    </Panel>
  </>
}

function Generation({ model, onGenerate, onUndo, onRestart }) {
  const { generated, ranked, stopped, prompt } = model
  const next = ranked[0]
  return <>
    <div>
      <div className="transcript" aria-live="polite">
        {prompt}<strong>{generated.join('')}</strong>
      </div>
      <div className="row actions">
        {stopped ? <button className="primary" onClick={onRestart}><RotateCcw size={16}/> Start over</button>
          : <button className="primary" onClick={onGenerate}>Generate “{label(next.word)}” <ArrowRight size={16}/></button>}
        <button className="secondary" onClick={onUndo} disabled={!generated.length}><Undo2 size={16}/> Undo token</button>
      </div>
    </div>
    <Panel title={stopped ? 'Generation complete' : 'Next prediction'}>
      {!stopped && <>
        <Row name="Top token">{label(next.word)}</Row>
        <Row name="Probability">{pct(next.probability)}</Row>
      </>}
      <Row name="Generated tokens">{generated.length}</Row>
      <p>{stopped ? generated.at(-1) === end ? 'The end marker stops generation. It isn’t part of the printed answer.' : `Stopped at the ${limit}-token demo limit.` :
        'Each new token is fed back into the pipeline. Select any stage above to inspect this pass.'}</p>
    </Panel>
  </>
}

const parts = [Tokenization, Embeddings, Attention, Layers, Probabilities, Generation]

export default function Inspector(props) {
  const { step, onStep } = props
  const Contents = parts[step]
  return <section className="inspector" aria-labelledby="stage-title">
    <header className="row">
      <div>
        <div className="eyebrow">Step 0{step+1} <span>/ 06</span></div>
        <h2 id="stage-title" tabIndex={-1} aria-live="polite">{titles[step]}</h2>
      </div>
      <div className="row actions">
        <button className="secondary" aria-label="Back to previous step" disabled={!step} onClick={()=>onStep(step-1)}><ArrowLeft size={17}/><span>Back</span></button>
        {step < 5 && <button className="primary" onClick={()=>onStep(step+1)}>Next step <ArrowRight size={17}/></button>}
      </div>
    </header>
    <div className="body-grid">
      <p className="intro">{descriptions[step]}</p>
      <Contents {...props}/>
    </div>
  </section>
}
