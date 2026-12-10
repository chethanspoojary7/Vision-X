import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import { Activity, ArrowRight, Camera, ChevronDown, ChevronRight, ChevronUp, Clock3, History, Image, Leaf, MapPin, MessageCircle, PawPrint, Play, Sparkles, Square, Upload, Video } from 'lucide-react';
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
          {[['overview', 'Overview', Activity], ['identify', 'Identify species', Image], ['track', 'Track video', Video], ['history', 'Recent scans', History]].map(([id, label, Icon]) =>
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
              <h1>{tab === 'overview' ? 'Overview' : tab === 'identify' ? 'Identify a species' : tab === 'track' ? 'Track a video' : 'Recent scans'}</h1>
              <p className="header-subtitle">{tab === 'overview' ? 'A clear view of your latest wildlife observations.' : tab === 'identify' ? 'Upload an image to detect and identify wildlife.' : tab === 'track' ? 'Follow animals, people, and vehicles through video frames.' : 'Review your saved identifications and results.'}</p>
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
                  <div><span className="section-kicker">FIELD ACTIVITY</span><h2>Activity</h2></div>
                  <span className="period-chip">Last 7 days</span>
                </div>
                <div className="activity-summary"><strong>{overview.lastSevenScans}</strong><span>images analyzed in the last 7 days</span></div>
                <ScanActivityChart days={overview.activity}/>
                <div className="chart-footnote"><span>{overview.images} total images</span><span>{overview.animals} animal detections</span></div>
              </section>
              <section className="species-overview">
                <div className="section-heading">
                  <div><span className="section-kicker">YOUR OBSERVATIONS</span><h2>Spotted</h2></div>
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
                <div className="species-footnote"><Leaf size={14}/><span>{overview.taxa} unique types identified across your scans</span></div>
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

          {tab === 'track' && <TrackingPanel/>}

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

function TrackingPanel() {
  const [mode, setMode] = useState('upload');
  const [videoFile, setVideoFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [running, setRunning] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isPrepared, setIsPrepared] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState({ completed: 0, total: 0 });
  const [preparedFrames, setPreparedFrames] = useState([]);
  const [error, setError] = useState('');
  const [detections, setDetections] = useState([]);
  const [frameCount, setFrameCount] = useState(0);
  const [lastFrameSeconds, setLastFrameSeconds] = useState(0);
  const [modelVersion, setModelVersion] = useState('');
  const [aspectRatio, setAspectRatio] = useState('16 / 9');
  const [stageSize, setStageSize] = useState({ width: 960, height: 540 });
  const panelRef = useRef(null);
  const videoRef = useRef(null);
  const trackingBoxRefs = useRef(new Map());
  const streamRef = useRef(null);
  const sessionRef = useRef(0);
  const tracksRef = useRef([]);
  const nextTrackIdRef = useRef(1);

  useEffect(() => {
    if (!videoFile) {
      setVideoUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(videoFile);
    setVideoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [videoFile]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return undefined;
    const resizeStage = () => {
      const [ratioWidth, ratioHeight] = aspectRatio.split('/').map(Number);
      const ratio = ratioWidth / ratioHeight || 16 / 9;
      const maxWidth = Math.max(120, Math.min(panel.clientWidth - 44, 1100));
      const maxHeight = Math.max(180, Math.min(window.innerHeight * 0.56, 560));
      const width = Math.round(Math.min(maxWidth, maxHeight * ratio));
      const height = Math.round(width / ratio);
      setStageSize((previous) => (
        previous.width === width && previous.height === height
          ? previous
          : { width, height }
      ));
    };
    const observer = new ResizeObserver(resizeStage);
    observer.observe(panel);
    window.addEventListener('resize', resizeStage);
    resizeStage();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resizeStage);
    };
  }, [aspectRatio]);

  useEffect(() => () => {
    sessionRef.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (!running) return undefined;
    let animationFrame;
    const updateBoxes = () => {
      const currentTime = videoRef.current?.currentTime || 0;
      let beforeFrame = null;
      let afterFrame = null;
      let interpolation = 0;
      if (mode === 'upload' && isPrepared && preparedFrames.length) {
        let low = 0;
        let high = preparedFrames.length;
        while (low < high) {
          const middle = Math.floor((low + high) / 2);
          if (preparedFrames[middle].time <= currentTime) low = middle + 1;
          else high = middle;
        }
        beforeFrame = preparedFrames[Math.max(0, low - 1)];
        afterFrame = preparedFrames[Math.min(preparedFrames.length - 1, low)];
        const timeSpan = afterFrame.time - beforeFrame.time;
        interpolation = timeSpan > 0
          ? Math.max(0, Math.min(1, (currentTime - beforeFrame.time) / timeSpan))
          : 0;
      }

      detections.forEach((detection) => {
        const element = trackingBoxRefs.current.get(detection.track_id);
        if (!element) return;
        let box = detection.bbox;
        if (mode === 'upload' && isPrepared) {
          const before = beforeFrame?.detections.find((item) => item.track_id === detection.track_id);
          const after = afterFrame?.detections.find((item) => item.track_id === detection.track_id);
          if (!before && !after) {
            element.style.display = 'none';
            return;
          }
          element.style.display = '';
          if (before && after) {
            box = before.bbox.map((value, index) => (
              value + (after.bbox[index] - value) * interpolation
            ));
          } else {
            box = (before || after).bbox;
          }
        } else {
          const elapsed = Math.min(
            Math.max(1.25, lastFrameSeconds * 1.25),
            Math.max(0, currentTime - detection.sample_time)
          );
          box = detection.bbox.map((value, index) => {
            if (index > 1) return value;
            const movement = Math.max(
              -0.3,
              Math.min(0.3, detection.track_velocity[index] * elapsed)
            );
            return value + movement;
          });
        }
        const [x, y, width, height] = box;
        const left = Math.max(0, Math.min(1, x));
        const top = Math.max(0, Math.min(1, y));
        element.style.left = `${left * 100}%`;
        element.style.top = `${top * 100}%`;
        element.style.width = `${Math.max(0, Math.min(1 - left, width)) * 100}%`;
        element.style.height = `${Math.max(0, Math.min(1 - top, height)) * 100}%`;
      });
      animationFrame = window.requestAnimationFrame(updateBoxes);
    };
    animationFrame = window.requestAnimationFrame(updateBoxes);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [detections, isPrepared, lastFrameSeconds, mode, preparedFrames, running]);

  const stopTracking = () => {
    sessionRef.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    setRunning(false);
    setIsAnalyzing(false);
  };

  const analyzeUploadedVideo = async (video, session) => {
    setRunning(true);
    setIsAnalyzing(true);
    setIsPrepared(false);
    setPreparedFrames([]);
    setDetections([]);
    tracksRef.current = [];
    nextTrackIdRef.current = 1;
    video.pause();

    try {
      if (!Number.isFinite(video.duration) || video.duration <= 0) {
        throw new Error('This video has no readable duration.');
      }
      const sampleTimes = [];
      for (let time = 0; time < video.duration; time += 1) sampleTimes.push(time);
      if (!sampleTimes.length || video.duration - sampleTimes[sampleTimes.length - 1] > 0.5) {
        sampleTimes.push(Math.max(0, video.duration - 0.01));
      }
      setAnalysisProgress({ completed: 0, total: sampleTimes.length });

      const frames = [];
      for (const [index, time] of sampleTimes.entries()) {
        if (sessionRef.current !== session) return;
        await seekVideoTo(video, time);
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        if (!canvas.width || !canvas.height) {
          throw new Error('Could not decode a frame from this video.');
        }
        const context = canvas.getContext('2d');
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
        if (!blob) throw new Error('Could not capture a video frame.');
        const form = new FormData();
        form.append('file', blob, 'frame.jpg');
        form.append('identify_animals', 'true');
        const inferenceStarted = performance.now();
        const response = await axios.post(API + '/species/frame', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 1800000
        });
        if (sessionRef.current !== session) return;
        setLastFrameSeconds((performance.now() - inferenceStarted) / 1000);
        const tracked = attachTrackIds(
          response.data.detections || [],
          tracksRef,
          nextTrackIdRef,
          time
        );
        frames.push({ time, detections: tracked });
        setFrameCount(index + 1);
        setAnalysisProgress({ completed: index + 1, total: sampleTimes.length });
        setModelVersion(response.data.model_version || '');
      }

      if (sessionRef.current !== session) return;
      const uniqueTracks = new Map();
      frames.forEach((frame) => frame.detections.forEach((detection) => {
        if (!uniqueTracks.has(detection.track_id)) uniqueTracks.set(detection.track_id, detection);
      }));
      setPreparedFrames(frames);
      setDetections([...uniqueTracks.values()]);
      setIsPrepared(true);
      setIsAnalyzing(false);
      await seekVideoTo(video, 0);
      if (sessionRef.current === session) {
        await video.play();
        setRunning(true);
      }
    } catch (requestError) {
      if (sessionRef.current === session) {
        const response = requestError.response?.data;
        setError(response?.error
          ? `${response.error}${response.details ? `: ${response.details}` : ''}`
          : requestError.message);
      }
    } finally {
      if (sessionRef.current === session) {
        setIsAnalyzing(false);
        if (!video || video.paused) setRunning(false);
      }
    }
  };

  const startLiveTracking = async (video, session) => {
    setRunning(true);
    setIsPrepared(false);
    setPreparedFrames([]);
    setDetections([]);
    tracksRef.current = [];
    nextTrackIdRef.current = 1;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Live camera access is not available in this browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      if (sessionRef.current !== session) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();

      while (sessionRef.current === session) {
        if (video.readyState >= 2) {
          const sampleTime = video.currentTime;
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          if (canvas.width && canvas.height) {
            const context = canvas.getContext('2d');
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
            if (!blob) throw new Error('Could not capture a camera frame.');
            const form = new FormData();
            form.append('file', blob, 'frame.jpg');
            form.append('identify_animals', 'true');
            const inferenceStarted = performance.now();
            const response = await axios.post(API + '/species/frame', form, {
              headers: { 'Content-Type': 'multipart/form-data' },
              timeout: 1800000
            });
            if (sessionRef.current !== session) break;
            setLastFrameSeconds((performance.now() - inferenceStarted) / 1000);
            setDetections(attachTrackIds(
              response.data.detections || [],
              tracksRef,
              nextTrackIdRef,
              sampleTime
            ));
            setModelVersion(response.data.model_version || '');
            setFrameCount((count) => count + 1);
          }
        }
        await new Promise((resolve) => window.setTimeout(resolve, 100));
      }
    } catch (requestError) {
      if (sessionRef.current === session) {
        const response = requestError.response?.data;
        setError(response?.error
          ? `${response.error}${response.details ? `: ${response.details}` : ''}`
          : requestError.message);
      }
    } finally {
      if (sessionRef.current === session) {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (video.srcObject) video.srcObject = null;
        setRunning(false);
      }
    }
  };

  const startTracking = async () => {
    const video = videoRef.current;
    if (!video || (mode === 'upload' && !videoFile)) return;

    setError('');
    const session = ++sessionRef.current;

    if (mode === 'upload') {
      if (isPrepared) {
        try {
          if (video.ended) await seekVideoTo(video, 0);
          await video.play();
          setRunning(true);
        } catch (playError) {
          setError(playError.message);
        }
        return;
      }
      setFrameCount(0);
      setLastFrameSeconds(0);
      setModelVersion('');
      setRunning(true);
      setIsAnalyzing(true);
      try {
        if (video.readyState < 2) {
          await new Promise((resolve, reject) => {
            video.addEventListener('loadeddata', resolve, { once: true });
            video.addEventListener('error', () => reject(new Error('Could not load this video.')), { once: true });
          });
        }
        await analyzeUploadedVideo(video, session);
      } catch (loadError) {
        if (sessionRef.current === session) {
          setError(loadError.message);
          setRunning(false);
          setIsAnalyzing(false);
        }
      }
      return;
    }

    setFrameCount(0);
    setLastFrameSeconds(0);
    setModelVersion('');
    await startLiveTracking(video, session);
  };

  return (
    <section className="panel tracking-panel" ref={panelRef}>
      <div className="section-heading">
        <div><h3>Track detections across frames</h3><p className="muted">Temporary track IDs follow animals, people, and vehicles; they do not identify anyone.</p></div>
      </div>
      <div className="tracking-modes" role="group" aria-label="Video source">
        <button type="button" className={mode === 'upload' ? 'selected' : ''} aria-pressed={mode === 'upload'} disabled={running} onClick={() => { stopTracking(); setMode('upload'); }}>
          <Video size={16}/> Upload video
        </button>
        <button type="button" className={mode === 'live' ? 'selected' : ''} aria-pressed={mode === 'live'} disabled={running} onClick={() => { stopTracking(); setMode('live'); }}>
          <Camera size={16}/> Live camera
        </button>
      </div>
      {mode === 'upload' && <label className="tracking-file">
        <Upload size={18}/>
        <span>{videoFile ? videoFile.name : 'Choose a video clip (MP4, WebM, or another browser-supported format)'}</span>
        <input type="file" accept="video/*" disabled={running} onChange={(event) => {
          setVideoFile(event.target.files?.[0] || null);
          setDetections([]);
          setPreparedFrames([]);
          setIsPrepared(false);
          setFrameCount(0);
          setAnalysisProgress({ completed: 0, total: 0 });
          setError('');
        }}/>
      </label>}
      <div
        className="tracking-stage"
        style={{ aspectRatio, width: stageSize.width, height: stageSize.height }}
      >
        {(mode === 'live' || videoUrl)
          ? <video
              ref={videoRef}
              src={mode === 'upload' ? videoUrl : undefined}
              autoPlay={mode === 'live'}
              muted
              playsInline
              controls={mode === 'upload' && isPrepared}
              style={{ visibility: isAnalyzing ? 'hidden' : 'visible' }}
              onPlay={() => { if (mode === 'upload' && isPrepared) setRunning(true); }}
              onPause={(event) => {
                if (mode === 'upload' && isPrepared && !event.currentTarget.ended) setRunning(false);
              }}
              onEnded={() => { if (mode === 'upload') setRunning(false); }}
              onLoadedMetadata={(event) => {
                const { videoWidth, videoHeight } = event.currentTarget;
                if (videoWidth && videoHeight) setAspectRatio(`${videoWidth} / ${videoHeight}`);
              }}
            />
          : <div className="tracking-empty"><Video size={28}/><span>Choose a clip or switch to live camera to start tracking.</span></div>}
        {isAnalyzing && <div className="tracking-analysis" role="status">
          <strong>Preparing tracked playback</strong>
          <span>Detecting objects and identifying animals in the video.</span>
          <div className="tracking-progress"><span style={{
            width: `${analysisProgress.total ? (analysisProgress.completed / analysisProgress.total) * 100 : 0}%`
          }}/></div>
          <small>Playback starts when analysis is complete. Longer videos take more time.</small>
        </div>}
        {detections.map((detection) => {
          const [x, y, width, height] = detection.bbox || [];
          if (![x, y, width, height].every(Number.isFinite)) return null;
          const classification = detection.classification?.name;
          const label = detection.category === 'animal' && classification
            ? formatTaxonName(classification)
            : detection.category || 'Object';
          return <div
            className="tracking-box"
            key={detection.track_id}
            ref={(element) => {
              if (element) trackingBoxRefs.current.set(detection.track_id, element);
              else trackingBoxRefs.current.delete(detection.track_id);
            }}
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` }}
          ><span>#{detection.track_id} · {label}</span></div>;
        })}
      </div>
      <div className="tracking-controls">
        <p>{running
          ? isAnalyzing
            ? `Analyzing video · frame ${analysisProgress.completed} of ${analysisProgress.total}`
            : mode === 'upload'
              ? `Playing analyzed video · ${frameCount} frames prepared`
              : `Tracking · ${frameCount} frames · last detection ${lastFrameSeconds.toFixed(1)}s${modelVersion ? ` · ${modelVersion}` : ''}`
          : mode === 'upload' && isPrepared
            ? `Analysis complete · ${frameCount} frames prepared. Play to view tracked detections.`
            : 'Video plays at its native frame rate; detector sampling is limited by model speed.'}</p>
        {running
          ? <button className="primary" type="button" onClick={stopTracking}>{isAnalyzing ? 'Cancel analysis' : 'Stop tracking'} <Square size={15}/></button>
          : <button className="primary" type="button" disabled={mode === 'upload' && (!videoFile || !videoUrl)} onClick={startTracking}>
              {mode === 'upload' && isPrepared ? 'Play tracked video' : 'Start tracking'} <Play size={16}/>
            </button>}
      </div>
      {error && <div className="error tracking-error" role="alert">{error}</div>}
      <p className="tracking-privacy">Uploaded clips are analyzed locally one frame per second before playback; sampled frames are deleted after processing. Animal names are model predictions and may be uncertain. Camera mode analyzes online and may be slower.</p>
    </section>
  );
}

function seekVideoTo(video, time) {
  if (!video.seeking && Math.abs(video.currentTime - time) < 0.02) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
    };
    const onSeeked = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error('Could not seek in this video.')); };
    video.addEventListener('seeked', onSeeked, { once: true });
    video.addEventListener('error', onError, { once: true });
    video.currentTime = time;
  });
}

function attachTrackIds(detections, tracksRef, nextTrackIdRef, sampleTime) {
  const previous = tracksRef.current;
  const matched = new Set();
  const currentTracks = [];
  const trackedDetections = detections.map((detection) => {
    const bbox = detection.bbox;
    if (!bbox || bbox.length !== 4) {
      return {
        ...detection,
        track_id: nextTrackIdRef.current++,
        sample_time: sampleTime,
        track_velocity: [0, 0, 0, 0]
      };
    }
    const [x, y, width, height] = bbox;
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    const candidates = previous.map((track) => {
      if (
        track.category !== detection.category ||
        matched.has(track.id) ||
        sampleTime - track.sample_time > 10
      ) return null;
      const [oldX, oldY, oldWidth, oldHeight] = track.bbox;
      const intersectionWidth = Math.max(0, Math.min(x + width, oldX + oldWidth) - Math.max(x, oldX));
      const intersectionHeight = Math.max(0, Math.min(y + height, oldY + oldHeight) - Math.max(y, oldY));
      const intersection = intersectionWidth * intersectionHeight;
      const union = width * height + oldWidth * oldHeight - intersection;
      const iou = union > 0 ? intersection / union : 0;
      const distance = Math.hypot(centerX - (oldX + oldWidth / 2), centerY - (oldY + oldHeight / 2));
      const maxDistance = Math.min(0.4, 0.12 + (sampleTime - track.sample_time) * 0.04);
      return iou >= 0.05 || distance <= maxDistance
        ? { track, score: iou + Math.max(0, maxDistance - distance) }
        : null;
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    const existing = candidates[0]?.track;
    const id = existing ? existing.id : nextTrackIdRef.current++;
    if (existing) matched.add(id);
    const elapsed = existing ? Math.max(0.1, sampleTime - existing.sample_time) : 1;
    const velocity = bbox.map((value, index) => {
      if (!existing || index > 1) return 0;
      const change = (value - existing.bbox[index]) / elapsed;
      return Math.max(-0.2, Math.min(0.2, change));
    });
    const track = { id, category: detection.category, bbox, sample_time: sampleTime };
    currentTracks.push(track);
    return {
      ...detection,
      track_id: id,
      sample_time: sampleTime,
      track_velocity: velocity
    };
  });
  tracksRef.current = currentTracks;
  return trackedDetections;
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
