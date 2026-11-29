<?php
/**
 * Click Booster — lead endpoint for Hostinger shared hosting (PHP 7.4+).
 * 1) Set TO_EMAIL and FROM_EMAIL below. FROM_EMAIL should be a mailbox on your own domain.
 * 2) Create db-config.php with your Hostinger MySQL credentials.
 * 3) Upload next to index.html. Database credentials are never sent to the browser.
 */
declare(strict_types=1);

const TO_EMAIL   = '';   // e.g. 'leads@yourdomain.com'  (required)
const FROM_EMAIL = '';   // e.g. 'no-reply@yourdomain.com' (required, same domain)
const MAX_PER_IP = 5;    // submissions per 10 minutes

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function out(int $code, bool $ok, string $message, array $extra = []): void {
    http_response_code($code);
    echo json_encode(array_merge(['success' => $ok, 'lead_saved' => $ok, 'message' => $message], $extra));
    exit;
}
function clean(?string $v, int $max = 500): string {
    $v = trim((string)$v);
    $v = preg_replace('/[\x00-\x1F\x7F]+/', ' ', $v) ?? '';
    $v = preg_replace('/\s+/u', ' ', $v) ?? $v;
    $v = strip_tags($v);
    if (function_exists('mb_substr')) return mb_substr($v, 0, $max);
    return substr($v, 0, $max);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, false, 'Method not allowed.');

$rawBody = (string)file_get_contents('php://input');
$d = json_decode($rawBody, true);
if (!is_array($d) || json_last_error() !== JSON_ERROR_NONE) out(400, false, 'Invalid request.');

// Pretend success to bots, but never mark it as a real saved lead.
if (!empty($d['website_hp'])) {
    echo json_encode(['success' => true, 'lead_saved' => false, 'honeypot' => true, 'message' => 'OK']);
    exit;
}

// Simple per-IP rate limit.
$ip = $_SERVER['REMOTE_ADDR'] ?? 'x';
$f = sys_get_temp_dir() . '/cb_rl_' . md5($ip);
$stored = is_file($f) ? json_decode((string)file_get_contents($f), true) : [];
$hits = array_filter(is_array($stored) ? $stored : [], fn($t) => is_numeric($t) && (int)$t > time() - 600);
if (count($hits) >= MAX_PER_IP) out(429, false, 'Too many requests. Please try again later.');
$hits[] = time();
@file_put_contents($f, json_encode(array_values($hits)));

$formType = clean($d['form_type'] ?? '', 10);
if (!in_array($formType, ['main', 'popup'], true)) out(422, false, 'Please submit through a valid consultation form.');

$name = clean($d['name'] ?? '', 80);
$business = clean($d['business'] ?? '', 120);
$service = clean($d['service'] ?? '', 60);

$allowedServices = [
    'Digital Marketing', 'Website Development', 'Mobile App Development', 'SEO Services',
    'Social Media Management', 'Video Editing', 'Multiple Services', 'Not Sure — Need Guidance'
];
if (!in_array($service, $allowedServices, true)) out(422, false, 'Please choose a valid service.');

$rawPhone = preg_replace('/\D/', '', (string)($d['phone'] ?? '')) ?? '';
if (preg_match('/^91([6-9]\d{9})$/', $rawPhone, $matches)) $phone = $matches[1];
elseif (preg_match('/^0([6-9]\d{9})$/', $rawPhone, $matches)) $phone = $matches[1];
elseif (preg_match('/^([6-9]\d{9})$/', $rawPhone, $matches)) $phone = $matches[1];
else $phone = '';

$nameLength = function_exists('mb_strlen') ? mb_strlen($name) : strlen($name);
$businessLength = function_exists('mb_strlen') ? mb_strlen($business) : strlen($business);
if ($nameLength < 2 || $businessLength < 2 || $phone === '') {
    out(422, false, 'Please check the required fields and try again.');
}

$url = clean($d['url'] ?? '', 200);
if ($url !== '') {
    $validUrl = preg_match('/^@?[\w.]{2,30}$/u', $url) || preg_match('/^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/iu', $url);
    if (!$validUrl) out(422, false, 'Please enter a valid website or Instagram handle.');
}

$requirements = clean($d['requirements'] ?? '', 1000);
$pageUrl = clean($d['page_url'] ?? '', 300);
$referrer = clean($d['referrer'] ?? '', 300);
$submittedAt = clean($d['submitted_at'] ?? '', 40);
$utmSource = clean($d['utm_source'] ?? '', 100);
$utmMedium = clean($d['utm_medium'] ?? '', 100);
$utmCampaign = clean($d['utm_campaign'] ?? '', 150);
$utmContent = clean($d['utm_content'] ?? '', 150);
$utmTerm = clean($d['utm_term'] ?? '', 150);
$fbclid = clean($d['fbclid'] ?? '', 200);
$an = clean($d['an'] ?? '', 100);
$metaSource = clean($d['meta_source'] ?? '', 10) === '1' ? '1' : '0';
$eventId = clean($d['event_id'] ?? '', 100);

// Deduplicate retries with the same browser event ID.
if ($eventId !== '') {
    $eventFile = sys_get_temp_dir() . '/cb_event_' . md5($eventId);
    if (is_file($eventFile) && (filemtime($eventFile) ?: 0) > time() - 86400) {
        out(200, true, 'Enquiry already received.', ['lead_saved' => false, 'duplicate' => true, 'event_id' => $eventId]);
    }
}

// Load credentials only on the server. Prefer a private directory; public fallback
// must remain protected by .htaccess.
$dbConfigCandidates = [
    dirname(__DIR__) . '/private/db-config.php',
    dirname(__DIR__, 2) . '/private/db-config.php',
    __DIR__ . '/db-config.php',
];
$dbConfig = '';
foreach ($dbConfigCandidates as $candidate) {
    if (is_file($candidate)) { $dbConfig = $candidate; break; }
}

if ($dbConfig === '') {
    error_log('Click Booster: db-config.php not found.');
    out(503, false, 'Database configuration file not found.');
}

require_once $dbConfig;

try {
    $pdo = new PDO(
        'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );

    $columnRows = $pdo->query('SHOW COLUMNS FROM leads')->fetchAll(PDO::FETCH_COLUMN);
    $columns = array_fill_keys(array_map('strtolower', $columnRows), true);

    $insertColumns = ['name', 'phone', 'business', 'service', 'url', 'requirements', 'utm_source', 'utm_medium',
        'utm_campaign', 'utm_content', 'utm_term', 'page_url', 'referrer', 'submitted_at', 'ip_address'];
    $values = [$name, '+91' . $phone, $business, $service, $url, $requirements,
        $utmSource, $utmMedium, $utmCampaign, $utmContent, $utmTerm,
        $pageUrl, $referrer, $submittedAt ?: null, $ip];

    $optionalColumns = [
        'form_type' => $formType,
        'fbclid' => $fbclid,
        'an' => $an,
        'meta_source' => $metaSource,
        'event_id' => $eventId,
        'lead_event_id' => $eventId,
    ];
    foreach ($optionalColumns as $column => $value) {
        if (isset($columns[$column])) {
            $insertColumns[] = $column;
            $values[] = $value;
        }
    }

    $placeholders = implode(', ', array_fill(0, count($insertColumns), '?'));
    $quotedColumns = array_map(fn($column) => '`' . str_replace('`', '``', $column) . '`', $insertColumns);
    $stmt = $pdo->prepare('INSERT INTO leads (' . implode(', ', $quotedColumns) . ') VALUES (' . $placeholders . ')');
    $stmt->execute($values);

    if ($eventId !== '') @file_put_contents($eventFile ?? (sys_get_temp_dir() . '/cb_event_' . md5($eventId)), '1');
} catch (Throwable $e) {
    error_log('Click Booster database error: ' . $e->getMessage());
    out(500, false, 'We could not save your enquiry right now. Please try again.');
}

$lines = [
    'Form Type' => $formType,
    'Name' => $name, 'Mobile' => '+91' . $phone, 'Business' => $business, 'Service' => $service,
    'Website/Instagram' => $url, 'Requirements' => $requirements,
    'utm_source' => $utmSource, 'utm_medium' => $utmMedium,
    'utm_campaign' => $utmCampaign, 'utm_content' => $utmContent,
    'utm_term' => $utmTerm, 'fbclid' => $fbclid, 'an' => $an, 'Meta Source' => $metaSource,
    'Event ID' => $eventId, 'Page' => $pageUrl,
    'Referrer' => $referrer, 'Submitted (client)' => $submittedAt, 'IP' => $ip,
];
$body = '';
foreach ($lines as $k => $v) $body .= $k . ': ' . $v . "\n";

if (TO_EMAIL !== '' && FROM_EMAIL !== '') {
    $headers = "From: Click Booster Website <" . FROM_EMAIL . ">\r\n";
    $headers .= "Content-Type: text/plain; charset=UTF-8\r\n";

    $mailSent = mail(
        TO_EMAIL,
        '=?UTF-8?B?' . base64_encode('New consultation enquiry: ' . $business) . '?=',
        $body,
        $headers
    );

    if (!$mailSent) {
        error_log('Click Booster: lead saved, but notification email failed.');
    }
}

out(200, true, 'Enquiry received.');
