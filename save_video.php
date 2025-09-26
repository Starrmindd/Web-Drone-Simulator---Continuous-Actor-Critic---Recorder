<?php
// save_video.php - accepts uploaded video file and saves to videos/ directory
$dir = __DIR__ . '/videos';
if (!is_dir($dir)) mkdir($dir, 0755, true);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (isset($_FILES['file'])) {
        $name = basename($_FILES['file']['name']);
        $target = $dir . '/' . $name;
        if (move_uploaded_file($_FILES['file']['tmp_name'], $target)) {
            echo json_encode(['status'=>'ok','path'=> 'videos/'.$name]);
            exit;
        } else {
            http_response_code(500);
            echo json_encode(['status'=>'error','msg'=>'upload failed']);
            exit;
        }
    } else {
        http_response_code(400);
        echo json_encode(['status'=>'error','msg'=>'no file']);
        exit;
    }
}
echo json_encode(['status'=>'ready']);
?>