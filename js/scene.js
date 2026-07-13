export const PLAYER_FRAME = Object.freeze({sx:0, sy:0, sw:362, sh:362});
export const PLAYER_KICK_FRAME = Object.freeze({sx:362, sy:362, sw:362, sh:362});
export const PLAYER_TACKLE_FRAME = Object.freeze({sx:0, sy:724, sw:362, sh:362});
export const KEEPER_FRAME = Object.freeze({sx:0, sy:0, sw:627, sh:627});
export const KEEPER_LEFT_FRAME = Object.freeze({sx:627, sy:0, sw:627, sh:627});
export const KEEPER_RIGHT_FRAME = Object.freeze({sx:0, sy:627, sw:627, sh:627});
export const BALL_FRAME = Object.freeze({sx:434, sy:428, sw:385, sh:383});

const CONTROL_KEYS = new Set(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," ","Spacebar"]);

export class Scene {
  constructor({canvas, assets = {}, onTap, onSwipe, onKey, onPointerMove, update, render} = {}) {
    if (!canvas) throw new Error("Scene potřebuje canvas.");
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.handlers = {onTap, onSwipe, onKey, onPointerMove, update, render};
    this.images = new Map();
    this.keys = new Set();
    this.running = false;
    this.paused = false;
    this.canvas.tabIndex = 0;
    Object.entries(assets).forEach(([key, src]) => this.loadImage(key, src));
    this.bindInputs();
    this.resize();
    this._resize = () => this.resize();
    window.addEventListener("resize", this._resize);
  }

  loadImage(key, src) {
    const image = new Image(), record = {src, image, loaded:false, failed:false};
    image.onload = () => record.loaded = true;
    image.onerror = () => record.failed = true;
    image.src = src;
    this.images.set(key, record);
    return record;
  }

  resize() {
    const r = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(r.width * d));
    this.canvas.height = Math.max(1, Math.round(r.height * d));
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
    this.width = r.width;
    this.height = r.height;
  }

  point(e) {
    const r = this.canvas.getBoundingClientRect();
    return {x:e.clientX-r.left, y:e.clientY-r.top};
  }

  bindInputs() {
    let start = null;
    this._pointerDown = e => {
      this.canvas.focus({preventScroll:true});
      this.canvas.setPointerCapture?.(e.pointerId);
      start = {point:this.point(e), time:performance.now()};
    };
    this._pointerMove = e => this.handlers.onPointerMove?.(this.point(e));
    this._pointerUp = e => {
      if (!start || this.paused) return;
      const end = this.point(e), dx = end.x-start.point.x, dy = end.y-start.point.y;
      const length = Math.hypot(dx,dy), duration = performance.now()-start.time;
      if (length >= 28 && duration <= 1200) {
        this.handlers.onSwipe?.({start:start.point,end,dx,dy,length,duration,direction:Math.abs(dx)>=Math.abs(dy)?(dx<0?"left":"right"):(dy<0?"up":"down")});
      } else {
        this.handlers.onTap?.(end);
      }
      start = null;
    };
    this._pointerCancel = () => start = null;
    this._keyDown = e => {
      if (CONTROL_KEYS.has(e.key)) e.preventDefault();
      this.keys.add(e.key.toLowerCase());
      if (!e.repeat && !this.paused) this.handlers.onKey?.(e.key.toLowerCase(), e);
    };
    this._keyUp = e => this.keys.delete(e.key.toLowerCase());
    this.canvas.addEventListener("pointerdown", this._pointerDown);
    this.canvas.addEventListener("pointermove", this._pointerMove);
    this.canvas.addEventListener("pointerup", this._pointerUp);
    this.canvas.addEventListener("pointercancel", this._pointerCancel);
    window.addEventListener("keydown", this._keyDown, {passive:false});
    window.addEventListener("keyup", this._keyUp);
  }

  isKeyDown(...keys) { return keys.some(key => this.keys.has(key.toLowerCase())); }

  drawCoverImage(key) {
    const rec = this.images.get(key);
    if (!rec?.loaded) return false;
    const iw = rec.image.width, ih = rec.image.height, scale = Math.max(this.width/iw, this.height/ih);
    const dw = iw*scale, dh = ih*scale;
    this.ctx.drawImage(rec.image, (this.width-dw)/2, (this.height-dh)/2, dw, dh);
    return true;
  }

  drawSprite(key, frame, fallback="#20d6c5", tint) {
    const {x,y,width,height} = frame, rec = this.images.get(key);
    if (!rec?.loaded) {
      this.ctx.fillStyle = fallback;
      this.ctx.beginPath();
      this.ctx.arc(x+width/2, y+height/2, Math.min(width,height)/2, 0, Math.PI*2);
      this.ctx.fill();
      return false;
    }
    const sw = frame.sw || rec.image.width, sh = frame.sh || rec.image.height;
    if (tint) {
      if (!this.tintCanvas) this.tintCanvas = document.createElement("canvas");
      const layer = this.tintCanvas, lw = Math.max(1, Math.ceil(width)), lh = Math.max(1, Math.ceil(height));
      if (layer.width !== lw) layer.width = lw;
      if (layer.height !== lh) layer.height = lh;
      const lctx = layer.getContext("2d");
      lctx.clearRect(0, 0, lw, lh);
      lctx.globalCompositeOperation = "source-over";
      lctx.globalAlpha = 1;
      lctx.drawImage(rec.image, frame.sx || 0, frame.sy || 0, sw, sh, 0, 0, lw, lh);
      lctx.globalCompositeOperation = "source-atop";
      lctx.globalAlpha = .36;
      lctx.fillStyle = tint;
      lctx.fillRect(0, 0, lw, lh);
      lctx.globalCompositeOperation = "source-over";
      lctx.globalAlpha = 1;
      this.ctx.drawImage(layer, x, y, width, height);
    } else {
      this.ctx.drawImage(rec.image, frame.sx || 0, frame.sy || 0, sw, sh, x, y, width, height);
    }
    return true;
  }

  ring(x, y, radius, color="#f6c453", width=4) {
    this.ctx.save();
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.shadowColor = color;
    this.ctx.shadowBlur = 12;
    this.ctx.beginPath();
    this.ctx.ellipse(x, y, radius, radius*.42, 0, 0, Math.PI*2);
    this.ctx.stroke();
    this.ctx.restore();
  }

  arrow(from, to, color="#f6c453") {
    const dx=to.x-from.x, dy=to.y-from.y, angle=Math.atan2(dy,dx);
    this.ctx.save();
    this.ctx.strokeStyle=color; this.ctx.fillStyle=color; this.ctx.lineWidth=4;
    this.ctx.setLineDash([10,8]); this.ctx.beginPath(); this.ctx.moveTo(from.x,from.y); this.ctx.lineTo(to.x,to.y); this.ctx.stroke();
    this.ctx.setLineDash([]); this.ctx.beginPath(); this.ctx.moveTo(to.x,to.y); this.ctx.lineTo(to.x-13*Math.cos(angle-.55),to.y-13*Math.sin(angle-.55)); this.ctx.lineTo(to.x-13*Math.cos(angle+.55),to.y-13*Math.sin(angle+.55)); this.ctx.closePath(); this.ctx.fill();
    this.ctx.restore();
  }

  setPaused(paused) {
    this.paused = !!paused;
    this.keys.clear();
    this.last = performance.now();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop.bind(this));
  }

  loop(now) {
    if (!this.running) return;
    const dt = Math.min(.1, (now-this.last)/1000);
    this.last = now;
    if (!this.paused) this.handlers.update?.(dt, this);
    this.handlers.render?.(this.ctx, this);
    this.raf = requestAnimationFrame(this.loop.bind(this));
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this._resize);
    this.canvas.removeEventListener("pointerdown", this._pointerDown);
    this.canvas.removeEventListener("pointermove", this._pointerMove);
    this.canvas.removeEventListener("pointerup", this._pointerUp);
    this.canvas.removeEventListener("pointercancel", this._pointerCancel);
    window.removeEventListener("keydown", this._keyDown);
    window.removeEventListener("keyup", this._keyUp);
  }
}

export function guidedIntro(root, key, scene, title, body) {
  const storageKey = `tk_tutorial_${key}`;
  if (localStorage.getItem(storageKey)) return;
  scene.setPaused(true);
  const coach = document.createElement("div");
  coach.className = "sceneCoach";
  coach.innerHTML = `<div><h2>${title}</h2><p>${body}</p><button type="button">Vyzkoušet bez časového limitu</button></div>`;
  root.appendChild(coach);
  coach.querySelector("button").onclick = () => {
    localStorage.setItem(storageKey, "1");
    coach.remove();
    scene.setPaused(false);
    scene.canvas.focus({preventScroll:true});
  };
}

export function controllerFor(scene, stop) {
  const controller = () => stop();
  controller.setPaused = paused => scene.setPaused(paused);
  return controller;
}

export const createScene = options => new Scene(options);
