# MeetSync

**Developer:** Manav Mam  
**Course:** SWE 432 
**Semester:** Fall 2026  
**Project:** Full-Stack Web Application

MeetSync is a full-stack group scheduling web application that helps users find meeting times that work for everyone. Users can create meetings, invite participants using unique invitation codes, submit their availability, and receive suggested meeting times based on the group's availability.

Meeting organizers can manage participants, edit meeting details, and finalize meeting times.

## Features

- **User Authentication:** Users can register, log in, and log out using PHP sessions.
- **Meeting Management:** Create, edit, and delete meetings with a title, description, date range, duration, and optional preferred hours.
- **Invitation Codes:** Users can join existing meetings using unique invitation codes.
- **Personal Availability:** Select available times in 15-minute intervals using an interactive weekly calendar.
- **Group Availability:** View a color-coded calendar showing how many participants are available during each time slot.
- **Participant Management:** Organizers can mark participants as required or optional and remove participants from meetings.
- **Availability Progress:** Track how many participants have submitted their availability.
- **Meeting Suggestions:** Automatically generate up to five non-overlapping meeting suggestions based on participant availability.
- **Meeting Finalization:** Organizers can select and finalize a suggested meeting time.
- **Dashboard:** Search, filter, and navigate through scheduling, upcoming, and past meetings.
- **Activity History:** View meeting creation, updates, availability submissions, and finalization history.
- **Automatic Refresh:** Meeting information, participant status, and group availability refresh periodically.


## How to Use MeetSync

### 1. Create an Account or Log In

- Open MeetSync and click **Sign Up** to create an account.
- If you already have an account, click **Log In**.
- After logging in, you will be taken to your dashboard.

### 2. Create a Meeting

- From the dashboard, click **Create Event**.
- Enter a meeting title, description (optional), duration, date range, and preferred meeting hours (optional).
- Click **Create Meeting** to create the meeting.

### 3. Invite Participants

- Open the meeting details page.
- Copy the meeting's invitation code using **Copy Code**.
- Share the code with other users.
- Participants can enter the code in the **Join a Meeting** section of their dashboard and click **Join Meeting**.

### 4. Submit Availability

- Open a meeting and find the **My Availability** calendar.
- Select available 15-minute time slots.
- Use the **Previous** and **Next** buttons to navigate between weeks.
- Click **Save Availability** to submit your selections.

### 5. View Group Availability

- The **Group Availability** calendar shows how many participants are available during each time slot.
- Different colors indicate whether nobody, some participants, or everyone is available.

### 6. Find and Finalize a Meeting Time

- Review the suggested times under **Suggested Meeting Times**.
- MeetSync prioritizes times when all required participants are available.
- The organizer can click **Select This Time** to finalize a meeting.

### 7. Manage Meetings

- Organizers can click **Edit Meeting** to update meeting details.
- Click **⚙ Manage** to change participant roles or remove participants.
- Use the dashboard to search and filter meetings.
- Organizers can delete meetings using **Delete Meeting**.

## Technologies Used

- **HTML5:** Semantic structure and forms
- **CSS:** Responsive layouts using Flexbox and Grid
- **JavaScript:** ES modules, DOM manipulation, Fetch API, and async/await
- **PHP 8.3:** Server-side JSON API, validation, and application logic
- **PostgreSQL:** Relational database
- **PDO:** Prepared SQL statements and database access
- **Docker:** Containerization and local development
- **Render:** Application deployment platform

## Project Structure

```text
MeetSync/
├── public/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── dashboard.html
│   ├── create-event.html
│   ├── event.html
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── api.js
│   │   ├── auth.js
│   │   ├── create-event.js
│   │   ├── dashboard.js
│   │   ├── event.js
│   │   └── navbar.js
│   └── api/
│       ├── api.php
│       ├── db.php
│       ├── User.php
│       ├── Event.php
│       ├── Participant.php
│       ├── Availability.php
│       └── EventActivity.php
├── database/
│   ├── schema.sql
│   └── seed.sql
├── Dockerfile
├── docker-compose.yml
├── docker-entrypoint.sh
└── README.md
```

## Running the Application Locally

### Requirements

- Docker Desktop

### Instructions

1. Open a terminal in the MeetSync project directory.

2. Build and start the application:

   ```bash
   docker compose up --build
   ```

3. Open the application in a browser:

   http://localhost:8080

4. Register a new account or log in using one of the demo accounts.

5. To stop the application, press `Ctrl+C` or run:

   ```bash
   docker compose down
   ```

The database tables and demo data are automatically initialized when the application starts.

PostgreSQL data is stored in a persistent Docker volume.

## Demo Accounts

The application includes two demo accounts for testing and demonstrating its functionality.

**Demo Organizer**

- Email: `demo.organizer@example.com`
- Password: `MeetSyncDemo2026!`

**Demo Participant**

- Email: `demo.participant@example.com`
- Password: `MeetSyncDemo2026!`

### Demo Meetings

The seed data creates three example meetings:

| Meeting | Invitation Code | Description |
|---|---|---|
| Demo Project Planning | DE000001 | Meeting currently being scheduled |
| Demo Team Check-in | DE000002 | Finalized upcoming meeting |
| Demo Completed Review | DE000003 | Finalized past meeting |

Demo meeting dates are generated relative to the initial database setup date.

The scheduling meeting includes overlapping availability for both demo users.

## Scheduling Algorithms

MeetSync includes nontrivial scheduling computations implemented in JavaScript and PHP.

### JavaScript Meeting Suggestions

The JavaScript scheduling algorithm evaluates possible meeting times based on participant availability.

The algorithm:

1. Generates potential meeting start times in 15-minute intervals.
2. Checks that each participant is available for the entire meeting duration.
3. Rejects times when any required participant is unavailable.
4. Ranks valid times according to the number of available optional participants.
5. Prioritizes earlier meeting times when attendance is tied.
6. Selects up to five non-overlapping meeting suggestions.

The suggested meeting times are displayed to users, and organizers can choose one to finalize.

### PHP Meeting Finalization

The PHP backend performs additional validation before confirming a meeting time.

It checks the proposed meeting time against the meeting's scheduling restrictions and participant availability requirements.

This ensures that meeting finalization is validated on the server rather than relying entirely on JavaScript.

## Database Design

MeetSync uses PostgreSQL with five database tables.

| Table | Purpose |
|---|---|
| `users` | Stores user accounts and hashed passwords |
| `events` | Stores meeting information and scheduling restrictions |
| `participants` | Connects users to meetings and tracks their roles |
| `availability` | Stores selected 15-minute availability slots |
| `event_activity` | Records meeting-related activity |

The `participants` table implements a many-to-many relationship between users and meetings.

The database includes primary keys, foreign keys, unique constraints, check constraints, and indexes.

Database operations use PDO prepared statements.

## API and Security

The application uses a PHP JSON API to communicate between the frontend and backend.

JavaScript requests are handled through a centralized API client using `fetch` and `async/await`.

The API supports:

- User registration, login, and logout
- Meeting creation, retrieval, editing, and deletion
- Meeting search, filtering, and pagination
- Joining meetings using invitation codes
- Participant management
- Availability submission and retrieval
- Meeting time finalization
- Meeting activity history

Security measures include:

- Password hashing using PHP
- Session-based authentication
- Server-side input validation
- PDO prepared statements to help prevent SQL injection
- Authorization checks for meeting operations
- Safe DOM updates using `textContent`
- Database connection information provided through environment variables

