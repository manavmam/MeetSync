-- Sample data for demonstrating MeetSync.

-- Both demo accounts use the password: MeetSyncDemo2026!

-- Create the demo organizer and participant accounts.
INSERT INTO users (name, email, password_hash)
VALUES
    ('Demo Organizer', 'demo.organizer@example.com', '$2y$10$BU50qcVQot6Wzq1awckdBeCNaV/dhsm35zMMGPwtsWnCbbQN1TmfO'), 
    ('Demo Participant', 'demo.participant@example.com','$2y$10$fIzxDXOeAPYdqifbq4QMVeras8GyigITfNQywSNDXrV.OpRgxeE.a') 
ON CONFLICT (email) DO NOTHING;

-- Create a meeting that is still being scheduled.
INSERT INTO events (title, description, creator_id, invite_code, duration_minutes, start_date, end_date, preferred_start, preferred_end, status, confirmed_start)
SELECT 'Demo Project Planning', 'Choose a time for the project team to meet.', u.id, 'DE000001', 60, CURRENT_DATE + 2, CURRENT_DATE + 4, TIME '09:00', TIME '12:00', 'scheduling', NULL
FROM users u
WHERE u.email = 'demo.organizer@example.com'
ON CONFLICT (invite_code) DO NOTHING;

-- Create an upcoming finalized meeting.
INSERT INTO events (title, description, creator_id, invite_code, duration_minutes, start_date, end_date, preferred_start, preferred_end, status, confirmed_start)
SELECT 'Demo Team Check-in', 'A finalized meeting taking place soon.', u.id, 'DE000002', 60, CURRENT_DATE + 3, CURRENT_DATE + 3, TIME '10:00', TIME '12:00', 'scheduled', (CURRENT_DATE + 3) + TIME '10:00'
FROM users u
WHERE u.email = 'demo.organizer@example.com'
ON CONFLICT (invite_code) DO NOTHING;

-- Create a meeting that has already finished.
INSERT INTO events ( title, description, creator_id, invite_code, duration_minutes, start_date, end_date, preferred_start, preferred_end, status, confirmed_start)
SELECT 'Demo Completed Review', 'A meeting that has already finished.', u.id, 'DE000003', 60, CURRENT_DATE - 3, CURRENT_DATE - 3, TIME '14:00', TIME '16:00', 'scheduled', (CURRENT_DATE - 3) + TIME '14:00'
FROM users u
WHERE u.email = 'demo.organizer@example.com'
ON CONFLICT (invite_code) DO NOTHING;

-- Add both demo users to all three meetings.
-- The organizer is required and the other participant is optional.
INSERT INTO participants (event_id, user_id, is_required, availability_submitted)
SELECT e.id, u.id, (u.email = 'demo.organizer@example.com'), (e.invite_code = 'DE000001')
FROM events e
CROSS JOIN users u
WHERE e.invite_code IN ('DE000001', 'DE000002', 'DE000003') AND u.email IN ('demo.organizer@example.com', 'demo.participant@example.com')
ON CONFLICT (event_id, user_id) DO NOTHING;

-- Give both users overlapping availability for the scheduling meeting.
-- Each user is available from 9:00 AM to 11:00 AM on the first date.
INSERT INTO availability (event_id, user_id, slot_start)
SELECT e.id, u.id, e.start_date + TIME '09:00' + (n * INTERVAL '15 minutes')
FROM events e
CROSS JOIN users u
CROSS JOIN generate_series(0, 7) AS n
WHERE e.invite_code = 'DE000001' AND u.email IN ('demo.organizer@example.com', 'demo.participant@example.com')
ON CONFLICT (event_id, user_id, slot_start) DO NOTHING;

-- Record the creation of each demo meeting.
INSERT INTO event_activity (event_id, user_id, action)
SELECT e.id, u.id, 'created'
FROM events e
JOIN users u ON u.id = e.creator_id
WHERE e.invite_code IN ('DE000001', 'DE000002', 'DE000003') AND NOT EXISTS (SELECT 1 FROM event_activity a WHERE a.event_id = e.id AND a.user_id = u.id AND a.action = 'created');

-- Record both users submitting their availability.
INSERT INTO event_activity (event_id, user_id, action)
SELECT e.id, u.id, 'availability_submitted'
FROM events e
JOIN participants p ON p.event_id = e.id
JOIN users u ON u.id = p.user_id
WHERE e.invite_code = 'DE000001' AND NOT EXISTS (SELECT 1 FROM event_activity a WHERE a.event_id = e.id AND a.user_id = u.id AND a.action = 'availability_submitted');

-- Record the two already-finalized meetings.
INSERT INTO event_activity (event_id, user_id, action)
SELECT e.id, u.id, 'finalized'
FROM events e
JOIN users u ON u.id = e.creator_id
WHERE e.invite_code IN ('DE000002', 'DE000003') AND NOT EXISTS (SELECT 1 FROM event_activity a WHERE a.event_id = e.id AND a.user_id = u.id AND a.action = 'finalized');
