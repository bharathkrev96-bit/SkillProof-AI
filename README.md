# SkillProof AI 🚀
### AI-Powered Skill Verification & Talent Intelligence Platform

SkillProof AI is an AI-powered platform designed to make skill verification more transparent, reliable, and evidence-driven. It helps candidates showcase their verified skills, recruiters discover suitable talent, and administrators manage evidence verification through a centralized platform.

## 🎯 Problem Statement

Traditional hiring processes often depend heavily on resumes and self-reported skills. This makes it difficult for recruiters to accurately evaluate a candidate's actual capabilities.

SkillProof AI addresses this challenge by connecting skills with supporting evidence, AI-assisted evaluation, and structured verification workflows.

## 💡 Our Solution

SkillProof AI provides a unified platform where:

- **Candidates** build skill profiles and submit evidence.
- **AI** assists with skill analysis, scoring, and skill-gap identification.
- **Recruiters** discover, compare, and shortlist suitable candidates.
- **Administrators** review evidence and manage verification workflows.

## ✨ Key Features

### 👨‍🎓 Candidate Module
- Candidate registration and authentication.
- Profile and skill management.
- Evidence submission and tracking.
- AI-powered skill analysis.
- Skill-gap identification.
- GitHub profile integration.
- Skill score and digital skill passport.
- Notifications and account settings.

### 🏢 Recruiter Module
- Recruiter dashboard.
- Candidate discovery and filtering.
- Candidate profile and evidence review.
- Candidate comparison.
- Job management.
- Shortlisting and recruiter notes.

### 🛡️ Admin Module
- Administrative dashboard.
- Evidence verification management.
- Flagged evidence review.
- User management.
- Verification history.
- Audit logs.
- Certificate management.
- Scoring configuration.
- Reveal request management.

### 🤖 AI Capabilities
- AI-assisted skill analysis.
- Skill scoring support.
- Skill-gap analysis.
- Candidate matching support.
- Optional local AI model integration through Ollama.

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| Database | SQLite, SQLAlchemy |
| Database Migrations | Alembic |
| Authentication | JWT |
| Password Security | PBKDF2 |
| AI Integration | Ollama |
| Testing | Pytest |

## 🏗️ Project Architecture

```text
SkillProof-AI/
│
├── backend/
│   ├── alembic/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── database/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── services/
│   ├── tests/
│   ├── requirements.txt
│   └── alembic.ini
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── types/
│   ├── package.json
│   └── vite.config.ts
│
└── README.md
```

## ⚙️ Installation & Setup

### Prerequisites

- Python 3.11+
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/bharathkrev96-bit/SkillProof-AI.git
cd SkillProof-AI
```

### 2. Backend Setup

```bash
cd backend
python -m venv venv
```

Activate the virtual environment.

**Windows PowerShell:**

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure environment variables using a `.env` file inside the `backend` directory.

Example:

```env
JWT_SECRET=replace-with-a-strong-random-secret
DATABASE_URL=sqlite:///./skillproof.db
```

For production, use a securely generated JWT secret and a persistent database.

Start the backend:

```bash
uvicorn app.main:app --reload
```

Backend API:

`http://127.0.0.1:8000`

API documentation:

`http://127.0.0.1:8000/docs`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file based on `.env.example`:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

Frontend:

`http://localhost:5173`

## 🧪 Testing

Run backend tests:

```bash
cd backend
pytest
```

## 🔐 Security Notes

- Passwords are hashed before storage.
- JWT-based authentication protects application routes.
- Environment variables are used for sensitive configuration.
- Uploaded evidence and local database files should not be committed to public repositories.
- Configure a unique JWT secret before production deployment.
- Demo credentials must never be reused in production.

## 🚀 Future Enhancements

- Advanced AI-based skill assessment.
- More comprehensive GitHub activity analysis.
- Improved candidate recommendation algorithms.
- Additional evidence validation mechanisms.
- Cloud database integration.
- Enhanced analytics and reporting.
- Production-ready deployment and monitoring.

## 👨‍💻 Project Information

**Project:** SkillProof AI  
**Category:** Artificial Intelligence | Recruitment Technology | EdTech  
**Repository:** [GitHub – SkillProof AI](https://github.com/bharathkrev96-bit/SkillProof-AI)

## 📜 License

This project is currently available for educational and demonstration purposes. Add an appropriate open-source license before granting broader reuse permissions.

---

**SkillProof AI — Turning Skills into Verifiable Proof.**
