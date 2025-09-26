// sim.js - environment and rendering for a 2D top-down drone-like agent.
// Updated to include stepContinuous to accept continuous 2D action in [-1,1] -> acceleration
class Env2D {
  constructor(width=8.0, height=6.0) {
    this.width = width; // meters
    this.height = height;
    this.reset();
    this.maxSteps = 200;
    this.numRays = 8;
    this.rayMax = 2.5;
  }

  reset() {
    // place drone, goal, obstacles
    this.pos = {x: 1 + Math.random()*0.5, y: 1 + Math.random()*0.5};
    this.vel = {x:0, y:0};
    this.goal = {x: 6 + Math.random()*1.0, y: 4 + Math.random()*1.0};
    this.steps = 0;
    this.done = false;
    this.success = false;
    // create some random rectangular obstacles
    this.obstacles = [];
    let count = 4;
    for (let i=0;i<count;i++) {
      let w = 0.5 + Math.random()*1.0;
      let h = 0.5 + Math.random()*1.2;
      let ox = 1 + Math.random()*(this.width-2-w);
      let oy = 1 + Math.random()*(this.height-2-h);
      // avoid placing over start/goal
      if (Math.hypot(ox - this.pos.x, oy - this.pos.y) < 1.0) continue;
      if (Math.hypot(ox - this.goal.x, oy - this.goal.y) < 1.0) continue;
      this.obstacles.push({x:ox,y:oy,w:w,h:h});
    }
    return this._getObs();
  }

  _getObs() {
    // relative goal vector (dx,dy) normalized, distance
    let dx = this.goal.x - this.pos.x;
    let dy = this.goal.y - this.pos.y;
    let dist = Math.hypot(dx,dy);
    let rx = dx / (this.width);
    let ry = dy / (this.height);
    let rd = Math.min(1.0, dist/ Math.hypot(this.width,this.height));
    // ray distances
    let rays = this._rayDistances();
    // state array
    return Float32Array.from([rx,ry,rd, this.vel.x, this.vel.y, ...rays]);
  }

  _rayDistances() {
    // cast numRays rays around full circle
    let ds = [];
    for (let i=0;i<this.numRays;i++) {
      let ang = (i/this.numRays) * Math.PI*2;
      let d = this._rayCast(ang);
      ds.push(d / this.rayMax); // normalized
    }
    return ds;
  }

  _rayCast(angle) {
    // step along ray until hit obstacle or max
    let step = 0.05;
    for (let r=0; r<=this.rayMax; r+=step) {
      let x = this.pos.x + Math.cos(angle)*r;
      let y = this.pos.y + Math.sin(angle)*r;
      if (x<0 || y<0 || x>this.width || y>this.height) return r;
      for (let o of this.obstacles) {
        if (x >= o.x && x <= o.x+o.w && y >= o.y && y <= o.y+o.h) return r;
      }
    }
    return this.rayMax;
  }

  step(actionIdx) {
    // discrete actions map to small velocity commands (kept for compatibility)
    const actMap = [
      [0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]
    ];
    let a = actMap[actionIdx];
    let accel = 0.5;
    this.vel.x += a[0]*accel*0.2;
    this.vel.y += a[1]*accel*0.2;
    // simple damping & integrate
    this.vel.x *= 0.95;
    this.vel.y *= 0.95;
    this.pos.x += this.vel.x * 0.2;
    this.pos.y += this.vel.y * 0.2;
    // boundaries
    this.pos.x = Math.max(0, Math.min(this.width, this.pos.x));
    this.pos.y = Math.max(0, Math.min(this.height, this.pos.y));
    this.steps += 1;
    // reward shaping
    let dx = this.goal.x - this.pos.x;
    let dy = this.goal.y - this.pos.y;
    let dist = Math.hypot(dx,dy);
    let reward = -dist*0.01; // small negative to encourage closeness
    // collision check
    for (let o of this.obstacles) {
      if (this.pos.x >= o.x && this.pos.x <= o.x+o.w && this.pos.y >= o.y && this.pos.y <= o.y+o.h) {
        this.done = true;
        this.success = false;
        return {obs: this._getObs(), reward: -1.0, done: true, info: {collision: true}};
      }
    }
    if (dist < 0.25) {
      this.done = true;
      this.success = true;
      reward += 1.0;
      return {obs: this._getObs(), reward: reward, done: true, info: {collision:false}};
    }
    if (this.steps >= this.maxSteps) {
      this.done = true;
      this.success = false;
      return {obs: this._getObs(), reward: reward, done: true, info: {collision:false}};
    }
    return {obs: this._getObs(), reward: reward, done: false, info:{collision:false}};
  }

  stepContinuous(action) {
    // action: [ax, ay] each in [-1,1] -> map to acceleration
    const accelMax = 1.0;
    let ax = action[0]*accelMax;
    let ay = action[1]*accelMax;
    this.vel.x += ax * 0.2;
    this.vel.y += ay * 0.2;
    // damping
    this.vel.x *= 0.95;
    this.vel.y *= 0.95;
    this.pos.x += this.vel.x * 0.2;
    this.pos.y += this.vel.y * 0.2;
    // boundaries
    this.pos.x = Math.max(0, Math.min(this.width, this.pos.x));
    this.pos.y = Math.max(0, Math.min(this.height, this.pos.y));
    this.steps += 1;
    // reward shaping
    let dx = this.goal.x - this.pos.x;
    let dy = this.goal.y - this.pos.y;
    let dist = Math.hypot(dx,dy);
    // small control penalty
    let ctrl = (Math.abs(ax)+Math.abs(ay))*0.01;
    let reward = -dist*0.01 - ctrl;
    // collision check
    for (let o of this.obstacles) {
      if (this.pos.x >= o.x && this.pos.x <= o.x+o.w && this.pos.y >= o.y && this.pos.y <= o.y+o.h) {
        this.done = true;
        this.success = false;
        return {obs: this._getObs(), reward: -1.0, done: true, info: {collision: true}};
      }
    }
    if (dist < 0.25) {
      this.done = true;
      this.success = true;
      reward += 1.0;
      return {obs: this._getObs(), reward: reward, done: true, info: {collision:false}};
    }
    if (this.steps >= this.maxSteps) {
      this.done = true;
      this.success = false;
      return {obs: this._getObs(), reward: reward, done: true, info: {collision:false}};
    }
    return {obs: this._getObs(), reward: reward, done: false, info:{collision:false}};
  }
}

// Renderer
class Renderer {
  constructor(canvas, env) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.env = env;
    this.scaleX = canvas.width / env.width;
    this.scaleY = canvas.height / env.height;
  }
  clear() {
    this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
  }
  render() {
    const ctx = this.ctx;
    const e = this.env;
    this.clear();
    // draw obstacles
    ctx.fillStyle = '#6c757d';
    for (let o of e.obstacles) {
      ctx.fillRect(o.x*this.scaleX, o.y*this.scaleY, o.w*this.scaleX, o.h*this.scaleY);
    }
    // draw goal
    ctx.fillStyle = '#28a745';
    ctx.beginPath();
    ctx.arc(e.goal.x*this.scaleX, e.goal.y*this.scaleY, 8,0,Math.PI*2);
    ctx.fill();
    // draw drone
    ctx.fillStyle = '#0d6efd';
    ctx.beginPath();
    ctx.arc(e.pos.x*this.scaleX, e.pos.y*this.scaleY, 6,0,Math.PI*2);
    ctx.fill();
    // draw rays
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    for (let i=0;i<e.numRays;i++) {
      let ang = (i/e.numRays)*Math.PI*2;
      let d = e._rayCast(ang);
      ctx.beginPath();
      ctx.moveTo(e.pos.x*this.scaleX, e.pos.y*this.scaleY);
      ctx.lineTo((e.pos.x + Math.cos(ang)*d)*this.scaleX, (e.pos.y + Math.sin(ang)*d)*this.scaleY);
      ctx.stroke();
    }
  }
}

window.Env2D = Env2D;
window.Renderer = Renderer;
