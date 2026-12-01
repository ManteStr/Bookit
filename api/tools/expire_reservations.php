<?php
declare(strict_types=1);
// Run from Windows Task Scheduler every 5-10 minutes: php path\to\bookit\api\tools\expire_reservations.php
if (PHP_SAPI !== 'cli') { http_response_code(403); exit("Forbidden\n"); }
require_once __DIR__ . '/../bootstrap.php';
$pdo = getDbConnection();
bookit_expire_pending_reservations($pdo);
echo "Expired pending reservations processed.\n";
