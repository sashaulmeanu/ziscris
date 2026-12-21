// Două motoare cu aceeași formă: Soniox (serviciu profesional) și dictarea browserului (numai demo).
export const browserSpeech = () => window.SpeechRecognition || window.webkitSpeechRecognition;
/** h: {partial(text), final(text, vorbitor), pause(), end(mesajEroare?)} → {stop()} */
export async function listen(kind, h, { speakers = false, token } = {}) { return kind === 'soniox' ? soniox(h, speakers, token) : browser(h); }

/** Măsoară volumul microfonului pentru unda din bară: h.level(0…1). Sunetul nu este păstrat. */
function meter(stream, h) {
  if (!h.level || !window.AudioContext) return () => {};
  const ctx = new AudioContext(), a = ctx.createAnalyser(); a.fftSize = 512; ctx.createMediaStreamSource(stream).connect(a);
  const buf = new Float32Array(a.fftSize), t = setInterval(() => { a.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; h.level(Math.min(1, Math.sqrt(s / buf.length) * 7)); }, 50);
  let on = true; return () => { if (!on) return; on = false; clearInterval(t); ctx.close().catch(() => {}); };
}

function browser(h) {
  const R = browserSpeech(); if (!R) throw Error('Browserul nu are dictare. Deschide aplicația în Chrome.');
  const r = new R(); r.lang = 'ro-RO'; r.continuous = true; r.interimResults = true;
  let want = true, err = '', last = 0, quick = 0, done; const finished = new Promise(ok => (done = ok));
  r.onresult = e => { let p = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) { h.final(t.trim()); h.pause(); } else p += t; } h.partial(p); };
  r.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; want = false; err = { 'not-allowed': 'Microfonul este blocat. Permite-l din bara de adrese.', 'service-not-allowed': 'Dictarea nu este permisă în acest browser. Folosește Chrome.', 'audio-capture': 'Nu găsesc niciun microfon.', network: 'Dictarea browserului are nevoie de internet.', 'language-not-supported': 'Browserul nu are dictare în română. Folosește Chrome.' }[e.error] || 'Dictarea s-a oprit. Încearcă din nou.'; };
  // Chrome închide singur sesiunea după o pauză; o repornim cât timp medicul dictează.
  r.onend = () => { quick = Date.now() - last < 1000 ? quick + 1 : 0; if (want && quick < 4) { last = Date.now(); try { return r.start(); } catch {} } const lost = want; want = false; unmeter?.(); h.end(err || (lost ? 'Dictarea s-a oprit. Încearcă din nou.' : '')); done(); };
  // Pe Android microfonul nu poate fi folosit de două ori odată, deci acolo nu măsurăm volumul.
  let unmeter = null; r.onstart = async () => { if (unmeter || !h.level || /Android/i.test(navigator.userAgent)) return; unmeter = () => {}; try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }), off = () => st.getTracks().forEach(t => t.stop()); if (!want) return off(); const m = meter(st, h); unmeter = () => { m(); off(); }; } catch {} };
  last = Date.now(); r.start();
  return { stop() { want = false; r.stop(); return finished; } };
}

async function soniox(h, speakers, token) {
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); } catch (e) { throw Error(e.name === 'NotFoundError' ? 'Nu găsesc niciun microfon.' : 'Microfonul este blocat. Permite-l din bara de adrese.'); }
  const quiet = meter(stream, h), off = () => { quiet(); stream.getTracks().forEach(t => t.stop()); };
  let ws, rec, closed = false, done; const finished = new Promise(ok => (done = ok));
  const end = m => { if (closed) return; closed = true; off(); if (rec?.state !== 'inactive') try { rec?.stop(); } catch {} try { ws.close(); } catch {} h.end(m); done(); };
  try {
    const t = await token(); ws = new WebSocket(t.url, ['soniox-api-key', t.key]); ws.binaryType = 'arraybuffer';
    await new Promise((ok, no) => { const to = setTimeout(() => no(Error('Serviciul de transcriere nu răspunde.')), 10000); ws.onopen = () => { clearTimeout(to); ok(); }; ws.onerror = () => { clearTimeout(to); no(Error('Nu mă pot conecta la transcriere.')); }; });
  } catch (e) { off(); try { ws?.close(); } catch {} throw e; }
  ws.onerror = () => end('Conexiunea cu transcrierea s-a întrerupt.'); ws.onclose = () => end('Conexiunea cu transcrierea s-a întrerupt.');
  ws.onmessage = e => {
    const m = JSON.parse(e.data); if (m.error_type || m.error_code) return end('Transcrierea s-a oprit. Încearcă din nou.');
    let fin = '', part = '', who = null; const flush = () => { if (fin) h.final(fin, who); fin = ''; };
    for (const t of m.tokens || []) { if (t.text === '<end>') { flush(); h.pause(); } else if (t.text === '<fin>') continue; else if (t.is_final) { if (t.speaker && t.speaker !== who) { flush(); who = t.speaker; } fin += t.text; } else part += t.text; }
    flush(); h.partial(part); if (m.finished) end();
  };
  ws.send(JSON.stringify({ model: 'stt-rt-v6', audio_format: 'auto', language_hints: ['ro'], enable_endpoint_detection: true, enable_speaker_diarization: speakers, context: { general: [{ key: 'domain', value: 'Consultație medicală în România' }] } }));
  // Bucățile se trimit în ordine: conversia Blob → ArrayBuffer este asincronă.
  let chain = Promise.resolve(); rec = new MediaRecorder(stream);
  rec.ondataavailable = e => { if (e.data.size) chain = chain.then(async () => { const b = await e.data.arrayBuffer(); if (ws.readyState === 1) ws.send(b); }); };
  rec.onstop = () => chain.then(() => { if (ws.readyState === 1) ws.send(''); }); rec.start(200);
  return { stop() { if (rec.state !== 'inactive') rec.stop(); off(); setTimeout(() => end(), 6000); return finished; } };
}
