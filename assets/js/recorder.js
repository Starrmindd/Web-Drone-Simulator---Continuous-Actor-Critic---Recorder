// recorder.js - capture canvas video and upload to server
window.addEventListener('load', ()=> {
  const canvas = document.getElementById('simCanvas');
  const startBtn = document.getElementById('startRecord');
  const stopBtn = document.getElementById('stopRecord');
  const status = document.getElementById('recordStatus');
  let mediaRecorder, recordedBlobs;

  startBtn.addEventListener('click', ()=> {
    recordedBlobs = [];
    const stream = canvas.captureStream(30); // 30 FPS
    mediaRecorder = new MediaRecorder(stream, {mimeType: 'video/webm;codecs=vp9'});
    mediaRecorder.ondataavailable = (e)=> {
      if (e.data && e.data.size > 0) recordedBlobs.push(e.data);
    };
    mediaRecorder.onstop = async ()=> {
      const blob = new Blob(recordedBlobs, {type: 'video/webm'});
      status.innerText = 'Uploading...';
      const fd = new FormData();
      fd.append('file', blob, 'demo_'+Date.now()+'.webm');
      try {
        const resp = await fetch('save_video.php', {method:'POST', body: fd});
        const j = await resp.json();
        status.innerText = 'Uploaded: ' + (j.path || 'unknown');
      } catch(e) {
        status.innerText = 'Upload failed';
        console.error(e);
      }
      stopBtn.disabled = true;
      startBtn.disabled = false;
    };
    mediaRecorder.start();
    status.innerText = 'Recording...';
    startBtn.disabled = true;
    stopBtn.disabled = false;
  });

  stopBtn.addEventListener('click', ()=> {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
  });
});
