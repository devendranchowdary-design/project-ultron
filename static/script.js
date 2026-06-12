/**
 * Nova Chatbot — Client-side Logic
 * Handles message sending, UI updates, auto-resizing textarea,
 * voice input (Speech Recognition), and voice output (Speech Synthesis).
 */

// --- DOM Elements ---
const chatMessages = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const clearBtn = document.getElementById("clear-btn");
const welcomeScreen = document.getElementById("welcome-screen");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const micBtn = document.getElementById("mic-btn");
const voiceToggleBtn = document.getElementById("voice-toggle-btn");
const voiceIconOn = document.getElementById("voice-icon-on");
const voiceIconOff = document.getElementById("voice-icon-off");

let isWaiting = false;

// ============================================================
// VOICE INPUT — Speech Recognition (like speech_recognition)
// ============================================================

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isRecording = false;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let finalTranscript = "";

    recognition.addEventListener("start", () => {
        isRecording = true;
        micBtn.classList.add("recording");
        statusDot.classList.add("listening");
        statusText.classList.add("listening");
        statusText.textContent = "Listening...";
        messageInput.placeholder = "Listening...";
        finalTranscript = "";
    });

    recognition.addEventListener("result", (e) => {
        let interim = "";
        finalTranscript = "";
        for (let i = 0; i < e.results.length; i++) {
            const transcript = e.results[i][0].transcript;
            if (e.results[i].isFinal) {
                finalTranscript += transcript;
            } else {
                interim += transcript;
            }
        }
        // Show live transcription in the input
        messageInput.value = finalTranscript || interim;
        messageInput.style.height = "auto";
        messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + "px";
        sendBtn.classList.toggle("active", messageInput.value.trim().length > 0);
    });

    recognition.addEventListener("end", () => {
        isRecording = false;
        micBtn.classList.remove("recording");
        statusDot.classList.remove("listening");
        statusText.classList.remove("listening");
        statusText.textContent = "Online";
        messageInput.placeholder = "Type or speak a message...";

        // Auto-send if we got a final result
        if (finalTranscript.trim()) {
            messageInput.value = finalTranscript.trim();
            sendBtn.classList.add("active");
            chatForm.dispatchEvent(new Event("submit"));
        }
    });

    recognition.addEventListener("error", (e) => {
        isRecording = false;
        micBtn.classList.remove("recording");
        statusDot.classList.remove("listening");
        statusText.classList.remove("listening");
        statusText.textContent = "Online";
        messageInput.placeholder = "Type or speak a message...";

        if (e.error === "not-allowed") {
            appendMessage("bot", "🎤 Microphone access denied. Please allow microphone permissions in your browser settings.", true);
        } else if (e.error !== "aborted" && e.error !== "no-speech") {
            console.warn("Speech recognition error:", e.error);
        }
    });

    // Mic button click handler
    micBtn.addEventListener("click", () => {
        if (isWaiting) return;
        if (isRecording) {
            recognition.stop();
        } else {
            // Stop any ongoing speech output first
            speechSynthesis.cancel();
            recognition.start();
        }
    });
} else {
    // Speech Recognition not supported — disable mic
    micBtn.disabled = true;
    micBtn.style.opacity = "0.3";
    micBtn.style.cursor = "not-allowed";
    micBtn.title = "Voice input not supported in this browser";
}


// ============================================================
// VOICE OUTPUT — Speech Synthesis (like pyttsx3)
// ============================================================

let voiceOutputEnabled = false;
let currentUtterance = null;

// Toggle voice output on/off
voiceToggleBtn.addEventListener("click", () => {
    voiceOutputEnabled = !voiceOutputEnabled;
    voiceToggleBtn.classList.toggle("voice-active", voiceOutputEnabled);
    voiceIconOn.style.display = voiceOutputEnabled ? "block" : "none";
    voiceIconOff.style.display = voiceOutputEnabled ? "none" : "block";

    if (!voiceOutputEnabled) {
        speechSynthesis.cancel();
    }
});

/**
 * Speak text aloud using the browser's Speech Synthesis API.
 * Highlights the message bubble while speaking.
 */
function speakText(text, bubbleEl) {
    if (!voiceOutputEnabled || !window.speechSynthesis) return;

    // Cancel any ongoing speech
    speechSynthesis.cancel();

    // Strip markdown/HTML for clean speech
    const cleanText = text
        .replace(/```[\s\S]*?```/g, "... code block ...") // Replace code blocks
        .replace(/`([^`]+)`/g, "$1")                       // Inline code
        .replace(/\*\*(.+?)\*\*/g, "$1")                   // Bold
        .replace(/\*(.+?)\*/g, "$1")                        // Italic
        .replace(/[#*_~`>]/g, "")                           // Other markdown
        .replace(/\n+/g, ". ")                              // Newlines to pauses
        .trim();

    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Try to pick a good voice
    const voices = speechSynthesis.getVoices();
    const preferredVoice = voices.find(v =>
        v.name.includes("Samantha") ||
        v.name.includes("Google") ||
        v.name.includes("Microsoft Zira") ||
        (v.lang.startsWith("en") && v.localService)
    ) || voices.find(v => v.lang.startsWith("en")) || voices[0];

    if (preferredVoice) {
        utterance.voice = preferredVoice;
    }

    currentUtterance = utterance;

    // Highlight bubble while speaking
    if (bubbleEl) {
        bubbleEl.classList.add("speaking");

        // Add stop button
        const stopBtn = document.createElement("button");
        stopBtn.className = "stop-speak-btn";
        stopBtn.innerHTML = "⬛ Stop";
        stopBtn.addEventListener("click", () => {
            speechSynthesis.cancel();
        });
        bubbleEl.appendChild(stopBtn);

        utterance.addEventListener("end", () => {
            bubbleEl.classList.remove("speaking");
            stopBtn.remove();
            currentUtterance = null;
        });

        utterance.addEventListener("error", () => {
            bubbleEl.classList.remove("speaking");
            stopBtn.remove();
            currentUtterance = null;
        });
    }

    speechSynthesis.speak(utterance);
}

// Ensure voices are loaded (some browsers load them asynchronously)
if (window.speechSynthesis) {
    speechSynthesis.getVoices();
    speechSynthesis.addEventListener("voiceschanged", () => {
        speechSynthesis.getVoices();
    });
}


// ============================================================
// CHAT LOGIC (unchanged core, with voice hooks added)
// ============================================================

// --- Auto-resize textarea ---
messageInput.addEventListener("input", () => {
    messageInput.style.height = "auto";
    messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + "px";
    sendBtn.classList.toggle("active", messageInput.value.trim().length > 0);
});

// --- Send on Enter (Shift+Enter for newline) ---
messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (!isWaiting && messageInput.value.trim()) {
            chatForm.dispatchEvent(new Event("submit"));
        }
    }
});

// --- Suggestion chips ---
document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
        const message = chip.dataset.message;
        messageInput.value = message;
        sendBtn.classList.add("active");
        chatForm.dispatchEvent(new Event("submit"));
    });
});

// --- Send message ---
chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const message = messageInput.value.trim();
    if (!message || isWaiting) return;

    // Stop any ongoing speech when user sends a new message
    speechSynthesis.cancel();

    // Hide welcome screen
    if (welcomeScreen) {
        welcomeScreen.style.display = "none";
    }

    // Add user message
    appendMessage("user", message);
    messageInput.value = "";
    messageInput.style.height = "auto";
    sendBtn.classList.remove("active");

    // Show typing indicator
    setThinking(true);
    const typingEl = showTypingIndicator();

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message }),
        });

        const data = await response.json();

        // Remove typing indicator
        typingEl.remove();
        setThinking(false);

        if (data.error) {
            appendMessage("bot", data.error, true);
        } else {
            const bubbleEl = appendMessage("bot", data.reply);
            // Auto-speak the response if voice output is enabled
            if (bubbleEl) {
                speakText(data.reply, bubbleEl);
            }
        }
    } catch (err) {
        typingEl.remove();
        setThinking(false);
        appendMessage("bot", "Connection error. Make sure the server is running.", true);
    }
});

// --- Clear chat ---
clearBtn.addEventListener("click", async () => {
    // Stop any speech
    speechSynthesis.cancel();

    if (chatMessages.querySelectorAll(".message-row").length === 0) {
        clearBtn.classList.add("shake");
        setTimeout(() => clearBtn.classList.remove("shake"), 300);
        return;
    }

    // Fade out messages
    const messages = chatMessages.querySelectorAll(".message-row");
    messages.forEach((msg, i) => {
        msg.style.transition = `opacity 200ms ${i * 30}ms, transform 200ms ${i * 30}ms`;
        msg.style.opacity = "0";
        msg.style.transform = "scale(0.95)";
    });

    setTimeout(async () => {
        // Remove all messages
        chatMessages.querySelectorAll(".message-row").forEach((m) => m.remove());

        // Show welcome screen again
        if (welcomeScreen) {
            welcomeScreen.style.display = "flex";
            welcomeScreen.style.animation = "fadeInUp 400ms ease";
        }

        // Clear server-side history
        await fetch("/api/clear", { method: "POST" });
    }, messages.length * 30 + 250);
});

// --- Append a message to the chat (returns the bubble element for bot messages) ---
function appendMessage(role, text, isError = false) {
    const row = document.createElement("div");
    row.className = `message-row ${role}`;

    const avatar = document.createElement("div");
    avatar.className = "msg-avatar";
    avatar.textContent = role === "user" ? "Y" : "✦";

    const bubble = document.createElement("div");
    bubble.className = `message-bubble${isError ? " error-bubble" : ""}`;

    if (role === "bot" && !isError) {
        bubble.innerHTML = formatMarkdown(text);
    } else {
        bubble.textContent = text;
    }

    // Timestamp
    const time = document.createElement("div");
    time.className = "msg-time";
    time.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const content = document.createElement("div");
    content.appendChild(bubble);
    content.appendChild(time);

    row.appendChild(avatar);
    row.appendChild(content);

    chatMessages.appendChild(row);
    scrollToBottom();

    // Return the bubble element so callers can use it (e.g., for speaking)
    return role === "bot" && !isError ? bubble : null;
}

// --- Show typing indicator ---
function showTypingIndicator() {
    const row = document.createElement("div");
    row.className = "message-row bot";

    const avatar = document.createElement("div");
    avatar.className = "msg-avatar";
    avatar.textContent = "✦";

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";

    const typing = document.createElement("div");
    typing.className = "typing-indicator";
    typing.innerHTML = `
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
    `;

    bubble.appendChild(typing);
    row.appendChild(avatar);
    row.appendChild(bubble);

    chatMessages.appendChild(row);
    scrollToBottom();
    return row;
}

// --- Set thinking state ---
function setThinking(thinking) {
    isWaiting = thinking;
    statusDot.classList.toggle("thinking", thinking);
    statusText.classList.toggle("thinking", thinking);
    statusText.textContent = thinking ? "Thinking..." : "Online";
    messageInput.disabled = thinking;
}

// --- Scroll to bottom ---
function scrollToBottom() {
    requestAnimationFrame(() => {
        chatMessages.scrollTo({
            top: chatMessages.scrollHeight,
            behavior: "smooth",
        });
    });
}

// --- Basic Markdown formatter ---
function formatMarkdown(text) {
    let html = text;

    // Code blocks (```)
    html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
        return `<pre><code>${escapeHtml(code.trim())}</code></pre>`;
    });

    // Inline code (`)
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

    // Bold (**text**)
    html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

    // Italic (*text*)
    html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");

    // Unordered lists
    html = html.replace(/^[*-] (.+)$/gm, "<li>$1</li>");
    html = html.replace(/(<li>.*<\/li>\n?)+/g, "<ul>$&</ul>");

    // Ordered lists
    html = html.replace(/^\d+\. (.+)$/gm, "<li>$1</li>");

    // Line breaks → paragraphs
    html = html
        .split(/\n{2,}/)
        .map((p) => {
            p = p.trim();
            if (
                p.startsWith("<pre>") ||
                p.startsWith("<ul>") ||
                p.startsWith("<ol>") ||
                p.startsWith("<li>")
            ) {
                return p;
            }
            return `<p>${p.replace(/\n/g, "<br>")}</p>`;
        })
        .join("");

    return html;
}

// --- Escape HTML ---
function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

// --- Focus input on load ---
messageInput.focus();
