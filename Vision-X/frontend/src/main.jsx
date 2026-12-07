import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import { Activity, ArrowRight, ChevronDown, ChevronRight, ChevronUp, Clock3, History, Image, Leaf, MapPin, MessageCircle, PawPrint, Sparkles, Upload } from 'lucide-react';
import './style.css';
import './target-prompt.css';

const BACKEND = 'http://127.0.0.1:5055';
const API = BACKEND + '/api';

function App() {
  const [tab, setTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState({});
  const [history, setHistory] = useState([]);
  const [file, setFile] = useState(null);
  const [country, setCountry] = useState('');
  const [targetPrompt, setTargetPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const changeTab = (nextTab) => {
    setTab(nextTab);
    if (window.matchMedia('(max-width: 600px)').matches) setSidebarOpen(false);
  };

  const refresh = async () => {
    try {
      const [healthResponse, historyResponse] = await Promise.all([
        axios.get(API + '/health'),
        axios.get(API + '/history')
      ]);
      setHealth(healthResponse.data);
      setHistory(historyResponse.data);
      setError('');
    } catch (requestError) {
      setError('Backend not connected. Start the Vision X API on port 5055.');
    }
  };

  useEffect(() => { refresh(); }, []);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const selectFile = (selected) => {
    if (!selected) return;
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff'];
    const extension = '.' + selected.name.split('.').pop().toLowerCase();
    if (!allowed.includes(extension)) {
      setError('Choose a JPG, PNG, WEBP, BMP, or TIFF image.');
      setFile(null);
      return;
    }
    setError('');
    setResult(null);
    setFile(selected);
  };

  const runIdentification = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const form = new FormData();
      form.append('file', file);
      if (country.trim()) form.append('country', country.trim().toUpperCase());
      if (targetPrompt.trim()) form.append('target_species', targetPrompt.trim());
      const response = await axios.post(API + '/species/image', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 1800000
      });
      setResult(response.data);
      await refresh();
    } catch (requestError) {
      const details = requestError.response?.data?.details;
      setError(requestError.response?.data?.error
        ? `${requestError.response.data.error}${details ? `: ${details}` : ''}`
        : requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const overview = useMemo(() => {
    const detections = history.flatMap((scan) => scan.detections || []);
    const taxonCounts = new Map();
    detections.forEach((detection) => {
      const classification = detection.classification;
      const label = classification?.taxon?.split(';').pop()?.trim().toLowerCase();
      if (!classification || classification.source === 'detector' || label === 'animal') return;
      const key = classification.taxon || classification.name;
      const current = taxonCounts.get(key) || { name: classification.name, count: 0 };
      current.count += 1;
      taxonCounts.set(key, current);
    });
    const animals = detections.filter((detection) => detection.category === 'animal').length;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      return { key, label: date.toLocaleDateString(undefined, { weekday: 'short' }), count: 0 };
    });
    const dayCounts = new Map(days.map((day) => [day.key, day]));
    history.forEach((scan) => {
      const key = String(scan.created_at || '').slice(0, 10);
      const day = dayCounts.get(key);
      if (day) day.count += 1;
    });
    return {
      images: history.length,
      animals,
      taxa: taxonCounts.size,
      lastSevenScans: days.reduce((total, day) => total + day.count, 0),
      activity: days,
      topTaxa: [...taxonCounts.values()].sort((a, b) => b.count - a.count).slice(0, 3)
    };
  }, [history]);

  const openResult = (scan) => {
    setResult(scan);
    changeTab('identify');
  };

  return (
    <div className="app">
      <div className={`dashboard-shell${sidebarOpen ? ' sidebar-open' : ''}`}>
        <aside className="sidebar">
          <button
            className="brand"
            type="button"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-label={sidebarOpen ? 'Close navigation panel' : 'Open navigation panel'}
            aria-expanded={sidebarOpen}
            title={sidebarOpen ? 'Close navigation panel' : 'Open navigation panel'}
          >
            <span className="logo"><Leaf size={21}/></span>
            <span className="brand-label"><b>Vision X</b><small>WILDLIFE IMAGE ID</small></span>
          </button>
          <nav aria-label="Main navigation">
          {[['overview', 'Overview', Activity], ['identify', 'Identify species', Image], ['history', 'Recent scans', History]].map(([id, label, Icon]) =>
            <button key={id} type="button" className={tab === id ? 'active' : ''} onClick={() => changeTab(id)} title={label} aria-label={label} aria-current={tab === id ? 'page' : undefined}>
              <Icon size={19}/><span className="nav-label">{label}</span>
            </button>
          )}
          </nav>
          <div className="sidebottom" title={health.model_loaded ? 'SpeciesNet ready' : 'Model loads on first scan'}>
            <span className={health.model_loaded ? 'dot green' : 'dot'}/>
            <span className="side-status-label">{health.model_loaded ? 'SpeciesNet ready' : 'Model loads on first scan'}</span>
          </div>
        </aside>

        <main className={`workspace workspace-${tab}`}>
          <header className="page-header">
            <div>
              <p className="eyebrow">CAMERA-TRAP WILDLIFE IDENTIFICATION</p>
              <h1>{tab === 'overview' ? 'Overview' : tab === 'identify' ? 'Identify a species' : 'Recent scans'}</h1>
              <p className="header-subtitle">{tab === 'overview' ? 'A clear view of your latest wildlife observations.' : tab === 'identify' ? 'Upload an image to detect and identify wildlife.' : 'Review your saved identifications and results.'}</p>
            </div>
            <div className="header-actions">
              <span className="model-status" title={health.model_name || 'Google SpeciesNet'}>
                <span className={health.model_loaded ? 'dot green' : 'dot'}/>
                {health.model_loaded ? 'SpeciesNet ready' : 'Model loads on first scan'}
              </span>
            </div>
          </header>
          {error && <div className="error" role="alert">{error}</div>}

          {tab === 'overview' && <>
            <div className="overview-top">
              <section className="activity-card">
                <div className="section-heading">
                  <div><span className="section-kicker">FIELD ACTIVITY</span><h2>Wildlife activity</h2></div>
                  <span className="period-chip">Last 7 days</span>
                </div>
                <div className="activity-summary"><strong>{overview.lastSevenScans}</strong><span>images analyzed in the last 7 days</span></div>
                <ScanActivityChart days={overview.activity}/>
                <div className="chart-footnote"><span>{overview.images} total images</span><span>{overview.animals} animal detections</span></div>
              </section>
              <section className="species-overview">
                <div className="section-heading">
                  <div><span className="section-kicker">YOUR OBSERVATIONS</span><h2>Species spotted</h2></div>
                  <button className="text-button" type="button" onClick={() => changeTab('history')}>View scans <ChevronRight size={14}/></button>
                </div>
                <div className="species-tiles">
                  {[0, 1, 2].map((index) => {
                    const taxon = overview.topTaxa[index];
                    return (
                      <article className={`species-tile tone-${index}`} key={`${taxon?.name || 'empty'}-${index}`}>
                        <span className="tile-symbol"><PawPrint size={17}/></span>
                        <span className="tile-rank">{taxon ? `TOP SPECIES 0${index + 1}` : 'NEW DISCOVERY'}</span>
                        <strong>{taxon ? formatTaxonName(taxon.name) : 'Awaiting scan'}</strong>
                        <small>{taxon ? `${taxon.count} detection${taxon.count === 1 ? '' : 's'}` : 'Your first ID will appear here'}</small>
                      </article>
                    );
                  })}
                </div>
                <div className="species-footnote"><Leaf size={14}/><span>{overview.taxa} unique taxa identified across your scans</span></div>
              </section>
            </div>
            <div className="overview-bottom">
              <section className="panel recent-panel">
                <div className="section-heading">
                  <div><span className="section-kicker">RECENT ACTIVITY</span><h2>Latest observations</h2></div>
                  <button className="text-button" type="button" onClick={() => changeTab('history')}>View all <ChevronRight size={14}/></button>
                </div>
                {history.slice(0, 5).length
                  ? history.slice(0, 5).map((scan) => <ScanRow key={scan.id} scan={scan} onClick={() => openResult(scan)}/>)
                  : <p className="empty-state">Your identified images will appear here.</p>
                }
              </section>
              <aside className="insight-card">
                <div className="insight-icon"><Sparkles size={19}/></div>
                <span className="insight-kicker">A CLOSER LOOK</span>
                <h2>Every image holds a new discovery.</h2>
                <p>Choose an animal to focus your scan, or let SpeciesNet explore the whole frame.</p>
                <button className="insight-action" type="button" onClick={() => changeTab('identify')}>Start a new scan <ArrowRight size={16}/></button>
                <div className="insight-orbit orbit-one"/><div className="insight-orbit orbit-two"/>
              </aside>
            </div>
          </>}

          {tab === 'identify' && <section className="panel identify-panel">
          <div className="section-heading"><div><h3>Analyze a wildlife image</h3><p className="muted">SpeciesNet detects animals and predicts the most likely taxon.</p></div></div>
          <div
            className={'drop-zone' + (dragging ? ' dragging' : '') + (preview ? ' has-preview' : '')}
            onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDragging(true); }}
            onDragLeave={(event) => { event.preventDefault(); if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
            onDrop={(event) => { event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files?.[0]); }}
          >
            <input type="file" accept="image/jpeg,image/png,image/webp,image/bmp,image/tiff" onChange={(event) => selectFile(event.target.files[0])}/>
            {preview
              ? <><img src={preview} alt="Selected wildlife image"/><span className="file-name">{file.name}</span></>
              : <><div className="upload-icon"><Upload size={27}/></div><b>{dragging ? 'Drop your image here' : 'Drag and drop a camera-trap image'}</b><span>or click to browse · JPG, PNG, WEBP, BMP, TIFF</span></>
            }
          </div>
          <div className="species-chat">
            <label className="species-chat-label" htmlFor="target-prompt">
              <MessageCircle size={16}/> Tell Vision X what to mark
            </label>
            <input
              id="target-prompt"
              value={targetPrompt}
              onChange={(event) => setTargetPrompt(event.target.value)}
              placeholder="For example: only mark zebras"
              maxLength={120}
            />
            <p>Leave blank to show all animals. A target marks only top SpeciesNet matches; lower-ranked guesses are not boxed.</p>
          </div>
          <div className="identify-controls">
            <label className="country-field"><span><MapPin size={15}/> Capture country (optional; use the actual location)</span><input value={country} onChange={(event) => setCountry(event.target.value.toUpperCase().slice(0, 3))} placeholder="ISO code, e.g. IND" maxLength={3}/></label>
            <button className="primary identify-button" disabled={!file || busy} onClick={runIdentification}>{busy ? 'Identifying…' : 'Find species'} <PawPrint size={17}/></button>
          </div>
          {busy && <div className="loading-note"><span className="loader"/><p>SpeciesNet is processing the image. On first use it downloads model files and may take several minutes.</p></div>}
          {result && <SpeciesResult key={result.id || result.filename} result={result}/>}
          </section>}

          {tab === 'history' && <section className="panel recent-panel history-panel">
          <div className="section-heading"><div><h3>Recent scans</h3><p className="muted">Saved locally on this computer</p></div></div>
          {history.length
            ? history.map((scan) => <ScanRow key={scan.id} scan={scan} onClick={() => openResult(scan)}/>)
            : <p className="empty-state">No images have been analyzed yet.</p>
          }
          </section>}

          <footer>Vision X · AI-generated taxonomic predictions should be reviewed before being treated as confirmed observations.</footer>
        </main>
      </div>
    </div>
  );
}

function ScanActivityChart({ days }) {
  const max = Math.max(1, ...days.map((day) => day.count));
  const coords = days.map((day, index) => ({
    x: 18 + index * 52,
    y: 104 - (day.count / max) * 68
  }));
  const line = coords.map((point) => `${point.x},${point.y}`).join(' ');
  const area = `M ${coords[0].x},112 L ${coords.map((point) => `${point.x},${point.y}`).join(' L ')} L ${coords[coords.length - 1].x},112 Z`;
  return (
    <div className="activity-chart">
      <svg viewBox="0 0 350 126" role="img" aria-label="Image scans per day for the last seven days">
        <defs>
          <linearGradient id="activity-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#79b8f4" stopOpacity=".32"/>
            <stop offset="100%" stopColor="#79b8f4" stopOpacity=".02"/>
          </linearGradient>
        </defs>
        <path className="chart-gridline" d="M 0 38 H 350 M 0 75 H 350 M 0 112 H 350"/>
        <path d={area} fill="url(#activity-fill)"/>
        <polyline points={line} fill="none" stroke="#62a8ed" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
        {coords.map((point, index) => <circle key={days[index].key} cx={point.x} cy={point.y} r="3.5" fill="#fff" stroke="#62a8ed" strokeWidth="2"/>)}
      </svg>
      <div className="chart-labels">{days.map((day) => <span key={day.key}>{day.label}</span>)}</div>
    </div>
  );
}

function SpeciesResult({ result }) {
  const [showAllDetections, setShowAllDetections] = useState(false);
  const targetSpecies = result.target_species;
  const candidateCount = result.candidate_detection_count ?? result.detection_count ?? 0;
  const detections = result.detections || [];
  const visibleDetections = showAllDetections ? detections : detections.slice(0, 4);
  return (
    <section className="species-result">
      <div className="result-title"><div><span className="pill">IDENTIFICATION COMPLETE</span><h2>{targetSpecies ? `${result.detection_count} matching detection${result.detection_count === 1 ? '' : 's'}` : `${result.detection_count} detection${result.detection_count === 1 ? '' : 's'}`}</h2><p>{result.filename}{result.country ? ` · ${result.country}` : ''}{targetSpecies ? ` · Target: ${formatTaxonName(targetSpecies)}` : ''}</p></div><span className="model-version">{result.model_version || 'SpeciesNet'}</span></div>
      {targetSpecies && <p className="muted target-summary">Target filter: {formatTaxonName(targetSpecies)}. Showing only top-prediction matches from {candidateCount} animal detection{candidateCount === 1 ? '' : 's'}.</p>}
      {result.failures?.length > 0 && <div className="warning-note">Some model components reported issues: {result.failures.join(', ')}</div>}
      {detections.length > 0
        ? <div className="result-layout">
            <img className="annotated-image" src={BACKEND + result.annotated_url} alt="Image annotated with wildlife detections"/>
            {visibleDetections.map((detection, index) =>
              <DetectionCard key={`${detection.category}-${index}`} detection={detection} index={index + 1}/>
            )}
            {detections.length > 4 && <button
              className="detection-toggle"
              type="button"
              aria-expanded={showAllDetections}
              onClick={() => setShowAllDetections((showAll) => !showAll)}
            >
              {showAllDetections ? 'Show fewer detections' : `View all ${detections.length} detections`}
              {showAllDetections ? <ChevronUp size={15}/> : <ChevronDown size={15}/>}
            </button>}
          </div>
        : <div className="empty-state">{targetSpecies
          ? `No ${formatTaxonName(targetSpecies)} matches were found among ${candidateCount} animal detections. Try another animal name or clear the target request.`
          : 'No animal detections were returned for this image. Try another camera-trap photo or review the image quality.'}</div>
      }
    </section>
  );
}

function DetectionCard({ detection, index }) {
  const storedClassification = detection.classification;
  const storedLabel = storedClassification?.taxon?.split(';').pop()?.trim().toLowerCase();
  const classification = storedClassification?.source === 'detector' || storedLabel === 'animal'
    ? null
    : storedClassification;
  const targetMatch = detection.target_match;
  const alternatives = (detection.alternatives || [])
    .filter((alternative) => alternative.taxon !== classification?.taxon);
  const displayedTaxon = targetMatch?.taxon || classification?.taxon;
  const taxonomy = displayedTaxon?.split(';').slice(1).filter(Boolean).join(' · ');
  const category = detection.category
    ? detection.category[0].toUpperCase() + detection.category.slice(1)
    : 'Unclassified';
  const targetConfidence = targetMatch?.score != null
    ? `${(targetMatch.score * 100).toFixed(1)}%`
    : '—';
  return (
    <article className="detection-card">
      <span className="detection-number">DETECTION {index}</span>
      <h4>{targetMatch
        ? `${targetMatch.is_primary_prediction ? '' : 'Possible '}${formatTaxonName(targetMatch.name)}`
        : classification?.name ? formatTaxonName(classification.name) : `${category} detected`}</h4>
      <p>{targetMatch
        ? targetMatch.is_primary_prediction
          ? taxonomy
          : 'SpeciesNet listed this as a possible match, not its top classification.'
        : taxonomy || 'Species not identified confidently'}</p>
      {targetMatch
        ? <div className="confidence-line"><span>{targetMatch.is_primary_prediction ? 'Target prediction confidence' : 'Possible target confidence'}</span><b>{targetConfidence}</b></div>
        : <div className="confidence-line"><span>Taxon confidence</span><b>{classification?.score != null ? `${(classification.score * 100).toFixed(1)}%` : 'Not available'}</b></div>}
      <div className="confidence-line"><span>Animal detection</span><b>{detection.confidence != null ? `${(detection.confidence * 100).toFixed(1)}%` : '—'}</b></div>
      {!targetMatch && alternatives.length > 0 && <div className="alternatives"><span>{classification ? 'Other possible taxa' : 'Possible species (unconfirmed)'}</span>{alternatives.slice(0, 4).map((alternative) =>
        <div key={alternative.taxon}><span>{formatTaxonName(alternative.name || alternative.taxon.split(';').pop())}</span><b>{(alternative.score * 100).toFixed(1)}%</b></div>
      )}</div>}
    </article>
  );
}

function ScanRow({ scan, onClick }) {
  const species = (scan.detections || [])
    .filter((detection) => {
      const classification = detection.classification;
      const label = classification?.taxon?.split(';').pop()?.trim().toLowerCase();
      return classification && classification.source !== 'detector' && label !== 'animal';
    })
    .map((detection) => formatTaxonName(detection.classification.name));
  return (
    <button className="scan-row" type="button" onClick={onClick}>
      <img src={BACKEND + scan.annotated_url} alt="" className="scan-thumb"/>
      <span className="scan-copy"><b>{scan.filename}</b><small><Clock3 size={12}/>{scan.created_at}</small></span>
      <span className="scan-taxa">{species.slice(0, 2).join(', ') || 'No taxa identified'}</span>
      <span className="scan-count">{scan.detections?.length || 0} detections</span>
      <ChevronRight className="scan-chevron" size={16}/>
    </button>
  );
}

function formatTaxonName(name) {
  const formatted = String(name || '').replace(/_/g, ' ').toLowerCase();
  return formatted ? formatted[0].toUpperCase() + formatted.slice(1) : '';
}

createRoot(document.getElementById('root')).render(<App/>);
