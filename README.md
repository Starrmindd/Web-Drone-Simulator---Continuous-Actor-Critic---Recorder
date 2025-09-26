# Web Drone Simulator - Continuous Actor-Critic + Recorder + 3D Playback

This extended project includes:
- A browser-based 2D drone environment (HTML5 Canvas).
- A continuous-action Actor-Critic (DDPG-like) implemented in TensorFlow.js.
- Video recording (MediaRecorder) that uploads .webm to the server via `save_video.php`.
- Log export (CSV / JSON) uploaded to `save_logs.php` and stored in `logs/`.
- A Three.js-based `playback.php` page that visualizes saved logs.

How to run
1. Put this folder into a PHP-enabled web server (e.g., XAMPP htdocs or LAMP).
2. Ensure `videos/` and `logs/` directories are writable by your web server (the scripts will create them if missing).
3. Open `index.php` and use the UI to train. Use "Start Recording" to capture a demo video and upload to server. Use "Save Log" to upload logs.

Security note
- These endpoints simply save uploaded files to disk. Do not deploy on a public server without adding authentication and validation.

Files added/changed
- `assets/js/agent_continuous.js` - new actor-critic agent
- `assets/js/recorder.js` - video capture and upload code
- `playback.php` - Three.js 3D visualization page
- `save_logs.php`, `save_video.php` - server endpoints
- Updated `index.php` and `assets/js/sim.js`

Enjoy! If you want I can also:
- Add a file listing UI for the videos directory and playback for videos.
- Expand actor-critic to SAC (more complex) or add model saving/loading server-side.
