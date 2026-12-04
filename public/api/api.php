<?php

session_start();

// Load the classes used for users, meetings, participants, availability, and activity history.
require_once __DIR__ . '/User.php';
require_once __DIR__ . '/Event.php';
require_once __DIR__ . '/Participant.php';
require_once __DIR__ . '/Availability.php';
require_once __DIR__ . '/EventActivity.php';

// Return all API responses as JSON
header('Content-Type: application/json');

// Send a JSON response with the right HTTP status code.
function respond($data, $status = 200) {

    http_response_code($status);
    echo json_encode($data);
    exit;

}

try {

    // Get the requested API action from the URL, or use an empty string if none is given.
    $action = $_GET['action'] ?? '';

    // Register a new user after validating their information.
    if ($action == 'register') {

        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {

            respond(['error' => 'Method not allowed'], 405);

        }

        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        if(!is_string($data['name'] ?? null) || !is_string($data['email'] ?? null) || !is_string($data['password'] ?? null)) {

            respond(['error' => 'Invalid registration information'], 400);

        }

        $name = trim($data['name'] ?? '');
        $email = trim($data['email'] ?? '');
        $password = $data['password'] ?? '';

        if ($name === '' || $email === '' || $password === '') {

            respond(['error' => 'All fields are required'], 400);

        }

        if (strlen($name) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 255 || strlen($password) < 8) {

            respond(['error' => 'Invalid registration information'], 400);

        }

        if (User::findByEmail($email)) {

            respond(['error' => 'Email is already registered'], 409);

        }

        User::create($name, $email, $password);

        respond(['message' => 'Account created successfully'], 201);

    }

    // Log in an existing user and start their session.
    if ($action == 'login') {

        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {

            respond(['error' => 'Method not allowed'], 405);


        }

        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid Request'], 400);

        }

        if(!is_string($data['email'] ?? null) || !is_string($data['password'] ?? null)) {

            respond(['error' => 'Invalid login information'], 400);

        }

        $email = trim($data['email'] ?? '');
        $password = $data['password'] ?? '';

        if ($email === '' || $password === '') {

            respond(['error' => 'All fields are required'], 400);

        }

        $user = User::findByEmail($email);

        if(!$user ||!password_verify($password, $user['password_hash'])) {

            respond(['error' => 'Invalid email or password'], 401);

        }

        // Generate a new session ID after login to prevent session fixation.
        session_regenerate_id(true);

        $_SESSION['user_id'] = $user['id'];
        $_SESSION['user_name'] = $user['name'];


        respond(['message' => 'Login successful'], 200);

    }

    //  Log out the current user and destroy their session.
    if ($action == 'logout') {

        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {

            respond(['error' => 'Method not allowed'], 405);

        }

        $_SESSION = [];

        session_destroy();

        respond(['message' => 'Logged out successfully']);

    }

    // Return the logged in user's ID and name from their session.
    if ($action == 'me') {

        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'Not logged in'], 401);

        }

        respond([
            
            'id' => $_SESSION['user_id'],
            'name' => $_SESSION['user_name'],

        ]);

    }

    // Create a new meeting after validating its dates, duration, and preferred hours.
    if ($action === 'createEvent') {

        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        if(!is_string($data['title'] ?? null) || !is_string($data['description'] ?? null) || !is_string($data['start_date'] ?? null) || !is_string($data['end_date'] ?? null)) {

            respond(['error' => 'Invalid meeting information'], 400);

        }

        if(!isset($data['preferred_start']) && !is_string($data['preferred_start'])) {

            respond(['error' => 'Invalid preferred start time'], 400);

        }

        if(!isset($data['preferred_end']) && !is_string($data['preferred_end'])) {

            respond(['error' => 'Invalid preferred end time'], 400);

        }


        $title = trim($data['title'] ?? '');
        $description = trim($data['description'] ?? '');
        $duration = $data['duration'] ?? '';
        $startDate = $data['start_date'] ?? '';
        $endDate = $data['end_date'] ?? '';
        $preferredStart = $data['preferred_start'] ?? null;
        $preferredEnd = $data['preferred_end'] ?? null;

        if ($title === '' || strlen($title) > 150) {

            respond(['error' => 'Please enter a valid meeting title'], 400);

        }

        if(!filter_var($duration, FILTER_VALIDATE_INT) || $duration < 15 || $duration > 480 || $duration % 15 !== 0) {

            respond(['error' => 'Duration must be between 15 and 480 minutes in increments of 15'], 400);

        }

        $start = DateTime::createFromFormat('!Y-m-d', $startDate);
        $end = DateTime::createFromFormat('!Y-m-d', $endDate);

        if (!$start || $start->format('Y-m-d') !== $startDate || !$end || $end->format('Y-m-d' ) !== $endDate || $end < $start) {

            respond(['error' => 'Please enter a valid date range'], 400);

        }

        if ($preferredStart === '') {

            $preferredStart = null;

        }

        if ($preferredEnd === '') {

            $preferredEnd = null;

        }

        if (($preferredStart === null && $preferredEnd !== null) || ($preferredStart !== null && $preferredEnd === null)) {

            respond(['error' => 'Please enter both preferred times or leave both empty'], 400);

        }

        if ($preferredStart !== null && $preferredEnd !== null) {

            if (!is_string($preferredStart) || !is_string($preferredEnd) || !preg_match('/^\d{2}:\d{2}$/', $preferredStart) || !preg_match('/^\d{2}:\d{2}$/', $preferredEnd)) {

                respond(['error' => 'Invalid preferred time format'], 400);

            }

            $startTime = DateTimeImmutable::createFromFormat('!H:i', $preferredStart);
            $endTime = DateTimeImmutable::createFromFormat('!H:i', $preferredEnd);

            if (!$startTime || !$endTime || $startTime->format('H:i') !== $preferredStart || $endTime->format('H:i') !== $preferredEnd) {

                respond(['error' => 'Invalid preferred times'], 400);

            }

            // Make sure the preferred time window is long enough for the meeting.
            $windowMinutes = ($endTime->getTimestamp() - $startTime->getTimestamp()) / 60;

            if ($windowMinutes < $duration) {

                respond(['error' => 'Preferred hours must fit the meeting duration'], 400);

            }

        }

        // Create the meeting, add its organizer, and record the activity in one transaction.
        $pdo = db();
        $pdo->beginTransaction();

        try {

            $eventId = Event::create($title, $description, $_SESSION['user_id'], $duration, $startDate, $endDate, $preferredStart, $preferredEnd);

            Participant::add($eventId, $_SESSION['user_id'], true);

            // Record that the organizer created the meeting.
            EventActivity::record($eventId, $_SESSION['user_id'], 'created');

            $pdo->commit();

        } catch (Throwable $e) {

            $pdo->rollBack();
            throw $e;

        }

        respond(['message' => 'Meeting created successfully', 'id' => $eventId], 201);

    }

    // Allow the organizer to edit a meeting that has not been finalized.
    if ($action === 'updateEvent') {

        if ($_SERVER['REQUEST_METHOD'] !== 'PUT') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        $eventId = $data['event_id'] ?? null;
        $title = $data['title'] ?? null;
        $description = $data['description'] ?? null;
        $duration = $data['duration'] ?? null;
        $startDate = $data['start_date'] ?? null;
        $endDate = $data['end_date'] ?? null;
        $preferredStart = $data['preferred_start'] ?? null;
        $preferredEnd = $data['preferred_end'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT) || !is_string($title) || !is_string($description)) {

            respond(['error' => 'Invalid meeting information'], 400);

        }

        $title = trim($title);
        $description = trim($description);

        if ($title === '' || strlen($title) > 150) {

            respond(['error' => 'Please enter a valid meeting title'], 400);

        }

        if(!filter_var($duration, FILTER_VALIDATE_INT) || $duration < 15 || $duration > 480 || $duration % 15 !== 0) {

            respond(['error' => 'Duration must be between 15 and 480 minutes in increments of 15'], 400);

        }

        if (!is_string($startDate) || !is_string($endDate)) {

            respond(['error' => 'Invalid meeting dates'], 400);

        }

        $start = DateTimeImmutable::createFromFormat('!Y-m-d', $startDate);
        $end = DateTimeImmutable::createFromFormat('!Y-m-d', $endDate);

        if(!$start || !$end || $start->format('Y-m-d') !== $startDate || $end->format('Y-m-d') !== $endDate || $end < $start) {

            respond(['error' => 'Please enter a valid date range'], 400);

        }

        if ($preferredStart === '') {

            $preferredStart = null;

        }

        if ($preferredEnd === '') {

            $preferredEnd = null;

        }

        if (($preferredStart === null && $preferredEnd !== null) || ($preferredStart !== null && $preferredEnd === null)) {

            respond(['error' => 'Please enter both preferred times or leave both empty'], 400);

        }

        if ($preferredStart !== null && $preferredEnd !== null) {

            if (!is_string($preferredStart) || !is_string($preferredEnd) || !preg_match('/^\d{2}:\d{2}$/', $preferredStart) || !preg_match('/^\d{2}:\d{2}$/', $preferredEnd)) {

                respond(['error' => 'Invalid preferred time format'], 400);

            }

            $startTime = DateTimeImmutable::createFromFormat('!H:i', $preferredStart);
            $endTime = DateTimeImmutable::createFromFormat('!H:i', $preferredEnd);

            if (!$startTime || !$endTime || $startTime->format('H:i') !== $preferredStart || $endTime->format('H:i') !== $preferredEnd) {

                respond(['error' => 'Invalid preferred times'], 400);

            }

            $windowMinutes = ($endTime->getTimestamp() - $startTime->getTimestamp()) / 60;

            if ($windowMinutes < $duration) {

                respond(['error' => 'Preferred hours must fit the meeting duration'], 400);

            }

        }

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event || $event['creator_id'] != $_SESSION['user_id']) {

            respond(['error' => 'Only the organizer can edit this meeting'], 403);

        }

        if($event['status'] !== 'scheduling') {

            respond(['error' => 'Cannot edit a finalized meeting'], 403);

        }

        $pdo = db();
        $pdo->beginTransaction();

        try  {

            $updated = Event::updateDetails($eventId, $_SESSION['user_id'], $title, $description, $duration, $startDate, $endDate, $preferredStart, $preferredEnd);

            if ($updated === 0) {

            $pdo->rollBack();
            respond(['error' => 'Meeting could not be updated'], 400);

            }

            // Remove saved availability that no longer fits the updated dates or preferred hours.
            Availability::removeOutsideRange($eventId, $startDate, $endDate, $preferredStart, $preferredEnd);

            // Record that the organizer updated the meeting.
            EventActivity::record($eventId, $_SESSION['user_id'], 'updated');

            $pdo->commit();

        } catch (Throwable $e) {

            if ($pdo->inTransaction()) {

                $pdo->rollback();

            }

            throw $e;

        }

        respond(['message' => 'Meeting updated successfully']);

    }

    // Retrieve the user's meetings with optional search, filtering, and pagination.
    if ($action === 'getEvents') {

        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        // Read the dashboard's search term, selected filter, page, and current local time.
        $search = $_GET['search'] ?? '';
        $filter = $_GET['filter'] ?? 'all';
        $page = $_GET['page'] ?? 1;
        $now = $_GET['now'] ?? '';

        if (!is_string($search) || strlen($search) > 150) {

            respond(['error' => 'Invalid search'], 400);

        }

        if (!is_string($filter) || !in_array($filter, ['all', 'scheduling', 'upcoming', 'past'], true)) {

            respond(['error' => 'Invalid meeting filter'], 400);

        }

        if (!filter_var($page, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])) {

            respond(['error' => 'Invalid page number'], 400);

        }

        $page = (int) $page;
        $search = trim($search);

        // Validate the browser's local timestamp.
        if (!is_string($now)) {

            respond(['error' => 'Invalid current time'], 400);

        }

        $currentTime = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $now);

        if (!$currentTime || $currentTime->format('Y-m-d H:i:s') !== $now) {

            respond(['error' => 'Invalid current time'], 400);

        }

        // Retrieve meetings using PHP/PostgreSQL filtering and pagination.
        $result = Event::getByUser($_SESSION['user_id'], $search, $filter, $page, 6, $now);

        respond($result);

    }

    // Allow the organizer to delete a meeting and its related participant records.
    if ($action === 'deleteEvent') {

        if ($_SERVER['REQUEST_METHOD'] !== 'DELETE') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        $eventId = $data['id'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT)) {

            respond(['error' => 'Invalid meeting ID'], 400);

        }

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event || (int) $event['creator_id'] !== (int) $_SESSION['user_id']) {

            respond(['error' => 'Meeting not found or access denied'], 404);

        }

        $pdo = db();

        // Delete participant records and the meeting together so changes can be rolled back easily.
        $pdo->beginTransaction();

        try {

            Participant::removeAll($eventId);

            $deleted = Event::delete($eventId, $_SESSION['user_id']);

            if ($deleted === 0) {

                $pdo->rollBack();
                respond(['error' => 'Meeting not found or access denied'], 404);

            }

            $pdo->commit();

        } catch (Throwable $e) {

            $pdo->rollBack();
            throw $e;

        }

        respond(['message' => 'Meeting deleted successfully']);

    }

    // Retrieve a meeting's details only if the user has access to it.
    if ($action === 'getEvent') {

        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $eventId = $_GET['id'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT)) {

            respond(['error' => 'Invalid meeting ID'], 400);

        }

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event) {

            respond(['error' => 'Meeting not found or access denied'], 404);

        }

        respond(['event' => $event]);

    }

    // Join an unfinalized meeting using its invitation code.
    if ($action === 'joinEvent') {

        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        $inviteCode = $data['invite_code'] ?? '';

        if (!is_string($inviteCode)) {

            respond(['error' => 'Invalid invitation code'], 400);

        }

        $inviteCode = strtoupper(trim($inviteCode));

        if (strlen($inviteCode) !== 8 || !ctype_xdigit($inviteCode)) {

            respond(['error' => 'Invalid invitation code'], 400);

        }

        $event = Event::findByInviteCode($inviteCode);

        if (!$event) {

            respond(['error' => 'Meeting not found'], 404);

        }

        if ($event['status'] !== 'scheduling') {

            respond(['error' => 'This meeting is no longer accepting participants'], 400);

        }

        Participant::add($event['id'], $_SESSION['user_id']);

        respond(['message' => 'Joined meeting successfully', 'id' => $event['id']]);

    }

    // Send a meeting invitation email through Mailjet.
    if ($action === 'sendInvitation') {

         if ($_SERVER['REQUEST_METHOD'] !== 'POST') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        $eventId = $data['event_id'] ?? null;
        $email = $data['email'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) || !is_string($email)) {

            respond(['error' => 'Invalid invitation information'], 400);

        }

        $email = trim($email);

        if (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {

            respond(['error' => 'Please enter a valid email address'], 400);

        }

        // Only existing meeting participants can send invitations.
        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event) {

            respond(['error' => 'Meeting not found or access denied'], 404);

        }

        if ($event['status'] !== 'scheduling') {

            respond(['error' => 'This meeting is no longer accepting participants'], 400);

        }

        // Read the Mailjet credentials.
        $apiKey = getenv('MAILJET_API_KEY');
        $secretKey = getenv('MAILJET_SECRET_KEY');

        if (!$apiKey || !$secretKey) {

            respond(['error' => 'Email invitations are not configured. Please copy the invitation link instead'], 503);

        }

        // Limit each logged-in session to five invitation attempts in ten minutes.
        $now = time();
        $recentSends = $_SESSION['invitation_email_times'] ?? [];

        // Remove timestamps older than 10 minutes
        $recentSends = array_values(array_filter($recentSends, function($timestamp) use ($now) {

            return is_int($timestamp) && $timestamp > $now - 600;

        }));

        if (count($recentSends) >= 5) {

            respond(['error' => 'Too many invitation emails. Please try again later.'], 429);

        }

        $recentSends[] = $now;
        $_SESSION['invitation_email_times'] = $recentSends;

        // Use the invitation code saved with the meeting.
        $inviteCode = $event['invite_code'] ?? '';

        if (!is_string($inviteCode) || !preg_match('/^[A-Fa-f0-9]{8}$/', $inviteCode)) {

            respond(['error' => 'Meeting invitation code is unavailable'], 500);

        }

        // Use a known website address
        $host = $_SERVER['HTTP_HOST'] ?? '';

        if ($host === 'meetsync-ytte.onrender.com') {

            $baseUrl = 'https://meetsync-ytte.onrender.com';

        }

        else {

            $baseUrl = 'http://localhost:8080';

        }

        // CHANGE THIS ONLY: $baseUrl = 'https://meetsync-ytte.onrender.com';

        $inviteUrl = $baseUrl . '/event.html?invite=' . rawurlencode($inviteCode);

        $meetingTitle = $event['title'];
        $senderName = $_SESSION['user_name'] ?? 'A MeetSync participant';

        $subject = "You are invited to join a meeting on MeetSync";


        // Create message for email body.
        $message = "Hello!\n\n"
            . $senderName . " has invited you to join a meeting on MeetSync \n\n"
            . "Meeting: " . $meetingTitle . "\n"
            . "Invitation Code: " . $inviteCode . "\n\n"
            . "Join the meeting here:\n"
            . $inviteUrl . "\n\n"
            . "You may need to log in or create an account before joining.\n\n"
            . "Sent using MeetSync.";

        // Creating Mailjet Send API body
        $payload = [
            'Messages' => [
                [
                    'From' => [
                        'Email' => 'meetsync.invites@gmail.com',
                        'Name' => 'MeetSync Invitations'
                    ],
                    'To'=> [
                        [
                            'Email' => $email
                        ]
                    ],
                    'Subject' => $subject,
                    'TextPart' => $message
                ]
            ]
        ];

        $jsonPayload = json_encode($payload);

        if ($jsonPayload === false) {

            respond(['error' => 'Unable to prepare invitation email'], 500);

        }

        // Send the request over HTTPS
        $context = stream_context_create([
            'http' => [

                'method' => 'POST',
                'header' => [

                    'Authorization: Basic ' . base64_encode($apiKey . ':' . $secretKey),
                    'Content-Type: application/json',
                    'Accept: application/json'

                ],

                'content' => $jsonPayload,
                'timeout' => 15,
                'ignore_errors' => true

            ]
        ]);

        $response = @file_get_contents('https://api.mailjet.com/v3.1/send', false, $context);

        $statusCode = 0;

        if (isset($http_response_header[0]) && preg_match('/^HTTP\/\S+\s+(\d{3})/', $http_response_header[0], $matches)) {

            $statusCode = (int) $matches[1];

        }

        $responseData = is_string($response) ? json_decode($response, true) : null;

        if ($statusCode !== 200 || !is_array($responseData) || ($responseData['Messages'][0]['Status'] ?? '') !== 'success') {

            error_log('Mailjet invitation request failed. HTTP status: ' . $statusCode);

            respond(['error' => 'Unable to send invitation email. Please use the invitation link instead.'], 502);

        }

        respond(['message' => 'Invitation email submitted successfully']);

    }

    // Retrieve the participants of a meeting the user can access.
    if ($action === 'getParticipants') {

        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $eventId = $_GET['id'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT)) {

            respond(['error' => 'Invalid meeting ID'], 400);

        }

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event) {

            respond(['error' => 'Meeting not found or access denied'], 404);

        }

        $participants = Participant::getByEvent($eventId);

        respond(['participants' => $participants]);

    }

    // Allow the organizer to change whether a participant is required or optional.
    if ($action === 'updateParticipant') {

        if ($_SERVER['REQUEST_METHOD'] !== 'PUT') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }
        
        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        $eventId = $data['event_id'] ?? null;
        $userId = $data['user_id'] ?? null;
        $isRequired = $data['is_required'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT) || !filter_var($userId, FILTER_VALIDATE_INT) || !is_bool($isRequired)) {

            respond(['error' => 'Invalid participant information'], 400);

        }

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event || $event['creator_id'] != $_SESSION['user_id']) {

            respond(['error' => 'Only the organizer can manage participants'], 403);

        }

        if($event['status'] !== 'scheduling') {

            respond(['error' => 'Cannot change participants after finalization'], 403);

        }

        $updated = Participant::updateRequired($eventId, $userId, $isRequired);

        if ($updated === 0) {

            respond(['error' => 'Participant not found or already has that status'], 404);

        }

        respond(['message' => 'Participant updated successfully']);

    }

    // Allow the organizer to remove a participant, but not themselves.
    if ($action === 'removeParticipant') {

        if ($_SERVER['REQUEST_METHOD'] !== 'DELETE') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }
        
        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        $eventId = $data['event_id'] ?? null;
        $userId = $data['user_id'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT) || !filter_var($userId, FILTER_VALIDATE_INT)) {

            respond(['error' => 'Invalid participant information'], 400);

        }

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event || $event['creator_id'] != $_SESSION['user_id']) {

            respond(['error' => 'Only the organizer can manage participants'], 403);

        }

        if($event['status'] !== 'scheduling') {

            respond(['error' => 'Cannot change participants after finalization'], 403);

        }

        if($userId == $event['creator_id']) {

            respond(['error' => 'The organizer cannot be removed'], 400);

        }

        $removed = Participant::remove($eventId, $userId);

        if ($removed === 0) {

            respond(['error' => 'Participant not found'], 404);

        }

        respond(['message' => 'Participant removed successfully']);

    }

    // Retrieve the saved availability slots for a meeting the user can access.
    if ($action === 'getAvailability') {

        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $eventId = $_GET['id'] ?? null;

        if(!filter_var($eventId, FILTER_VALIDATE_INT)) {

            respond(['error' => 'Invalid meeting ID'], 400);

        }

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event) {

            respond(['error' => 'Meeting not found or access denied'], 404);

        }

        $slots = Availability::getByEvent($eventId);

        respond(['availability' => $slots]);

    }

    // Validate and save a participant's selected availability slots.
    if ($action == 'saveAvailability') {

        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        $eventId = $data['event_id'] ?? null;
        $slots = $data['slots'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT) || !is_array($slots) || !array_is_list($slots) || count($slots) > 10000) {

            respond(['error' => 'Invalid availability information'], 400);

        }

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event) {

            respond(['error' => 'Meeting not found or access denied'], 404);
        
        }

        if ($event['status'] !== 'scheduling') {

            respond(['error' => 'This meeting is no longer accepting availability'], 400);
        
        }

        $startDate = $event['start_date'];
        $endDate = $event['end_date'];

        // Validate each slot's format, date range, preferred hours, and 15-minute interval.
        foreach ($slots as $slot) {

            if (!is_string($slot)) {

                respond(['error' => 'Invalid time slot'], 400);

            }

            $date = DateTime::createFromFormat('!Y-m-d H:i:s', $slot);

            if (!$date || $date->format('Y-m-d H:i:s') !== $slot) {

                respond(['error' => 'Invalid time slot format'], 400);

            }

            if ($event['preferred_start'] !== null && $event['preferred_end'] !== null) {

                $startParts = explode(':', $event['preferred_start']);
                $endParts = explode(':', $event['preferred_end']);

                $preferredStart = (clone $date)->setTime((int)$startParts[0], (int)$startParts[1]);
                $preferredEnd = (clone $date)->setTime((int)$endParts[0], (int)$endParts[1]);

                $slotEnd = (clone $date)->modify('+15 minutes');

                if ($date < $preferredStart || $slotEnd > $preferredEnd) {

                    respond(['error' => 'Availability must be within preferred hours'], 400);

                }

            }

            $slotDate = $date->format('Y-m-d');

            if ($slotDate < $startDate || $slotDate > $endDate) {

                respond(['error' => 'Time slot is outside the meeting range'], 400);
            
            }

            $minutes = (int) $date->format('i');

            if ($minutes % 15 !== 0 || $date->format('s') !== '00') {

                respond(['error' => 'Time slots must be in 15 minute increments'], 400);

            }

        }

        if (count($slots) !== count(array_unique($slots))) {

            respond(['error' => 'Duplicate time slots'], 400);

        }

        // Save availability and its activity record together in one transaction.
        $pdo = db();
        $pdo->beginTransaction();

        try {

            // Checks whether this participant has previously submitted availability.
            $participants = Participant::getByEvent($eventId);

            $alreadySubmitted = false;

            foreach ($participants as $participant) {

                if ((int) $participant['id'] === (int) $_SESSION['user_id']) {

                    $alreadySubmitted = (bool) $participant['availability_submitted'];
                    break;

                }

            }

            // Save availability using the existing transaction.
            Availability::saveForUser($eventId, $_SESSION['user_id'], $slots);

            // Record the correct activity based on previous submission status.
            $activityAction = $alreadySubmitted ? 'availability_updated' : 'availability_submitted';

            EventActivity::record($eventId, $_SESSION['user_id'], $activityAction);

            $pdo->commit();

        } catch (Throwable $e) {

            if ($pdo->inTransaction()) {

                $pdo->rollBack();

            }

            throw $e;

        }

        respond(['message' => 'Availability saved successfully']);

    }

    // Allow the organizer to finalize a meeting time after checking participant availability.
    if ($action == 'confirmTime') {

         if ($_SERVER['REQUEST_METHOD'] !== 'POST') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $data = json_decode(file_get_contents('php://input'), true);

        if (!is_array($data)) {

            respond(['error' => 'Invalid request'], 400);

        }

        $eventId = $data['event_id'] ?? null;
        $confirmedStart = $data['confirmed_start'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT) || !is_string($confirmedStart)) {

                respond(['error' => 'Invalid meeting information'], 400);

        }

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event || $event['creator_id'] != $_SESSION['user_id']) {

            respond(['error' => 'Only the organizer can finalize a meeting'], 403);

        }

        if ($event['status'] !== 'scheduling') {

            respond(['error' => 'This meeting has already been finalized'], 400);

        }

        $start = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $confirmedStart);

        if (!$start || $start->format('Y-m-d H:i:s') !== $confirmedStart) {

            respond(['error' => 'Invalid meeting time'], 400);

        }

        $minutes = (int) $start->format('i');

        if ($minutes % 15 !== 0 || $start->format('s') !== '00') {

            respond(['error' => 'Meeting must start on a 15-minute interval'], 400);

        }

        $date = $start->format('Y-m-d');

        if ($date < $event['start_date'] || $date > $event['end_date']) {

            respond(['error' => 'Meeting time is outside the allowed dates'], 400);

        }

        $end = $start->modify('+' . $event['duration_minutes'] . ' minutes');
        $midnight = $start->setTime(0, 0)->modify('+1 day');

        if ($end > $midnight) {

            respond(['error' => 'Meeting cannot extend past midnight'], 400);

        }

        if ($event['preferred_start'] !== null && $event['preferred_end'] !== null) {

            $startParts = explode(':', $event['preferred_start']);
            $endParts = explode(':', $event['preferred_end']);

            $preferredStart = $start->setTime((int)$startParts[0], (int)$startParts[1]);
            $preferredEnd = $start->setTime((int)$endParts[0], (int)$endParts[1]);

            if ($start < $preferredStart || $end > $preferredEnd) {

                respond(['error' => 'Meeting must be within preferred hours'], 400);

            }

        }

        $participants = Participant::getByEvent($eventId);
        $availability = Availability::getByEvent($eventId);

        // Build a lookup of each participant's saved slots for efficient availability checks.
        $availableSlots = [];

        foreach ($availability as $record) {

            $key = $record['user_id'] . '|' . substr($record['slot_start'], 0, 19);

            $availableSlots[$key] = true;

        }

        $anyoneAvailable = false;

        // Verify that every required participant is available for the entire meeting duration.
        foreach ($participants as $participant) {

            $required = (int) $participant['is_required'] === 1;

            $canAttend = true;

            // Check every 15-minute slot needed to cover the full meeting.
            for ($i = 0; $i < $event['duration_minutes']; $i += 15) {

                $slot = $start->modify('+' . $i . ' minutes')->format('Y-m-d H:i:s');

                $key = $participant['id'] . '|' . $slot;

                if (!isset($availableSlots[$key])) {

                    $canAttend = false;
                    break;

                }

            }

            if ($required && !$canAttend) {

                respond(['error' => 'Not all required participants are available'], 400);

            }

            if ($canAttend) {

                $anyoneAvailable = true;

            }

        }

        if (!$anyoneAvailable) {

            respond(['error' => 'No participants are available at this time'], 400);

        }

        // Finalize the meeting and record the action in one transaction
        $pdo = db();
        $pdo->beginTransaction();

        try {

            $updated = Event::confirmTime($eventId, $_SESSION['user_id'], $confirmedStart);

            if ($updated === 0) {

                $pdo->rollBack();
                respond(['error' => 'Unable to finalize meeting'], 400);

            }

            EventActivity::record($eventId, $_SESSION['user_id'], 'finalized');

            $pdo->commit();

        } catch (Throwable $e) {

            if ($pdo->inTransaction()) {

                $pdo->rollBack();

            }

            throw $e;
 
        }

        respond(['message' => 'Meeting finalized successfully']);

    }

    // Retrieve the activity history for a meeting.
    if ($action === 'getEventActivity') {

        if ($_SERVER['REQUEST_METHOD'] !== 'GET') {

            respond(['error' => 'Method not allowed'], 405);

        }

        if (!isset($_SESSION['user_id'])) {

            respond(['error' => 'You must be logged in'], 401);

        }

        $eventId = $_GET['id'] ?? null;

        if (!filter_var($eventId, FILTER_VALIDATE_INT)) {

            respond(['error' => 'Invalid meeting ID'], 400);

        }

        // Only allow the organizer or meeting participants to view the activity history.

        $event = Event::getById($eventId, $_SESSION['user_id']);

        if (!$event) {

            respond(['error' => 'Meeting not found or access denied'], 404);

        }

        $activity = EventActivity::getByEvent($eventId);

        respond(['activity' => $activity]);

    }

    respond(['error' => 'Unknown action'], 404);

// Logs database errors without exposing internal details.
} catch (PDOException $e) { 

    error_log($e->getMessage());
    respond(['error' => 'Database error'], 500);

// Handles any other unexpected server errors with JSON response.
} catch (Throwable $e) { 

    error_log($e->getMessage());
    respond(['error' => 'Server error'], 500);

}