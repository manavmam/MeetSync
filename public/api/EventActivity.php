<?php

require_once __DIR__ . '/db.php';

// Handle database operations for meeting activity history.
class EventActivity {

    // Record an important action performed on a meeting.
    public static function record($eventId, $userId, $action) {

        $pdo = db();

        $sql = "INSERT INTO event_activity (event_id, user_id, action) VALUES (?, ?, ?)";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$eventId, $userId, $action]);

    }

    // Retrieve a meeting's activity history, newest first.
    public static function getByEvent($eventId) {

        $pdo = db();

        $sql = "SELECT a.id, a.action, a.created_at, u.name AS user_name
                FROM event_activity a
                JOIN users u ON a.user_id = u.id
                WHERE a.event_id = ?
                ORDER BY a.created_at DESC, a.id DESC";
        
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$eventId]);

        return $stmt->fetchAll();

    }
 
}