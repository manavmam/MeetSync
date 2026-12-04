import { apiRequest } from "./api.js";

// Get the navbar username and logout button elements.
const username = document.getElementById("nav-username");
const logoutButton = document.getElementById("logout-button");

// Load the logged in user's name into the navbar.
async function loadNavbar() {

    try {

        const user = await apiRequest("me");
        username.textContent = user.name;

    } catch (error) {

        // Redirect to login if the user cannot be authenticated.
       const destination = window.location.pathname.split("/").pop() + window.location.search;

       window.location.replace("login.html?next=" + encodeURIComponent(destination));
    }
    
}

// Log out the current user and redirect to the login page.
logoutButton.addEventListener("click", async function() {

    logoutButton.disabled = true;

    try {
        
        // End the user's session through the PHP API.
        await apiRequest("logout", "POST");

        window.location.href = "login.html";

    } catch (error) {

        // Display an error if the logout request fails.
        alert(error.message);
        logoutButton.disabled = false;

    }

});

// Load the navbar when the page opens.
loadNavbar();