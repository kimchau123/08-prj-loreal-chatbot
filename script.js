/* DOM elements */
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatWindow = document.getElementById("chatWindow");
const WORKER_URL = "https://loreal-chatbot.thienkimk591.workers.dev/";
const sendButton = document.getElementById("sendBtn");
// Keep successful turns in memory so follow-up questions have context.
const conversationMessages = [];

// Add each message as text so message content is not treated as HTML.
function addMessage(label, content, messageType) {
  const message = document.createElement("div");
  message.className = `msg ${messageType}`;

  const messageLabel = document.createElement("strong");
  messageLabel.textContent = `${label}: `;

  const messageText = document.createElement("span");
  messageText.textContent = content;

  message.append(messageLabel, messageText);
  chatWindow.appendChild(message);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

// Show a greeting when the chat page opens.
addMessage("Assistant", "👋 Hello! How can I help you today?", "ai");

// Submit the user's message to the Cloudflare Worker.
chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const userMessage = userInput.value.trim();
  if (!userMessage) {
    return;
  }

  // Show only the latest exchange; retain prior turns for AI context.
  chatWindow.textContent = "";
  addMessage("You", userMessage, "user");
  userInput.value = "";
  sendButton.disabled = true;

  try {
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [
          ...conversationMessages,
          { role: "user", content: userMessage },
        ],
      }),
    });

    const data = await response.json();
    if (data.error) {
      throw new Error(
        data.error.message || "The Cloudflare Worker returned an API error.",
      );
    }

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}.`);
    }

    const reply =
      data.choices &&
      data.choices[0] &&
      data.choices[0].message &&
      data.choices[0].message.content;

    if (typeof reply !== "string" || !reply.trim()) {
      throw new Error("The assistant returned an empty or invalid response.");
    }

    conversationMessages.push(
      { role: "user", content: userMessage },
      { role: "assistant", content: reply },
    );
    addMessage("Assistant", reply, "ai");
  } catch (error) {
    console.error("Could not get a chatbot response:", error);
    addMessage(
      "Assistant",
      "Sorry, I couldn't get a response right now. Please try again.",
      "ai",
    );
  } finally {
    sendButton.disabled = false;
    userInput.focus();
  }
});
