import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, ArrowLeft, Building2, Check, ChevronRight, Download, Factory, HeartPulse, Home, Landmark, Pause, Play, Save, School, Settings2, Shovel, Trees, Wallet, X } from 'lucide-react';
import CityScene from './components/CityScene';
import { applyTileAction } from './engine/cityEngine';
import { exportCity, importCity, loadLastCity, saveCity } from './game/saveStore';
import { createCity, tileKey, type CityState, type GameMode, type ServiceType, type ToolType } from './game/types';

const tools: { id: ToolType; label: string; key: string; icon: typeof Home; help: string }[] = [
  { id: 'select', label: 'Inspect', key: '1', icon: Settings2, help: 'Inspect a plot' },
  { id: 'road', label: 'Roads', key: '2', icon: Activity, help: 'Build a road · $60' },
  { id: 'residential', label: 'Homes', key: '3', icon: Home, help: 'Zone residential plots' },
  { id: 'commercial', label: 'Commerce', key: '4', icon: Building2, help: 'Zone shops and offices' },
  { id: 'industrial', label: 'Industry', key: '5', icon: Factory, help: 'Zone workshops and factories' },
  { id: 'services', label: 'Services', key: '6', icon: Trees, help: 'Place parks, schools or clinics' },
  { id: 'bulldoze', label: 'Bulldoze', key: '7', icon: Shovel, help: 'Clear a plot' },
];
const serviceOptions: { id: ServiceType; label: string; cost: number; icon: typeof Trees }[] = [
  { id: 'park', label: 'Pocket park', cost: 1800, icon: Trees },
  { id: 'school', label: 'Primary school', cost: 4500, icon: School },
  { id: 'clinic', label: 'Local clinic', cost: 6000, icon: HeartPulse },
];
const formatMoney = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
const formatCount = (value: number) => new Intl.NumberFormat('en-US').format(value);

export default function App() {
  const [city, setCity] = useState<CityState | null>(null);
  const cityRef = useRef<CityState | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const [savedCity, setSavedCity] = useState<CityState | null>(null);
  const [cityName, setCityName] = useState('New Horizon');
  const [tool, setTool] = useState<ToolType>('road');
  const [serviceType, setServiceType] = useState<ServiceType>('park');
  const [selected, setSelected] = useState<{ x: number; z: number } | null>(null);
  const [showGoals, setShowGoals] = useState(true);
  const [toast, setToast] = useState('');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [mobileTools, setMobileTools] = useState(false);
  const [importError, setImportError] = useState('');
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const fileRef = useRef<HTMLInputElement>(null);
  const lastPaint = useRef('');

  useEffect(() => {
    let active = true;
    loadLastCity().then((loaded) => { if (active && loaded) setSavedCity(loaded); }).catch(() => undefined);
    const worker = new Worker(new URL('./engine/simulation.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<{ id: number; city: CityState }>) => {
      const current = cityRef.current;
      if (!current || event.data.id !== 1) return;
      const next = { ...event.data.city, paused: current.paused, speed: current.speed };
      cityRef.current = next;
      setCity(next);
    };
    return () => { active = false; worker.terminate(); workerRef.current = null; };
  }, []);
  useEffect(() => { cityRef.current = city; }, [city]);
  useEffect(() => {
    if (!city || screen !== 'game') return;
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      saveCity(city).then(() => { setSaveState('saved'); setSavedCity(city); }).catch(() => setSaveState('error'));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [city, screen]);
  useEffect(() => {
    if (!city || city.paused || screen !== 'game') return;
    const timer = window.setInterval(() => {
      const current = cityRef.current;
      const worker = workerRef.current;
      if (current && worker) worker.postMessage({ id: 1, city: current });
    }, Math.round(9000 / city.speed));
    return () => window.clearInterval(timer);
  }, [city?.paused, city?.speed, screen]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (screen !== 'game') return;
    const keydown = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).tagName === 'INPUT') return;
      const match = tools.find((item) => item.key === event.key);
      if (match) setTool(match.id);
      if (event.code === 'Space' && cityRef.current) {
        event.preventDefault();
        const next = { ...cityRef.current, paused: !cityRef.current.paused, updatedAt: Date.now() };
        cityRef.current = next;
        setCity(next);
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [screen]);

  const startCity = (mode: GameMode) => {
    const next = createCity(cityName, mode);
    cityRef.current = next;
    setCity(next);
    setSavedCity(next);
    setSelected(null);
    setTool('road');
    setScreen('game');
  };
  const continueCity = () => {
    if (!savedCity) return;
    const next = { ...savedCity, paused: false, updatedAt: Date.now() };
    cityRef.current = next;
    setCity(next);
    setScreen('game');
  };
  const placeTile = useCallback((x: number, z: number) => {
    const current = cityRef.current;
    if (!current) return;
    const key = String(x) + ',' + String(z);
    if (tool === 'select') { setSelected({ x, z }); return; }
    if (lastPaint.current === key) return;
    lastPaint.current = key;
    const result = applyTileAction(current, x, z, tool, serviceType);
    if (!result.ok) { setToast(result.message); return; }
    cityRef.current = result.city;
    setCity(result.city);
    setSelected({ x, z });
    if (result.message) setToast(result.message);
  }, [tool, serviceType]);
  const setPause = (paused: boolean) => {
    if (!cityRef.current) return;
    const next = { ...cityRef.current, paused, updatedAt: Date.now() };
    cityRef.current = next;
    setCity(next);
  };
  const setSpeed = (speed: 1 | 2 | 3) => {
    if (!cityRef.current) return;
    const next = { ...cityRef.current, speed, updatedAt: Date.now() };
    cityRef.current = next;
    setCity(next);
  };
  const saveNow = async () => {
    if (!city) return;
    setSaveState('saving');
    try { await saveCity(city); setSaveState('saved'); setToast('City saved on this device'); }
    catch { setSaveState('error'); setToast('Could not save city storage'); }
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const loaded = await importCity(file);
      cityRef.current = loaded;
      setCity(loaded);
      setSavedCity(loaded);
      setImportError('');
      setScreen('game');
      setToast('City save imported');
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Could not import this save file');
    }
  };

  const selectedTile = city && selected ? city.tiles[tileKey(selected.x, selected.z)] : null;
  const day = city ? ((city.day - 1) % 360) + 1 : 1;
  const year = city ? Math.floor((city.day - 1) / 360) + 1 : 1;
  const season = day <= 90 ? 'SPRING' : day <= 180 ? 'SUMMER' : day <= 270 ? 'AUTUMN' : 'WINTER';

  if (!city || screen === 'home') return (
    <main className="landing-screen">
      <header className="landing-topbar">
        <a className="brand-lockup" href="#home"><span className="brand-symbol">S</span><span><b>SKYLINE</b><small>CITY BUILDER</small></span></a>
        <span className="build-tag"><i /> EARLY ACCESS <b>0.1.0</b></span>
      </header>
      <section className="landing-hero" id="home">
        <div className="hero-copy">
          <span className="eyebrow"><i /> YOUR CITY. YOUR RULES.</span>
          <h1>Build a world<br />worth <em>living in.</em></h1>
          <p>From the first street to a skyline that touches the clouds. Plan the roads, shape the neighborhoods and watch your city come to life.</p>
          <div className="hero-features"><span>◈ ISOMETRIC 3D WORLD</span><span>✦ LIVE CITY SIMULATION</span><span>↗ LOCAL CITY SAVES</span></div>
        </div>
        <div className="hero-art" aria-label="Stylised city illustration">
          <div className="art-glow" /><div className="art-sun" />
          <div className="art-tower tower-one" /><div className="art-tower tower-two" /><div className="art-tower tower-three" /><div className="art-tower tower-four" /><div className="art-road" /><div className="art-park" />
          <span className="art-caption">A CITY IS ALWAYS IN MOTION</span>
        </div>
      </section>
      <section className="launch-section">
        <div className="launch-title"><div><span className="eyebrow">START BUILDING</span><h2>Choose your game mode</h2></div><span>YOUR CITY SAVES LOCALLY</span></div>
        <div className="mode-grid">
          <button className="mode-card sandbox" onClick={() => startCity('sandbox')}><span className="mode-symbol">▧</span><span><b>Sandbox</b><small>Explore, experiment and build freely with a larger starting budget.</small></span><ChevronRight /></button>
          <button className="mode-card career" onClick={() => startCity('career')}><span className="mode-symbol">✦</span><span><b>Career</b><small>Start lean, complete milestones and grow into a thriving city.</small></span><ChevronRight /></button>
        </div>
        <label className="city-name"><span>CITY NAME</span><input value={cityName} maxLength={28} onChange={(event) => setCityName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') startCity('sandbox'); }} /><small>{cityName.length}/28</small></label>
        <div className="launch-actions">{savedCity && <button className="secondary-button" onClick={continueCity}><Play size={16}/> Continue {savedCity.name}</button>}<button className="text-button" onClick={() => fileRef.current?.click()}><Download size={15}/> Import city save</button><input ref={fileRef} hidden type="file" accept=".json,.skyline.json,application/json" onChange={(event) => importFile(event.target.files?.[0])}/></div>
        {importError && <p className="error-text">{importError}</p>}
      </section>
      <footer className="landing-footer"><span>SKYLINE CITY BUILDER / A NEW WORLD IN PROGRESS</span><span>DESIGNED TO BUILD, MADE TO GROW.</span></footer>
    </main>
  );

  return (
    <main className="game-shell">
      <header className="game-topbar">
        <div className="game-identity"><button className="back-button" onClick={() => setScreen('home')} aria-label="Back"><ArrowLeft size={17}/></button><span className="brand-symbol compact-symbol">S</span><span className="city-heading"><b>SKYLINE</b><small>{city.name} · {city.mode.toUpperCase()} · DAY {city.day}</small></span></div>
        <div className="top-stats"><div><small>TREASURY</small><b><Wallet size={14}/>{formatMoney(city.money)}</b></div><div><small>POPULATION</small><b><Home size={14}/>{formatCount(city.population)}</b></div><div><small>JOBS</small><b><Building2 size={14}/>{formatCount(city.jobs)}</b></div><div className="happiness"><small>HAPPINESS</small><b>✦ {city.happiness}%</b></div></div>
        <div className="top-actions"><span className={'save-indicator ' + saveState}>{saveState === 'saving' ? 'SAVING' : saveState === 'error' ? 'SAVE ERROR' : 'SAVED'}</span><button className="icon-button" onClick={saveNow} title="Save city"><Save size={16}/></button><button className="icon-button" onClick={() => exportCity(city)} title="Export city"><Download size={16}/></button><button className="icon-button mobile-only" onClick={() => setMobileTools(!mobileTools)} aria-label="Toggle tools"><Settings2 size={17}/></button></div>
      </header>
      <section className="city-workspace">
        <aside className={'build-panel ' + (mobileTools ? 'mobile-open' : '')}>
          <div className="panel-title"><span><small>CONSTRUCTION</small><b>Build menu</b></span><button className="mobile-only icon-button" onClick={() => setMobileTools(false)} aria-label="Close tools"><X size={15}/></button></div>
          <div className="tool-list">{tools.map((item) => { const Icon = item.icon; return <button key={item.id} className={'tool-button ' + (tool === item.id ? 'active' : '')} onClick={() => { setTool(item.id); setMobileTools(false); lastPaint.current = ''; }} title={item.help}><Icon size={17}/><span>{item.label}</span><kbd>{item.key}</kbd></button>; })}</div>
          {tool === 'services' && <div className="service-picker"><small>SERVICE TYPE</small>{serviceOptions.map((item) => { const Icon = item.icon; return <button key={item.id} className={serviceType === item.id ? 'selected' : ''} onClick={() => setServiceType(item.id)}><Icon size={15}/><span>{item.label}</span><b>{formatMoney(item.cost)}</b></button>; })}</div>}
          <div className="tool-help">✦ <span>{tools.find((item) => item.id === tool)?.help}</span></div>
          <div className="funds"><small>AVAILABLE FUNDS</small><b>{formatMoney(city.money)}</b><span>{city.mode === 'sandbox' ? 'SANDBOX FUNDING' : 'CAREER TREASURY'}</span></div>
        </aside>
        <div className="scene-wrap">
          <CityScene city={city} tool={tool} selectedCell={selected} onTileAction={placeTile}/>
          <div className="map-label"><i/><span><b>{city.name.toUpperCase()}</b><small>BUILD AREA · 30 × 30 TILES</small></span></div>
          <div className="camera-hint">DRAG TO ROTATE <kbd>Q</kbd><kbd>E</kbd> · SCROLL TO ZOOM · RIGHT-DRAG TO PAN</div>
          {toast && <div className="toast"><Check size={14}/>{toast}</div>}
        </div>
        <aside className="right-panel">
          <div className="panel-title"><span><small>CITY OVERVIEW</small><b>At a glance</b></span><button className="icon-button" onClick={() => setShowGoals(!showGoals)} aria-label="Toggle goals"><Landmark size={15}/></button></div>
          <div className="overview-grid">
            <div className="overview-card"><small>RESIDENTS</small><b>{formatCount(city.population)}</b><span>citizens</span></div>
            <div className="overview-card"><small>EMPLOYMENT</small><b>{city.population ? Math.min(100, Math.round(city.jobs / city.population * 100)) : 0}%</b><span>{formatCount(city.jobs)} jobs</span></div>
            <div className="overview-card"><small>HAPPINESS</small><b>{city.happiness}%</b><span>{city.happiness >= 80 ? 'Very happy' : 'City wellbeing'}</span></div>
            <div className="overview-card"><small>BUILDINGS</small><b>{formatCount(city.buildingCount)}</b><span>{city.roadCount} road tiles</span></div>
          </div>
          {showGoals && <div className="milestones"><div className="section-label"><span>{city.mode === 'career' ? 'CAREER MILESTONES' : 'SANDBOX GOALS'}</span><span>{city.milestones.filter((item) => item.completed).length}/{city.milestones.length}</span></div>{city.milestones.map((item) => <div className={'milestone ' + (item.completed ? 'complete' : '')} key={item.id}><div className="milestone-mark">{item.completed ? <Check size={12}/> : '·'}</div><div><b>{item.title}</b><small>{item.detail}</small><div className="progress"><i style={{width: String(Math.min(100, item.progress / item.target * 100)) + '%'}}/></div></div><span>{'+$' + Math.round(item.reward / 1000) + 'k'}</span></div>)}</div>}
          <div className="inspector"><div className="section-label"><span>PLOT INSPECTOR</span><span>{selected ? String(selected.x + 1) + ' : ' + String(selected.z + 1) : '—'}</span></div><b>{selectedTile?.building ? selectedTile.building.kind + ' building' : selectedTile?.service ? selectedTile.service + ' service' : selectedTile?.road ? 'Road tile' : selectedTile?.zone ? selectedTile.zone + ' zoning' : 'Empty land'}</b>{selectedTile?.building && <p>Level {selectedTile.building.level} · {selectedTile.building.residents} residents · {selectedTile.building.jobs} jobs</p>}{!selected && <p>Pick a tile on the map to inspect its development.</p>}</div>
          <div className="economy"><div><span>DAILY INCOME</span><b className="positive">+{formatMoney(Math.round(city.population * 2.3 + city.jobs * 1.5 + 80))}</b></div><div><span>EST. UPKEEP</span><b className="negative">−{formatMoney(city.roadCount * 5 + city.buildingCount * 9 + city.serviceCount * 55)}</b></div></div>
        </aside>
        <div className="timebar"><div className="city-date"><small>CITY TIME</small><b>DAY {String(day).padStart(2, '0')}</b><span>{season} · YEAR {String(year).padStart(2, '0')}</span></div><button className={'play-button ' + (city.paused ? '' : 'running')} onClick={() => setPause(!city.paused)} aria-label={city.paused ? 'Resume' : 'Pause'}>{city.paused ? <Play size={17}/> : <Pause size={17}/>}</button><div className="speed-controls">{([1, 2, 3] as const).map((value) => <button key={value} className={city.speed === value ? 'active' : ''} onClick={() => setSpeed(value)}>{value}×</button>)}</div><span className="simulation-status"><i/>{city.paused ? 'SIMULATION PAUSED' : 'CITY SIMULATION RUNNING'}</span><span className="save-note">AUTOSAVES ON THIS DEVICE</span></div>
      </section>
      <footer className="game-footer"><span>SKYLINE / CITY BUILDER</span><span>BUILD SOMETHING GREAT.</span><span>v0.1.0 · LOCAL SAVE</span></footer>
    </main>
  );
}
