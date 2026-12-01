<?php

// Create and reuse a PostgreSQL database connection using DATABASE_URL.
function db(): PDO {
    
    // Reuse the same database connection instead of creating a new one each time.
    static $pdo = null;

    if ($pdo) return $pdo;

    $url = getenv('DATABASE_URL');

    if (!$url) {

        throw new Exception('DATABASE_URL is not set.');

    }

    // Extract the database connection details from the environment URL.
    $u = parse_url($url);

    $dsn = sprintf( 'pgsql:host=%s;port=%d;dbname=%s', $u['host'], $u['port'] ?? 5432, ltrim($u['path'], '/'));

    // Connect using PDO, throw exceptions for errors, and return query results as associative arrays.
    return $pdo = new PDO($dsn, urldecode($u['user']), urldecode($u['pass'] ?? ''), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,]);
}
