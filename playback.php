<?php
// playback.php - simple page using Three.js to visualize trajectories saved as CSV/JSON.
// It will list files in logs/ for selection.
$logs = [];
$dir = __DIR__ . '/logs';
if (is_dir($dir)) {
  $items = array_values(array_diff(scandir($dir), array('.','..')));
  foreach ($items as $it) {
    $logs[] = $it;
  }
}
?><!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>3D Playback</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/three@0.162.0/build/three.min.js"></script>
</head>
<body>
<div class="container mt-3">
  <h3>3D Playback of Saved Logs</h3>
  <div class="row">
    <div class="col-md-3">
      <div class="mb-2">
        <label>Select log file (server)</label>
        <select id="logSelect" class="form-select">
          <option value="">-- choose --</option>
          <?php foreach($logs as $l){ echo "<option value=\"".htmlspecialchars($l)."\">".htmlspecialchars($l)."</option>"; } ?>
        </select>
      </div>
      <div class="mb-2">
        <label>Or upload local JSON/CSV</label>
        <input type="file" id="localFile" class="form-control">
      </div>
      <button id="loadBtn" class="btn btn-primary">Load & Play</button>
    </div>
    <div class="col-md-9">
      <div id="viewer" style="width:100%; height:600px; background:#eef;"></div>
    </div>
  </div>
</div>

<script>
async function parseCSV(text) {
  const lines = text.trim().split('\n');
  const header = lines[0].split(',');
  const rows = lines.slice(1).map(l=>l.split(',').map(x=>x.trim()));
  // expect columns: episode,timestep,x,y,reward,collision,goal
  const trajs = {};
  rows.forEach(r=>{
    const ep = r[0];
    const t = parseInt(r[1]);
    const x = parseFloat(r[2]);
    const y = parseFloat(r[3]);
    if (!trajs[ep]) trajs[ep] = [];
    trajs[ep].push({t:t,x:x,y:y});
  });
  return trajs;
}

function parseJSON(obj) {
  // obj.episodes -> list of {episode, traj:[{x,y,...}]}
  const trajs = {};
  if (!obj.episodes) return trajs;
  obj.episodes.forEach(e=>{
    trajs[e.episode] = e.traj.map((s,i)=>({t:i, x:s.x, y:s.y}));
  });
  return trajs;
}

document.getElementById('loadBtn').addEventListener('click', async ()=>{
  const sel = document.getElementById('logSelect').value;
  const local = document.getElementById('localFile').files[0];
  let trajs = {};
  if (local) {
    const txt = await local.text();
    if (local.name.endsWith('.csv')) trajs = await parseCSV(txt);
    else trajs = parseJSON(JSON.parse(txt));
    startPlayback(trajs);
    return;
  } else if (sel) {
    const resp = await fetch('logs/' + sel);
    const txt = await resp.text();
    if (sel.endsWith('.csv')) trajs = await parseCSV(txt);
    else trajs = parseJSON(JSON.parse(txt));
    startPlayback(trajs);
    return;
  } else {
    alert('Select or upload a file');
  }
});

function startPlayback(trajs) {
  // initialize Three.js scene
  const container = document.getElementById('viewer');
  container.innerHTML = '';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, container.clientWidth/container.clientHeight, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer();
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);
  camera.position.set(0, -12, 10);
  camera.lookAt(0,0,0);
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(5,10,7);
  scene.add(light);
  // draw ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20,20), new THREE.MeshBasicMaterial({color:0xe0e0e0}));
  ground.rotation.x = -Math.PI/2;
  scene.add(ground);
  // create lines for each episode and point for drone
  const episodes = Object.keys(trajs);
  let lines = [];
  episodes.forEach((ep, idx)=>{
    const points = trajs[ep].map(p=> new THREE.Vector3(p.x - 4, 0.1 + idx*0.02, p.y - 3));
    const geom = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({color: new THREE.Color(Math.random(), Math.random(), Math.random())});
    const line = new THREE.Line(geom, mat);
    scene.add(line);
    lines.push({ep:ep, points:points});
  });
  // animate camera slowly
  let t=0;
  function animate() {
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
    t += 0.01;
    camera.position.x = Math.sin(t)*8;
    camera.position.y = -12 + Math.cos(t)*2;
    camera.lookAt(0,0,0);
  }
  animate();
}
</script>

</body>
</html>
