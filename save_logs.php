<?php
// save_logs.php - accepts uploaded file (CSV or JSON) and saves to logs/ directory
$dir = __DIR__ . '/logs';
if (!is_dir($dir)) mkdir($dir, 0755, true);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (isset($_FILES['file'])) {
        $name = basename($_FILES['file']['name']);
        $target = $dir . '/' . $name;
        if (move_uploaded_file($_FILES['file']['tmp_name'], $target)) {
            echo json_encode(['status'=>'ok','path'=> 'logs/'.$name]);
            exit;
        } else {
            http_response_code(500);
            echo json_encode(['status'=>'error','msg'=>'upload failed']);
            exit;
        }
    } else {
        $data = file_get_contents('php://input');
        $fname = $dir.'/log_'.time().'.json';
        file_put_contents($fname, $data);
        echo json_encode(['status'=>'ok','path'=> 'logs/'.basename($fname)]);
        exit;
    }
}
echo json_encode(['status'=>'ready']);
?>

