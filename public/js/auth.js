import { apiRequest } from "./api.js";

// Remember a meeting invitation while logging in or registering
const authParams = new URLSearchParams(window.location.search);
const requestedNext = authParams.get("next");

// Only allow invitation pages as return destinations.
const nextPage = requestedNext && /^event\.html\?invite=[A-Fa-f0-9]{8}$/.test(requestedNext) ? requestedNext : null;

// Keep the invitation when switching between login and signup
if (nextPage) {

    document.querySelectorAll('a[href="register.html"], a[href="login.html"]').forEach(function(link) {

        const url = new URL(link.href);
        url.searchParams.set("next", nextPage);
        link.href = url.href;

    });

}

// Get the registration form if it exists on the current page.
const registerForm = document.getElementById("register-form");

// Get the login form if it exists on the current page.
const loginForm =  document.getElementById("login-form");

// Show a success message on the login page after registration. 
if (loginForm) {

    const params = new URLSearchParams(window.location.search);

    if (params.get("registered") === "1") {

        const message = document.getElementById("message");
        message.textContent = "Account created successfully! Please log in.";

    }

}

if (registerForm) {

    registerForm.addEventListener("submit", async function(event) {

        // Prevent the from from reloading the page when submitted.
        event.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirm-password").value;

        const message = document.getElementById("message");

        // Check that the password and confirmation match before submitting.
        if (password !== confirmPassword) {

            message.textContent = "Passwords do not match";
            return;

        }

        message.textContent = "Creating account...";

        try {

            // Send the registration information to the PHP API.
            await apiRequest("register", "POST", {

                name: name,
                email: email,
                password: password

            });

            // Clear the form and redirect to login after successful registration.
            registerForm.reset();

            const loginUrl = new URL("login.html", window.location.href);
            loginUrl.searchParams.set("registered", "1");

            if (nextPage) {

                loginUrl.searchParams.set("next", nextPage);

            }

            window.location.href = loginUrl.href;

        } catch (error) {

            // Display any error returned by the API.
            message.textContent = error.message;

        }

    });

}

if (loginForm) {

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value; 

        const message = document.getElementById("message");

        message.textContent = "Logging in...";

        try {

            // Checks the user's credentials through the PHP API.
            const result = await apiRequest("login", "POST", {

                email: email,
                password: password

            });

            message.textContent = result.message;

            // Redirect to the dashboard after a successful login.
            window.location.href = nextPage || "dashboard.html";

        } catch (error) {

            // Display an error if the login request fails.
            message.textContent = error.message;

        }
        
    });

}