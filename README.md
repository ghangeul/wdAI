# wdAI 我的爱 — Daily AI Companion for Singapore Seniors

**Live Demo (Google Cloud Run · Singapore `asia-southeast1`):**
https://wdai-230321997021.asia-southeast1.run.app

**wdAI 我的爱** is a voice-first, zero-clutter web app designed to help seniors in Singapore naturally **use and learn AI** through their everyday daily rhythm — with 2–3 large tactile buttons per screen, zero typing required, and support for **English / Singlish, 华语 (Simplified Chinese), Bahasa Melayu, and தமிழ் (Tamil)**.

## Key Features
- **Senior-First Accessibility:** 1-tap **A+ Larger Text**, **🐢 Slow Voice**, 4 Singapore languages with synchronized translated audio read-aloud, and 2 always-ready bottom buttons (**🎙️ Press to Talk** & **📷 Snap Photo**).
- **🌅 7:30 AM — Morning Warm-Up:** 3 physiotherapist-recommended seated warm-ups with official Singapore public hospital video guides (**TTSH, SGH, CGH**) + safe AI adaptation for stiff knees/shoulders.
- **💧 10:00 AM — Mid-Morning Hydration & SG News:** Hydration tracker + live **3 latest CNA Singapore** stories (auto-translated to English / 简体中文 / Melayu / தமிழ் & read aloud) and **2 latest Zaobao Singapore** stories with 1-tap audio playback.
- **🍜 12:00 PM — Healthy Hawker Lunch:** Neighbourhood- and diet-tailored Singapore hawker dishes with real dish thumbnails, healthier ordering tips, and voice read-aloud.
- **🎵 2:00 PM — After-Lunch Calm & Edutainment:** Built-in calming meditation soundscape, 2-minute guided breathing, Singapore Kopi Lingo story, and relaxing video clip.
- **🎬 4:00 PM — Once upon a time .. (From Story to Video):** 3 1-tap story templates that turn a senior's spoken memory into a playable & downloadable **12-second animated video clip** — narrated in their **own 10-second recorded voice sample** (or default narration in their chosen language).
- **🎙️ 7:00 PM — Evening Dinner & Bedtime:** Snap/upload a dinner photo for a **🩺 Dietician's 1-Line Nutrition Comment** + a **30-second Local Radio DJ Mini-Podcast** (*Makan Wise 95.8 FM — DJ Kaki*), followed by an End-of-Day Summary, calming meditation music, and a 1-minute Goodnight Breathing Guide.

## Run Locally or Deploy to Google Cloud Run
```bash
# Deploy to Google Cloud Run (Singapore)
gcloud run deploy wdai --source . --region asia-southeast1 --allow-unauthenticated
```
