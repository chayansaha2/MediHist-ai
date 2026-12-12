# MediHist-ai 🩺

**All Your Medical History, Organized by AI.**

MediHist-ai is a full-stack personal health record (PHR) assistant that turns scattered prescriptions and lab reports (English & Bengali) into a structured, searchable medical timeline—complete with a bilingual AI chat assistant and a secure, read-only Doctor Portal.

---

## 🌐 Live Demo

- **Frontend (Vercel):** https://medi-hist-ai.vercel.app/
- **Backend API (Render):** https://medihist-ai.onrender.com
- **API Docs (Swagger UI):** https://medihist-ai.onrender.com/docs

> **Note:** The backend runs on Render's free tier, so the first request after 15 minutes of inactivity may take **30–60 seconds** to wake up. Because Render's free tier blocks outbound SMTP ports, the **Doctor Portal** automatically provides an on-screen fallback OTP (**Fill Code**) so reviewers can test the read-only portal immediately.

---

## ✨ Key Features

- **Multi-File Upload & AI OCR:** Batch upload prescriptions and lab reports (JPG, PNG, WebP, PDF) sequentially—including mixed English and Bengali documents—using Google Gemini.
- **Auto-Linked Pending Tests:** Tracks tests advised in prescriptions and helps link them with incoming lab reports.
- **Day-Wise Medical Timeline:** Groups records chronologically by visit date for quick review.
- **Original Document Viewer:** Inspect uploaded prescriptions and PDFs directly via Supabase signed URLs in **Single** or **Side-by-Side** mode.
- **Bilingual AI Chat (English / বাংলা):** Ask questions about past visits, medications, abnormal values, and pending tests grounded strictly in uploaded records.
- **AI Health Summary:** Generates a concise overview of longitudinal patient history.
- **Read-Only Doctor Portal:** Share medical history safely using a unique handle (e.g., `@username`) and 6-digit OTP verification—no password sharing required.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js, TypeScript, Tailwind CSS |
| **Backend** | FastAPI, Python, Uvicorn |
| **Database & Storage** | Supabase (PostgreSQL + Storage) |
| **AI & OCR** | Google Gemini API |
| **Auth / OTP Delivery** | Gmail SMTP (with Demo/Fallback OTP mode) |
| **Deployment** | Vercel (Frontend), Render (Backend) |

---

## 📂 Project Structure

```text
MediHist-ai/
├── backend/
│   ├── app/
│   │   ├── api/            # Route handlers (e.g., Doctor OTP portal)
│   │   ├── core/           # Configuration & settings
│   │   ├── models/         # Pydantic schemas
│   │   ├── services/       # OCR, database, and Supabase storage services
│   │   └── main.py         # FastAPI entry point & CORS middleware
│   └── requirements.txt
└── frontend/               # Next.js App Router web application
```

---

## ⚙️ Local Setup

### 1. Clone the repository
```bash
git clone [https://github.com/chayansaha2/MediHist-ai.git](https://github.com/chayansaha2/MediHist-ai.git)
cd MediHist-ai
```

### 2. Backend (`FastAPI`)
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Create a `backend/.env` file:
```env
GEMINI_API_KEY=your_gemini_api_key
SUPABASE_URL=your_supabase_project_url
SUPABASE_KEY=your_supabase_key
SMTP_EMAIL=your_gmail_address
SMTP_APP_PASSWORD=your_16_char_gmail_app_password
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
```

Start the server:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Frontend (`Next.js`)
```bash
cd ../frontend
npm install
```

Create a `frontend/.env.local` file:
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Run the dev server:
```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## ⚠️ Disclaimer

MediHist-ai is an AI assistant built strictly for organizing and summarizing uploaded medical records. Automated outputs are **not** a medical diagnosis. Always consult a qualified healthcare professional.
