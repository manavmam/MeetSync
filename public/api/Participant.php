<?php

require_once __DIR__ . '/db.php';

class Participant {

    // Add a participant to a meeting and specify whether their attendance is required.
    public static function add($eventId, $userId, $isRequired = false) {

        $pdo = db();

        // Ignore duplicate entries if the user is already participating in the meeting.
        $sql = "INSERT INTO participants (event_id, user_id, is_required) VALUES (?, ?, ?) ON CONFLICT (event_id, user_id) DO NOTHING";
            
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$eventId, $userId, $isRequired ? 'true' : 'false']);

    }

    // Remove all participants associated with a meeting.
    public static function removeAll($eventId) {

        $pdo = db();

        $sql = "DELETE FROM participants WHERE event_id = ?";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$eventId]);

    }

    // Retrieve all participants for a meeting and show required participants first.
    public static function getByEvent($eventId) {

        $pdo = db();

        // Include each participant's name, required status, submission status, and meeting organizer.
        $sql = "SELECT u.id, u.name, p.is_required::integer AS is_required, p.availability_submitted::integer AS availability_submitted, e.creator_id
                FROM participants p JOIN users u ON p.user_id = u.id JOIN events e ON p.event_id = e.id WHERE p.event_id = ? ORDER BY p.is_required DESC, u.name ASC";
        
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$eventId]);

        return $stmt->fetchAll();

    }

    // Update whether a participant is required or optional for a meeting.
    public static function updateRequired($eventId, $userId, $isRequired) {

        $pdo = db();

        $sql = "UPDATE participants SET is_required = ? WHERE event_id = ? AND user_id = ?";

        $stmt = $pdo->prepare($sql);

        $stmt->execute([$isRequired ? 'true' : 'false', $eventId, $userId]);

        return $stmt->rowCount();

    }

    // Remove a specified participant from a meeting.
    public static function remove($eventId, $userId) {

        $pdo = db();

        // Remove both records together so the database stays consistent.
        $pdo->beginTransaction();

        try {

            // Delete the participant's saved availability.
            $availabilitySql = "DELETE FROM availability WHERE event_id = ? AND user_id = ?";

            $availabilityStmt = $pdo->prepare($availabilitySql);
            $availabilityStmt->execute([$eventId, $userId]);

            // Remove the participant from the meeting
            $sql = "DELETE FROM participants WHERE event_id = ? AND user_id = ?";

            $stmt = $pdo->prepare($sql);
            $stmt->execute([$eventId, $userId]);

            $removed = $stmt->rowCount();

            $pdo->commit();

            return $removed;

        } catch (Throwable $e) {

            if ($pdo->inTransaction()) {

                $pdo->rollBack();

            }

            throw $e;

        }

    }

}