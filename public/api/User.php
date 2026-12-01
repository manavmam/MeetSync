<?php 

require_once __DIR__ . '/db.php';

class User {

    // Create a new user account and securely hash their password before storing it.
    public static function create($name, $email, $password) {

        // Hash the password so the original password is never stored in the database.
        $hash = password_hash($password, PASSWORD_DEFAULT);

        $pdo = db();

        $sql = "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)";

        $stmt = $pdo->prepare($sql);

        $stmt->execute([$name, $email, $hash]);

    }

    // Find a user by their email address for registration and login checks.
    public static function findByEmail($email) {

        $pdo = db();

        $sql = "SELECT * FROM users WHERE email = ?";

        $stmt = $pdo->prepare($sql);

        $stmt->execute([$email]);

        return $stmt->fetch();

    }

}