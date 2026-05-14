import { useState, useEffect, useRef } from "react";

/* ── Storage ── */
const ls = (k,d) => { try{return JSON.parse(localStorage.getItem(k)??"null")??d}catch{return d} };
const ss = (k,v) => { try{localStorage.setItem(k,JSON.stringify(v))}catch{} };

/* ── Constants ── */
const toDateKey = d => d.toISOString().slice(0,10);
const todayKey  = () => toDateKey(new Date());
const DAYS   = ["Su","Mo","Tu","We","Th","Fr","Sa"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const COMMON = ["Bench Press","Squat","Deadlift","Shoulder Press","Pull-Up","Bent-Over Row","Bicep Curl","Tricep Dip","Leg Press","Lat Pulldown","Romanian Deadlift","Cable Fly","Face Pull","Incline Press","Overhead Press"];

/* ── Design tokens ── */
const C = {
  bg:      "#0D0D0F",
  surface: "#141416",
  card:    "#1A1A1D",
  border:  "rgba(255,255,255,.08)",
  accent:  "#E8FF47",
  accentD: "#B8CC00",
  red:     "#FF4040",
  green:   "#39D98A",
  blue:    "#4D9FFF",
  muted:   "#55555F",
  sub:     "#88889A",
  text:    "#F0F0F5",
  textD:   "#ABABBA",
};
const F = "'DM Sans','Nunito',sans-serif";

/* ── Unit helpers ── */
const kgToLbs   = kg  => +(kg  * 2.20462).toFixed(1);
const lbsToKg   = lbs => +(lbs / 2.20462).toFixed(1);
const dispW     = (kg, u) => u ? kgToLbs(kg) : kg;
const storeW    = (v,  u) => u ? lbsToKg(parseFloat(v)||0) : parseFloat(v)||0;
const unitLabel = u => u ? "lbs" : "kg";

/* ── RPE table ── */
const RPE_TABLE = {
  1:[.78,.82,.86,.92,1.00],2:[.75,.79,.83,.88,.95],3:[.72,.76,.80,.85,.91],
  4:[.69,.73,.77,.82,.88], 5:[.66,.70,.74,.79,.85],6:[.63,.67,.71,.76,.82],
  7:[.60,.64,.68,.73,.79], 8:[.57,.61,.65,.70,.76],9:[.54,.58,.62,.67,.73],
  10:[.51,.55,.59,.64,.70],
};
const RPE_LEVELS = [6,7,8,9,10];
const epley1RM  = (w,r) => r===1 ? w : w*(1+r/30);

const calcVolume = exs =>
  (exs||[]).reduce((s,ex)=>s+ex.sets.reduce((a,set)=>a+(parseFloat(set.reps)||0)*(parseFloat(set.weightKg)||0),0),0);

const getMaxWeights = workouts => {
  const m={};
  Object.values(workouts).forEach(day=>(day.exercises||[]).forEach(ex=>ex.sets.forEach(s=>{
    const w=parseFloat(s.weightKg);
    if(!isNaN(w)&&w>0&&(!m[ex.name]||w>m[ex.name].weight)) m[ex.name]={weight:w,date:day.date};
  })));
  return m;
};

/* ══════════════════════════════════════════
   SHARED PRIMITIVES
══════════════════════════════════════════ */
function PhoneInput({style, onFocus, onBlur, ...rest}) {
  const base = {
    background:"rgba(255,255,255,.07)", border:`1px solid ${C.border}`,
    borderRadius:10, color:C.text, fontFamily:F, outline:"none",
    transition:"border-color .15s, background .15s", ...style,
  };
  return (
    <input style={base}
      onFocus={e=>{e.target.style.borderColor=C.accent;e.target.style.background="rgba(232,255,71,.06)";if(onFocus)onFocus(e);}}
      onBlur={e=>{e.target.style.borderColor=C.border;e.target.style.background="rgba(255,255,255,.07)";if(onBlur)onBlur(e);}}
      {...rest}/>
  );
}

const Tag = ({children,color=C.accent}) => (
  <span style={{background:color+"22",color,borderRadius:6,padding:"2px 8px",fontSize:11,fontWeight:700,letterSpacing:.3}}>{children}</span>
);

const Pill = ({label,active,onClick}) => (
  <button onClick={onClick} style={{
    border:`1px solid ${active?C.accent:C.border}`, borderRadius:20,
    padding:"5px 13px", fontSize:13, fontWeight:700, cursor:"pointer", fontFamily:F,
    background:active?C.accent:"rgba(255,255,255,.05)", color:active?"#000":C.sub,
    transition:"all .15s",
  }}>{label}</button>
);

/* ── Bottom sheet wrapper ── */
function Sheet({onClose, children, title}) {
  return (
    <div style={{position:"fixed",inset:0,zIndex:300,display:"flex",flexDirection:"column",justifyContent:"flex-end"}}>
      <div onClick={onClose} style={{flex:1,background:"rgba(0,0,0,.6)",backdropFilter:"blur(3px)"}}/>
      <div style={{
        background:C.surface, borderRadius:"22px 22px 0 0",
        border:`1px solid ${C.border}`, borderBottom:"none",
        padding:"0 0 34px", animation:"sheetUp .28s cubic-bezier(.32,.72,0,1)",
        maxHeight:"82vh", display:"flex", flexDirection:"column",
      }}>
        <div style={{width:36,height:4,borderRadius:2,background:C.muted,margin:"12px auto 0",flexShrink:0}}/>
        {title && <div style={{fontSize:17,fontWeight:800,color:C.text,padding:"14px 20px 0",flexShrink:0}}>{title}</div>}
        <div style={{overflowY:"auto",flex:1,padding:"12px 20px 0"}}>{children}</div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   ADD EXERCISE SHEET
══════════════════════════════════════════ */
function AddExerciseSheet({onAdd, onClose}) {
  const [custom,setCustom]=useState("");
  return (
    <Sheet onClose={onClose} title="Add Exercise">
      <div style={{display:"flex",gap:8,marginBottom:16}}>
        <PhoneInput placeholder="Custom exercise…" value={custom} onChange={e=>setCustom(e.target.value)}
          onKeyDown={e=>{if(e.key==="Enter"&&custom.trim()){onAdd(custom.trim());setCustom("");}}}
          style={{flex:1,padding:"11px 14px",fontSize:15}}/>
        <button onClick={()=>{if(custom.trim()){onAdd(custom.trim());setCustom("");}}} disabled={!custom.trim()}
          style={{background:custom.trim()?C.accent:"rgba(255,255,255,.08)",border:"none",borderRadius:10,padding:"11px 16px",color:custom.trim()?"#000":C.muted,fontWeight:800,fontSize:15,cursor:custom.trim()?"pointer":"default",fontFamily:F}}>
          Add
        </button>
      </div>
      <div style={{fontSize:11,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:.8,marginBottom:10}}>Common</div>
      {COMMON.map(name=>(
        <button key={name} onClick={()=>onAdd(name)} style={{
          display:"flex",justifyContent:"space-between",alignItems:"center",width:"100%",
          background:"rgba(255,255,255,.04)",border:`1px solid ${C.border}`,borderRadius:12,
          padding:"13px 14px",marginBottom:7,cursor:"pointer",fontFamily:F,fontSize:15,fontWeight:500,color:C.text,
          transition:"all .12s",
        }}
          onMouseEnter={e=>{e.currentTarget.style.background="rgba(232,255,71,.08)";e.currentTarget.style.borderColor=C.accent+"55";}}
          onMouseLeave={e=>{e.currentTarget.style.background="rgba(255,255,255,.04)";e.currentTarget.style.borderColor=C.border;}}>
          {name}
          <svg width="8" height="13" viewBox="0 0 8 13" fill="none"><path d="M1 1L7 6.5L1 12" stroke={C.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
      ))}
    </Sheet>
  );
}

/* ══════════════════════════════════════════
   SET ROW
══════════════════════════════════════════ */
function SetRow({set,index,onChange,onDelete,useLbs,templateReps,templateWeight}) {
  const [localW,setLocalW]=useState(()=>set.weightKg?String(dispW(set.weightKg,useLbs)):"");
  useEffect(()=>{setLocalW(set.weightKg?String(dispW(set.weightKg,useLbs)):"");},[useLbs]);
  const commitW=raw=>{
    const n=parseFloat(raw);
    if(!isNaN(n)&&n>0) onChange(index,"weightKg",storeW(n,useLbs));
    else if(!raw||raw==="0") onChange(index,"weightKg","");
  };
  return (
    <div style={{display:"grid",gridTemplateColumns:"26px 1fr 1fr 30px",gap:8,alignItems:"center",marginBottom:9}}>
      <div style={{width:26,height:26,borderRadius:"50%",background:`linear-gradient(135deg,${C.accent},${C.accentD})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:800,color:"#000",flexShrink:0}}>{index+1}</div>
      <div>
        {templateReps&&<div style={{fontSize:9,color:C.muted,marginBottom:2,letterSpacing:.4,textTransform:"uppercase"}}>target {templateReps}</div>}
        <PhoneInput type="number" min="0" placeholder={templateReps||"0"} value={set.reps}
          onChange={e=>onChange(index,"reps",e.target.value)}
          style={{width:"100%",padding:"9px 10px",fontSize:16,fontWeight:700,boxSizing:"border-box"}}/>
      </div>
      <div>
        {templateWeight&&<div style={{fontSize:9,color:C.muted,marginBottom:2,letterSpacing:.4,textTransform:"uppercase"}}>target {dispW(templateWeight,useLbs)}</div>}
        <PhoneInput type="number" min="0" step="0.5" placeholder={templateWeight?String(dispW(templateWeight,useLbs)):"0"}
          value={localW} onChange={e=>setLocalW(e.target.value)} onBlur={e=>commitW(e.target.value)}
          style={{width:"100%",padding:"9px 10px",fontSize:16,fontWeight:700,boxSizing:"border-box"}}/>
      </div>
      <button onClick={()=>onDelete(index)} style={{background:"rgba(255,64,64,.15)",border:"none",borderRadius:7,width:30,height:30,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
        <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M1 1L11 11M11 1L1 11" stroke={C.red} strokeWidth="2" strokeLinecap="round"/></svg>
      </button>
    </div>
  );
}

/* ══════════════════════════════════════════
   EXERCISE CARD
══════════════════════════════════════════ */
function ExerciseCard({exercise,onUpdate,onDelete,useLbs,templateEx}) {
  const addSet = ()=>onUpdate({...exercise,sets:[...exercise.sets,{reps:"",weightKg:""}]});
  const updSet = (i,f,v)=>onUpdate({...exercise,sets:exercise.sets.map((s,idx)=>idx===i?{...s,[f]:v}:s)});
  const delSet = i=>onUpdate({...exercise,sets:exercise.sets.filter((_,idx)=>idx!==i)});
  const vol  = exercise.sets.reduce((s,set)=>s+(parseFloat(set.reps)||0)*(parseFloat(set.weightKg)||0),0);
  const maxW = Math.max(0,...exercise.sets.map(s=>parseFloat(s.weightKg)||0));
  const dVol = useLbs?kgToLbs(vol):vol;
  return (
    <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:16,marginBottom:12,overflow:"hidden",animation:"fadeUp .25s ease"}}>
      <div style={{padding:"14px 14px 12px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
          <div>
            <div style={{fontSize:17,fontWeight:800,color:C.text,fontFamily:F,letterSpacing:-.2}}>{exercise.name}</div>
            <div style={{fontSize:12,color:C.muted,marginTop:3,display:"flex",gap:8,flexWrap:"wrap"}}>
              <span>{exercise.sets.length} sets</span>
              {templateEx&&<span style={{color:C.blue}}>target: {templateEx.sets}×{templateEx.reps}</span>}
              {dVol>0&&<span style={{color:C.accent}}>{Math.round(dVol).toLocaleString()} {unitLabel(useLbs)}</span>}
              {maxW>0&&<span style={{color:C.green}}>↑ {dispW(maxW,useLbs)} {unitLabel(useLbs)}</span>}
            </div>
          </div>
          <button onClick={onDelete} style={{background:"rgba(255,255,255,.07)",border:"none",borderRadius:8,padding:"5px 10px",cursor:"pointer",fontSize:12,color:C.sub,fontWeight:700,fontFamily:F}}>Remove</button>
        </div>
        {/* Column headers */}
        <div style={{display:"grid",gridTemplateColumns:"26px 1fr 1fr 30px",gap:8,marginBottom:4}}>
          <div/>
          <div style={{fontSize:10,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:.6}}>Reps</div>
          <div style={{fontSize:10,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:.6}}>{unitLabel(useLbs)}</div>
          <div/>
        </div>
        {exercise.sets.map((set,i)=>(
          <SetRow key={i} set={set} index={i} onChange={updSet} onDelete={delSet} useLbs={useLbs}
            templateReps={templateEx?.reps} templateWeight={templateEx?.targetWeightKg}/>
        ))}
        <button onClick={addSet} style={{
          width:"100%",padding:"9px",borderRadius:10,border:`1px dashed ${C.accent}44`,
          background:`${C.accent}07`,color:C.accent,fontSize:13,fontWeight:700,
          cursor:"pointer",marginTop:2,fontFamily:F,transition:"all .15s",
        }}
          onMouseEnter={e=>{e.currentTarget.style.background=`${C.accent}14`;e.currentTarget.style.borderColor=C.accent+"88";}}
          onMouseLeave={e=>{e.currentTarget.style.background=`${C.accent}07`;e.currentTarget.style.borderColor=C.accent+"44";}}>
          + Add Set
        </button>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   RPE SHEET
══════════════════════════════════════════ */
function RPESheet({useLbs,onClose}) {
  const [orm,setOrm]=useState(""); const [selReps,setSelReps]=useState(5);
  const [estW,setEstW]=useState(""); const [estR,setEstR]=useState("");
  const ormKg=orm?storeW(orm,useLbs):0;
  const est=estW&&estR&&parseFloat(estR)>0?Math.round(epley1RM(storeW(estW,useLbs),parseFloat(estR))*(useLbs?2.20462:1)):null;
  return (
    <Sheet onClose={onClose} title="RPE Calculator 🎯">
      <div style={{fontSize:13,color:C.sub,marginBottom:16}}>Enter your 1RM to get target weights by effort level</div>
      <div style={{fontSize:11,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:.7,marginBottom:6}}>1-Rep Max ({unitLabel(useLbs)})</div>
      <PhoneInput type="number" min="0" step="0.5" placeholder={useLbs?"e.g. 225":"e.g. 100"} value={orm}
        onChange={e=>setOrm(e.target.value)}
        style={{width:"100%",padding:"13px 14px",fontSize:22,fontWeight:800,boxSizing:"border-box",marginBottom:16}}/>
      <div style={{fontSize:11,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:.7,marginBottom:8}}>Target Reps</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:16}}>
        {[1,2,3,4,5,6,7,8,9,10].map(r=><Pill key={r} label={`${r}r`} active={selReps===r} onClick={()=>setSelReps(r)}/>)}
      </div>
      {ormKg>0?(
        <div style={{background:C.bg,borderRadius:14,border:`1px solid ${C.border}`,overflow:"hidden",marginBottom:16}}>
          <div style={{padding:"11px 14px",background:`linear-gradient(90deg,${C.accent}22,transparent)`,borderBottom:`1px solid ${C.border}`}}>
            <span style={{fontWeight:800,color:C.text,fontSize:14}}>{selReps} rep{selReps>1?"s":""}</span>
            <span style={{color:C.sub,marginLeft:8,fontSize:12}}>from {dispW(ormKg,useLbs)} {unitLabel(useLbs)} 1RM</span>
          </div>
          {RPE_LEVELS.map((rpe,i)=>{
            const pct=RPE_TABLE[selReps][i],wKg=ormKg*pct;
            const disp=useLbs?Math.round(kgToLbs(wKg)/2.5)*2.5:Math.round(wKg/2.5)*2.5;
            const clr=rpe<=7?C.green:rpe===8?C.accent:rpe===9?"#FF9F0A":C.red;
            const feel=rpe===10?"Max effort":rpe===9?"1 left":rpe===8?"2 left":rpe===7?"3 left":"Comfortable";
            return (
              <div key={rpe} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 14px",borderBottom:i<4?`1px solid ${C.border}`:"none"}}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <span style={{background:clr+"22",color:clr,borderRadius:7,padding:"3px 9px",fontWeight:800,fontSize:13}}>@{rpe}</span>
                  <span style={{fontSize:13,color:C.sub}}>{feel} · {Math.round(pct*100)}%</span>
                </div>
                <span style={{fontSize:19,fontWeight:900,color:clr,fontFamily:F}}>{disp}<span style={{fontSize:11,color:C.muted,marginLeft:2}}>{unitLabel(useLbs)}</span></span>
              </div>
            );
          })}
        </div>
      ):(
        <div style={{background:C.bg,borderRadius:14,border:`1px solid ${C.border}`,padding:"20px",textAlign:"center",marginBottom:16}}>
          <div style={{fontSize:28,marginBottom:6}}>💡</div>
          <div style={{color:C.textD,fontWeight:600,fontSize:14}}>Enter your 1RM above</div>
        </div>
      )}
      <div style={{background:`${C.blue}12`,border:`1px solid ${C.blue}33`,borderRadius:12,padding:"14px",marginBottom:4}}>
        <div style={{fontSize:12,fontWeight:700,color:C.blue,marginBottom:10}}>Quick 1RM Estimator</div>
        <div style={{display:"flex",gap:8,alignItems:"flex-end"}}>
          <label style={{flex:1}}>
            <div style={{fontSize:10,color:C.sub,marginBottom:4,fontWeight:700}}>Weight ({unitLabel(useLbs)})</div>
            <PhoneInput type="number" value={estW} onChange={e=>setEstW(e.target.value)} placeholder="80"
              style={{width:"100%",padding:"9px 10px",fontSize:15,fontWeight:700,boxSizing:"border-box"}}/>
          </label>
          <label style={{flex:1}}>
            <div style={{fontSize:10,color:C.sub,marginBottom:4,fontWeight:700}}>Reps done</div>
            <PhoneInput type="number" value={estR} onChange={e=>setEstR(e.target.value)} placeholder="5"
              style={{width:"100%",padding:"9px 10px",fontSize:15,fontWeight:700,boxSizing:"border-box"}}/>
          </label>
          {est&&<button onClick={()=>setOrm(String(est))} style={{background:C.blue,border:"none",borderRadius:10,padding:"9px 12px",color:"#fff",fontWeight:800,fontSize:13,cursor:"pointer",fontFamily:F,whiteSpace:"nowrap"}}>≈{est} →</button>}
        </div>
      </div>
    </Sheet>
  );
}

/* ══════════════════════════════════════════
   TEMPLATE EDITOR (full screen overlay)
══════════════════════════════════════════ */
function TemplateEditor({template, onSave, onClose, useLbs}) {
  const [name,setName]=useState(template?.name||"");
  const [emoji,setEmoji]=useState(template?.emoji||"💪");
  const [exercises,setExercises]=useState(template?.exercises||[]);
  const [showExSheet,setShowExSheet]=useState(false);
  const [showEmoji,setShowEmoji]=useState(false);
  const EMOJIS=["💪","🏋️","🦵","🔥","⚡","🎯","🏃","🧗","🤸","🥊","🚴","🏊","🎽","🏆","🦾"];
  const canSave=name.trim()&&exercises.length>0;
  const addEx=n=>{setExercises(e=>[...e,{id:Date.now(),name:n,sets:3,reps:8,targetWeightKg:""}]);setShowExSheet(false);};
  const updEx=(id,f,v)=>setExercises(e=>e.map(x=>x.id===id?{...x,[f]:v}:x));
  const delEx=id=>setExercises(e=>e.filter(x=>x.id!==id));
  const movEx=(id,dir)=>{
    const i=exercises.findIndex(e=>e.id===id),arr=[...exercises];
    if(i+dir<0||i+dir>=arr.length)return;
    [arr[i],arr[i+dir]]=[arr[i+dir],arr[i]];setExercises(arr);
  };
  return (
    <div style={{position:"fixed",inset:0,zIndex:250,background:C.bg,display:"flex",flexDirection:"column",animation:"fadeUp .2s ease"}}>
      {/* Header */}
      <div style={{background:C.surface,borderBottom:`1px solid ${C.border}`,padding:"52px 18px 18px",flexShrink:0}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
          <button onClick={onClose} style={{background:"rgba(255,255,255,.08)",border:"none",borderRadius:10,padding:"7px 14px",color:C.textD,fontWeight:700,fontSize:14,cursor:"pointer",fontFamily:F}}>Cancel</button>
          <button onClick={()=>canSave&&onSave({...template,id:template?.id||Date.now(),name:name.trim(),emoji,exercises})}
            disabled={!canSave}
            style={{background:canSave?C.accent:"rgba(255,255,255,.08)",border:"none",borderRadius:10,padding:"7px 18px",color:canSave?"#000":"rgba(255,255,255,.3)",fontWeight:800,fontSize:14,cursor:canSave?"pointer":"default",fontFamily:F}}>
            {template?"Save":"Create"}
          </button>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <div style={{position:"relative"}}>
            <button onClick={()=>setShowEmoji(v=>!v)} style={{width:52,height:52,borderRadius:14,background:`${C.accent}18`,border:`1px solid ${C.accent}33`,fontSize:26,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
              {emoji}
            </button>
            {showEmoji&&(
              <div style={{position:"absolute",top:58,left:0,background:C.card,border:`1px solid ${C.border}`,borderRadius:14,padding:10,display:"flex",flexWrap:"wrap",gap:6,width:210,zIndex:10,boxShadow:"0 8px 32px rgba(0,0,0,.5)"}}>
                {EMOJIS.map(e=><button key={e} onClick={()=>{setEmoji(e);setShowEmoji(false);}} style={{width:36,height:36,borderRadius:8,background:emoji===e?`${C.accent}33`:"transparent",border:`1px solid ${emoji===e?C.accent:C.border}`,fontSize:20,cursor:"pointer"}}>{e}</button>)}
              </div>
            )}
          </div>
          <div style={{flex:1}}>
            <input value={name} onChange={e=>setName(e.target.value)} placeholder="Workout name…"
              style={{background:"transparent",border:"none",outline:"none",fontSize:22,fontWeight:800,color:C.text,fontFamily:F,width:"100%"}}/>
            <div style={{fontSize:13,color:C.sub,marginTop:2}}>{exercises.length} exercise{exercises.length!==1?"s":""}</div>
          </div>
        </div>
      </div>
      {/* Exercise list */}
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 20px"}}>
        {exercises.length===0&&(
          <div style={{textAlign:"center",padding:"50px 20px",color:C.muted}}>
            <div style={{fontSize:44,marginBottom:10}}>📋</div>
            <div style={{fontWeight:700,fontSize:17,color:C.textD,marginBottom:5}}>No exercises yet</div>
            <div style={{fontSize:14}}>Tap "+ Add Exercise" below</div>
          </div>
        )}
        {exercises.map((ex,idx)=>(
          <div key={ex.id} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:16,padding:"14px",marginBottom:11,animation:"fadeUp .25s ease"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
              <span style={{fontSize:16,fontWeight:800,color:C.text,fontFamily:F}}>{ex.name}</span>
              <div style={{display:"flex",gap:6}}>
                <button onClick={()=>movEx(ex.id,-1)} disabled={idx===0} style={{background:"rgba(255,255,255,.07)",border:"none",borderRadius:7,width:28,height:28,cursor:idx===0?"default":"pointer",fontSize:14,color:C.sub,opacity:idx===0?.3:1}}>↑</button>
                <button onClick={()=>movEx(ex.id,1)} disabled={idx===exercises.length-1} style={{background:"rgba(255,255,255,.07)",border:"none",borderRadius:7,width:28,height:28,cursor:idx===exercises.length-1?"default":"pointer",fontSize:14,color:C.sub,opacity:idx===exercises.length-1?.3:1}}>↓</button>
                <button onClick={()=>delEx(ex.id)} style={{background:"rgba(255,64,64,.15)",border:"none",borderRadius:7,width:28,height:28,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
                  <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M1 1L11 11M11 1L1 11" stroke={C.red} strokeWidth="2" strokeLinecap="round"/></svg>
                </button>
              </div>
            </div>
            <div style={{display:"flex",gap:10}}>
              {[{l:"Sets",f:"sets",max:20},{l:"Reps",f:"reps",max:100}].map(({l,f,max})=>(
                <label key={f} style={{flex:1,display:"flex",flexDirection:"column",gap:4}}>
                  <span style={{fontSize:10,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:.6}}>{l}</span>
                  <PhoneInput type="number" min="1" max={max} value={ex[f]}
                    onChange={e=>updEx(ex.id,f,e.target.value)}
                    onBlur={e=>{const n=parseInt(e.target.value);updEx(ex.id,f,n>0?n:1);}}
                    style={{width:"100%",padding:"9px 11px",fontSize:18,fontWeight:800,boxSizing:"border-box"}}/>
                </label>
              ))}
              <label style={{flex:1,display:"flex",flexDirection:"column",gap:4}}>
                <span style={{fontSize:10,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:.6}}>Target {unitLabel(useLbs)}</span>
                <PhoneInput type="number" min="0" step="0.5" placeholder="—"
                  value={ex.targetWeightKg?dispW(ex.targetWeightKg,useLbs):""}
                  onChange={e=>updEx(ex.id,"targetWeightKg",e.target.value?storeW(e.target.value,useLbs):"")}
                  style={{width:"100%",padding:"9px 11px",fontSize:18,fontWeight:800,boxSizing:"border-box"}}/>
              </label>
            </div>
            <div style={{marginTop:8,fontSize:12,color:C.muted,fontWeight:600,textAlign:"center"}}>
              {ex.sets} × {ex.reps}{ex.targetWeightKg?` @ ${dispW(ex.targetWeightKg,useLbs)} ${unitLabel(useLbs)}`:""}
            </div>
          </div>
        ))}
        <button onClick={()=>setShowExSheet(true)} style={{
          width:"100%",padding:"13px",borderRadius:14,border:`1px dashed ${C.blue}55`,
          background:`${C.blue}08`,color:C.blue,fontSize:15,fontWeight:700,
          cursor:"pointer",fontFamily:F,transition:"all .15s",
        }}
          onMouseEnter={e=>{e.currentTarget.style.background=`${C.blue}14`;}}
          onMouseLeave={e=>{e.currentTarget.style.background=`${C.blue}08`;}}>
          + Add Exercise
        </button>
      </div>
      {showExSheet&&<AddExerciseSheet onAdd={addEx} onClose={()=>setShowExSheet(false)}/>}
    </div>
  );
}

/* ══════════════════════════════════════════
   WORKOUT LOG SCREEN
══════════════════════════════════════════ */
function WorkoutLog({dateKey,workouts,setWorkouts,onBack,useLbs,templates}) {
  const stored=workouts[dateKey];
  const [wName,setWName]=useState(stored?.name||"Workout");
  const [exercises,setExercises]=useState(stored?.exercises||[]);
  const [showEx,setShowEx]=useState(false);
  const [showRPE,setShowRPE]=useState(false);
  const [showTpl,setShowTpl]=useState(false);
  const [elapsed,setElapsed]=useState(0);
  const startRef=useRef(Date.now());
  const isToday=dateKey===todayKey();
  useEffect(()=>{
    if(!isToday)return;
    const t=setInterval(()=>setElapsed(Math.floor((Date.now()-startRef.current)/1000)),1000);
    return()=>clearInterval(t);
  },[isToday]);
  const fmt=s=>`${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
  const persist=(exs,nm=wName)=>{
    const upd={...workouts,[dateKey]:{date:dateKey,name:nm,exercises:exs}};
    setWorkouts(upd);ss("wt_workouts_v1",upd);
  };
  const addEx=n=>{const exs=[...exercises,{id:Date.now(),name:n,sets:[{reps:"",weightKg:""}],templateRef:null}];setExercises(exs);persist(exs);setShowEx(false);};
  const updEx=(id,u)=>{const exs=exercises.map(e=>e.id===id?u:e);setExercises(exs);persist(exs);};
  const delEx=id=>{const exs=exercises.filter(e=>e.id!==id);setExercises(exs);persist(exs);};
  const loadTpl=t=>{
    const exs=t.exercises.map(ex=>({id:Date.now()+Math.random(),name:ex.name,sets:Array.from({length:ex.sets},()=>({reps:"",weightKg:""})),templateRef:ex}));
    setExercises(exs);setWName(t.name);persist(exs,t.name);setShowTpl(false);
  };
  const totalSets=exercises.reduce((s,e)=>s+e.sets.length,0);
  const vol=calcVolume(exercises);
  const dVol=useLbs?kgToLbs(vol):vol;
  const dateLabel=new Date(dateKey+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"});
  return (
    <div style={{maxWidth:430,margin:"0 auto",minHeight:"100vh",background:C.bg,paddingBottom:110}}>
      {/* Header */}
      <div style={{background:C.surface,borderBottom:`1px solid ${C.border}`,padding:"52px 18px 18px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
          <button onClick={onBack} style={{background:"rgba(255,255,255,.08)",border:"none",borderRadius:10,padding:"7px 14px",color:C.textD,fontWeight:700,fontSize:14,cursor:"pointer",fontFamily:F}}>← Back</button>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>setShowRPE(true)} style={{background:`${C.accent}18`,border:`1px solid ${C.accent}33`,borderRadius:10,padding:"7px 12px",color:C.accent,fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:F}}>🎯 RPE</button>
            {isToday&&<div style={{background:`${C.accent}15`,border:`1px solid ${C.accent}33`,borderRadius:10,padding:"7px 12px",fontSize:13,fontWeight:800,color:C.accent,fontVariantNumeric:"tabular-nums"}}>⏱ {fmt(elapsed)}</div>}
          </div>
        </div>
        <div style={{fontSize:12,color:C.muted,letterSpacing:.5,textTransform:"uppercase",fontWeight:600,marginBottom:4}}>{dateLabel}</div>
        <input value={wName} onChange={e=>setWName(e.target.value)} onBlur={e=>persist(exercises,e.target.value)}
          style={{background:"transparent",border:"none",outline:"none",fontSize:24,fontWeight:800,color:C.text,fontFamily:F,letterSpacing:-.3,width:"100%"}}/>
        <div style={{display:"flex",gap:16,marginTop:10}}>
          {[{l:"Exercises",v:exercises.length},{l:"Sets",v:totalSets},{l:"Volume",v:dVol>0?`${Math.round(dVol).toLocaleString()} ${unitLabel(useLbs)}`:"—"}].map(({l,v})=>(
            <div key={l}>
              <div style={{fontSize:16,fontWeight:800,color:C.text,fontFamily:F}}>{v}</div>
              <div style={{fontSize:11,color:C.muted,fontWeight:600}}>{l}</div>
            </div>
          ))}
        </div>
      </div>
      {/* Exercises */}
      <div style={{padding:"16px 16px 0"}}>
        {exercises.length===0&&(
          <div style={{textAlign:"center",padding:"50px 20px",color:C.muted}}>
            <div style={{fontSize:48,marginBottom:10}}>🏋️</div>
            <div style={{fontWeight:700,fontSize:18,color:C.textD,marginBottom:5}}>No exercises yet</div>
            {templates.length>0&&<button onClick={()=>setShowTpl(true)} style={{background:`${C.accent}18`,border:`1px solid ${C.accent}33`,borderRadius:12,padding:"10px 20px",color:C.accent,fontWeight:800,fontSize:14,cursor:"pointer",fontFamily:F,marginBottom:8,display:"block",margin:"0 auto 8px"}}>Load a Template</button>}
            <div style={{fontSize:14}}>or add exercises manually</div>
          </div>
        )}
        {exercises.map(ex=>(
          <ExerciseCard key={ex.id} exercise={ex} onUpdate={u=>updEx(ex.id,u)} onDelete={()=>delEx(ex.id)} useLbs={useLbs} templateEx={ex.templateRef}/>
        ))}
      </div>
      {/* Bottom bar */}
      <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:430,padding:"10px 16px 76px",background:`linear-gradient(transparent,${C.bg} 44%)`}}>
        <div style={{display:"flex",gap:8}}>
          {templates.length>0&&exercises.length===0&&(
            <button onClick={()=>setShowTpl(true)} style={{flex:1,padding:"14px",borderRadius:14,background:`${C.blue}22`,border:`1px solid ${C.blue}44`,color:C.blue,fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:F}}>📋 Template</button>
          )}
          <button onClick={()=>setShowEx(true)} style={{flex:1,padding:"14px",borderRadius:14,background:C.accent,border:"none",color:"#000",fontSize:14,fontWeight:800,cursor:"pointer",fontFamily:F,boxShadow:`0 4px 20px ${C.accent}44`}}>
            + Add Exercise
          </button>
        </div>
      </div>
      {showEx&&<AddExerciseSheet onAdd={addEx} onClose={()=>setShowEx(false)}/>}
      {showRPE&&<RPESheet useLbs={useLbs} onClose={()=>setShowRPE(false)}/>}
      {showTpl&&(
        <Sheet onClose={()=>setShowTpl(false)} title="Load Template">
          {templates.map(t=>(
            <button key={t.id} onClick={()=>loadTpl(t)} style={{
              display:"flex",alignItems:"center",gap:12,width:"100%",
              background:"rgba(255,255,255,.04)",border:`1px solid ${C.border}`,borderRadius:14,
              padding:"14px",marginBottom:9,cursor:"pointer",fontFamily:F,textAlign:"left",transition:"all .15s",
            }}
              onMouseEnter={e=>{e.currentTarget.style.background=`${C.accent}0A`;e.currentTarget.style.borderColor=C.accent+"44";}}
              onMouseLeave={e=>{e.currentTarget.style.background="rgba(255,255,255,.04)";e.currentTarget.style.borderColor=C.border;}}>
              <span style={{fontSize:26}}>{t.emoji}</span>
              <div>
                <div style={{fontWeight:700,color:C.text,fontSize:15}}>{t.name}</div>
                <div style={{fontSize:12,color:C.sub,marginTop:2}}>{t.exercises.map(e=>`${e.name} ${e.sets}×${e.reps}`).join(" · ")}</div>
              </div>
            </button>
          ))}
        </Sheet>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════
   TEMPLATES SCREEN
══════════════════════════════════════════ */
function TemplatesScreen({templates,setTemplates,onStartTemplate,useLbs}) {
  const [editing,setEditing]=useState(null);
  const [delConfirm,setDelConfirm]=useState(null);
  const saveTpl=t=>{
    const upd=templates.some(x=>x.id===t.id)?templates.map(x=>x.id===t.id?t:x):[...templates,t];
    setTemplates(upd);ss("wt_templates_v1",upd);setEditing(null);
  };
  const delTpl=id=>{
    const upd=templates.filter(t=>t.id!==id);setTemplates(upd);ss("wt_templates_v1",upd);setDelConfirm(null);
  };
  if(editing) return <TemplateEditor template={editing==="new"?null:editing} onSave={saveTpl} onClose={()=>setEditing(null)} useLbs={useLbs}/>;
  return (
    <div style={{maxWidth:430,margin:"0 auto",minHeight:"100vh",background:C.bg,paddingBottom:90}}>
      <div style={{background:C.surface,borderBottom:`1px solid ${C.border}`,padding:"52px 18px 20px"}}>
        <div style={{fontSize:12,color:C.muted,letterSpacing:.8,textTransform:"uppercase",fontWeight:600,marginBottom:4}}>Workout Plans</div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end"}}>
          <div style={{fontSize:28,fontWeight:900,color:C.text,fontFamily:F,letterSpacing:-.5}}>Templates</div>
          <button onClick={()=>setEditing("new")} style={{background:C.accent,border:"none",borderRadius:12,padding:"10px 18px",color:"#000",fontWeight:800,fontSize:14,cursor:"pointer",fontFamily:F,boxShadow:`0 3px 14px ${C.accent}44`}}>
            + New
          </button>
        </div>
      </div>
      <div style={{padding:"16px"}}>
        {templates.length===0&&(
          <div style={{textAlign:"center",padding:"50px 20px",color:C.muted}}>
            <div style={{fontSize:48,marginBottom:10}}>📋</div>
            <div style={{fontWeight:700,fontSize:18,color:C.textD,marginBottom:6}}>No templates yet</div>
            <div style={{fontSize:14,marginBottom:20}}>Create a "Back Day" or "Push Day" to start workouts in one tap</div>
            <button onClick={()=>setEditing("new")} style={{background:C.accent,border:"none",borderRadius:12,padding:"12px 24px",color:"#000",fontWeight:800,fontSize:15,cursor:"pointer",fontFamily:F}}>Create Template</button>
          </div>
        )}
        {templates.map((t,i)=>(
          <div key={t.id} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:18,padding:"16px",marginBottom:13,animation:`fadeUp .3s ease ${i*.05}s both`}}>
            <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:12}}>
              <div style={{display:"flex",alignItems:"center",gap:11}}>
                <div style={{width:48,height:48,borderRadius:14,background:`${C.accent}18`,border:`1px solid ${C.accent}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24}}>{t.emoji}</div>
                <div>
                  <div style={{fontSize:18,fontWeight:800,color:C.text,fontFamily:F}}>{t.name}</div>
                  <div style={{fontSize:13,color:C.sub,fontWeight:600,marginTop:2}}>{t.exercises.length} exercises</div>
                </div>
              </div>
              <div style={{display:"flex",gap:7}}>
                <button onClick={()=>setEditing(t)} style={{background:`${C.blue}18`,border:"none",borderRadius:9,padding:"6px 12px",cursor:"pointer",fontSize:13,color:C.blue,fontWeight:700,fontFamily:F}}>Edit</button>
                <button onClick={()=>setDelConfirm(t.id)} style={{background:"rgba(255,64,64,.15)",border:"none",borderRadius:9,padding:"6px 10px",cursor:"pointer",display:"flex",alignItems:"center"}}>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M1 1L11 11M11 1L1 11" stroke={C.red} strokeWidth="2" strokeLinecap="round"/></svg>
                </button>
              </div>
            </div>
            <div style={{marginBottom:12}}>
              {t.exercises.map((ex,j)=>(
                <div key={j} style={{display:"flex",justifyContent:"space-between",padding:"7px 0",borderBottom:j<t.exercises.length-1?`1px solid ${C.border}`:"none"}}>
                  <span style={{fontSize:14,fontWeight:500,color:C.textD}}>{ex.name}</span>
                  <span style={{fontSize:13,color:C.muted,fontWeight:600}}>
                    {ex.sets}×{ex.reps}{ex.targetWeightKg?<span style={{color:C.accent}}> @ {dispW(ex.targetWeightKg,useLbs)}{unitLabel(useLbs)}</span>:""}
                  </span>
                </div>
              ))}
            </div>
            <button onClick={()=>onStartTemplate(t)} style={{width:"100%",padding:"12px",borderRadius:12,background:C.accent,border:"none",color:"#000",fontSize:15,fontWeight:800,cursor:"pointer",fontFamily:F,boxShadow:`0 3px 14px ${C.accent}33`}}>
              Start Workout →
            </button>
          </div>
        ))}
      </div>
      {delConfirm&&(
        <div style={{position:"fixed",inset:0,zIndex:400,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(0,0,0,.7)",backdropFilter:"blur(4px)",padding:20}}>
          <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:20,padding:"24px",width:"100%",maxWidth:320,animation:"fadeUp .2s ease"}}>
            <div style={{fontSize:17,fontWeight:800,color:C.text,marginBottom:8,textAlign:"center"}}>Delete template?</div>
            <div style={{fontSize:14,color:C.sub,textAlign:"center",marginBottom:20}}>This cannot be undone.</div>
            <div style={{display:"flex",gap:10}}>
              <button onClick={()=>setDelConfirm(null)} style={{flex:1,padding:"12px",borderRadius:12,background:"rgba(255,255,255,.08)",border:"none",color:C.text,fontWeight:700,fontSize:15,cursor:"pointer",fontFamily:F}}>Cancel</button>
              <button onClick={()=>delTpl(delConfirm)} style={{flex:1,padding:"12px",borderRadius:12,background:C.red,border:"none",color:"#fff",fontWeight:800,fontSize:15,cursor:"pointer",fontFamily:F}}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════
   CALENDAR SCREEN
══════════════════════════════════════════ */
function CalendarScreen({workouts,onSelectDate,useLbs}) {
  const now=new Date();
  const [vY,setVY]=useState(now.getFullYear());
  const [vM,setVM]=useState(now.getMonth());
  const [sel,setSel]=useState(null);
  const firstDay=new Date(vY,vM,1).getDay(), dim=new Date(vY,vM+1,0).getDate();
  const cells=[...Array(firstDay).fill(null),...Array.from({length:dim},(_,i)=>i+1)];
  const prev=()=>vM===0?(setVY(y=>y-1),setVM(11)):setVM(m=>m-1);
  const next=()=>vM===11?(setVY(y=>y+1),setVM(0)):setVM(m=>m+1);
  const tKey=todayKey(); const selW=sel?workouts[sel]:null;
  return (
    <div style={{maxWidth:430,margin:"0 auto",minHeight:"100vh",background:C.bg,paddingBottom:90}}>
      <div style={{background:C.surface,borderBottom:`1px solid ${C.border}`,padding:"52px 18px 20px"}}>
        <div style={{fontSize:12,color:C.muted,letterSpacing:.8,textTransform:"uppercase",fontWeight:600,marginBottom:4}}>Workout History</div>
        <div style={{fontSize:28,fontWeight:900,color:C.text,fontFamily:F,letterSpacing:-.5}}>Calendar</div>
      </div>
      <div style={{padding:"16px"}}>
        {/* Month nav */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14,background:C.card,border:`1px solid ${C.border}`,borderRadius:14,padding:"12px 14px"}}>
          <button onClick={prev} style={{background:"rgba(255,255,255,.07)",border:"none",borderRadius:9,width:34,height:34,cursor:"pointer",fontSize:18,color:C.textD,display:"flex",alignItems:"center",justifyContent:"center"}}>‹</button>
          <div style={{fontSize:17,fontWeight:800,color:C.text,fontFamily:F}}>{MONTHS[vM]} {vY}</div>
          <button onClick={next} style={{background:"rgba(255,255,255,.07)",border:"none",borderRadius:9,width:34,height:34,cursor:"pointer",fontSize:18,color:C.textD,display:"flex",alignItems:"center",justifyContent:"center"}}>›</button>
        </div>
        {/* Day headers */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",marginBottom:6}}>
          {DAYS.map(d=><div key={d} style={{textAlign:"center",fontSize:11,fontWeight:700,color:C.muted,letterSpacing:.4}}>{d}</div>)}
        </div>
        {/* Grid */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4,marginBottom:18}}>
          {cells.map((day,i)=>{
            if(!day)return <div key={i}/>;
            const key=`${vY}-${String(vM+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
            const has=!!(workouts[key]?.exercises?.length>0),isTod=key===tKey,isSel=key===sel;
            return (
              <button key={i} onClick={()=>setSel(isSel?null:key)} style={{
                aspectRatio:"1",border:`1px solid ${isSel?C.accent:isTod?C.accent+"44":C.border}`,
                borderRadius:10,cursor:"pointer",
                background:isSel?C.accent:isTod?`${C.accent}12`:"transparent",
                display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",transition:"all .15s",
              }}>
                <span style={{fontSize:14,fontWeight:isSel||isTod?800:400,color:isSel?"#000":isTod?C.accent:C.textD}}>{day}</span>
                {has&&<div style={{width:4,height:4,borderRadius:"50%",background:isSel?"#000":C.accent,marginTop:1}}/>}
              </button>
            );
          })}
        </div>
        {/* Selected day */}
        {sel&&(
          <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:18,padding:"15px",animation:"fadeUp .25s ease"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
              <div>
                <div style={{fontSize:16,fontWeight:800,color:C.text,fontFamily:F}}>
                  {new Date(sel+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"})}
                </div>
                {selW&&<div style={{fontSize:13,color:C.sub,fontWeight:600,marginTop:2}}>{selW.name}</div>}
              </div>
              <button onClick={()=>onSelectDate(sel)} style={{background:selW?C.accent:"rgba(255,255,255,.08)",border:"none",borderRadius:11,padding:"8px 14px",color:selW?"#000":C.sub,fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:F}}>
                {selW?"View":"Log"}
              </button>
            </div>
            {selW?.exercises?.length>0
              ?selW.exercises.map((ex,i)=>{
                const maxW=Math.max(0,...ex.sets.map(s=>parseFloat(s.weightKg)||0));
                const vol=ex.sets.reduce((s,set)=>s+(parseFloat(set.reps)||0)*(parseFloat(set.weightKg)||0),0);
                return(
                  <div key={i} style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:i<selW.exercises.length-1?`1px solid ${C.border}`:"none"}}>
                    <div>
                      <div style={{fontSize:14,fontWeight:700,color:C.text}}>{ex.name}</div>
                      <div style={{fontSize:12,color:C.muted}}>{ex.sets.length} sets</div>
                    </div>
                    <div style={{textAlign:"right"}}>
                      {maxW>0&&<div style={{fontSize:13,fontWeight:700,color:C.green}}>↑ {dispW(maxW,useLbs)} {unitLabel(useLbs)}</div>}
                      {vol>0&&<div style={{fontSize:12,color:C.muted}}>{Math.round(useLbs?kgToLbs(vol):vol).toLocaleString()} {unitLabel(useLbs)}</div>}
                    </div>
                  </div>
                );
              })
              :<div style={{textAlign:"center",padding:"12px 0",color:C.muted,fontSize:14}}>No workout logged</div>
            }
          </div>
        )}
        {/* Legend */}
        <div style={{display:"flex",gap:14,marginTop:14}}>
          <div style={{display:"flex",alignItems:"center",gap:5,fontSize:12,color:C.muted,fontWeight:600}}>
            <div style={{width:7,height:7,borderRadius:"50%",background:C.accent}}/> Has workout
          </div>
          <div style={{display:"flex",alignItems:"center",gap:5,fontSize:12,color:C.muted,fontWeight:600}}>
            <div style={{width:14,height:14,borderRadius:4,border:`1px solid ${C.accent}44`,background:`${C.accent}12`}}/> Today
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   HOME SCREEN
══════════════════════════════════════════ */
function HomeScreen({workouts,onGoToday,useLbs,setUseLbs}) {
  const maxes=getMaxWeights(workouts);
  const tKey=todayKey(); const todayW=workouts[tKey];
  const total=Object.keys(workouts).filter(k=>workouts[k].exercises?.length>0).length;
  const exNames=Object.keys(maxes).sort();
  const hr=new Date().getHours(),greet=hr<12?"Morning":hr<17?"Afternoon":"Evening";
  const streak=(()=>{let s=0,d=new Date();for(let i=0;i<365;i++){const k=toDateKey(d);if(workouts[k]?.exercises?.length>0)s++;else if(i>0)break;d.setDate(d.getDate()-1);}return s;})();
  const icons=["🏋️","💪","🦵","🏃","🔥","⚡","🎯","💥","🦾","🏆"];
  return (
    <div style={{maxWidth:430,margin:"0 auto",minHeight:"100vh",background:C.bg,paddingBottom:90}}>
      {/* Hero */}
      <div style={{background:C.surface,borderBottom:`1px solid ${C.border}`,padding:"52px 18px 22px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:18}}>
          <div>
            <div style={{fontSize:12,color:C.muted,letterSpacing:.5,textTransform:"uppercase",fontWeight:600}}>
              {new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}
            </div>
            <div style={{fontSize:28,fontWeight:900,color:C.text,fontFamily:F,letterSpacing:-.5,marginTop:4}}>
              Good {greet} <span style={{color:C.accent}}>💪</span>
            </div>
          </div>
          {/* kg / lbs toggle */}
          <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:10,display:"flex",overflow:"hidden"}}>
            {["kg","lbs"].map(u=>{
              const a=useLbs?u==="lbs":u==="kg";
              return <button key={u} onClick={()=>setUseLbs(u==="lbs")} style={{padding:"7px 14px",border:"none",background:a?C.accent:"transparent",color:a?"#000":C.sub,fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:F,transition:"all .2s"}}>{u}</button>;
            })}
          </div>
        </div>
        <div style={{display:"flex",gap:10}}>
          {[{l:"Workouts",v:total,i:"🏋️"},{l:"Streak",v:`${streak}d`,i:"🔥"},{l:"PRs",v:exNames.length,i:"🏆"}].map(({l,v,i})=>(
            <div key={l} style={{flex:1,background:C.card,border:`1px solid ${C.border}`,borderRadius:12,padding:"11px 8px",textAlign:"center"}}>
              <div style={{fontSize:15}}>{i}</div>
              <div style={{fontSize:20,fontWeight:900,color:C.text,fontFamily:F,marginTop:2}}>{v}</div>
              <div style={{fontSize:10,color:C.muted,fontWeight:700,marginTop:1}}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{padding:"16px"}}>
        {/* Today card */}
        <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:18,padding:"15px",marginBottom:18}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <div style={{fontSize:16,fontWeight:800,color:C.text,fontFamily:F}}>Today's Workout</div>
            <button onClick={onGoToday} style={{background:C.accent,border:"none",borderRadius:11,padding:"8px 16px",color:"#000",fontWeight:800,fontSize:13,cursor:"pointer",fontFamily:F,boxShadow:`0 2px 12px ${C.accent}44`}}>
              {todayW?.exercises?.length>0?"Continue ›":"Start ›"}
            </button>
          </div>
          {todayW?.exercises?.length>0?(
            <>
              <div style={{fontSize:13,color:C.sub,fontWeight:600,marginBottom:10}}>
                {todayW.name} · {todayW.exercises.length} exercises · {Math.round(useLbs?kgToLbs(calcVolume(todayW.exercises)):calcVolume(todayW.exercises)).toLocaleString()} {unitLabel(useLbs)} vol
              </div>
              {todayW.exercises.map((ex,i)=>{
                const maxW=Math.max(0,...ex.sets.map(s=>parseFloat(s.weightKg)||0));
                return(
                  <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:i<todayW.exercises.length-1?`1px solid ${C.border}`:"none"}}>
                    <span style={{fontSize:14,fontWeight:600,color:C.text}}>{ex.name}</span>
                    <div style={{display:"flex",gap:6}}>
                      <Tag>{ex.sets.length} sets</Tag>
                      {maxW>0&&<Tag color={C.green}>↑{dispW(maxW,useLbs)}{unitLabel(useLbs)}</Tag>}
                    </div>
                  </div>
                );
              })}
            </>
          ):(
            <div style={{textAlign:"center",padding:"18px 0",color:C.muted}}>
              <div style={{fontSize:34,marginBottom:6}}>🚀</div>
              <div style={{fontSize:14,fontWeight:600,color:C.textD}}>Ready to train?</div>
            </div>
          )}
        </div>

        {/* PRs */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
          <div style={{fontSize:17,fontWeight:800,color:C.text,fontFamily:F}}>Personal Records 🏆</div>
          <div style={{fontSize:12,color:C.muted,fontWeight:600}}>All-time highs</div>
        </div>
        {exNames.length===0?(
          <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:18,padding:"28px 16px",textAlign:"center"}}>
            <div style={{fontSize:38,marginBottom:7}}>🏅</div>
            <div style={{fontSize:15,fontWeight:700,color:C.textD,marginBottom:3}}>No records yet</div>
            <div style={{fontSize:13,color:C.muted}}>Log workouts with weights to see PRs</div>
          </div>
        ):(
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            {exNames.map((name,i)=>{
              const rec=maxes[name];
              const dl=new Date(rec.date+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
              return(
                <div key={name} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:16,padding:"13px",animation:`fadeUp .3s ease ${i*.04}s both`}}>
                  <div style={{fontSize:18,marginBottom:5}}>{icons[i%icons.length]}</div>
                  <div style={{fontSize:13,fontWeight:700,color:C.textD,marginBottom:5,lineHeight:1.2}}>{name}</div>
                  <div style={{fontSize:24,fontWeight:900,color:C.accent,fontFamily:F,letterSpacing:-.5,lineHeight:1}}>
                    {dispW(rec.weight,useLbs)}<span style={{fontSize:12,fontWeight:700,color:C.muted}}> {unitLabel(useLbs)}</span>
                  </div>
                  <div style={{fontSize:11,color:C.muted,fontWeight:600,marginTop:3}}>Set {dl}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   TAB BAR
══════════════════════════════════════════ */
function TabBar({tab,setTab}) {
  const tabs=[
    {id:"home",label:"Home",icon:a=><svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M3 9.5L11 3L19 9.5V19H14v-5h-4v5H3V9.5Z" fill={a?C.accent:"none"} stroke={a?C.accent:C.muted} strokeWidth="1.8" strokeLinejoin="round"/></svg>},
    {id:"log",label:"Today",icon:a=><svg width="22" height="22" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="12" r="8" fill={a?C.accent:"none"} stroke={a?C.accent:C.muted} strokeWidth="1.8"/><path d="M11 8v4l2.5 2" stroke={a?"#000":C.muted} strokeWidth="1.8" strokeLinecap="round"/><path d="M8.5 2h5" stroke={a?C.accent:C.muted} strokeWidth="1.8" strokeLinecap="round"/></svg>},
    {id:"templates",label:"Templates",icon:a=><svg width="22" height="22" viewBox="0 0 22 22" fill="none"><rect x="3" y="3" width="16" height="16" rx="3" fill={a?C.accent:"none"} stroke={a?C.accent:C.muted} strokeWidth="1.8"/><path d="M7 8h8M7 12h5M7 16h6" stroke={a?"#000":C.muted} strokeWidth="1.8" strokeLinecap="round"/></svg>},
    {id:"calendar",label:"Calendar",icon:a=><svg width="22" height="22" viewBox="0 0 22 22" fill="none"><rect x="3" y="5" width="16" height="14" rx="3" fill={a?C.accent:"none"} stroke={a?C.accent:C.muted} strokeWidth="1.8"/><path d="M7 3v4M15 3v4M3 10h16" stroke={a?C.accent:C.muted} strokeWidth="1.8" strokeLinecap="round"/><circle cx="8" cy="15" r="1.2" fill={a?"#000":C.muted}/><circle cx="11" cy="15" r="1.2" fill={a?"#000":C.muted}/><circle cx="14" cy="15" r="1.2" fill={a?"#000":C.muted}/></svg>},
  ];
  return (
    <div style={{
      position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",
      width:"100%",maxWidth:430,
      background:"rgba(13,13,15,.92)",backdropFilter:"blur(20px)",
      borderTop:`1px solid ${C.border}`,display:"flex",zIndex:50,paddingBottom:20,
    }}>
      {tabs.map(({id,label,icon})=>{
        const a=tab===id;
        return(
          <button key={id} onClick={()=>setTab(id)} style={{flex:1,background:"none",border:"none",padding:"10px 0 4px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
            {icon(a)}
            <span style={{fontSize:10,fontWeight:a?800:500,color:a?C.accent:C.muted,fontFamily:F}}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ══════════════════════════════════════════
   ROOT
══════════════════════════════════════════ */
export default function App() {
  const [workouts, setWorkouts] = useState(()=>ls("wt_workouts_v1",{}));
  const [templates,setTemplates]= useState(()=>ls("wt_templates_v1",[]));
  const [useLbs,   setUseLbs]   = useState(()=>ls("wt_units_v1",false));
  const [tab,      setTab]      = useState("home");
  const [logDate,  setLogDate]  = useState(todayKey());
  useEffect(()=>ss("wt_units_v1",useLbs),[useLbs]);
  const goToDate=dk=>{setLogDate(dk);setTab("log");};
  const handleTab=t=>{if(t==="log")goToDate(todayKey());else setTab(t);};
  const startTemplate=t=>{
    const exs=t.exercises.map(ex=>({id:Date.now()+Math.random(),name:ex.name,sets:Array.from({length:ex.sets},()=>({reps:"",weightKg:""})),templateRef:ex}));
    const upd={...workouts,[todayKey()]:{date:todayKey(),name:t.name,exercises:exs}};
    setWorkouts(upd);ss("wt_workouts_v1",upd);goToDate(todayKey());
  };
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800;900&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
        html,body,#root{background:${C.bg};font-family:${F};color:${C.text};}
        input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;}
        ::-webkit-scrollbar{width:4px;} ::-webkit-scrollbar-track{background:transparent;}
        ::-webkit-scrollbar-thumb{background:rgba(255,255,255,.1);border-radius:2px;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes sheetUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
        button{-webkit-tap-highlight-color:transparent;cursor:pointer;}
        input::placeholder{color:${C.muted};}
      `}</style>
      {tab==="home"      &&<HomeScreen workouts={workouts} onGoToday={()=>goToDate(todayKey())} useLbs={useLbs} setUseLbs={setUseLbs}/>}
      {tab==="log"       &&<WorkoutLog dateKey={logDate} workouts={workouts} setWorkouts={setWorkouts} onBack={()=>setTab("home")} useLbs={useLbs} templates={templates}/>}
      {tab==="templates" &&<TemplatesScreen templates={templates} setTemplates={setTemplates} onStartTemplate={startTemplate} useLbs={useLbs}/>}
      {tab==="calendar"  &&<CalendarScreen workouts={workouts} onSelectDate={goToDate} useLbs={useLbs}/>}
      <TabBar tab={tab} setTab={handleTab}/>
    </>
  );
}
