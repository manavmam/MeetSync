import { apiRequest } from "./api.js";

// Get the meeting creation form, message element, and submit button.
const createEventForm = document.getElementById("create-event-form");
const message = document.getElementById("message");
const submitButton = createEventForm.querySelector('button[type="submit"]');

// Handle the submission of the meeting creation form.
createEventForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    // Get the meeting information entered by the user.
    const title = document.getElementById("title").value.trim();
    const description = document.getElementById("description").value.trim();
    const duration = Number(document.getElementById("duration").value);
    const startDate = document.getElementById("start-date").value;
    const endDate = document.getElementById("end-date").value;
    const preferredStart = document.getElementById("preferred-start").value;
    const preferredEnd = document.getElementById("preferred-end").value;

    message.textContent = "Creating meeting...";
    submitButton.disabled = true;

    try {

        // Send the meeting details to the PHP API.
        await apiRequest("createEvent", "POST", {

            title: title,
            description: description,
            duration: duration,
            start_date: startDate,
            end_date: endDate,
            preferred_start: preferredStart || null,
            preferred_end: preferredEnd || null

        });

        // Return to the dashboard after creating the meeting.
        window.location.href = "dashboard.html";

    } catch (error) {

        // Display an error if the meeting could not be created.
        message.textContent = error.message; 
        submitButton.disabled = false;

    }

});