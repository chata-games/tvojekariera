import { clamp } from "./career.js";
const W = 600,
  H = 800,
  goalY = 88,
  goalL = 225,
  goalR = 375;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const instructions = {
  attack: "Klepni na hřiště a běž. Táhni směrem k bráně a vystřel.",
  pass: "Klepni na spoluhráče. Dostaň míč přes obranu.",
  defend: "Přibliž se k soupeři s míčem. Pak stiskni Zákrok.",
  keeper: "Sleduj míč. Klepni do brány nebo táhni a skoč.",
  run: "Proběhni svítícími brankami. Klepni na další cíl.",
  endurance: "Sbírej značky v pořadí. Udrž tempo až do konce.",
};
// A first RAF timestamp can precede setup time. Never move the simulation back.
export const frameDelta = (now, previous) =>
  Math.max(0, Math.min((now - previous) / 1000, 0.04));

export class Pitch {
  constructor(
    canvas,
    {
      player,
      mode = "match",
      focus = "střelba",
      onUpdate,
      onFinish,
      sound = () => {},
    },
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.player = player;
    this.mode = mode;
    this.focus = focus;
    this.onUpdate = onUpdate;
    this.onFinish = onFinish;
    this.sound = sound;
    this.elapsed = 0;
    this.round = 0;
    this.points = 0;
    this.attempts = 0;
    this.paused = false;
    this.done = false;
    this.keys = new Set();
    this.result = {
      gf: 0,
      ga: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      tackles: 0,
      passes: 0,
      shots: 0,
    };
    this.total = mode === "match" ? 72 : 45;
    this.image = new Image();
    this.image.src = "assets/v2/pitch.webp";
    this.avatar = new Image();
    this.avatar.src = "assets/v2/players.webp";
    this.abort = new AbortController();
    const opts = { signal: this.abort.signal };
    canvas.addEventListener(
      "pointerdown",
      (e) => {
        if (this.paused || this.done) return;
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        this.down = this.point(e);
        this.aim = this.down;
      },
      opts,
    );
    canvas.addEventListener(
      "pointermove",
      (e) => {
        if (this.down) this.aim = this.point(e);
      },
      opts,
    );
    canvas.addEventListener(
      "pointerup",
      (e) => {
        if (!this.down) return;
        const start = this.down,
          end = this.point(e);
        this.down = null;
        this.aim = null;
        if (this.paused || this.done) return;
        const dx = end.x - start.x,
          dy = end.y - start.y;
        if (Math.hypot(dx, dy) > 25) {
          if (this.kind === "keeper") this.dive(end.x);
          else if (this.kind === "attack" || this.kind === "pass")
            this.shoot(this.me.x + dx * 2, Math.hypot(dx, dy));
          else this.target = end;
        } else this.tap(end);
      },
      opts,
    );
    canvas.addEventListener(
      "pointercancel",
      () => {
        this.down = null;
        this.aim = null;
      },
      opts,
    );
    window.addEventListener(
      "keydown",
      (e) => {
        if (
          [
            "ArrowUp",
            "ArrowDown",
            "ArrowLeft",
            "ArrowRight",
            " ",
            "p",
            "P",
            "w",
            "a",
            "s",
            "d",
          ].includes(e.key)
        ) {
          e.preventDefault();
          if (!e.repeat && e.key === " ") this.action();
          if (!e.repeat && e.key.toLowerCase() === "p") this.pass();
          this.keys.add(e.key.toLowerCase());
        }
      },
      opts,
    );
    window.addEventListener(
      "keyup",
      (e) => this.keys.delete(e.key.toLowerCase()),
      opts,
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) {
          this.setPause(true);
          this.onUpdate(this.snapshot());
        }
      },
      opts,
    );
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(canvas);
    this.setup();
    this.fit();
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.loop(t));
  }
  fit() {
    const r = this.canvas.getBoundingClientRect(),
      d = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(r.width * d);
    this.canvas.height = Math.round(r.height * d);
  }
  point(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) / r.width) * W, 45, 555),
      y: clamp(((e.clientY - r.top) / r.height) * H, 55, 745),
    };
  }
  getKind() {
    if (this.mode !== "match")
      return {
        střelba: "attack",
        přihrávky: "pass",
        obrana: "defend",
        chytání: "keeper",
        rychlost: "run",
        fyzička: "endurance",
      }[this.focus];
    return {
      ATT: "attack",
      MID: this.round % 2 === 0 ? "pass" : "attack",
      DEF: this.round === 3 ? "attack" : "defend",
      GK: "keeper",
    }[this.player.position];
  }
  setup() {
    this.kind = this.getKind();
    this.roundTime = 0;
    this.cooldown = 0;
    this.shot = null;
    this.after = 0;
    this.me = { x: 300, y: 550 };
    this.target = { ...this.me };
    this.keeper = { x: 300, y: goalY + 24 };
    this.defenders = [
      { x: 210, y: 310 },
      { x: 390, y: 360 },
    ];
    this.mates = [
      { x: 120, y: 270 },
      { x: 475, y: 235 },
    ];
    this.ball = { x: 300, y: 528 };
    this.hasBall = true;
    this.feedback = "";
    this.passCount = 0;
    this.gate = 0;
    if (this.kind === "defend") {
      this.me = { x: 300, y: 555 };
      this.target = { ...this.me };
      this.runner = { x: 210 + this.round * 40, y: 180 };
      this.hasBall = false;
    }
    if (this.kind === "keeper") {
      this.me = { x: 300, y: 650 };
      this.target = { ...this.me };
      this.ball = { x: 300, y: 185 };
      this.hasBall = false;
      this.nextShot = 1.7;
      this.diveTarget = 300;
    }
    if (["run", "endurance"].includes(this.kind)) {
      this.me = { x: 300, y: 675 };
      this.target = { ...this.me };
      this.newGate();
    }
  }
  newGate() {
    this.gateTarget = {
      x: [150, 440, 200, 415, 300][this.gate % 5],
      y: [520, 380, 210, 430, 630][this.gate % 5],
    };
  }
  snapshot() {
    return {
      kind: this.kind,
      instruction: instructions[this.kind],
      seconds: Math.max(0, Math.ceil(this.total - this.elapsed)),
      minute: Math.min(90, Math.floor((this.elapsed / this.total) * 90)),
      round: Math.min(4, this.round + 1),
      points: this.points,
      attempts: this.attempts,
      result: this.result,
      feedback: this.feedback,
      paused: this.paused,
      mode: this.mode,
    };
  }
  setPause(v) {
    this.paused = v;
    this.down = null;
    this.aim = null;
    this.keys.clear();
    this.last = performance.now();
  }
  tap(p) {
    if (this.kind === "keeper") {
      this.dive(p.x);
      return;
    }
    if (["attack", "pass"].includes(this.kind)) {
      const mate = this.mates.find((m) => distance(m, p) < 50);
      if (mate) {
        this.pass(mate);
        return;
      }
    }
    if (this.kind === "defend" && distance(p, this.runner) < 55) {
      this.target = { ...this.runner };
      if (distance(this.me, this.runner) < 95) this.tackle();
      return;
    }
    this.target = p;
  }
  action() {
    if (this.paused || this.done) return;
    if (this.kind === "keeper") this.dive(this.diveTarget < 300 ? 440 : 160);
    else if (this.kind === "defend") this.tackle();
    else if (["run", "endurance"].includes(this.kind))
      this.target = { ...this.gateTarget };
    else this.shoot(this.me.x < 300 ? goalR - 12 : goalL + 12, 180);
  }
  shoot(x, power) {
    if (!this.hasBall || this.shot || this.cooldown > 0) return;
    this.attempts++;
    this.result.shots++;
    this.hasBall = false;
    const skill = this.player.attrs.střelba;
    const dest = clamp(x, 110, 490);
    this.shot = {
      x: this.me.x + 17,
      y: this.me.y - 12,
      tx: dest,
      ty: goalY,
      v: 330 + skill * 3 + clamp(power, 30, 220),
      type: "shot",
    };
    this.feedback = "Střela!";
    this.sound("kick");
  }
  pass(mate) {
    if (
      this.paused ||
      !this.hasBall ||
      this.shot ||
      this.cooldown > 0 ||
      !["attack", "pass"].includes(this.kind)
    )
      return;
    mate = mate || this.mates[this.passCount % 2];
    this.hasBall = false;
    this.attempts++;
    this.shot = {
      x: this.me.x + 17,
      y: this.me.y - 12,
      tx: mate.x,
      ty: mate.y,
      v: 400 + this.player.attrs.přihrávky * 2,
      type: "pass",
    };
    this.sound("kick");
  }
  tackle() {
    if (this.cooldown > 0 || this.shot || this.after > 0) return;
    this.cooldown = 0.6;
    this.attempts++;
    if (distance(this.me, this.runner) < 65 + this.player.attrs.obrana * 0.45) {
      this.result.tackles++;
      this.points++;
      this.feedback = "Čistý zákrok!";
      this.sound("good");
      this.after = 1.2;
    } else this.feedback = "Přibliž se k míči!";
  }
  dive(x) {
    if (this.cooldown > 0) return;
    this.diveTarget = clamp(x, 145, 455);
    this.target = { x: this.diveTarget, y: 650 };
    this.cooldown = 0.15;
  }
  move(o, target, speed, dt) {
    const d = distance(o, target);
    if (d > 1) {
      const f = Math.min(1, (speed * dt) / d);
      o.x += (target.x - o.x) * f;
      o.y += (target.y - o.y) * f;
    }
  }
  tick(dt) {
    this.elapsed += dt;
    this.roundTime += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.elapsed >= this.total) {
      this.complete();
      return;
    }
    if (this.mode === "match" && Math.floor(this.elapsed / 18) > this.round) {
      this.round++;
      if ([1, 3].includes(this.round)) {
        if (["ATT", "MID"].includes(this.player.position)) this.result.ga++;
        else this.result.gf++;
      }
      this.setup();
      this.feedback = "Další klíčový moment";
    }
    if (this.after > 0) {
      this.after -= dt;
      if (this.after <= 0) {
        const time = this.roundTime;
        this.setup();
        this.roundTime = time;
      }
      return;
    }
    const fatigue = 0.7 + this.player.energie * 0.003,
      stamina =
        this.kind === "endurance"
          ? 1 -
            (this.elapsed / this.total) *
              (0.4 - this.player.attrs.fyzička * 0.003)
          : 1,
      speed = (135 + this.player.attrs.rychlost * 1.6) * fatigue * stamina;
    let dx =
        (this.keys.has("arrowright") || this.keys.has("d") ? 1 : 0) -
        (this.keys.has("arrowleft") || this.keys.has("a") ? 1 : 0),
      dy =
        (this.keys.has("arrowdown") || this.keys.has("s") ? 1 : 0) -
        (this.keys.has("arrowup") || this.keys.has("w") ? 1 : 0);
    if (dx || dy)
      this.target = {
        x: clamp(this.me.x + dx * 70, 65, 535),
        y: clamp(
          this.me.y + dy * 70,
          this.kind === "keeper" ? 650 : 150,
          this.kind === "keeper" ? 650 : 720,
        ),
      };
    this.move(
      this.me,
      this.target,
      this.kind === "keeper"
        ? (230 + this.player.attrs.chytání * 2.5) * fatigue
        : speed,
      dt,
    );
    if (["run", "endurance"].includes(this.kind)) {
      if (distance(this.me, this.gateTarget) < 38) {
        this.points++;
        this.attempts++;
        this.gate++;
        this.newGate();
        this.sound("good");
        this.feedback = this.gate + " branek";
      }
      return;
    }
    if (this.kind === "keeper") {
      this.nextShot -= dt;
      if (!this.shot && this.nextShot <= 0) {
        this.attempts++;
        const tx = 155 + ((this.attempts * 137) % 290);
        this.shot = {
          x: 200 + ((this.attempts * 87) % 200),
          y: 200,
          tx,
          ty: 700,
          v: 230 + this.round * 15,
          type: "incoming",
        };
        this.feedback = "Střela přichází!";
      }
      if (this.shot) {
        const s = this.shot;
        this.move(s, { x: s.tx, y: s.ty }, s.v, dt);
        this.ball = { x: s.x, y: s.y };
        if (
          s.y > 618 &&
          s.y < 685 &&
          Math.abs(s.x - this.me.x) < 32 + this.player.attrs.chytání * 0.35
        ) {
          this.result.saves++;
          this.points++;
          this.feedback = "Skvělý zákrok!";
          this.sound("good");
          this.shot = null;
          this.nextShot = 1.8;
        } else if (s.y >= 695) {
          this.result.ga++;
          this.feedback = "Míč v síti";
          this.sound("miss");
          this.shot = null;
          this.nextShot = 1.8;
        }
      }
      return;
    }
    if (this.kind === "defend") {
      this.runner.y += (64 + this.round * 6) * dt;
      this.runner.x = 300 + Math.sin(this.roundTime * 1.3) * 125;
      this.ball = { x: this.runner.x, y: this.runner.y + 20 };
      if (this.runner.y > 700) {
        this.result.ga++;
        this.attempts++;
        this.feedback = "Soupeř prošel obranou";
        this.after = 1.2;
        this.sound("miss");
      }
      return;
    }
    this.keeper.x = 300 + Math.sin(this.elapsed * 1.45) * 56;
    this.defenders.forEach((d, i) => {
      if (this.hasBall && distance(d, this.me) < 210)
        this.move(d, this.me, 45 + this.round * 6, dt);
      else d.x += Math.sin(this.elapsed + i * 3) * 15 * dt;
    });
    if (this.hasBall) {
      this.ball = { x: this.me.x + 17, y: this.me.y - 12 };
      if (this.defenders.some((d) => distance(d, this.me) < 26)) {
        this.hasBall = false;
        this.feedback = "Soupeř získal míč";
        this.sound("miss");
        this.after = 1.1;
      }
    }
    if (this.shot) {
      const s = this.shot;
      this.move(s, { x: s.tx, y: s.ty }, s.v, dt);
      this.ball = { x: s.x, y: s.y };
      if (this.defenders.some((d) => distance(d, s) < 20)) {
        this.feedback = "Obrana zablokovala míč";
        this.sound("miss");
        this.shot = null;
        this.after = 1.1;
        return;
      }
      if (distance(s, { x: s.tx, y: s.ty }) < 5) {
        if (s.type === "pass") {
          this.points++;
          this.result.passes++;
          this.passCount++;
          const origin = { ...this.me };
          this.me = { x: s.tx, y: s.ty };
          const mate = this.mates.find((m) => Math.abs(m.x - s.tx) < 2);
          if (mate) Object.assign(mate, origin);
          this.target = { ...this.me };
          this.hasBall = true;
          this.feedback = "Přesná přihrávka";
          this.sound("good");
          if (this.kind === "pass" && this.passCount >= 2) {
            this.result.assists++;
            this.result.gf++;
            this.feedback = "Asistence! Spoluhráč skóruje.";
            this.after = 1.5;
          }
        } else if (
          s.tx > goalL &&
          s.tx < goalR &&
          Math.abs(s.tx - this.keeper.x) > 23
        ) {
          this.points++;
          this.result.gf++;
          this.result.goals++;
          this.feedback = "GÓÓÓL!";
          this.sound("goal");
          this.after = 1.8;
        } else {
          this.feedback =
            s.tx <= goalL || s.tx >= goalR
              ? "Těsně vedle!"
              : "Brankář míč chytil";
          this.sound("miss");
          this.after = 1.3;
        }
        this.shot = null;
      }
    }
  }
  complete() {
    if (this.done) return;
    this.done = true;
    const pos = this.player.position,
      r = this.result;
    if (this.mode === "match") {
      // Team support is fixed; player actions alone determine the remaining score.

      const contribution =
        pos === "GK"
          ? r.saves * 0.45 - r.ga * 0.45
          : pos === "DEF"
            ? r.tackles * 0.7 - r.ga * 0.3
            : pos === "MID"
              ? r.assists * 1.1 + r.goals * 0.8 + r.passes * 0.15
              : r.goals * 1.1;
      r.rating =
        Math.round(
          clamp(5 + contribution + (r.gf > r.ga ? 1 : 0), 1, 10) * 10,
        ) / 10;
      this.onFinish({ ...r });
    } else
      this.onFinish({
        score: clamp(
          this.points /
            (this.kind === "run" || this.kind === "endurance"
              ? 12
              : Math.max(5, this.attempts)),
          0,
          1,
        ),
        points: this.points,
        attempts: this.attempts,
      });
  }
  loop(t) {
    if (this.done) return;
    const dt = frameDelta(t, this.last);
    this.last = t;
    if (!this.paused) this.tick(dt);
    this.draw();
    if (!this.updateAt || t - this.updateAt > 160) {
      this.onUpdate(this.snapshot());
      this.updateAt = t;
    }
    if (!this.done) this.frame = requestAnimationFrame((n) => this.loop(n));
  }
  draw() {
    const c = this.ctx;
    c.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);
    c.clearRect(0, 0, W, H);
    if (this.image.complete && this.image.naturalWidth)
      c.drawImage(this.image, 0, 0, W, H);
    else {
      c.fillStyle = "#15573d";
      c.fillRect(0, 0, W, H);
    }
    // Crisp gameplay markings stay aligned with collision geometry over the painted grass.
    c.strokeStyle = "#e5f4df99";
    c.lineWidth = 2;
    c.strokeRect(45, 65, 510, 675);
    c.strokeRect(175, 65, 250, 160);
    c.strokeRect(175, 580, 250, 160);
    c.beginPath();
    c.moveTo(45, 400);
    c.lineTo(555, 400);
    c.stroke();
    c.beginPath();
    c.arc(300, 400, 70, 0, Math.PI * 2);
    c.stroke();
    const keeperMode = this.kind === "keeper";
    this.goal(
      keeperMode ? 705 : goalY - 7,
      keeperMode ? 145 : goalL,
      keeperMode ? 455 : goalR,
    );
    if (["run", "endurance"].includes(this.kind)) {
      const p = this.gateTarget;
      c.fillStyle = "#dafa6530";
      c.beginPath();
      c.arc(p.x, p.y, 43 + Math.sin(this.elapsed * 5) * 4, 0, 7);
      c.fill();
      c.strokeStyle = "#dafa65";
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = "#e9ff93";
      c.font = "bold 25px sans-serif";
      c.textAlign = "center";
      c.fillText(String(this.gate + 1), p.x, p.y + 8);
      for (const dx of [-42, 42]) {
        c.fillStyle = "#ffab54";
        c.beginPath();
        c.moveTo(p.x + dx, p.y - 14);
        c.lineTo(p.x + dx - 9, p.y + 8);
        c.lineTo(p.x + dx + 9, p.y + 8);
        c.fill();
      }
    } else if (this.kind === "defend")
      this.person(this.runner, "#f07155", false, 9);
    else if (keeperMode) {
      this.person({ x: 300, y: 170 }, "#f07155", false, 9);
      c.setLineDash([7, 8]);
      c.strokeStyle = "#ffffff50";
      c.beginPath();
      c.moveTo(145, 650);
      c.lineTo(455, 650);
      c.stroke();
      c.setLineDash([]);
    } else {
      this.person(this.keeper, "#fac968", false, 1);
      this.defenders.forEach((d, i) => this.person(d, "#f07155", false, 4 + i));
      this.mates.forEach((m, i) => this.person(m, "#dafa65", false, 7 + i));
    }
    if (distance(this.me, this.target) > 12) {
      c.strokeStyle = "#dcfa6480";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(this.target.x, this.target.y, 10, 0, 7);
      c.stroke();
    }
    this.person(this.me, "#dafa65", true, 10);
    if (!["run", "endurance"].includes(this.kind)) {
      c.fillStyle = "#0005";
      c.beginPath();
      c.ellipse(this.ball.x + 3, this.ball.y + 6, 9, 5, 0, 0, 7);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(this.ball.x, this.ball.y, 8, 0, 7);
      c.fill();
      c.fillStyle = "#172e2c";
      c.fillRect(this.ball.x - 3, this.ball.y - 3, 6, 6);
    }
    if (this.down && this.aim) {
      c.strokeStyle = "#e2fa7b";
      c.lineWidth = 4;
      c.setLineDash([8, 5]);
      c.beginPath();
      c.moveTo(this.me.x, this.me.y - 20);
      c.lineTo(
        this.me.x + (this.aim.x - this.down.x) * 2,
        this.me.y + (this.aim.y - this.down.y) * 2,
      );
      c.stroke();
      c.setLineDash([]);
    }
    if (this.feedback === "GÓÓÓL!" && this.after > 0) {
      c.fillStyle = "#082e2a99";
      c.fillRect(0, 270, W, 130);
      c.fillStyle = "#e0ff83";
      c.textAlign = "center";
      c.font = "bold 62px sans-serif";
      c.fillText("GÓL!", 300, 353);
      for (let i = 0; i < 22; i++) {
        const x = (i * 97) % 600,
          y = 250 + ((i * 39 + this.elapsed * 70) % 180);
        c.fillStyle = i % 2 ? "#f6de82" : "#d9f674";
        c.fillRect(x, y, 5, 9);
      }
    }
    if (this.feedback) {
      c.font = "bold 22px sans-serif";
      const width = Math.min(510, c.measureText(this.feedback).width + 36);
      c.fillStyle = "#071d20df";
      c.beginPath();
      c.roundRect(300 - width / 2, 750, width, 38, 12);
      c.fill();
      c.fillStyle = "#f5ffe4";
      c.textAlign = "center";
      c.fillText(this.feedback, 300, 776);
    }
  }
  goal(y, goalL = 225, goalR = 375) {
    const c = this.ctx;
    c.fillStyle = "#e8f2e91c";
    c.fillRect(goalL, y - 26, goalR - goalL, 30);
    c.strokeStyle = "#edf5ea";
    c.lineWidth = 5;
    c.strokeRect(goalL, y - 26, goalR - goalL, 30);
    c.lineWidth = 1;
    c.strokeStyle = "#edf5ea60";
    for (let x = goalL + 10; x < goalR; x += 12) {
      c.beginPath();
      c.moveTo(x, y - 26);
      c.lineTo(x, y + 4);
      c.stroke();
    }
    for (let a = 0; a < 30; a += 10) {
      c.beginPath();
      c.moveTo(goalL, y - 26 + a);
      c.lineTo(goalR, y - 26 + a);
      c.stroke();
    }
  }
  person(p, color, selected, num) {
    const c = this.ctx;
    c.save();
    c.translate(p.x, p.y);
    c.fillStyle = "#00191066";
    c.beginPath();
    c.ellipse(3, 14, 20, 9, 0, 0, 7);
    c.fill();
    if (selected) {
      c.strokeStyle = "#e4ff79";
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(0, 10, 24, 17, 0, 0, 7);
      c.stroke();
      c.fillStyle = "#dafa65";
      c.beginPath();
      c.moveTo(-6, -42);
      c.lineTo(6, -42);
      c.lineTo(0, -33);
      c.fill();
    }
    if (this.avatar.complete && this.avatar.naturalWidth) {
      const sw = this.avatar.naturalWidth / 3;
      const index = color === "#f07155" ? 1 : color === "#fac968" ? 2 : 0;
      c.drawImage(
        this.avatar,
        index * sw,
        0,
        sw,
        this.avatar.naturalHeight,
        -25,
        -35,
        50,
        64,
      );
    } else {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(-14, -13, 28, 28, 8);
      c.fill();
      c.fillStyle = "#e0ac80";
      c.beginPath();
      c.arc(0, -19, 10, 0, 7);
      c.fill();
      c.fillStyle = "#102e31";
      c.fillRect(-11, 13, 9, 12);
      c.fillRect(3, 13, 9, 12);
    }
    c.restore();
  }
  destroy() {
    this.done = true;
    cancelAnimationFrame(this.frame);
    this.abort.abort();
    this.resize.disconnect();
  }
}
