// Vídeos dos lances: o celular filma a partida e, ao tocar em Gol ou Lance, guarda os últimos segundos
// (com o placar por cima) e manda o clipe para o banco, para todo mundo assistir no app.
//
// Como funciona o "replay": dois gravadores rodam alternados, cada um recomeça a cada SEG segundos,
// defasados em meio ciclo. Quando alguém marca um lance, usa o gravador que já tem pelo menos PRE segundos,
// grava mais POST segundos e fecha o arquivo. Assim cada clipe é um vídeo completo, de ~PRE a SEG+POST s.

export const PRE_MS = 12000;   // pelo menos 12 s antes do toque
export const POST_MS = 4000;   // e 4 s depois
const SEG_MS = 26000;          // ciclo de cada gravador
let W = 854, H = 480; const FPS = 24; // em pé (celular na vertical) vira 480 × 854
const BITRATE = 1100000;       // ~1,1 Mbps: um clipe de 20 s fica com ~3 MB
export const MAX_BYTES = 6 * 1024 * 1024;

export function supported() {
  return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}
function pickMime() {
  const opts = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return opts.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) || '';
}

export class Filmadora {
  constructor() { this.on = false; this.recs = []; this.overlay = null; }

  // overlay(): { a, b, ga, gb, clock, colorA, colorB } para desenhar o placar
  async start(videoEl, canvasEl, overlay) {
    this.overlay = overlay;
    this.video = videoEl; this.canvas = canvasEl;
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      audio: true
    });
    videoEl.srcObject = this.stream; videoEl.muted = true; videoEl.playsInline = true;
    await videoEl.play().catch(() => {});
    await new Promise(r => { if (videoEl.videoWidth) r(); else { videoEl.onloadedmetadata = r; setTimeout(r, 1500); } });
    // formato do vídeo segue o celular: deitado = 16:9, em pé = 9:16 (bom para story)
    const portrait = videoEl.videoHeight > videoEl.videoWidth || (!videoEl.videoWidth && matchMedia('(orientation: portrait)').matches);
    [W, H] = portrait ? [480, 854] : [854, 480];
    canvasEl.width = W; canvasEl.height = H;
    this.ctx = canvasEl.getContext('2d');
    this.on = true;
    const draw = () => { if (!this.on) return; this._frame(); this.raf = requestAnimationFrame(draw); };
    draw();
    // grava o canvas (com placar) quando o navegador deixa; senão, a câmera direto
    let out = null;
    try { out = canvasEl.captureStream ? canvasEl.captureStream(FPS) : null; } catch (e) { out = null; }
    if (out) this.stream.getAudioTracks().forEach(t => out.addTrack(t)); else out = this.stream;
    this.out = out;
    this.mime = pickMime();
    this.recs = [this._newRec(0), this._newRec(1)];
    this._startRec(this.recs[0]);
    this.stagger = setTimeout(() => this._startRec(this.recs[1]), SEG_MS / 2);
  }

  _frame() {
    const x = this.ctx, v = this.video;
    if (v.videoWidth) {
      // preenche 16:9 cortando o excesso
      const r = Math.max(W / v.videoWidth, H / v.videoHeight), dw = v.videoWidth * r, dh = v.videoHeight * r;
      x.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); }
    const o = this.overlay?.(); if (!o) return;
    // placar no topo
    const bw = Math.min(470, W - 20), bh = 46, bx = (W - bw) / 2, by = 12;
    x.globalAlpha = 0.9; x.fillStyle = '#0a0f1e'; rrect(x, bx, by, bw, bh, 12); x.fill(); x.globalAlpha = 1;
    x.fillStyle = o.colorA || '#d63050'; x.fillRect(bx + 10, by + 10, 8, bh - 20);
    x.fillStyle = o.colorB || '#93b4dc'; x.fillRect(bx + bw - 18, by + 10, 8, bh - 20);
    x.font = '700 18px system-ui, sans-serif'; x.fillStyle = '#f2ece0'; x.textBaseline = 'middle';
    const nw = (bw - 120) / 2;
    x.textAlign = 'left'; x.fillText(cut(x, o.a, nw), bx + 26, by + bh / 2);
    x.textAlign = 'right'; x.fillText(cut(x, o.b, nw), bx + bw - 26, by + bh / 2);
    x.textAlign = 'center'; x.font = '900 24px system-ui, sans-serif'; x.fillText(`${o.ga} × ${o.gb}`, W / 2, by + bh / 2 - 1);
    x.font = '600 13px system-ui, sans-serif'; x.fillStyle = '#c9cfdc'; x.fillText(o.clock || '', W / 2, by + bh + 12);
    // selo
    x.textAlign = 'right'; x.font = '800 15px system-ui, sans-serif'; x.fillStyle = 'rgba(242,236,224,.85)'; x.fillText('CAPELOTA', W - 14, H - 16);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  }

  _newRec(i) { return { i, mr: null, chunks: [], t0: 0, busy: false, timer: null }; }
  _startRec(r) {
    if (!this.on) return;
    r.chunks = [];
    let mr;
    try {
      mr = new MediaRecorder(this.out, this.mime ? { mimeType: this.mime, videoBitsPerSecond: BITRATE } : { videoBitsPerSecond: BITRATE });
      mr.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data); };
      mr.start(1000);
    } catch (e) {
      // aparelho que não aguenta dois gravadores: segue só com um
      r.mr = null; if (r.i === 1) return; throw e;
    }
    r.mr = mr; r.t0 = Date.now(); r.busy = false;
    clearTimeout(r.timer);
    r.timer = setTimeout(() => this._cycle(r), SEG_MS);
  }
  _cycle(r) {
    if (!this.on || r.busy) return;
    const mr = r.mr; mr.onstop = () => this._startRec(r);
    try { mr.stop(); } catch (e) { this._startRec(r); }
  }

  // Marca um lance: devolve uma Promise com { blob, mime, ms } do clipe
  mark() {
    if (!this.on) return Promise.reject(new Error('Câmera desligada'));
    const now = Date.now();
    const ok = this.recs.filter(r => r.mr && !r.busy && now - r.t0 >= PRE_MS).sort((a, b) => a.t0 - b.t0);
    const r = ok[0] || this.recs.filter(r => r.mr && !r.busy).sort((a, b) => a.t0 - b.t0)[0];
    if (!r) return Promise.reject(new Error('Ainda gravando o lance anterior'));
    r.busy = true; clearTimeout(r.timer);
    return new Promise(res => {
      setTimeout(() => {
        const mr = r.mr, t0 = r.t0;
        mr.onstop = () => {
          const type = (mr.mimeType || this.mime || 'video/webm').split(';')[0];
          const blob = new Blob(r.chunks, { type });
          const thumb = this.thumb();
          res({ blob, mime: type, ms: Date.now() - t0, thumb });
          r.busy = false; this._startRec(r);
        };
        try { mr.stop(); } catch (e) { r.busy = false; this._startRec(r); }
      }, POST_MS);
    });
  }

  thumb() {
    try { const c = document.createElement('canvas'); c.width = 240; c.height = 135; const s = this.canvas, k = Math.max(240 / s.width, 135 / s.height); c.getContext('2d').drawImage(s, (240 - s.width * k) / 2, (135 - s.height * k) / 2, s.width * k, s.height * k); return c.toDataURL('image/jpeg', 0.6); } catch (e) { return ''; }
  }

  stop() {
    this.on = false;
    cancelAnimationFrame(this.raf); clearTimeout(this.stagger);
    this.recs.forEach(r => { clearTimeout(r.timer); try { r.mr && r.mr.state !== 'inactive' && r.mr.stop(); } catch (e) {} });
    this.stream?.getTracks().forEach(t => t.stop());
    if (this.video) this.video.srcObject = null;
  }
}

function rrect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function cut(x, s, max) { s = String(s || ''); while (s.length > 2 && x.measureText(s).width > max) s = s.slice(0, -2) + '…'; return s; }

export function blobToB64(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
}
export function b64ToBlob(parts, mime) {
  const bytes = parts.map(p => { const bin = atob(p); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; });
  return new Blob(bytes, { type: mime });
}
