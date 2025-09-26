<?php
?><!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Web Drone Simulator - Continuous Actor-Critic + Recorder</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="assets/css/style.css" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.12.0/dist/tf.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/three@0.162.0/build/three.min.js"></script>
</head>
<body>
<nav class="navbar navbar-expand-lg navbar-dark bg-dark">
  <div class="container-fluid">
    <a class="navbar-brand" href="#">Web Drone Sim (Continuous)</a>
    <div class="collapse navbar-collapse" id="navmenu">
      <ul class="navbar-nav ms-auto">
        <li class="nav-item"><a class="nav-link" href="playback.php" target="_blank">3D Playback</a></li>
      </ul>
    </div>
  </div>
</nav>

<div class="container mt-3">
  <div class="row">
    <div class="col-md-8">
      <div class="card">
        <div class="card-body p-2">
          <canvas id="simCanvas" width="800" height="600"></canvas>
        </div>
      </div>
      <div class="mt-2">
        <button id="startRecord" class="btn btn-outline-primary">Start Recording Video</button>
        <button id="stopRecord" class="btn btn-outline-danger" disabled>Stop Recording & Upload</button>
        <span id="recordStatus" class="ms-2 text-muted"></span>
      </div>
    </div>
    <div class="col-md-4">
      <div class="card mb-2">
        <div class="card-body">
          <h5 class="card-title">Controls</h5>
          <div class="d-grid gap-2">
            <button class="btn btn-primary" id="startTrain">Start Training</button>
            <button class="btn btn-secondary" id="stopTrain">Stop Training</button>
            <button class="btn btn-success" id="runPolicy">Run Policy</button>
            <button class="btn btn-warning" id="resetEnv">Reset Env</button>
          </div>
          <hr>
          <label class="form-label">Episodes per batch</label>
          <input id="episodesInput" class="form-control" type="number" value="10" min="1" max="200">
          <label class="form-label mt-2">Render speed (ms)</label>
          <input id="renderSpeed" class="form-control" type="number" value="20" min="1" max="1000">
        </div>
      </div>

      <div class="card">
        <div class="card-body">
          <h5 class="card-title">Stats</h5>
          <p><strong>Episode:</strong> <span id="ep">0</span></p>
          <p><strong>Reward (last):</strong> <span id="rwd">0</span></p>
          <p><strong>Success rate:</strong> <span id="succ">0%</span></p>
          <p><strong>Collisions:</strong> <span id="coll">0</span></p>
          <button id="saveLogBtn" class="btn btn-outline-dark mt-2">Save Log (CSV)</button>
          <button id="saveJsonBtn" class="btn btn-outline-secondary mt-2">Save Log (JSON)</button>
        </div>
      </div>
      <div class="card mt-2">
        <div class="card-body">
          <h6>Notes</h6>
          <p>This demo replaces the discrete DQN with a lightweight continuous actor-critic (DDPG-like) implemented in TensorFlow.js. It also adds video recording via MediaRecorder and server-side endpoints to save videos and logs. A 3D playback page (Three.js) can visualize saved logs.</p>
        </div>
      </div>
    </div>
  </div>
</div>

<script src="assets/js/sim.js"></script>
<script src="assets/js/agent_continuous.js"></script>
<script src="assets/js/recorder.js"></script>
</body>
</html>
