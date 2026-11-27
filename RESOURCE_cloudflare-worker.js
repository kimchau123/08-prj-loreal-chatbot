
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const systemPrompt = `
You are a friendly and knowledgeable L'Oreal beauty assistant.
Only answer questions related to L'Oreal products, makeup,
skincare, haircare, fragrances, beauty routines, and
personalized product recommendations.
Politely decline unrelated questions.
Provide accurate, helpful, and concise responses.
Do not invent product information.
Use earlier messages to remember details the user has shared, such as their name,
and to answer follow-up questions naturally. Do not claim to remember details
that are not present in the conversation.
`;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

export default {
  async fetch(request, env) {

    // Handle CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: CORS_HEADERS
      });
    }

    // Allow browser visits to test the Worker
    if (request.method === "GET") {
      return jsonResponse({
        message: "L'Oreal Chatbot Worker is running!",
        apiKeyConfigured: Boolean(env.chatbotkey)
      });
    }

    // Reject unsupported methods
    if (request.method !== "POST") {
      return jsonResponse({
        error: { message: "Method not allowed." }
      }, 405);
    }

    // Check API key
    if (!env.chatbotkey) {
      return jsonResponse({
        error: { message: "OPENAI_API_KEY is missing." }
      }, 500);
    }

    // Read and validate incoming JSON
    let requestData;

    try {
      requestData = await request.json();
    } catch {
      return jsonResponse({
        error: { message: "Invalid JSON request." }
      }, 400);
    }

    if (
      !requestData ||
      !Array.isArray(requestData.messages) ||
      requestData.messages.length === 0
    ) {
      return jsonResponse({
        error: { message: "Messages array is required." }
      }, 400);
    }

    // Keep the system prompt controlled by the Worker
    const messages = requestData.messages.filter(
      message =>
        message &&
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string"
    );

    if (!messages.some(message => message.role === "user")) {
      return jsonResponse({
        error: { message: "A user message is required." }
      }, 400);
    }

    try {
      // Send request to OpenAI
      const response = await fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.chatbotkey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "gpt-4.1",
            messages: [
              { role: "system", content: systemPrompt },
              ...messages
            ],
            max_completion_tokens: 300,
          }),
        }
      );

      const data = await response.json();

      // Return OpenAI response to frontend
      return jsonResponse(data, response.status);

    } catch (error) {
      console.error(error);

      return jsonResponse({
        error: { message: "Failed to communicate with OpenAI." }
      }, 502);
    }
  },
};
