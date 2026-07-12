export class Scene {
  constructor({canvas, assets = {}, onTap, onSwipe, update, render} = {}) {
    if (!canvas) throw new Error("Scene potřebuje canvas.");
    this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.handlers = {onTap, onSwipe, update, render}; this.images = new Map(); this.running = false;
    Object.entries(assets).forEach(([key, src]) => this.loadImage(key, src)); this.bindGestures(); this.resize(); this._resize = () => this.resize(); window.addEventListener("resize", this._resize);
  }
  loadImage(key, src) { const image = new Image(), record = {src, image, loaded:false, failed:false}; image.onload=()=>record.loaded=true; image.onerror=()=>record.failed=true; image.src=src; this.images.set(key,record); return record; }
  resize() { const r=this.canvas.getBoundingClientRect(), d=Math.min(devicePixelRatio||1,2); this.canvas.width=Math.max(1,Math.round(r.width*d)); this.canvas.height=Math.max(1,Math.round(r.height*d)); this.ctx.setTransform(d,0,0,d,0,0); this.width=r.width; this.height=r.height; }
  point(e) { const r=this.canvas.getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top}; }
  bindGestures() { let start=null; this.canvas.addEventListener("pointerdown",e=>{this.canvas.setPointerCapture?.(e.pointerId);start={point:this.point(e),time:performance.now()};}); this.canvas.addEventListener("pointerup",e=>{if(!start)return;const end=this.point(e),dx=end.x-start.point.x,dy=end.y-start.point.y,length=Math.hypot(dx,dy),duration=performance.now()-start.time;if(length>=28&&duration<=900)this.handlers.onSwipe?.({start:start.point,end,dx,dy,length,duration,direction:Math.abs(dx)>=Math.abs(dy)?(dx<0?"left":"right"):(dy<0?"up":"down")});else this.handlers.onTap?.(end);start=null;}); this.canvas.addEventListener("pointercancel",()=>start=null); }
  drawSprite(key, frame, fallback="#20d6c5", tint) { const {x,y,width,height}=frame, rec=this.images.get(key); if(!rec?.loaded){this.ctx.fillStyle=fallback;this.ctx.beginPath();this.ctx.arc(x+width/2,y+height/2,Math.min(width,height)/2,0,Math.PI*2);this.ctx.fill();return false;} const sw=frame.sw||rec.image.width,sh=frame.sh||rec.image.height;if(tint){this.ctx.save();this.ctx.globalAlpha=.82;this.ctx.fillStyle=tint;this.ctx.fillRect(x,y,width,height);this.ctx.globalCompositeOperation="destination-in";}this.ctx.drawImage(rec.image,frame.sx||0,frame.sy||0,sw,sh,x,y,width,height);if(tint)this.ctx.restore();return true; }
  start(){if(this.running)return;this.running=true;this.last=performance.now();this.raf=requestAnimationFrame(this.loop.bind(this));}
  loop(now){if(!this.running)return;const dt=Math.min(.1,(now-this.last)/1000);this.last=now;this.handlers.update?.(dt);this.handlers.render?.(this.ctx,this);this.raf=requestAnimationFrame(this.loop.bind(this));}
  stop(){this.running=false;if(this.raf)cancelAnimationFrame(this.raf);window.removeEventListener("resize",this._resize);}
}
export const createScene = options => new Scene(options);
