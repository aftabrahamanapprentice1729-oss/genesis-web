import {useEffect, useId, useState} from 'react';
import {asset, loadFile} from '../data/catalog';

export function Icon({name, size = 18}) {
  const paths = {
    search:<><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></>,
    sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/></>,
    audio:<><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/></>,
    menu:<path d="M4 7h16M4 12h16M4 17h16"/>,
    close:<path d="m6 6 12 12M18 6 6 18"/>,
    play:<path d="m8 5 11 7-11 7z"/>,
    pause:<path d="M9 5v14m6-14v14"/>,
    arrow:<path d="M3.5 12h16M14 6l6 6-6 6"/>,
    diagonal:<path d="M6 18 18 6M7 6h11v11"/>,
    grid:<><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/></>,
    layers:<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>,
    pulse:<path d="M2 12h5l3-7 4 14 3-7h5"/>,
    book:<path d="M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3Zm0 13a3 3 0 0 1 3-3h12M8 8h6"/>,
    chevron:<path d="m7 10 5 5 5-5"/>,
    download:<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export function Mark() {
  return <svg className="mark" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
    <path d="M32 7 54 19.5v25L32 57 10 44.5v-25ZM32 7v50M10 19.5l44 25m0-25-44 25"/>
    <circle cx="32" cy="32" r="5.5" fill="currentColor"/>
  </svg>;
}

export function useResource(path) {
  const [result, setResult] = useState({path:'', data:null, error:''});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    loadFile(path, controller.signal).then(data => setResult({path,data,error:''})).catch(error => {
      if (!controller.signal.aborted) setResult({path,data:null,error:error.message});
    });
    return () => controller.abort();
  }, [path, attempt]);
  const retry = () => { setResult({path:'',data:null,error:''}); setAttempt(number => number + 1); };
  return {...(result.path === path ? result : {data:null,error:''}), retry};
}

export function ResourceState({resource}) {
  return resource.error
    ? <div className="notice" role="alert">{resource.error} <button onClick={resource.retry}>Retry</button></div>
    : <div className="skeleton" role="status"><span>Loading research data</span><i/><i/><i/></div>;
}

export function Heading({label, title, children, transition}) {
  return <header className="page-heading">
    {label && <div className="eyebrow"><span/>{label}</div>}
    <h1 style={transition?{viewTransitionName:transition}:undefined}>{title}</h1>
    {children && <p>{children}</p>}
  </header>;
}

export function Select({label, value, onChange, children}) {
  return <label className="field"><span>{label}</span><span className="select-wrap">
    <select value={value} onChange={event => onChange(event.target.value)}>{children}</select><Icon name="chevron" size={14}/>
  </span></label>;
}

export function Slider({label, value, min, max, step = 1, onChange, children}) {
  const id = useId();
  return <label className="field slider" htmlFor={id}><span>{label} <output>{children ?? value}</output></span>
    <input id={id} aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={event => onChange(Number(event.target.value))}/>
  </label>;
}

export function Download({path, data, name = 'genesis-session.json', children = 'Download JSON'}) {
  if (path) return <a className="button small secondary" href={asset(path)} download><Icon name="download"/>{children}</a>;
  return <button className="small secondary" disabled={data == null} onClick={() => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}));
    const link = document.createElement('a');
    link.href = url; link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }}><Icon name="download"/>{children}</button>;
}

export function Table({rows, columns, caption}) {
  if (!rows.length) return <p className="muted">No matching records.</p>;
  return <div className="table-scroll" tabIndex="0" aria-label={caption}>
    <table><caption>{caption}</caption><thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={i}>{columns.map(column => {
      const cell = row[column];
      return <td key={column}>{cell == null ? '—' : typeof cell === 'object' ? JSON.stringify(cell) : String(cell)}</td>;
    })}</tr>)}</tbody></table>
  </div>;
}
