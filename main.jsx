import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, Moon, Pause, Play, RotateCcw, Sun, X } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/jetbrains-mono'
import mark from './mark.svg'
import './style.css'
import { trace } from './model.js'
import Pipeline from './Pipeline.jsx'
import Inspector from './Inspector.jsx'

function Guide({ modal }) {
  return <dialog ref={modal} aria-labelledby="guide-title" onClick={event=>{
    if (event.target === modal.current) modal.current.close()
  }}>
    <article>
      <header className="row"><h2 id="guide-title">How to explore</h2>
        <button className="icon" aria-label="Close guide" onClick={()=>modal.current.close()}><X size={20}/></button>
      </header>
      <p>Start with “The capital of France is”. A large language model (LLM) predicts one token at a time. This tiny example shows how a transformer can do that.</p>
      <h3>Follow one prediction</h3>
      <p>Choose a stage in the diagram or use Next step. Select tokens, compare layers, and open the calculations. The dot (·) stands for one space. Play walkthrough advances every five seconds; inspecting a control pauses it.</p>
      <h3>Run it again</h3>
      <p>At Generation, add the leading token. Follow the new input back through the stages until the model emits &lt;end&gt;. Switch the prompt to Italy or Japan to compare the results.</p>
      <h3>What’s simulated?</h3>
      <p>The weights and vocabulary are hand-set, not trained. The numbers are calculated in your browser with eight coordinates, one causal attention head per layer and three layers. Real models use far more features, learned projections, normalization and much larger vocabularies.</p>
      <p>This illustrates arithmetic, not private thoughts or a trace of a production model.</p>
    </article>
  </dialog>
}

function App() {
  const [country, setCountry] = useState('France')
  const [generated, setGenerated] = useState([])
  const [temperature, setTemperature] = useState(1)
  const [step, setStep] = useState(0)
  const [focus, setFocus] = useState(3)
  const [layer, setLayer] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [dark, setDark] = useState(false)
  const modal = useRef()
  const model = trace(country, generated, temperature)

  function restart(nextCountry = country) {
    setCountry(nextCountry)
    setGenerated([])
    setTemperature(1)
    setFocus(3)
    setLayer(0)
    setStep(0)
    setPlaying(false)
  }

  function navigate(next) {
    setStep(next)
    if ((next === 2 || next === 3) && step !== 2 && step !== 3) setFocus(model.tokens.length-1)
  }

  function chooseStage(next) {
    navigate(next)
    if (window.matchMedia('(max-width: 700px)').matches) {
      requestAnimationFrame(() => {
        const title = document.getElementById('stage-title')
        title.focus({preventScroll: true})
        title.scrollIntoView({block: 'start'})
      })
    }
  }

  function generate() {
    if (model.stopped) return
    const next = [...generated, model.ranked[0].word]
    setGenerated(next)
    const result = trace(country, next, temperature)
    setFocus(result.tokens.length-1)
    if (result.stopped) setPlaying(false)
  }

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      if (step < 5) navigate(step+1)
      else generate()
    }, 5000)
    return () => clearTimeout(timer)
  }, [playing, step, generated])

  function togglePlay() {
    if (!playing && model.stopped) restart()
    setPlaying(!playing)
  }

  function guide() {
    setPlaying(false)
    modal.current.showModal()
  }

  const controls = {
    model, country, step, layer, focus, onCountry: restart, onGuide: guide,
    onFocus: setFocus, onLayer: setLayer, onTemp: setTemperature,
    onStep: chooseStage, onRestart: () => restart(), onGenerate: generate,
    onUndo: () => { setGenerated(generated.slice(0,-1)); setFocus(3) }
  }
  return <div className={dark ? 'app dark' : 'app'}>
    <header className="top">
      <div className="wrap row">
        <div className="brand row"><img src={mark} alt=""/>LLM Internals</div>
        <div className="row utilities">
          <button onClick={guide}><BookOpen size={18}/> Guide</button>
          <button className="icon" aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`} onClick={()=>setDark(!dark)}>
            {dark ? <Sun size={19}/> : <Moon size={19}/>}
          </button>
        </div>
      </div>
    </header>
    <main className="wrap">
      <div className="hero row">
        <div>
          <h1>How an LLM works<span>.</span></h1>
          <p>Follow a prompt through a toy transformer, one step at a time.</p>
        </div>
        <div className="row actions">
          <button className="secondary icon" aria-label="Reset walkthrough" title="Reset walkthrough" onClick={()=>restart()}><RotateCcw size={17}/></button>
          <button className="play" onClick={togglePlay}>
            {playing ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}
            {playing ? 'Pause' : 'Play'} walkthrough
          </button>
        </div>
      </div>
      <div onClickCapture={()=>setPlaying(false)} onFocusCapture={()=>setPlaying(false)} onInputCapture={()=>setPlaying(false)}>
        <Pipeline {...controls}/>
        <Inspector {...controls}/>
      </div>
    </main>
    <Guide modal={modal}/>
  </div>
}

createRoot(document.getElementById('root')).render(<App/>)
