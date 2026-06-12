import os
import time
import re
from flask import Flask, render_template, request, jsonify, session
from google import genai
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.urandom(24)

# --- Gemini Client Setup ---
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY or GEMINI_API_KEY == "your_api_key_here":
    print("\n" + "=" * 60)
    print("⚠️  GEMINI API KEY NOT SET!")
    print("1. Get a free key at: https://aistudio.google.com/apikey")
    print("2. Create a .env file with: GEMINI_API_KEY=your_key")
    print("=" * 60 + "\n")

client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None

# --- System Prompt ---
SYSTEM_PROMPT = """You are Ultron, a friendly and helpful AI assistant. 
You are knowledgeable, witty, and concise. 
Keep responses short and conversational (2-4 sentences) unless the user asks for detailed explanations.
Use emojis sparingly to add personality.
If you don't know something, say so honestly."""

# In-memory chat history (per session, stored server-side for simplicity)
chat_histories = {}

# Models to try in order (fallback chain)
MODELS = ["gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-2.5-flash"]


@app.route("/")
def index():
    """Serve the chat UI."""
    session["chat_id"] = session.get("chat_id", os.urandom(8).hex())
    return render_template("index.html")


@app.route("/api/chat", methods=["POST"])
def chat():
    """Handle chat messages and return AI response."""
    if not client:
        return jsonify({"error": "Gemini API key not configured. Check your .env file."}), 500

    data = request.get_json()
    user_message = data.get("message", "").strip()

    if not user_message:
        return jsonify({"error": "Empty message"}), 400

    chat_id = session.get("chat_id", "default")

    # Build conversation history for context
    if chat_id not in chat_histories:
        chat_histories[chat_id] = []

    chat_histories[chat_id].append({"role": "user", "text": user_message})

    # Build contents for Gemini (include history for context)
    contents = []
    for msg in chat_histories[chat_id][-20:]:  # Keep last 20 messages for context
        role = "user" if msg["role"] == "user" else "model"
        contents.append({"role": role, "parts": [{"text": msg["text"]}]})

    # Try each model (no waiting — fail fast, try next model)
    for model_name in MODELS:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config={
                    "system_instruction": SYSTEM_PROMPT,
                    "temperature": 0.8,
                    "max_output_tokens": 1024,
                },
            )

            ai_text = response.text

            # Store assistant response in history
            chat_histories[chat_id].append({"role": "assistant", "text": ai_text})

            return jsonify({"reply": ai_text})

        except Exception as e:
            error_msg = str(e)

            if "API_KEY_INVALID" in error_msg or "PERMISSION_DENIED" in error_msg:
                return jsonify({"error": "Invalid API key. Please check your GEMINI_API_KEY."}), 401

            if "RESOURCE_EXHAUSTED" in error_msg or "429" in error_msg:
                print(f"⏳ Rate limited on {model_name}, trying next model...")
                continue

            if "NOT_FOUND" in error_msg or "404" in error_msg:
                print(f"⚠️ {model_name} not available, trying next model...")
                continue

            return jsonify({"error": f"Something went wrong: {error_msg}"}), 500

    # All models rate-limited — return instantly with friendly message
    return jsonify({
        "error": "⏳ Rate limit reached! The free tier allows ~15 requests/min. Please wait a moment and try again."
    }), 429


@app.route("/api/clear", methods=["POST"])
def clear_chat():
    """Clear the chat history for the current session."""
    chat_id = session.get("chat_id", "default")
    chat_histories.pop(chat_id, None)
    return jsonify({"status": "cleared"})


if __name__ == "__main__":
    print("\n🤖 Ultron Chatbot is running!")
    print("🌐 Local:  http://localhost:8080")
    print("📡 Network: http://0.0.0.0:8080\n")
    app.run(debug=True, port=8080, host="0.0.0.0")
