<?php 

require_once __DIR__ . "/db.php";

class Availability {

    // Retrieve all saved availability slots for a meeting, ordered by time.
    public static function getByEvent($eventId) {

        $pdo = db();

        $sql = "SELECT user_id, slot_start FROM availability WHERE event_id = ? ORDER BY slot_start";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$eventId]);

        return $stmt->fetchAll(PDO::FETCH_ASSOC);

    }

    // Replace a participant's saved availability with their newly selected time slots.
    public static function saveForUser($eventId, $userId, $slots) {
        
        $pdo = db();

        // Starts a transaction only if another part of the application hasn't started one.
        $ownsTransaction = !$pdo->inTransaction();

        if ($ownsTransaction) {

            $pdo->beginTransaction();

        }

        try {

            // Remove the participant's previous slots before saving their updated selection.
            $deleteSql = "DELETE FROM availability WHERE event_id = ? AND user_id = ?";

            $deleteStmt = $pdo->prepare($deleteSql);
            $deleteStmt->execute([$eventId, $userId]);

            $insertSql = "INSERT INTO availability (event_id, user_id, slot_start) VALUES (?, ?, ?)";

            $insertStmt = $pdo->prepare($insertSql);

            // Insert each newly selected 15-minute availability slot.
            foreach ($slots as $slot) {

                $insertStmt->execute([$eventId, $userId, $slot]);

            }

            // Mark the participant as having submitted availability, even if they selected no slots.
            $updateSql = "UPDATE participants SET availability_submitted = TRUE WHERE event_id = ? AND user_id = ?";

            $updateStmt = $pdo->prepare($updateSql);
            $updateStmt->execute([$eventId, $userId]);

            if ($ownsTransaction) {
                
                $pdo->commit();

            }

        } catch (Throwable $e) {

            if ($ownsTransaction && $pdo->inTransaction()) {
               
                $pdo->rollBack();

            }

            throw $e;

        }

    }

    // Remove availability slots that fall outside the meeting's updated dates or preferred hours.
    public static function removeOutsideRange($eventId, $startDate, $endDate, $preferredStart, $preferredEnd) {

        $pdo = db();

        $sql = "DELETE FROM availability WHERE event_id = ? AND (slot_start::date < ?::date OR slot_start::date > ?::date";

        $params = [$eventId, $startDate, $endDate];

        // Also remove slots outside preferred hours when a time window is specified.
        if ($preferredStart !== null && $preferredEnd !== null) {

            $sql .= " OR slot_start::time < ?::time OR slot_start::time + INTERVAL '15 minutes' > ?::time";

            $params[] = $preferredStart;
            $params[] = $preferredEnd;

        }

        $sql .= ")";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        return $stmt->rowCount();

    }

}