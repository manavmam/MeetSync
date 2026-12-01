import { apiRequest } from "./api.js";

// Dashboard elements for displaying meetings.
const welcome = document.getElementById("welcome");
const schedulingMeetingList = document.getElementById("scheduling-meeting-list");
const upcomingMeetingList = document.getElementById("upcoming-meeting-list");
const pastMeetingList = document.getElementById("past-meeting-list");

// Search, filtering, and pagination controls.
const meetingSearch = document.getElementById("meeting-search");
const meetingFilter = document.getElementById("meeting-filter");
const previousPage = document.getElementById("previous-page");
const nextPage = document.getElementById("next-page");
const pageInfo = document.getElementById("page-info");

const schedulingSection = document.getElementById("scheduling-section");
const upcomingSection = document.getElementById("upcoming-section");
const pastSection = document.getElementById("past-section");

// Join meeting form elements.
const joinForm = document.getElementById("join-event-form");
const joinMessage = document.getElementById("join-message");

// Track pagination, the logged in user, and dashboard request timing
let currentPage = 1;
let totalPages = 1;
let currentUser = null;
let requestVersion = 0;
let searchTimeout = null;
const PAGE_SIZE = 6;

// Format a date to a readable form like Dec 3, 2026.
function formatDate(dateString) {

    const date = new Date(dateString + "T00:00:00");

    return date.toLocaleDateString("en-US", {

        month: "short",
        day: "numeric",
        year: "numeric"

    });

}

// Convert 24-hour time into a readable 12-hour format.
function formatSlotTime(hour, minute) {

    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;

    return displayHour + ":" + String(minute).padStart(2, "0") + " " + period;

}

// Format the browser's local time for PHP/PostgreSQL comparisons.
function getLocalTimestamp() {

    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hour = String(now.getHours()).padStart(2, "0");
    const minute = String(now.getMinutes()).padStart(2, "0");
    const second = String(now.getSeconds()).padStart(2, "0");

    return year + "-" + month + "-" + day + " " +
           hour + ":" + minute + ":" + second;

}

// Determine whether a finalized meeting has already ended.
function isPastMeeting(event) {

    if (event.status !== "scheduled" || !event.confirmed_start) {

        return false;

    }

    const start = new Date(event.confirmed_start.slice(0, 19).replace(" ", "T"));

    const end = new Date(start);
    end.setMinutes(end.getMinutes() + Number(event.duration_minutes));

    return end <= new Date();

}

// Show only the sections relevant to the selected filter.
function updateVisibleSections() {

    const filter = meetingFilter.value;

    schedulingSection.hidden = filter !== "all" && filter !== "scheduling";
    upcomingSection.hidden = filter !== "all" && filter !== "upcoming";
    pastSection.hidden = filter !== "all" && filter !== "past";

}

// Create a meeting card using the existing dashboard design.
function createMeetingCard(event) {

    const card = document.createElement("div");
    card.className = "meeting-card";

    const title = document.createElement("h3");
    title.textContent = event.title;

    const dates = document.createElement("p");

    if (event.status === "scheduled" && event.confirmed_start) {

        const start = new Date(event.confirmed_start.slice(0, 19).replace(" ", "T"));

        const end = new Date(start);
        end.setMinutes(end.getMinutes() + Number(event.duration_minutes));

        const dateText = start.toLocaleDateString("en-US", {

            month: "short",
            day: "numeric",
            year: "numeric"

        });

        const timeOptions = {

            hour: "numeric",
            minute: "2-digit",
            hour12: true

        };

        dates.textContent = "Scheduled for: " + dateText + ", " + start.toLocaleTimeString("en-US", timeOptions) + " - " + end.toLocaleTimeString("en-US", timeOptions);

    }

    else {

        dates.textContent = "Possible dates: " + formatDate(event.start_date) + " to " + formatDate(event.end_date);

    }

    const duration = document.createElement("p");
    duration.textContent = "Duration: " + event.duration_minutes + " minutes";

    const preferredHours = document.createElement("p");

    if (event.preferred_start && event.preferred_end) {

        const startParts = event.preferred_start.split(":");
        const endParts = event.preferred_end.split(":");

        preferredHours.textContent = "Preferred Hours: " + formatSlotTime(Number(startParts[0]), Number(startParts[1])) + " - " + formatSlotTime(Number(endParts[0]), Number(endParts[1]));

    }

    else {

        preferredHours.textContent = "Preferred Hours: Anytime";

    }

    card.appendChild(title);
    card.appendChild(dates);
    card.appendChild(duration);
    card.appendChild(preferredHours);

    // Open the selected meeting.
    const viewButton = document.createElement("button");
    viewButton.textContent = "View Meeting";
    viewButton.className = "button";

    viewButton.addEventListener("click", function() {

        window.location.href = "event.html?id=" + event.id;

    });

    card.appendChild(viewButton);

    // Only the organizer can delete their meeting.
    if (Number(event.creator_id) === Number(currentUser.id)) {

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete Meeting";
        deleteButton.className = "button delete-button";

        deleteButton.addEventListener("click", async function() {

            const confirmed = confirm("Are you sure you want to delete this meeting?");

            if (!confirmed) {

                return;

            }

            deleteButton.disabled = true;

            try {

                await apiRequest("deleteEvent", "DELETE", {

                    id: event.id

                });

                // Reload the current search/filter/page after deleting.
                await loadDashboard();

            } catch (error) {

                alert(error.message);
                deleteButton.disabled = false;

            }

        });

        card.appendChild(deleteButton);

    }

    return card;

}

// Load meetings using server-side search, filtering, and pagination.
async function loadDashboard() {
    
    // Give each request a version so older responses cannot overwrite newer results.
    const thisRequest = ++requestVersion;

    // Show the correct meetign section for the selected filter.
    updateVisibleSections();

    // Display loading feedback in the currently selected meeting section
    schedulingMeetingList.textContent = "";
    upcomingMeetingList.textContent = "";
    pastMeetingList.textContent = "";

    if (meetingFilter.value === "upcoming") {

        upcomingMeetingList.textContent = "Loading meetings...";

    }

    else if (meetingFilter.value === "past") {

        pastMeetingList.textContent = "Loading meetings...";

    }
    
    else {

        schedulingMeetingList.textContent = "Loading meetings...";

    }

    try {

        // Only fetch the logged in user's details when needed.
        if (!currentUser) {

            currentUser = await apiRequest("me");

        }

        if (thisRequest !== requestVersion) {

            return;

        }

        welcome.textContent = "Welcome, " + currentUser.name + "!";

        const search = meetingSearch.value.trim();
        const filter = meetingFilter.value;
        const now = getLocalTimestamp();

        // Send the current search, filter, page, and local time to the PHP API.
        const query = "getEvents" + "&search=" + encodeURIComponent(search) + "&filter=" + encodeURIComponent(filter) + "&page=" + encodeURIComponent(currentPage) + "&now=" + encodeURIComponent(now);

        const result = await apiRequest(query);

        // Ignore an older response if another request was started.
        if (thisRequest !== requestVersion) {

            return;

        }

        currentPage = Number(result.page);
        totalPages = Number(result.total_pages);

        // Clear all three existing meeting sections.
        schedulingMeetingList.textContent = "";
        upcomingMeetingList.textContent = "";
        pastMeetingList.textContent = "";

        updateVisibleSections();

        // Place each returned meeting into its corresponding dashboard section.
        for (const event of result.events) {

            const card = createMeetingCard(event);

            if (event.status === "scheduling") {

                schedulingMeetingList.appendChild(card);

            }

            else if (event.status === "scheduled" && event.confirmed_start) {

                if (isPastMeeting(event)) {

                    pastMeetingList.appendChild(card);

                }

                else {

                    upcomingMeetingList.appendChild(card);

                }

            }

        }

        // Show empty message if the visible section is empty.
        if (schedulingMeetingList.children.length === 0) {

            schedulingMeetingList.textContent = "No meetings being scheduled.";

        }

        if (upcomingMeetingList.children.length === 0) {

            upcomingMeetingList.textContent = "No upcoming meetings.";

        }

        if (pastMeetingList.children.length === 0) {

            pastMeetingList.textContent = "No past meetings.";

        }

        // Show message when searching returns no matches.
        if (Number(result.total) === 0) {

            const message = search !== ""? "No meetings match your search.": "No meetings found for this filter.";

            if (filter === "scheduling") {

                schedulingMeetingList.textContent = message;

            }

            else if (filter === "upcoming") {

                upcomingMeetingList.textContent = message;

            }

            else if (filter === "past") {

                pastMeetingList.textContent = message;

            }

        }

        // Update pagination using counts returned by PostgreSQL.
        const totalMeetings = Number(result.total);

        // Calculate which meeting numbers are displayed on the current page.
        const startMeeting = totalMeetings === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;

        const endMeeting = Math.min(currentPage * PAGE_SIZE, totalMeetings);

        pageInfo.textContent = "Page " + currentPage + " of " + totalPages + " · Showing " + startMeeting + "-" + endMeeting + " of " + totalMeetings + " meetings";
        

        previousPage.disabled = currentPage <= 1;
        nextPage.disabled = currentPage >= totalPages;

    } catch (error) {

        if (thisRequest !== requestVersion) {

            return;

        }

        if (error.message === "Not logged in" || error.message === "You must be logged in") {

            window.location.href = "login.html";

        }

        else {

            const errorList = meetingFilter.value === "upcoming" ? upcomingMeetingList : meetingFilter.value === "past" ? pastMeetingList : schedulingMeetingList;

            errorList.textContent = "Error loading meetings: " + error.message;

        }

    }

}

// Search as the user types, with a short delay to limit API requests.
meetingSearch.addEventListener("input", function() {

    clearTimeout(searchTimeout);

    currentPage = 1;

    searchTimeout = setTimeout(function() {

        loadDashboard();

    }, 300);

});

// Filter meetings and return to the first page.
meetingFilter.addEventListener("change", function() {

    clearTimeout(searchTimeout);

    currentPage = 1;

    loadDashboard();

});

// Navigate to the previous page.
previousPage.addEventListener("click", function() {

    if (currentPage > 1) {

        currentPage--;
        loadDashboard();

    }

});

// Navigate to the next page.
nextPage.addEventListener("click", function() {

    if (currentPage < totalPages) {

        currentPage++;
        loadDashboard();

    }

});

// Handle joining an existing meeting with an invitation code.
joinForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const inviteCode = document.getElementById("invite-code").value.trim();
    const joinButton = joinForm.querySelector('button[type="submit"]');

    joinMessage.textContent = "Joining meeting...";
    joinButton.disabled = true;

    try {

        const result = await apiRequest("joinEvent", "POST", {

            invite_code: inviteCode

        });

        window.location.href = "event.html?id=" + result.id;

    } catch (error) {

        joinMessage.textContent = error.message;
        joinButton.disabled = false;

    }

});

// Load dashboard data when the page opens.
loadDashboard();
