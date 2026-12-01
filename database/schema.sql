-- Store registered user accounts.
CREATE TABLE IF NOT EXISTS users (

    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL

);

-- Store meeting details and scheduling restrictions.
CREATE TABLE IF NOT EXISTS events (

    id SERIAL PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    description TEXT,

    -- Prevent deleting a user while they are still the organizer of a meeting.
    creator_id INTEGER NOT NULL REFERENCES users(id),
    invite_code VARCHAR(12) UNIQUE NOT NULL,
    duration_minutes INTEGER NOT NULL
        CHECK (duration_minutes BETWEEN 15 AND 480
            AND duration_minutes % 15 = 0),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    preferred_start TIME,
    preferred_end TIME,

    -- Only allow meetings to be scheduling or scheduled.
    status VARCHAR(20) NOT NULL DEFAULT 'scheduling' 
        CHECK (status IN ('scheduling', 'scheduled')),
    confirmed_start TIMESTAMP,
    CHECK (end_date >= start_date)
    

);

-- Connect users to meetings and track participant roles.
CREATE TABLE IF NOT EXISTS participants (

    id SERIAL PRIMARY KEY,

    -- Prevent deleting meetings or users while participant records still reference them.
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE NO ACTION,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE NO ACTION,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    availability_submitted BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (event_id, user_id)

);

-- Store the availability time slots selected by each participant.
CREATE TABLE IF NOT EXISTS availability (

    id SERIAL PRIMARY KEY,

    -- Automatically remove availability when its meeting or user is deleted.
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    slot_start TIMESTAMP NOT NULL,
    UNIQUE (event_id, user_id, slot_start)

);

-- Record important actions performed on meetings.
CREATE TABLE IF NOT EXISTS event_activity (

    id SERIAL PRIMARY KEY,

    -- Automatically remove activity records when their meeting is deleted.
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,

    -- Prevent deleting users while their activity records still reference them.
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE NO ACTION,
    action VARCHAR(30) NOT NULL
        CHECK (action IN ('created', 'updated', 'finalized', 'availability_submitted', 'availability_updated')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP

);

-- Indexes to improve database queries and filtering.
CREATE INDEX IF NOT EXISTS idx_events_creator ON events(creator_id);

CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);

CREATE INDEX IF NOT EXISTS idx_participants_user ON participants(user_id);

CREATE INDEX IF NOT EXISTS idx_availability_event ON availability(event_id);

CREATE INDEX IF NOT EXISTS idx_event_activity_event ON event_activity(event_id);