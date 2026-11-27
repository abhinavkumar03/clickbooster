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

function out(int $code, bool $ok, string $message): void {
    http_response_code($code);
    echo json_encode(['success' => $ok, 'message' => $message]);
    exit;
}
function clean(?string $v, int $max = 500): string {
    $v = trim((string)$v);
    $v = preg_replace('/[\r\n]+/', ' ', $v) ?? '';
    return mb_substr(strip_tags($v), 0, $max);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, false, 'Method not allowed.');
// if (TO_EMAIL === '' || FROM_EMAIL === '') out(503, false, 'Lead form is not configured yet. Please contact us on WhatsApp.');

$d = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($d)) out(400, false, 'Invalid request.');

// Honeypot: pretend success to bots, send nothing.
if (!empty($d['website_hp'])) out(200, true, 'OK');

// Simple per-IP rate limit.
$ip = $_SERVER['REMOTE_ADDR'] ?? 'x';
$f  = sys_get_temp_dir() . '/cb_rl_' . md5($ip);
$hits = array_filter(is_file($f) ? (array)json_decode((string)file_get_contents($f), true) : [], fn($t) => $t > time() - 600);
if (count($hits) >= MAX_PER_IP) out(429, false, 'Too many requests. Please try again later.');
$hits[] = time(); @file_put_contents($f, json_encode(array_values($hits)));

$formType = clean($d['form_type'] ?? '', 10);
$formType = in_array($formType, ['main', 'popup'], true) ? $formType : 'unknown';
$name = clean($d['name'] ?? '', 80);   $business = clean($d['business'] ?? '', 120);
$service = clean($d['service'] ?? '', 60);
$phone = preg_replace('/\D/', '', (string)($d['phone'] ?? '')) ?? '';
$phone = preg_replace('/^91/', '', $phone) ?? '';
if (mb_strlen($name) < 2 || mb_strlen($business) < 2 || $service === '' || !preg_match('/^[6-9]\d{9}$/', $phone)) {
    out(422, false, 'Please check the required fields and try again.');
}

$url = clean($d['url'] ?? '', 200);
$requirements = clean($d['requirements'] ?? '', 1000);
$pageUrl = clean($d['page_url'] ?? '', 300);
$referrer = clean($d['referrer'] ?? '', 300);
$submittedAt = clean($d['submitted_at'] ?? '', 40);
$utmSource = clean($d['utm_source'] ?? '', 100);
$utmMedium = clean($d['utm_medium'] ?? '', 100);
$utmCampaign = clean($d['utm_campaign'] ?? '', 150);
$utmContent = clean($d['utm_content'] ?? '', 150);
$utmTerm = clean($d['utm_term'] ?? '', 150);

// Load credentials only on the server. Keep db-config.php outside public_html
// in production, or protect it from direct browsing with .htaccess.
$dbConfig = dirname(__DIR__, 2) . '/private/db-config.php';

if (!is_file($dbConfig)) {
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

    $stmt = $pdo->prepare(
        'INSERT INTO leads
            (name, phone, business, service, url, requirements, form_type, utm_source, utm_medium,
             utm_campaign, utm_content, utm_term, page_url, referrer, submitted_at, ip_address)
         VALUES
            (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $name,
        '+91' . $phone,
        $business,
        $service,
        $url,
        $requirements,
        $formType,
        $utmSource,
        $utmMedium,
        $utmCampaign,
        $utmContent,
        $utmTerm,
        $pageUrl,
        $referrer,
        $submittedAt ?: null,
        $ip,
    ]);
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
    'utm_term' => $utmTerm, 'Page' => $pageUrl,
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
