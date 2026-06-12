# Nova — AI Chatbot 🤖

A beautiful AI-powered chatbot built with Python, Flask, and Google's Gemini API.

![Python](https://img.shields.io/badge/Python-3.9+-blue?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.1-green?logo=flask&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_API-2.0_Flash-purple?logo=google&logoColor=white)

## Features

- 🧠 Powered by Google's Gemini 2.0 Flash model
- 💬 Conversational memory (remembers context within a session)
- 🎨 Beautiful glassmorphism dark UI with animations
- ⚡ Suggestion chips for quick prompts
- 📝 Markdown rendering (code blocks, bold, lists)
- 🗑️ Clear chat with smooth animations
- 📱 Fully responsive design

## Setup

### 1. Install dependencies

```bash
pip install -r requirements.txt
```

### 2. Get a Gemini API Key

1. Go to [Google AI Studio](https://aistudio.google.com/apikey)
2. Create a free API key

### 3. Create `.env` file

```bash
cp .env.example .env
```

Edit `.env` and paste your API key:

```
GEMINI_API_KEY=your_actual_api_key_here
```

### 4. Run the app

```bash
python app.py
```

Open **http://localhost:5000** in your browser 🚀

## Project Structure

```
python mini project/
├── app.py              # Flask backend + Gemini API integration
├── requirements.txt    # Python dependencies
├── .env.example        # Environment template
├── .env                # Your API key (create this)
├── templates/
│   └── index.html      # Chat UI template
└── static/
    ├── style.css       # Glassmorphism styles & animations
    └── script.js       # Client-side chat logic
```

## License

This project is open source. Have fun! 🎉
