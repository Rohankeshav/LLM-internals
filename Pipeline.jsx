import React from 'react'
import { Check, ChevronDown, FlaskConical, Repeat2, Terminal } from 'lucide-react'
import { countries, promptFor } from './model.js'

export const stages = ['Tokens', 'Embeddings', 'Attention', 'Layers', 'Probabilities', 'Generation']
const colors = ['#ff854c', '#b395ff', '#54d8ff', '#9486ff', '#ff86bb', '#58dfac']
const range = n => Array.from({ length: n }, (_, i) => i)

function Stack() {
  return [32, 0, -32].map((offset, i) =>
    <g key={i} transform={`translate(90,${84 + offset})`} strokeLinejoin="round">
      <path d="M-57 0v6L0 36l57-30V0" fill="#43378e" stroke="#9383ff" />
      <path d="M-57 0 0-30 57 0 0 30Z" stroke="#c0b9ff" strokeWidth="1.5" fill="url(#plane)" />
      <g stroke="#dfdaff" strokeOpacity=".4" strokeWidth=".75">
        {range(6).map(j => <path key={j} d={`M${-49 + j * 8} ${-4 - j * 4.2}l57 30 M${49 - j * 8} ${-4 - j * 4.2}l-57 30`}/>)}
      </g>
      <path d="M-57 0 0 30 57 0" stroke="#e4e0ff" fill="none" strokeWidth="1.5"/>
    </g>)
}

// The overview is one large, continuous drawing. Its columns double as navigation.
function Diagram({ model, stage, layer, focus }) {
  const { tokens, layers, ranked, stopped } = model
  const n = tokens.length
  const spacing = Math.min(27, 135 / n)
  const y = i => 84 + (i - (n - 1) / 2) * spacing
  const top = ranked[0]
  const tokenHeight = spacing - 5
  const size = Math.min(11, spacing - 4)
  const color = colors[stage]
  return <svg aria-hidden="true" className="diagram" viewBox="0 0 180 168">
    <defs>
      <linearGradient id={`fade-${stage}`}>
        <stop stopColor={color} stopOpacity=".38"/>
        <stop offset="1" stopColor={color} stopOpacity=".13"/>
      </linearGradient>
      {stage === 3 && <linearGradient id="plane" x2="1" y2="1">
        <stop stopColor="#9884ff"/><stop offset=".6" stopColor="#6750e4"/><stop offset="1" stopColor="#4932aa"/>
      </linearGradient>}
    </defs>
    {stage === 0 && tokens.map(({word}, i) =>
      <g transform={`translate(90,${y(i)})`} key={i}>
        <rect x="-44" y={-tokenHeight/2} width="88" height={tokenHeight} rx="5" stroke={color}
          fill={i === focus ? '#ff905b' : 'url(#fade-0)'} strokeOpacity=".85"/>
        <text y=".35em" fill={i === focus ? '#331707' : '#ffae81'} fontSize={Math.min(tokenHeight * .81, 13)}>{word.trim()}</text>
      </g>)}
    {stage === 1 && tokens.map(({vector}, i) =>
      <g key={i} transform={`translate(0,${y(i)})`}>
        {vector.map((v, j) =>
          <rect key={j} x={90 + (j - 3.5)*14 - size/2} y={-size/2} width={size} height={size} rx="2.4"
            fill={v < 0 ? '#82a0ff' : '#c4a8ff'} opacity={.18 + .82 * Math.min(1, Math.abs(v) ** .42)} />)}
      </g>)}
    {stage === 2 && <>
      {layers[layer].map(({weights}, i) => weights.map((w, j) =>
        <path key={`${i}-${j}`} d={`M42 ${y(j)}C86 ${y(j)} 94 ${y(i)} 138 ${y(i)}`}
          stroke={color} strokeWidth={.9 + 2*w} strokeOpacity={.29 + .71*Math.sqrt(w)}
          fill="none" className={i === focus ? 'beam' : ''}/>))}
      {tokens.map((t, i) => <g key={i}>
        <circle cx="42" cy={y(i)} r="4.7" fill={color}/>
        <circle cx="138" cy={y(i)} r="4.7" fill={i === focus ? '#d4faff' : color}/>
      </g>)}
    </>}
    {stage === 3 && <Stack/>}
    {stage === 4 && ranked.map(({probability}, i) =>
      <g key={i} transform={`translate(42,${32 + i*23})`}>
        <rect width="96" height="12" rx="3" fill="#ff86bb" opacity=".13"/>
        <rect width={96 * probability / top.probability} height="12" rx="3" fill={color} opacity={1 - .09*i}/>
      </g>)}
    {stage === 5 && <>
      <rect x="38" y="62" width="104" height="44" rx="9" stroke={color} fill="url(#fade-5)"/>
      <text x="90" y="90" fill="#95ffd3" fontSize="19" fontWeight="600">{stopped ? 'Done' : top.word.trim()}</text>
      {!stopped && <path d="M118 113v7q0 9-9 9H71q-9 0-9-9v-5m-5 5 5-5 5 5"
        fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>}
    </>}
  </svg>
}

export default function Pipeline({ country, onCountry, model, step, onStep, onGuide, layer, focus }) {
  const pass = model.generated.length + (model.stopped ? 0 : 1)
  return <section className="pipeline" aria-label="Interactive model pipeline">
    <div className="pipeline-header row">
      <label className="prompt row">
        <Terminal size={18}/>
        <span>{promptFor(country)}</span>
        <ChevronDown size={16}/>
        <select aria-label="Example prompt" value={country} onChange={e => onCountry(e.target.value)}>
          {countries.map(c => <option value={c} key={c}>{promptFor(c)}</option>)}
        </select>
      </label>
      <div className="row model-info">
        <button onClick={onGuide}><FlaskConical size={15}/> Toy model</button>
        <span className="pass row" aria-live="polite">
          {model.stopped ? <Check size={16}/> : <Repeat2 size={16}/>} Pass {String(pass).padStart(2,'0')}
        </span>
      </div>
    </div>
    <nav aria-label="Explore stages" className="overview">
      {stages.map((stage, i) =>
        <button key={stage} aria-current={step === i ? 'step' : undefined} onClick={() => onStep(i)}
          style={{'--light': colors[i]}}>
          <span className="drawing">
            <Diagram model={model} stage={i} layer={layer} focus={focus}/>
            {i < 5 && <span className="wire" />}
          </span>
          <span className="row stage-label"><span className="number">0{i+1}</span>{stage}</span>
        </button>)}
    </nav>
  </section>
}
