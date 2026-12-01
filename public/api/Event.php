<?php

require_once __DIR__ . '/db.php';

class Event {

    // Create a new meeting with a randomly generated invitation code and return its ID.
    public static function create($title, $description, $creatorId, $duration, $startDate, $endDate, $preferredStart = null, $preferredEnd = null) {

        $pdo = db();

        $inviteCode = self::generateInviteCode();

        $sql = "INSERT INTO events (title, description, creator_id, invite_code, duration_minutes, start_date, end_date, preferred_start, preferred_end) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$title, $description, $creatorId, $inviteCode, $duration, $startDate, $endDate, $preferredStart, $preferredEnd]);

        return $stmt->fetchColumn();

    }

    // Update a meeting's details only if the user is its organizer and it is still being scheduled.
    public static function updateDetails($eventId, $userId, $title, $description, $duration, $startDate, $endDate, $preferredStart, $preferredEnd) {

        $pdo = db();

        $sql = "UPDATE events SET title = ?, description = ?, duration_minutes = ?, start_date = ?, end_date = ?, preferred_start = ?, preferred_end = ? WHERE id = ? AND creator_id = ? AND status = 'scheduling'";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$title, $description, $duration, $startDate, $endDate, $preferredStart, $preferredEnd, $eventId, $userId]);

        return $stmt->rowCount();

    }

    // Retrieve a user's meetings with optional title searching, status filtering, and pagination.
    public static function getByUser($userId, $search = '', $filter = 'all', $page = 1, $pageSize = 6, $now = null) {

        $pdo = db();

        // Only include meetings the user organized or joined as a participant.
        $where = "WHERE (e.creator_id = ? OR EXISTS ( SELECT 1 FROM participants p WHERE p.event_id = e.id AND p.user_id = ?))";

        $params = [$userId, $userId];

        // Search for meeting titles containing the entered text.
        if ($search !== '') {

            $where .= " AND e.title ILIKE ?";
            $params[] = '%' . $search . '%';

        }

        // Filter meetings based on their scheduling status or whether their confirmed time has passed.
        if ($filter === 'scheduling') {

            $where .= " AND e.status = 'scheduling'";

        }

        // Upcoming meetings are finalized meetings that have not finished yet.
        else if ($filter === 'upcoming') {

            $where .= " AND e.status = 'scheduled' AND e.confirmed_start IS NOT NULL AND (e.confirmed_start + e.duration_minutes * INTERVAL '1 minute') > ?::timestamp";

            $params[] = $now;

        }

        // Past meetings are finalized meetings whose end time has passed.
        else if ($filter === 'past') {

            $where .= " AND e.status = 'scheduled' AND e.confirmed_start IS NOT NULL AND (e.confirmed_start + e.duration_minutes * INTERVAL '1 minute') <= ?::timestamp";

            $params[] = $now;

        }
        
        // Count all matching meetings before applying pagination.
        $countSql = "SELECT COUNT(*) FROM events e " . $where;

        $countStmt = $pdo->prepare($countSql);
        $countStmt->execute($params);

        $total = (int) $countStmt->fetchColumn();

        // Calculate the total pages and avoid requesting pages that don't exist
        $totalPages = max(1, (int) ceil($total / $pageSize));
        $page = min($page, $totalPages);

        $offset = ($page - 1) * $pageSize;

        // Retrieve only the meetings needed for the current page.
        $sql = "SELECT e.id, e.title, e.description, e.duration_minutes, e.start_date, e.end_date, e.preferred_start, e.preferred_end, e.status, e.confirmed_start, e.creator_id
                FROM events e " . $where . " ORDER BY e.start_date ASC, e.id ASC LIMIT ? OFFSET ?";

        $stmt = $pdo->prepare($sql);

        // Bind all the search and filter parameters.
        foreach ($params as $index => $value) {

            $stmt->bindValue($index + 1, $value);

        }

        // Bind pagination values as integers.
        $stmt->bindValue(count($params) + 1, $pageSize, PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);

        $stmt->execute();

        return ['events' => $stmt->fetchAll(), 'total' => $total, 'page' => $page, 'total_pages' => $totalPages];

    }
    
    // Delete a meeting only if the user is its organizer.
    public static function delete($eventId, $userId) {

        $pdo = db();

        $sql = "DELETE FROM events where id = ? AND creator_id = ?";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$eventId, $userId]);

        return $stmt->rowCount();

    }

    // Retrieve a meeting only if the user is its organizer or a participant.
    public static function getById($eventId, $userId) {

        $pdo = db();

        $sql = "SELECT e.id, e.title, e.description, e.invite_code, e.duration_minutes,
                       e.start_date, e.end_date, e.preferred_start, e.preferred_end, e.status, e.confirmed_start, e.creator_id
                FROM events e WHERE e.id = ? AND (e.creator_id = ? OR EXISTS ( SELECT 1 FROM participants p
                WHERE p.event_id = e.id AND p.user_id = ?))";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$eventId, $userId, $userId]);

        return $stmt->fetch();

    }

    // Create a random eight character hexadecimal invitation code.
    private static function generateInviteCode() {

        return strtoupper(bin2hex(random_bytes(4)));

    }

    // Find a meeting using its invitation code.
    public static function findByInviteCode($inviteCode) {

        $pdo = db();

        $sql = "SELECT id, title, status FROM events WHERE invite_code = ?";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$inviteCode]);

        return $stmt->fetch();
        
    }
    
    // Finalize a meeting only if the organizer selects a time within the allowed date range.
    public static function confirmTime($eventId, $userId, $confirmedStart) {

        $pdo = db();

        // Save the confirmed start time and change the meeting status to scheduled.
        $sql = "UPDATE events SET confirmed_start = ?, status = 'scheduled' WHERE id = ? AND creator_id = ? AND status = 'scheduling' AND ?::timestamp >= start_date AND (?::timestamp + duration_minutes * INTERVAL '1 minute') <= (end_date + INTERVAL '1 day')";

        $stmt = $pdo->prepare($sql);

        $stmt->execute([$confirmedStart, $eventId, $userId, $confirmedStart, $confirmedStart]);

        return $stmt->rowCount();

    }
 
}