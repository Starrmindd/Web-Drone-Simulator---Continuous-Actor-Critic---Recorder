// agent_continuous.js - simple actor-critic (DDPG-like) using TensorFlow.js
// State: same as before; Action: continuous 2D vector in [-1,1] for x and y thrusts (normalized)
class ActorCriticAgent {
  constructor(stateSize, actionSize=2, hidden=64) {
    this.stateSize = stateSize;
    this.actionSize = actionSize;
    this.actor = this._buildActor(hidden);
    this.critic = this._buildCritic(hidden);
    // target networks
    this.targetActor = this._buildActor(hidden);
    this.targetCritic = this._buildCritic(hidden);
    this.updateTarget(1.0);
    // replay
    this.replay = [];
    this.maxReplay = 8000;
    this.batchSize = 64;
    // training params
    this.gamma = 0.99;
    this.tau = 0.005; // target smoothing
    this.actorOptimizer = tf.train.adam(0.0005);
    this.criticOptimizer = tf.train.adam(0.001);
    this.noiseStd = 0.2;
    this.epsilon = 1.0;
    this.epsDecay = 0.9995;
    this.epsMin = 0.05;
  }

  _buildActor(hidden) {
    const model = tf.sequential();
    model.add(tf.layers.dense({units: hidden, activation:'relu', inputShape:[this.stateSize]}));
    model.add(tf.layers.dense({units: hidden, activation:'relu'}));
    model.add(tf.layers.dense({units: this.actionSize, activation:'tanh'})); // outputs in [-1,1]
    return model;
  }

  _buildCritic(hidden) {
    // critic takes state and action concatenated
    const stateIn = tf.input({shape:[this.stateSize]});
    const actIn = tf.input({shape:[this.actionSize]});
    const x = tf.layers.dense({units:hidden, activation:'relu'}).apply(stateIn);
    const y = tf.layers.dense({units:hidden, activation:'relu'}).apply(actIn);
    const concat = tf.layers.concatenate().apply([x,y]);
    const z = tf.layers.dense({units:hidden, activation:'relu'}).apply(concat);
    const out = tf.layers.dense({units:1, activation:'linear'}).apply(z);
    const model = tf.model({inputs:[stateIn, actIn], outputs:out});
    model.compile({optimizer: this.criticOptimizer, loss: 'meanSquaredError'});
    return model;
  }

  updateTarget(tau=null) {
    const rate = tau===null ? this.tau : tau;
    // soft update target networks: target = rate*main + (1-rate)*target
    const aWeights = this.actor.getWeights();
    const taWeights = this.targetActor.getWeights();
    const newTA = aWeights.map((w,i)=> tf.add(tf.mul(w, rate), tf.mul(taWeights[i], 1-rate)));
    this.targetActor.setWeights(newTA);
    const cWeights = this.critic.getWeights();
    const tcWeights = this.targetCritic.getWeights();
    const newTC = cWeights.map((w,i)=> tf.add(tf.mul(w, rate), tf.mul(tcWeights[i], 1-rate)));
    this.targetCritic.setWeights(newTC);
    // dispose temp tensors
    newTA.forEach(t=>t.dispose());
    newTC.forEach(t=>t.dispose());
  }

  act(state, deterministic=false) {
    return tf.tidy(()=>{
      const s = tf.tensor2d(state, [1, this.stateSize]);
      let a = this.actor.predict(s).arraySync()[0];
      if (!deterministic) {
        // add Gaussian noise
        for (let i=0;i<a.length;i++) a[i] += (Math.random()*2-1)*this.noiseStd*this.epsilon;
      }
      // clip [-1,1]
      a = a.map(v=>Math.max(-1, Math.min(1, v)));
      return a;
    });
  }

  remember(s,a,r,s2,done) {
    if (this.replay.length > this.maxReplay) this.replay.shift();
    this.replay.push({s,a,r,s2,done});
  }

  async trainStep() {
    if (this.replay.length < Math.max(200, this.batchSize)) return;
    // sample batch
    const batch = [];
    for (let i=0;i<this.batchSize;i++) batch.push(this.replay[Math.floor(Math.random()*this.replay.length)]);
    // prepare tensors
    const states = tf.tensor2d(batch.map(x=>x.s));
    const actions = tf.tensor2d(batch.map(x=>x.a));
    const rewards = tf.tensor2d(batch.map(x=>[x.r]));
    const nextStates = tf.tensor2d(batch.map(x=>x.s2));
    const dones = tf.tensor2d(batch.map(x=>[x.done?1:0]));

    // compute target Q: r + gamma * (1-done) * Q_target(s', targetActor(s'))
    const nextActions = this.targetActor.predict(nextStates);
    const qNext = this.targetCritic.predict([nextStates, nextActions]);
    const qTarget = tf.add(rewards, tf.mul(tf.mul(tf.sub(1,dones), this.gamma), qNext));
    // update critic: minimize (Q(s,a) - qTarget)^2
    await this.critic.fit([states, actions], qTarget, {batchSize: Math.min(32,this.batchSize), epochs:1, verbose:0});

    // update actor via policy gradient (maximize Q), implement as minimizing -Q
    const actorVars = this.actor.trainableWeights.map(w=>w.val ? w.val : w);
    const optimizer = this.actorOptimizer;
    await optimizer.minimize(()=> {
      const predActions = this.actor.apply(states);
      const qVals = this.critic.apply([states, predActions]);
      // loss = -mean(qVals)
      return tf.neg(tf.mean(qVals));
    }, actorVars);

    // soft update targets
    this.updateTarget();

    // decay epsilon
    if (this.epsilon > this.epsMin) this.epsilon *= this.epsDecay;

    tf.dispose([states, actions, rewards, nextStates, dones, nextActions, qNext, qTarget]);
  }

  async saveModel() {
    // save actor model as download
    await this.actor.save('downloads://actor_model');
    await this.critic.save('downloads://critic_model');
  }

  async loadActorFromUrl(url) {
    const m = await tf.loadLayersModel(url);
    this.actor = m;
    this.updateTarget(1.0);
  }
}

// Wiring to env and UI - similar to previous main but using continuous actions and logging trajectory
window.addEventListener('load', ()=>{
  const canvas = document.getElementById('simCanvas');
  const env = new Env2D();
  const renderer = new Renderer(canvas, env);
  const stateSize = 3 + 2 + env.numRays;
  const agent = new ActorCriticAgent(stateSize, 2, 64);

  let training = false;
  let episode = 0;
  let successes = 0;
  let collisions = 0;
  const epEl = document.getElementById('ep');
  const rwdEl = document.getElementById('rwd');
  const succEl = document.getElementById('succ');
  const collEl = document.getElementById('coll');
  const episodesInput = document.getElementById('episodesInput');
  const renderSpeed = document.getElementById('renderSpeed');
  const saveLogBtn = document.getElementById('saveLogBtn');
  const saveJsonBtn = document.getElementById('saveJsonBtn');

  // trajectory logging per episode
  let currentLog = {episodes: []};

  async function runEpisode(train=true, render=true) {
    let s = env.reset();
    let totalR = 0;
    const traj = [];
    for (let t=0;t<env.maxSteps;t++) {
      let a = agent.act(Array.from(s), false); // continuous action [-1,1]
      // map to environment discrete step by converting to action index magnitude
      // we'll apply action directly as velocity command scaled
      // use env.step_continuous to support continuous actions (we'll add function)
      let step = env.stepContinuous(a); // implement in sim.js
      agent.remember(Array.from(s), a, step.reward, Array.from(step.obs), step.done);
      s = step.obs;
      totalR += step.reward;
      traj.push({x: env.pos.x, y: env.pos.y, reward: step.reward, collision: step.info.collision, goal: env.success});
      if (render) {
        renderer.render();
        await new Promise(resolve => setTimeout(resolve, parseInt(renderSpeed.value)));
      }
      if (step.done) {
        episode += 1;
        if (step.info && step.info.collision) collisions += 1;
        if (env.success) successes += 1;
        epEl.innerText = episode;
        rwdEl.innerText = totalR.toFixed(3);
        succEl.innerText = ((successes/episode)*100).toFixed(1) + '%';
        collEl.innerText = collisions;
        break;
      }
    }
    currentLog.episodes.push({episode: episode, traj: traj});
    if (train) {
      // run some training steps
      for (let i=0;i<3;i++) await agent.trainStep();
    }
    return totalR;
  }

  document.getElementById('startTrain').addEventListener('click', ()=>{
    if (training) return;
    training = true;
    const batch = parseInt(episodesInput.value);
    (async ()=>{
      for (let i=0;i<batch && training;i++) {
        await runEpisode(true, true);
      }
      training = false;
    })();
  });
  document.getElementById('stopTrain').addEventListener('click', ()=>{ training=false; });
  document.getElementById('runPolicy').addEventListener('click', async ()=>{
    for (let i=0;i<5;i++) await runEpisode(false, true);
  });
  document.getElementById('resetEnv').addEventListener('click', ()=>{
    env.reset();
    renderer.render();
  });

  saveLogBtn.addEventListener('click', async ()=>{
    // convert currentLog to CSV
    let csv = 'episode,timestep,x,y,reward,collision,goal\n';
    currentLog.episodes.forEach(e=>{
      e.traj.forEach((s,i)=>{
        csv += `${e.episode},${i},${s.x},${s.y},${s.reward},${s.collision?1:0},${s.goal?1:0}\n`;
      });
    });
    // POST CSV to save_logs.php
    const fd = new FormData();
    const blob = new Blob([csv], {type:'text/csv'});
    fd.append('file', blob, 'log_'+Date.now()+'.csv');
    const resp = await fetch('save_logs.php', {method:'POST', body: fd});
    const j = await resp.json();
    alert('Saved logs: ' + (j.path || 'unknown'));
  });

  saveJsonBtn.addEventListener('click', async ()=>{
    const fd = new FormData();
    fd.append('file', new Blob([JSON.stringify(currentLog)], {type:'application/json'}), 'log_'+Date.now()+'.json');
    const resp = await fetch('save_logs.php', {method:'POST', body: fd});
    const j = await resp.json();
    alert('Saved logs: ' + (j.path || 'unknown'));
  });

  // initial render
  renderer.render();
});
