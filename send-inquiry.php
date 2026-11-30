<?php

declare(strict_types=1);

/*
 * Not By Bread Alone Catering inquiry handler.
 *
 * Uses the web host's native PHP mail service. No external form service,
 * API key, or customer database is required. The host must support PHP 7.4+
 * and have PHP mail configured.
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function respond(int $status, bool $success, string $message): void
{
    http_response_code($status);
    echo json_encode(
        ['success' => $success, 'message' => $message],
        JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
    );
    exit;
}

function text_value(array $data, string $key, int $maxLength, bool $required = true): string
{
    $value = $data[$key] ?? '';

    if (!is_string($value)) {
        respond(422, false, 'Please review the form and try again.');
    }

    $value = str_replace("\0", '', trim($value));
    $length = function_exists('mb_strlen') ? mb_strlen($value) : strlen($value);

    if (($required && $value === '') || $length > $maxLength) {
        respond(422, false, 'Please review the form and try again.');
    }

    return $value;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(405, false, 'This endpoint accepts form submissions only.');
}

$contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($contentLength < 1 || $contentLength > 24576) {
    respond(413, false, 'The request was empty or too large.');
}

$requestHost = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
$requestHost = preg_replace('/:\d+$/', '', $requestHost) ?? '';
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');

if ($origin !== '') {
    $originHost = strtolower((string) parse_url($origin, PHP_URL_HOST));
    $normalizedRequestHost = preg_replace('/^www\./', '', $requestHost) ?? $requestHost;
    $normalizedOriginHost = preg_replace('/^www\./', '', $originHost) ?? $originHost;

    if ($normalizedOriginHost === '' || !hash_equals($normalizedRequestHost, $normalizedOriginHost)) {
        respond(403, false, 'This form can only be submitted from this website.');
    }
}

$contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));

if (strpos($contentType, 'application/json') !== false) {
    $rawBody = file_get_contents('php://input');
    $data = json_decode($rawBody === false ? '' : $rawBody, true);

    if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
        respond(400, false, 'The form could not be read. Please refresh and try again.');
    }
} else {
    $data = $_POST;
}

// Hidden-field spam trap.
if (!empty($data['website'])) {
    respond(200, true, 'Thank you! Your event request has been sent.');
}

$secureCookie = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $secureCookie,
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

if (isset($_SESSION['nbba_last_submission']) && time() - (int) $_SESSION['nbba_last_submission'] < 45) {
    respond(429, false, 'Please wait a moment before sending another request.');
}

$name = text_value($data, 'name', 100);
$email = text_value($data, 'email', 254);
$phone = text_value($data, 'phone', 40, false);
$eventDate = text_value($data, 'eventDate', 10);
$eventType = text_value($data, 'eventType', 80);
$eventLocation = text_value($data, 'eventLocation', 180, false);
$serviceStyle = text_value($data, 'serviceStyle', 40);
$menuIdeas = text_value($data, 'menuIdeas', 2500, false);
$dietaryNeeds = text_value($data, 'dietaryNeeds', 1200, false);
$budget = text_value($data, 'budget', 120, false);
$notes = text_value($data, 'notes', 2500, false);

if (preg_match('/[\r\n]/', $email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(422, false, 'Please enter a valid email address.');
}

$guestCount = filter_var(
    $data['guestCount'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1, 'max_range' => 10000]]
);

if ($guestCount === false) {
    respond(422, false, 'Please enter a valid estimated guest count.');
}

$allowedEventTypes = [
    'Wedding or rehearsal dinner',
    'Corporate or team event',
    'Church or ministry gathering',
    'Birthday, shower, or celebration',
    'Memorial or repast',
    'Private chef experience',
    'Other event',
];

$allowedServiceStyles = [
    'Pickup',
    'Drop-off',
    'Full service',
    'Plated meal',
    'Buffet service',
    'Not sure yet',
];

if (!in_array($eventType, $allowedEventTypes, true) || !in_array($serviceStyle, $allowedServiceStyles, true)) {
    respond(422, false, 'Please choose valid event and service options.');
}

$date = DateTimeImmutable::createFromFormat('!Y-m-d', $eventDate);
$dateErrors = DateTimeImmutable::getLastErrors();
$invalidDate = $date === false
    || ($dateErrors !== false && ($dateErrors['warning_count'] > 0 || $dateErrors['error_count'] > 0))
    || $date->format('Y-m-d') !== $eventDate
    || $date < new DateTimeImmutable('today');

if ($invalidDate) {
    respond(422, false, 'Please choose a valid upcoming event date.');
}

$recipientEmail = 'nbbacatering@gmail.com';

/*
 * Some hosts require the From address to exist on the website's domain.
 * Set NBBA_FORM_FROM_EMAIL in the hosting control panel when available.
 */
$fromEmail = getenv('NBBA_FORM_FROM_EMAIL') ?: '';
$fromDomain = preg_replace('/^www\./', '', $requestHost) ?? $requestHost;

if (!filter_var($fromEmail, FILTER_VALIDATE_EMAIL)) {
    $domainEmail = 'website@' . $fromDomain;
    $fromEmail = filter_var($domainEmail, FILTER_VALIDATE_EMAIL)
        ? $domainEmail
        : 'website@example.com';
}

$subject = sprintf('Catering inquiry: %s on %s', $eventType, $eventDate);
$message = implode("\r\n", [
    'New catering inquiry',
    '====================',
    '',
    'Name: ' . $name,
    'Email: ' . $email,
    'Phone: ' . ($phone !== '' ? $phone : 'Not provided'),
    'Event date: ' . $eventDate,
    'Event type: ' . $eventType,
    'Estimated guest count: ' . (string) $guestCount,
    'Event city or venue: ' . ($eventLocation !== '' ? $eventLocation : 'Not yet decided'),
    'Preferred service: ' . $serviceStyle,
    '',
    'Menu ideas / off-menu requests:',
    $menuIdeas,
    '',
    'Dietary needs or allergies:',
    $dietaryNeeds,
    '',
    'Estimated budget:',
    $budget,
    '',
    'Additional notes:',
    $notes !== '' ? $notes : 'None',
    '',
    'Submitted from the Not By Bread Alone Catering website.',
]);

$headers = implode("\r\n", [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'From: Not By Bread Alone Website <' . $fromEmail . '>',
    'Reply-To: ' . $email,
    'X-Mailer: PHP/' . PHP_VERSION,
]);

if (!mail($recipientEmail, $subject, $message, $headers)) {
    respond(
        500,
        false,
        'We could not send your request right now. Please email nbbacatering@gmail.com directly.'
    );
}

$_SESSION['nbba_last_submission'] = time();
respond(200, true, 'Thank you! Your event request has been sent. We’ll be in touch soon.');
