import { apiRequest } from "./api.js";


// Meeting details and edit form elements.
const meetingContent = document.getElementById("meeting-content");
const meetingFooter = document.getElementById("meeting-footer");
const eventTitle = document.getElementById("event-title");
const eventDetails = document.getElementById("event-details");

const editMeetingButton = document.getElementById("edit-meeting-button");
const editMeetingDialog = document.getElementById("edit-meeting-dialog");
const editMeetingForm = document.getElementById("edit-meeting-form");
const editTitle = document.getElementById("edit-title");
const editDescription = document.getElementById("edit-description");
const editDuration = document.getElementById("edit-duration");
const editStartDate = document.getElementById("edit-start-date");
const editEndDate = document.getElementById("edit-end-date");
const editPreferredStart = document.getElementById("edit-preferred-start");
const editPreferredEnd = document.getElementById("edit-preferred-end");
const cancelEditButton = document.getElementById("cancel-edit-button");
const editMeetingStatus = document.getElementById("edit-meeting-status");

// Sharing interface
const shareDialog = document.getElementById("share-meeting-dialog");
const closeSharedialog = document.getElementById("close-share-dialog");
const shareCode = document.getElementById("share-invite-code");
const copyToast = document.getElementById("copy-toast");
let copyToastTimeout;
const shareLink = document.getElementById("share-invite-link");
const shareStatus = document.getElementById("share-status");
const shareEmailForm = document.getElementById("share-email-form");
const shareEmailTo = document.getElementById("share-email-to");
const shareSendEmail = document.getElementById("share-send-email");

// Participants and availability submission progress
const participantsList = document.getElementById("participant-list");
const manageButton = document.getElementById("manage-participants");
const availabilityProgressText = document.getElementById("availability-progress-text");
const availabilityProgressBar = document.getElementById("availability-progress-bar");

// Current meeting and user information.
let isOrganizer = false;
let managingParticipants = false;
let currentEventId = null;
let currentMeeting = null;
let currentUserId = null;

// Personal availability calendar
const availabilityGrid = document.getElementById("availability-grid");
const availabilityWeek = document.getElementById("availability-week");
const availabilityStatus = document.getElementById("availability-status");
let isSavingAvailability = false;

const previousWeek = document.getElementById("previous-week");
const nextWeek = document.getElementById("next-week");
const saveAvailabilityButton = document.getElementById("save-availability");

let selectedSlots = new Set();
let savedSlots = new Set();
let weekOffset = 0;

// Track mouse dragging when selecting multiple time slots
let isDragging = false;
let dragDay = null;
let dragLastIndex = 0;
let dragDirection = 0;

// Group availability calendar.
const groupAvailabilityStatus = document.getElementById("group-availability-status");
const groupAvailabilityGrid = document.getElementById("group-availability-grid");
const groupAvailabilityWeek = document.getElementById("group-availability-week");

const groupPreviousWeek = document.getElementById("group-previous-week");
const groupNextWeek = document.getElementById("group-next-week");

let groupAvailability = [];
let groupParticipants = [];
let groupWeekOffset = 0;
let groupParticipantCount = 0;
let isRefreshingGroup = false;

// Suggested meeting times
const meetingSuggestions = document.getElementById("meeting-suggestions");

// Meeting activity history
const meetingActivity = document.getElementById("meeting-activity");

// Format a date in the format of "Dec 3, 2026".
function formatDate(dateString) {

    const date = new Date(dateString + "T00:00:00");

    return date.toLocaleDateString("en-US", {

        month: "short",
        day: "numeric",
        year: "numeric"

    });

}

// Add or subtract days using UTC to avoid dates shifting over.
function addDays(dateString, days) {

    const date = new Date(dateString + "T00:00:00Z");

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);

}

// Find the Monday of a given week so both calendars start on Monday.
function getMonday(dateString) {

    const date = new Date(dateString + "T00:00:00Z");

    const day = date.getUTCDay();

    const daysBack = (day + 6) % 7;

    return addDays(dateString, -daysBack);

}

// Convert the 24 hour time into a 12 hour format to make it easier to read.
function formatSlotTime(hour, minute) {

    const period = hour >= 12 ? "PM" : "AM";

    const displayHour = hour % 12 || 12;

    return displayHour + ":" + String(minute).padStart(2, "0") + " " + period;

}

// Build the weekly availability calendar using 15-minute time slots.
// Disable slots outside the meeting's dates and preferred hours.
// Allow users to select valid slots by clicking or dragging.
function renderAvailabilityGrid() {

    if (!currentMeeting) {

        return;

    }

    availabilityGrid.textContent = "";

    // Convert the preferred hours into minutes to make comparing easier.
    let preferredStartMinutes = 0;
    let preferredEndMinutes = 1440;

    if (currentMeeting.preferred_start && currentMeeting.preferred_end) {

        const startParts = currentMeeting.preferred_start.split(":");
        const endParts = currentMeeting.preferred_end.split(":");

        preferredStartMinutes = Number(startParts[0]) * 60 + Number(startParts[1]);
        preferredEndMinutes = Number(endParts[0]) * 60 + Number(endParts[1]);

    }

    // Find which week to display based on the current week offset.
    const firstMonday = getMonday(currentMeeting.start_date);
    const weekStart = addDays(firstMonday, weekOffset * 7);
    const weekEnd = addDays(weekStart, 6);

    availabilityWeek.textContent = formatDate(weekStart) + " - " + formatDate(weekEnd);

    previousWeek.disabled = weekOffset === 0;
    nextWeek.disabled = addDays(weekStart, 7) > currentMeeting.end_date;

    const corner = document.createElement("div");
    corner.className = "availability-heading";
    availabilityGrid.appendChild(corner);

    // Add the seven day headings across the top of the calendar.
    for (let day = 0; day < 7; day++) {

        const dateString = addDays(weekStart, day);
        const date = new Date(dateString + "T00:00:00Z");

        const heading = document.createElement("div");
        heading.className = "availability-heading";

        heading.textContent = date.toLocaleDateString("en-US", {

            weekday: "short",
            month: "numeric",
            day: "numeric",
            timeZone: "UTC"

        });

        availabilityGrid.appendChild(heading);

    }

    // Create 15-minute slots for every day of the week
    for (let hour = 0; hour < 24; hour++) {

        for (let minute = 0; minute < 60; minute += 15 ) {

            const timeLabel = document.createElement("div");
            timeLabel.className = "availability-time";
            timeLabel.textContent = formatSlotTime(hour, minute);

            availabilityGrid.appendChild(timeLabel);

            for (let day = 0; day < 7; day++) {

                const dateString = addDays(weekStart, day);

                const timeString = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0") + ":00";

                const slot = dateString + " " + timeString;

                const cell = document.createElement("button");
                cell.type = "button";
                cell.className = "availability-cell";
                cell.title = formatDate(dateString) + " at " + formatSlotTime(hour, minute);
                cell.setAttribute("aria-label", cell.title);
                cell.setAttribute("aria-pressed", selectedSlots.has(slot) ? "true" : "false");

                const currentMinutes = hour * 60 + minute;

                if (dateString < currentMeeting.start_date || dateString > currentMeeting.end_date || currentMeeting.status === "scheduled" || currentMinutes < preferredStartMinutes || currentMinutes + 15 > preferredEndMinutes) {

                    cell.disabled = true;

                }

                else {

                    if (selectedSlots.has(slot)) {

                        cell.classList.add("selected");

                    }

                    cell.dataset.day = dateString;
                    cell.dataset.index = hour * 4 + minute / 15;
                    cell.dataset.slot = slot;

                    // Start selecting or deselecting slots when the user clicks and drags.
                    cell.addEventListener("mousedown", function(event) {

                        if (event.button !== 0) {

                            return;

                        }

                        event.preventDefault();

                        isDragging = true;
                        dragDay = dateString;
                        dragLastIndex = Number(cell.dataset.index);
                        dragDirection = 0;

                        toggleSlot(dateString, dragLastIndex);

                    });

                    cell.addEventListener("mouseenter", function() {

                        if (isDragging) {

                            updateDragRange(dateString, Number(cell.dataset.index));

                        }

                    });

                    cell.addEventListener("click", function(event) {

                        if (event.detail == 0 || event.pointerType === "touch") {

                            toggleSlot(dateString, Number(cell.dataset.index));

                        }

                    });

                }

                availabilityGrid.appendChild(cell);

            }

        }

    }

}

// Update the selected slots as the user drags up or down the calendar.
// Dragging back in the opposite direction reverses previously toggled slots.
function updateDragRange(day, endIndex) {

    if  (!isDragging || day !== dragDay) {

            return;

    }

    // Determines whether the mouse moved forward or backward through the slots
    let newDirection = 0;

    if (endIndex > dragLastIndex) {

        newDirection = 1;

    }

    else if (endIndex < dragLastIndex) {

        newDirection = -1;

    }

    // Reverse the last slot's selection when the dragging direction changes.
    if (dragDirection !== 0 && newDirection !== 0 && newDirection !== dragDirection) {

        toggleSlot(day, dragLastIndex);

    }

    // Toggle each slot the mouse passes while dragging forward.
    if (newDirection === 1) {

        for (let index = dragLastIndex + 1; index <= endIndex; index++) {

            toggleSlot(day, index);

        }

    }

    // Toggle each slot the mouse passes while dragging backward.
    else if (newDirection === -1) {

        for (let index = dragLastIndex - 1; index >= endIndex; index--) {

            toggleSlot(day, index);

        }

    }

    dragLastIndex = endIndex;

    if (newDirection !== 0) {

        dragDirection = newDirection;

    }

}

// Check whether the selected availability differs from the last saved selection.
function hasAvailabilityChanges() {

    if (selectedSlots.size !== savedSlots.size) {

        return true;

    }

    for (const slot of selectedSlots) {

        if (!savedSlots.has(slot)) {

            return true;

        }

    }

    return false;

}

// Disable saving when there are no changes, a save is in progress, or the meeting is finalized.
function updateSaveAvailabilityButton() {

    const hasChanges = hasAvailabilityChanges();

    saveAvailabilityButton.disabled = isSavingAvailability || !hasChanges || !currentMeeting || currentMeeting.status === "scheduled";

    availabilityStatus.textContent = hasChanges ? "Unsaved changes (" + selectedSlots.size + " total slots selected)" : "";

}

// Select or deselect a single time slot and update the unsaved changes message.
function toggleSlot(day, index) {

    const cell = availabilityGrid.querySelector('.availability-cell[data-day="' + day + '"][data-index="' + index + '"]');

    if (!cell || cell.disabled) {

        return;

    }

    const slot = cell.dataset.slot;

    // Remove time slot from selection set if already in it.
    if (selectedSlots.has(slot)) {

        selectedSlots.delete(slot);
        cell.classList.remove("selected");

    }

    else {

        selectedSlots.add(slot);
        cell.classList.add("selected");

    }

    cell.setAttribute("aria-pressed", selectedSlots.has(slot) ? "true" : "false");
    updateSaveAvailabilityButton();

}

// Fetch saved availability and load the current user's slot into the calendar.
async function loadAvailability() {

    const result = await apiRequest("getAvailability&id=" + encodeURIComponent(currentMeeting.id));

    selectedSlots = new Set();

    // Only include availability records belonging to the logged-in user.
    for (const availability of result.availability) {

        if (Number(availability.user_id) === currentUserId) {

            selectedSlots.add(availability.slot_start.slice(0, 19));

        }

    }

    // Remember the availability currently saved in the database
    savedSlots = new Set(selectedSlots);

    // Render the availability grid once all the user's records are loaded.
    renderAvailabilityGrid();

    updateSaveAvailabilityButton();

}

// Load participant availability and update the group calendar and meeting suggestions.
async function loadGroupAvailability() {

    const availabilityResult = await apiRequest("getAvailability&id=" + encodeURIComponent(currentMeeting.id));

    const participantResult = await apiRequest("getParticipants&id=" + encodeURIComponent(currentMeeting.id));

    const participants = participantResult.participants;
    groupParticipants = participants;

    groupParticipantCount = participants.length;

    // Only keep availability records that belong to current meeting participants.
    groupAvailability = availabilityResult.availability.filter(function(record) {

        return participants.some(function(participant) {

            return Number(participant.id) === Number(record.user_id);

        });

    });

    groupAvailabilityStatus.textContent = "";

    renderGroupAvailabilityGrid();
    renderMeetingSuggestions();

}

// Count how many participants are available for a specific time slot.
function countAvailable(slot) {

    let count = 0;

    for (const record of groupAvailability) {

        if(record.slot_start.slice(0, 19) === slot) {

            count++;

        }

    }

    return count;

}

// Build the weekly group calendar and color each slot based on participant availability.
function renderGroupAvailabilityGrid() {

    if (!currentMeeting) {

        return;

    }

    groupAvailabilityGrid.textContent = "";

    // Convert preferred meeting hours into minutes.
    let preferredStartMinutes = 0;
    let preferredEndMinutes = 1440;

    if (currentMeeting.preferred_start && currentMeeting.preferred_end) {

        const startParts = currentMeeting.preferred_start.split(":");
        const endParts = currentMeeting.preferred_end.split(":");

        preferredStartMinutes = Number(startParts[0]) * 60 + Number(startParts[1]);
        preferredEndMinutes = Number(endParts[0]) * 60 + Number(endParts[1]);

    }

    // Determine which Monday to start at for the week using the week offset.
    const firstMonday = getMonday(currentMeeting.start_date);
    const weekStart = addDays(firstMonday, groupWeekOffset * 7);
    const weekEnd = addDays(weekStart, 6);

    groupAvailabilityWeek.textContent = formatDate(weekStart) + " - " + formatDate(weekEnd);

    groupPreviousWeek.disabled = groupWeekOffset === 0;

    groupNextWeek.disabled = addDays(weekStart, 7) > currentMeeting.end_date;

    const corner = document.createElement("div");
    corner.className = "availability-heading";
    groupAvailabilityGrid.appendChild(corner);

    // Create the seven day headings
    for (let day = 0; day < 7; day++) {

        const dateString = addDays(weekStart, day);
        const date = new Date(dateString + "T00:00:00Z");

        const heading = document.createElement("div");
        heading.className = "availability-heading";

        heading.textContent = date.toLocaleDateString("en-US", {

            weekday: "short",
            month: "numeric",
            day: "numeric",
            timeZone: "UTC"

        });

        groupAvailabilityGrid.appendChild(heading);

    }

    // Create the 15-minute slots for every day of the week.
    for (let hour = 0; hour < 24; hour++) {

        for (let minute = 0; minute < 60; minute += 15) {

            const timeLabel = document.createElement("div");
            timeLabel.className = "availability-time";
            timeLabel.textContent = formatSlotTime(hour, minute);

            groupAvailabilityGrid.appendChild(timeLabel);

            for (let day = 0; day < 7; day++) {

                const dateString = addDays(weekStart, day);

                const timeString = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0") + ":00";

                const slot = dateString + " " + timeString;

                const cell = document.createElement("div");
                cell.className = "group-availability-cell";

                const currentMinutes = hour * 60 + minute;

                // Gray out slots outside the meeting's allowed dates or hours.
                if (dateString < currentMeeting.start_date || dateString > currentMeeting.end_date || currentMinutes < preferredStartMinutes || currentMinutes + 15 > preferredEndMinutes) {

                    cell.classList.add("unavailable");

                }

                else {

                    // Choose the heatmap color based on how many participants are available.
                    const count = countAvailable(slot);

                    if (count === 0) {

                        cell.classList.add("group-none");

                    }

                    else if (count === groupParticipantCount) {

                        cell.classList.add("group-all");

                    }

                    else {

                        cell.classList.add("group-some");

                    }

                    if (count > 0) {

                        cell.textContent = count + "/" + groupParticipantCount;

                    }

                    cell.title = count + " of " + groupParticipantCount + " participants available";

                }

                groupAvailabilityGrid.appendChild(cell);

            }

        }

    }

}

// Check whether a participant is available for every 15-minute slot for the full meeting duration
function isParticipantAvailable(userId, startSlot, durationMinutes) {

    // Round up to find out how many 15-minute slots the meeting needs
    const slotsNeeded =  Math.ceil(durationMinutes / 15);

    const startDate = new Date(startSlot.replace(" ", "T") + "Z");

    for (let i = 0; i < slotsNeeded; i++) {

        const slotDate = new Date(startDate);

        slotDate.setUTCMinutes(slotDate.getUTCMinutes() + i * 15);

        // Don't allow a suggested meeting to continue into the next day.
        if (slotDate.toISOString().slice(0, 10) !== startSlot.slice(0, 10)) {

            return false;

        }

        const slot = slotDate.toISOString().slice(0, 19).replace("T", " ");

        // Make sure the participant has a saved availability for this time slot.
        const found = groupAvailability.some(function(record) {

            return Number(record.user_id) === Number(userId) && record.slot_start.slice(0, 19) === slot;

        });

        if (!found) {

            return false;

        }

    }

    return true;

}

// Evaluate a meeting start time by counting available required and optional participants.
function evaluateMeetingTime(startSlot) {

    let requiredAvailable = 0;
    let optionalAvailable = 0;
    let totalRequired = 0;

    // Check each participant's availability for the full meeting duration.
    for (const participant of groupParticipants) {

        if (Number(participant.is_required) === 1) {

            totalRequired++;

        }

        const available = isParticipantAvailable(participant.id, startSlot, Number(currentMeeting.duration_minutes));

        if (available) {

            if (Number(participant.is_required) === 1) {

                requiredAvailable++;

            }

            else {

                optionalAvailable++;

            }

        }

    }

    return {startSlot: startSlot, requiredAvailable: requiredAvailable, optionalAvailable: optionalAvailable, totalRequired: totalRequired};

}

/*
 * Find the best meeting times based on participant availability.
 * Only considers times when all required participants are available.
 * Ranks valid times by how many optional participants can attend.
 * Returns up to five non-overlapping suggestions.
 */
function findMeetingSuggestions() {

    const suggestions = [];

    // Determine how many 15-minute slots are needed for the meeting.
    const duration = Number(currentMeeting.duration_minutes);
    const slotsNeeded = Math.ceil(duration / 15);

    // Use the meeting's preferred hours, or the full day if none were set.
    let preferredStartMinutes = 0;
    let preferredEndMinutes = 1440;

    if (currentMeeting.preferred_start && currentMeeting.preferred_end) {

        const startParts = currentMeeting.preferred_start.split(":");
        const endParts = currentMeeting.preferred_end.split(":");

        preferredStartMinutes = Number(startParts[0]) * 60 + Number(startParts[1]);
        preferredEndMinutes = Number(endParts[0]) * 60 + Number(endParts[1]);

    }

    // Check possible start times in 15-minute increments across the date range.
    let dateString = currentMeeting.start_date;

    while (dateString <= currentMeeting.end_date) {

        for (let hour = 0; hour < 24; hour++) {

            for (let minute = 0; minute < 60; minute += 15) {

                const startMinutes = hour * 60 + minute;

                if (startMinutes < preferredStartMinutes || startMinutes + slotsNeeded * 15 > preferredEndMinutes) {

                    continue;

                }

                const timeString = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0") + ":00";

                const startSlot = dateString + " " + timeString;

                // Count how many required and optional participants can attend
                const result = evaluateMeetingTime(startSlot);

                // Only keep times that work for all required participants AND have at least one available participant.
                if (result.requiredAvailable === result.totalRequired && result.requiredAvailable + result.optionalAvailable > 0) {

                    suggestions.push(result);

                }

            }

        }

        dateString = addDays(dateString, 1);

    }

    // Prioritizes times with more optional participants available. If attendance is tied, the earlier meeting time is put first.
    suggestions.sort(function(a, b) {

        if (a.optionalAvailable !== b.optionalAvailable) {

            return b.optionalAvailable - a.optionalAvailable;

        }

        return a.startSlot.localeCompare(b.startSlot);

    });

    // Choose the best suggestions without returning overlapping meeting times.
    const bestSuggestions = [];

    for (const suggestion of suggestions) {

        const start = new Date(suggestion.startSlot.replace(" ", "T") + "Z");

        const end = new Date(start);
        end.setUTCMinutes(end.getUTCMinutes() + duration);

        let overlaps = false;

        for (const chosen of bestSuggestions) {

            const chosenStart = new Date(chosen.startSlot.replace(" ", "T") + "Z");

            const chosenEnd = new Date(chosenStart);
            chosenEnd.setUTCMinutes(chosenEnd.getUTCMinutes() + duration);

            // Two meetings overlap if each one starts before the other one ends.
            if (start < chosenEnd && end > chosenStart) {

                overlaps = true;
                break;

            }

        }

        if (!overlaps) {

            bestSuggestions.push(suggestion);

        }

        // Limits the result to five meeting suggestions.
        if (bestSuggestions.length === 5) {

            break;

        }

    }

    return bestSuggestions;

}

// Display suggested meeting times and allow the organizer to finalize one.
function renderMeetingSuggestions() {

    meetingSuggestions.textContent = "";

    if (currentMeeting.status === "scheduled") {

        meetingSuggestions.textContent = "This meeting has already been finalized.";
        return;

    }

    const suggestions = findMeetingSuggestions();

    // Show a message if no time works for all required participants.
    if (suggestions.length === 0) {

        const message = document.createElement("p");
        message.className = "no-suggestions";
        message.textContent = "No meeting times currently work for all required participants.";

        meetingSuggestions.appendChild(message);

        return;

    }

    // Create a card showing the proposed date, time, and attendance.
    for (const suggestion of suggestions) {

        const card = document.createElement("div");
        card.className = "meeting-card";

        const date = document.createElement("h3");
        date.textContent = formatDate(suggestion.startSlot.slice(0, 10));

        const startDate = new Date(suggestion.startSlot.replace(" ", "T") + "Z");

        const endDate = new Date(startDate);

        endDate.setUTCMinutes(endDate.getUTCMinutes() + Number(currentMeeting.duration_minutes));

        const time = document.createElement("p");

        time.textContent = formatSlotTime(startDate.getUTCHours(), startDate.getUTCMinutes()) + " - " + formatSlotTime(endDate.getUTCHours(), endDate.getUTCMinutes());

        const attendance = document.createElement("p");

        attendance.textContent = suggestion.requiredAvailable + " required + " + suggestion.optionalAvailable + " optional available";

        card.appendChild(date);
        card.appendChild(time);
        card.appendChild(attendance);

        // Only the organizer can finalize a meeting that is still being scheduled.
        if (isOrganizer && currentMeeting.status === "scheduling") {

            const selectButton = document.createElement("button");
            selectButton.textContent = "Select This Time";
            selectButton.className = "button";

            selectButton.addEventListener("click", async function() {

                const confirmed = confirm("Are you sure you want to finalize this meeting time?");

                if (!confirmed) {

                    return;

                }

                selectButton.disabled = true;

                try {

                    await apiRequest("confirmTime", "POST", {

                        event_id: currentMeeting.id,
                        confirmed_start: suggestion.startSlot

                    });

                    alert("Meeting finalized successfully!");

                    await loadEvent();

                } catch (error) {

                    alert(error.message);
                    selectButton.disabled = false;

                }

            });

            card.appendChild(selectButton);

        }

        meetingSuggestions.appendChild(card);

    }

}

// Load the participant list, display availability progress, and show organizer controls for managing participants.
async function loadParticipants(eventId) {

    try {

        const result = await apiRequest("getParticipants&id=" + encodeURIComponent(eventId));

        participantsList.textContent = "";

        const participants = result.participants;

        // Count submitted availability responses and calculate the completion percentage.
        const totalParticipants = participants.length;

        const submittedCount = participants.filter(function(participant) {

            return Number(participant.availability_submitted) === 1;

        }).length;

        const percentage = totalParticipants > 0 ? Math.round((submittedCount / totalParticipants) * 100) : 0;

        availabilityProgressText.textContent = submittedCount + " of " + totalParticipants + " participants submitted availability (" + percentage + "%)";

        availabilityProgressBar.value = percentage;

        // Show the organizer first, followed by required and optional participants.
        const sortedParticipants = participants.sort((a, b) => {

            const aIsOrganizer = Number(a.id) === Number(a.creator_id);
            const bIsOrganizer = Number(b.id) === Number(b.creator_id);

            if (aIsOrganizer) {

                return -1;

            }

            if (bIsOrganizer) {

                return 1;

            }

            return Number(b.is_required) - Number(a.is_required);

        });

        // Create a participant card showing their name, role, and submission status.
        for (const participant of sortedParticipants) {

            const card = document.createElement("div");
            card.className = "participant-card";

            const name = document.createElement("strong");
            name.textContent = participant.name;

            const role = document.createElement("span");

            const isCreator = Number(participant.id) === Number(participant.creator_id);

            if (isCreator && !managingParticipants) {

                role.textContent = Number(participant.is_required) === 1 ? "Organizer · Required"  : "Organizer · Optional";
                role.className = "role-organizer";

                card.appendChild(name);
                card.appendChild(role);

            }

            // Allow the organizer to update participant roles and remove participants.
            else if (managingParticipants && isOrganizer) {

                const controls = document.createElement("div");
                controls.className = "participant-controls";

                const dropdown = document.createElement("select");

                const requiredOption = document.createElement("option");
                requiredOption.value = "required";
                requiredOption.textContent = "Required";

                const optionalOption = document.createElement("option");
                optionalOption.value = "optional";
                optionalOption.textContent = "Optional";

                dropdown.appendChild(requiredOption);
                dropdown.appendChild(optionalOption);

                dropdown.value = Number(participant.is_required) === 1 ? "required" : "optional";

                // Save changes when a participant is marked required or optional.
                dropdown.addEventListener("change", async function() {

                    try {

                        await apiRequest("updateParticipant", "PUT", {

                            event_id: eventId,
                            user_id: participant.id,
                            is_required: dropdown.value === "required"

                        });

                        await loadParticipants(eventId);
                        await loadGroupAvailability();

                    } catch (error) {

                        alert(error.message);
                        await loadParticipants(eventId);

                    }

                });

                const removeButton = document.createElement("button");
                removeButton.textContent = "Remove";
                removeButton.className = "remove-participant-button";

                // Ask for confirmation before removing a participant from the meeting.
                removeButton.addEventListener("click", async function () {

                    const confirmed = confirm("Remove " + participant.name + " from this meeting?");

                    if (!confirmed) {

                        return;

                    }

                    try {

                        await apiRequest("removeParticipant", "DELETE", {

                            event_id: eventId,
                            user_id: participant.id

                        });

                        await loadParticipants(eventId);
                        await loadGroupAvailability();

                    } catch (error) {

                        alert(error.message);

                    }

                });

                controls.appendChild(dropdown);

                if(!isCreator) {

                    controls.appendChild(removeButton);

                }

                card.appendChild(name);
                card.appendChild(controls);

            }

            else {

                if (Number(participant.is_required) === 1) {

                    role.textContent = "Required";
                    role.className = "role-required";

                }

                else {

                    role.textContent = "Optional";
                    role.className = "role-optional";

                }

                card.appendChild(name);
                card.appendChild(role);

            }

            // Shows whether this participant has submitted their availability.
            const submissionStatus = document.createElement("span");

            const hasSubmitted = Number(participant.availability_submitted) === 1;

            submissionStatus.textContent = hasSubmitted ? "Submitted" : "Pending";

            submissionStatus.className = hasSubmitted ? "availability-submitted" : "availability-pending";

            card.appendChild(submissionStatus);
            participantsList.appendChild(card);

        }

    } catch (error) {

        participantsList.textContent = "Error loading participants: " + error.message;

    }

}

// Load meeting details, check the current user's permissions, and initialize the participants and availability calendars.
async function loadEvent() {

    let redirecting = false;

    // Get the meeting ID from the page URL
    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("id");

    if (!eventId) {

        eventDetails.textContent = "Invalid meeting ID";
        return;

    }

    try {

        // Fetch the meeting and logged-in user's information
        const response = await apiRequest("getEvent&id=" + encodeURIComponent(eventId));
        const meeting = response.event;

        const user = await apiRequest("me");

        currentMeeting = meeting;
        currentUserId = Number(user.id);

        saveAvailabilityButton.style.display = meeting.status === "scheduled" ? "none" : "";

        // Check whether the current user is the organizer.
        currentEventId = eventId;
        isOrganizer = Number(meeting.creator_id) === Number(user.id);

        editMeetingButton.hidden = !isOrganizer || meeting.status !== "scheduling";

        manageButton.hidden = !isOrganizer || meeting.status === "scheduled";

        if (meeting.status === "scheduled") {

            managingParticipants = false;

        }

        await loadParticipants(eventId);

        // Display the meeting description, date range, duration, hours, and status.
        eventTitle.textContent = meeting.title;

        eventDetails.textContent = "";

        const description = document.createElement("p");
        description.textContent = meeting.description || "No description provided.";

        const dates = document.createElement("p");
        dates.textContent = "Possible dates: " + formatDate(meeting.start_date) + " to " + formatDate(meeting.end_date);

        const duration = document.createElement("p");
        duration.textContent = "Duration: " + meeting.duration_minutes + " minutes";

        const preferredHours = document.createElement("p");

        if (meeting.preferred_start && meeting.preferred_end) {

            const startParts = meeting.preferred_start.split(":");
            const endParts = meeting.preferred_end.split(":");

            preferredHours.textContent = "Preferred Hours: " + formatSlotTime(Number(startParts[0]), Number(startParts[1])) + " - " + formatSlotTime(Number(endParts[0]), Number(endParts[1]));

        }

        else {

            preferredHours.textContent = "Preferred Hours: Anytime";

        }

        const status = document.createElement("p");
        status.textContent = "Status: " + meeting.status;

        const detailsCard = document.createElement("div");
        detailsCard.className = "meeting-details-card";

        detailsCard.appendChild(description);
        detailsCard.appendChild(dates);
        detailsCard.appendChild(duration);
        detailsCard.appendChild(preferredHours);
        detailsCard.appendChild(status);

        eventDetails.appendChild(detailsCard);

        // Show the finalized date and time once the meeting has been scheduled.
        if (meeting.status === "scheduled" && meeting.confirmed_start) {

            const confirmedStart = new Date(meeting.confirmed_start.slice(0, 19).replace(" ", "T") + "Z");

            const confirmedEnd = new Date(confirmedStart);

            confirmedEnd.setUTCMinutes(confirmedEnd.getUTCMinutes() + Number(meeting.duration_minutes));

            const confirmedTime = document.createElement("p");
            confirmedTime.className = "confirmed-meeting-time";

            confirmedTime.textContent = "Confirmed Meeting: " + formatDate(meeting.confirmed_start.slice(0, 10)) + " at " + formatSlotTime(confirmedStart.getUTCHours(), confirmedStart.getUTCMinutes()) + " - " + formatSlotTime(confirmedEnd.getUTCHours(), confirmedEnd.getUTCMinutes());

            detailsCard.appendChild(confirmedTime);

        }

        // Display the invitation code and provide a button to copy it.
        const inviteSection = document.createElement("div");
        inviteSection.className = "invite-section";

        const inviteTitle = document.createElement("h3");
        inviteTitle.textContent = "Invite participants";

        const inviteDescription = document.createElement("div");
        inviteDescription.className = "invite-description";
        inviteDescription.textContent = "Share your meeting code or invite people through the sharing menu.";

        const shareButton = document.createElement("button");
        shareButton.textContent = "Share Meeting";
        shareButton.className = "button";
        shareButton.type="button";

        shareButton.addEventListener("click", () => {

            openShareDialog(meeting);

        });

        inviteSection.appendChild(inviteTitle);
        inviteSection.appendChild(inviteDescription);
        inviteSection.appendChild(shareButton);

        if (meeting.status === "scheduling") {

            eventDetails.appendChild(inviteSection);

        }

        // Initialize the personal calendar, group calendar, meeting suggestions, and meeting's activity history.
        try {

            await loadAvailability();
            await loadGroupAvailability();
            await loadMeetingActivity();

        } catch (error) {

            availabilityStatus.textContent = "Error loading availability: " + error.message;

        }

    } catch (error) {

        // Redirect users who no longer have acess to this meeting

        if (error.message === "Meeting not found or access denied") {

            redirecting = true;
            window.location.replace("dashboard.html")
            return;

        }

        eventDetails.textContent = error.message;

    } finally {

        if (!redirecting) {

            meetingContent.hidden = false;
            meetingFooter.hidden = false;

        }

    }

}

// Save the user's selected availability and refresh the group information
saveAvailabilityButton.addEventListener("click", async function() {

    if (!currentMeeting || currentMeeting.status === "scheduled" || isSavingAvailability || !hasAvailabilityChanges()) {

        return;

    }

    isSavingAvailability = true;
    saveAvailabilityButton.disabled = true;
    availabilityStatus.textContent = "Saving...";

    try {

        // Copy the selected slots so the saved state matches the submitted data.
        const slotsToSave = Array.from(selectedSlots);

        await apiRequest("saveAvailability", "POST", {

            event_id: currentMeeting.id,
            slots: slotsToSave

        });

        // Remember exactly which slots were saved.
        savedSlots = new Set(slotsToSave);

        await loadGroupAvailability();
        await loadParticipants(currentMeeting.id);
        await loadMeetingActivity();

        availabilityStatus.textContent = "Availability saved successfully!";

        // Hide the success message after three seconds.
        setTimeout(function() {

            if (availabilityStatus.textContent === "Availability saved successfully!") {

                availabilityStatus.textContent = "";

            }

        }, 3000);

    } catch (error) {

        availabilityStatus.textContent = error.message;

    } finally {

        isSavingAvailability = false;

        saveAvailabilityButton.disabled = !hasAvailabilityChanges() || currentMeeting.status === "scheduled";

    }

});

// Navigate to the previous week in the personal availability calendar.
previousWeek.addEventListener("click", function() {

    if (weekOffset > 0) {

        weekOffset--;
        renderAvailabilityGrid();

    }

});

// Navigate to the next week in the personal availability calendar.
nextWeek.addEventListener("click", function() {

    if (!currentMeeting) {

        return;

    }

    const nextStart = addDays(getMonday(currentMeeting.start_date), (weekOffset + 1) * 7);

    if (nextStart <= currentMeeting.end_date) {

        weekOffset++;
        renderAvailabilityGrid();

    }

});

// Navigate to the previous week in the group availability calendar.
groupPreviousWeek.addEventListener("click", function() {

    if (groupWeekOffset > 0) {

        groupWeekOffset--;
        renderGroupAvailabilityGrid();

    }

});

// Navigate to the next week in the group availability calendar.
groupNextWeek.addEventListener("click", function() {

    if (!currentMeeting) {

        return;

    }

    const nextStart = addDays(getMonday(currentMeeting.start_date), (groupWeekOffset + 1) * 7);

    if (nextStart <= currentMeeting.end_date) {

        groupWeekOffset++;
        renderGroupAvailabilityGrid();

    }

});

// Toggle participant management controls for the organizer.
manageButton.addEventListener("click", async function() {

    managingParticipants = !managingParticipants;

    manageButton.textContent = managingParticipants ? "Done" : "⚙ Manage";

    await loadParticipants(currentEventId);

});

// Stop selecting availability slots when the mouse button is released.
document.addEventListener("mouseup" , function() {

    isDragging = false;

});

// Refresh group availability and participant status every 30 seconds. It skips overlapping requests and avoids interrupting participant management.
setInterval(async function() {

    if (!currentMeeting || isRefreshingGroup) {

        return;

    }

    isRefreshingGroup = true;

    try {

        // Checks whether the meeting has been finalized by another user.
        const result = await apiRequest("getEvent&id=" + encodeURIComponent(currentMeeting.id));

        if (result.event.status !== currentMeeting.status) {

            await loadEvent();

        }
        else {

            await loadGroupAvailability();

            if(!managingParticipants) {

                await loadParticipants(currentMeeting.id);

            }

            // Auto refresh the meeting activity history.
            await loadMeetingActivity();

        }

    } catch (error) {

        // Redirect if the user was removed from the meeting
        if (error.message === "Meeting not found or access denied") {

            window.location.replace("dashboard.html");
            return;

        }

        console.error("Unable to refresh meeting information: ", error);

    } finally {

        isRefreshingGroup = false;

    }

}, 30000);

// Fill the edit form with the current meeting information and open the dialog.
editMeetingButton.addEventListener("click", function() {

    if (!currentMeeting || !isOrganizer || currentMeeting.status !== "scheduling") {

        return;

    }

    editTitle.value = currentMeeting.title;
    editDescription.value = currentMeeting.description || "";
    editDuration.value = currentMeeting.duration_minutes;
    editStartDate.value = currentMeeting.start_date;
    editEndDate.value = currentMeeting.end_date;
    editPreferredStart.value =currentMeeting.preferred_start ? currentMeeting.preferred_start.slice(0, 5) : "";
    editPreferredEnd.value =currentMeeting.preferred_end ? currentMeeting.preferred_end.slice(0, 5) : "";


    editMeetingStatus.textContent = "";

    editMeetingDialog.showModal();

});

// Close the edit dialog without saving changes.
cancelEditButton.addEventListener("click", function() {

    editMeetingDialog.close();

    editMeetingStatus.textContent = "";

});

// Validate and save meeting edits through the API, then reload the updated meeting details.
editMeetingForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    if (!currentMeeting || !isOrganizer || currentMeeting.status !== "scheduling") {

        return;

    }

    const title = editTitle.value.trim();
    const description = editDescription.value.trim();
    const duration = Number(editDuration.value);
    const startDate = editStartDate.value;
    const endDate = editEndDate.value;
    const preferredStart = editPreferredStart.value;
    const preferredEnd = editPreferredEnd.value;

    // Check whether the new dates or preferred hours could affect the saved availability.
    const restrictionsChanged = startDate !== currentMeeting.start_date || endDate !== currentMeeting.end_date || preferredStart !== (currentMeeting.preferred_start?.slice(0, 5) || "") || preferredEnd !== (currentMeeting.preferred_end?.slice(0, 5) || "");

    // Warn the organizer that changing restrictions may remove invalid availability.
    if (restrictionsChanged) {

        const confirmed = confirm("Changing meeting dates or preferred hours may remove saved availability outside the new range. Continue?");

        if (!confirmed) {

            return;

        }

    }

    editMeetingStatus.textContent = "Saving changes...";

    try {

        await apiRequest("updateEvent", "PUT", {

            event_id: currentMeeting.id,
            title: title,
            description: description,
            duration: duration,
            start_date: startDate,
            end_date: endDate,
            preferred_start: preferredStart || null,
            preferred_end: preferredEnd || null

        });

        editMeetingDialog.close();

        // Return to the first week if the meeting's date range changed.
        if(startDate !== currentMeeting.start_date || endDate !== currentMeeting.end_date) {

            weekOffset = 0;
            groupWeekOffset = 0;

        }

        await loadEvent();

    } catch (error) {

        editMeetingStatus.textContent = error.message;

    }

});

// Load and display the meeting's activity history, with the newest actions first.
async function loadMeetingActivity() {

    if (!currentMeeting) {

        return;

    }

    try {

        const result = await apiRequest("getEventActivity&id=" + encodeURIComponent(currentMeeting.id));

        meetingActivity.textContent = "";

        if (result.activity.length === 0) {

            const message = document.createElement("p");
            message.textContent = "No meeting activity yet.";

            meetingActivity.appendChild(message);
            return;

        }

        // Display each recorded meeting action.

        for (const activity of result.activity) {

            const item = document.createElement("div");
            item.className = "activity-item";

            const icon = document.createElement("span");
            icon.className = "activity-icon";
            icon.setAttribute("aria-hidden", "true");

            const content = document.createElement("div");
            content.className = "activity-content";

            const action = document.createElement("strong");

            if (activity.action === "created") {

                action.textContent = "Meeting created";
                icon.textContent = "+";
                icon.classList.add("activity-created");

            }

            else if (activity.action === "updated") {

                action.textContent = "Meeting updated";
                icon.textContent = "✎";
                icon.classList.add("activity-updated");

            }

            else if (activity.action === "finalized") {

                action.textContent = "Meeting finalized";
                icon.textContent = "★";
                icon.classList.add("activity-finalized");

            }

            else if (activity.action === "availability_submitted") {

                action.textContent = "Availability submitted";
                icon.textContent = "✓";
                icon.classList.add("activity-submitted");

            }

            else if (activity.action === "availability_updated") {

                action.textContent = "Availability updated";
                icon.textContent = "↻";
                icon.classList.add("activity-availability-updated");

            }

            const details = document.createElement("p");
            details.className = "activity-details";

            const date = new Date(activity.created_at.replace(" ", "T") + "Z");

            const formattedDate = date.toLocaleString("en-US", {

                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit"

            });

            details.textContent = activity.user_name + " · " + formattedDate;

            content.appendChild(action);
            content.appendChild(details);

            item.appendChild(icon);
            item.appendChild(content);

            meetingActivity.appendChild(item);

        }

    } catch (error) {

        meetingActivity.textContent = ("Unable to load meeting activity: " + error.message);

    }

}

// Open the popup using the current meeting's details
function openShareDialog(meeting) {

    document.getElementById("share-meeting-name").textContent = meeting.title;

    shareCode.textContent = meeting.invite_code;

    shareLink.value = new URL("event.html?invite=" + encodeURIComponent(meeting.invite_code),  window.location.href).href;

    shareEmailTo.value = "";
    shareStatus.textContent = "";

    shareDialog.showModal();

}

// Close the popup.
closeSharedialog.addEventListener("click", () => {

    shareDialog.close();

});

// Also close when clicking outside the popup.
shareDialog.addEventListener("click", (event) => {

    if(event.target === shareDialog) {

        shareDialog.close();

    }

});

// Send an invitation email through the PHP backend and Mailjet
shareEmailForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    if (!currentMeeting || currentMeeting.status !== "scheduling") {

        shareStatus.textContent = "This meeting is no longer accepting invitations";
        return;

    }

    const email = shareEmailTo.value.trim();

    if (!email) {

        shareStatus.textContent = "Please enter an email address.";
        return;

    }

    // Prevent duplicate submissions while the request is running.
    if (shareSendEmail.disabled) {

        return;

    }

    shareSendEmail.disabled = true;
    shareSendEmail.textContent = "Sending...";
    shareStatus.textContent = "Sending invitation...";

    try {

        // Ask PHP to send email through Mailjet.
        await apiRequest("sendInvitation", "POST", {

            event_id: currentMeeting.id,
            email: email

        });

        shareStatus.textContent = "Invitation email submitted! If it doesn't arrive, ask the recipient to check their spam or junk folder.";

        shareEmailTo.value = "";

    } catch (error) {

        shareStatus.textContent = error.message;

    } finally {

        shareSendEmail.disabled = false;
        shareSendEmail.textContent = "Send Email";

    }

});

// Copy the existing invitation code.
document.getElementById("share-copy-code").addEventListener("click", async () => {

    try {

        await navigator.clipboard.writeText(shareCode.textContent);

        showCopyToast("✓ Invitation code copied!")

    } catch (error) {

        showCopyToast("Couldn't copy invitation code. Please try again.", true);

    }

});

// Copy the invitation link to the clipboard.
document.getElementById("share-copy-link").addEventListener("click", async () => {

    try {

        await navigator.clipboard.writeText(shareLink.value);

        showCopyToast("✓ Invitation link copied!")

    } catch (error) {

        showCopyToast("Couldn't copy invitation link. Please try again.", true);

    }

});

function showCopyToast(message, isError = false) {

    clearTimeout(copyToastTimeout);

    copyToast.textContent = message;
    copyToast.classList.toggle("error", isError)
    copyToast.classList.add("show");

    copyToastTimeout = setTimeout(() => {

        copyToast.classList.remove("show");

    }, 3000);

}

// Handle meeting invitation links or load a normal meeting.
async function initializeMeetingPage() {

    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get("invite");

    // If normal meeting url
    if (!inviteCode) {

        await loadEvent();
        return;

    }

    const code = inviteCode.trim().toUpperCase();

    if (!/^[A-F0-9]{8}$/.test(code)) {

        eventDetails.textContent = "Invalid invitation link.";
        meetingContent.hidden = false;
        meetingFooter.hidden = false;
        return;

    }

    // The recipient must log in before joining.
    try {

        await apiRequest("me");

    } catch (error) {

        const destination = "event.html?invite=" + encodeURIComponent(code);

        window.location.replace("login.html?next=" + encodeURIComponent(destination));

        return;

    }

    // Display a custom invitation screen to confirm acceptance.
    const invitationScreen = document.getElementById("invitation-screen");
    const invitationCode = document.getElementById("invitation-display-code");
    const invitationStatus = document.getElementById("invitation-status");
    const acceptButton = document.getElementById("accept-invitation");
    const cancelButton = document.getElementById("cancel-invitation");

    // Show the invitation code.
    invitationCode.textContent = code;

    // Show the invitation screen instead of the meeting details.
    meetingContent.hidden = true;
    meetingFooter.hidden = true;
    invitationScreen.hidden = false;

    // Cancel the invitation.
    cancelButton.addEventListener("click",function() {

        window.location.href = "dashboard.html";

    });

    // Join the meeting.
    acceptButton.addEventListener("click", async function() {

        acceptButton.disabled = true;
        cancelButton.disabled = true;
        invitationStatus.textContent = "Joining meeting..."

        try {

            const result = await apiRequest("joinEvent", "POST", {

                invite_code: code

            });

            // Go directly to the meeting after joining
            window.location.replace("event.html?id=" + encodeURIComponent(result.id));

        } catch (error) {

            invitationStatus.classList.add("error")
            invitationStatus.textContent = error.message;
            acceptButton.disabled = false;
            cancelButton.disabled = false;

        }

    });

}

// Load the correct meeting
initializeMeetingPage()