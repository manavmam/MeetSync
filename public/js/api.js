// Central function for making requests to the PHP API. Sends optional data as JSON and handles unsuccessful responses.
export async function apiRequest (action, method = "GET", data = null) {

    const options = {
        
        method: method

    };

    // Include a JSON body when the request contains data.
    if (data !== null) {

        options.headers = {

            "Content-Type": "application/json"

        };

        options.body = JSON.stringify(data);

    }

    // Send the request to the PHP backend.
    const response = await fetch("api/api.php?action=" + action, options);

    const result = await response.json();

    // Throw an error so the calling function can display the message.
    if(!response.ok) {

        throw new Error(result.error || "Request failed");

    }

    return result;

}