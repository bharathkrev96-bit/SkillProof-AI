"""Create demo accounts and sample records for local testing.

Run from the backend folder:
    python -m app.seed

Demo data is clearly synthetic. No evidence is marked ADMIN_VERIFIED by this script;
use the administrator account to review and verify evidence through the real workflow.
"""

from datetime import date

from app.core.security import hash_password
from app.database.session import SessionLocal, init_db
from app.models import CandidateProfile, Evidence, Job, JobSkill, RecruiterProfile, Skill, User
from app.services.ai_service import run_ai_analysis
from app.services.common import create_notification
from app.services.scoring_service import compute_score, get_or_create_config
from app.services.skills_engine import seed_skill_catalog

DEMO_PASSWORD_CANDIDATE = "Candidate@123"
DEMO_PASSWORD_RECRUITER = "Recruiter@123"
DEMO_PASSWORD_ADMIN = "Admin@123"


def _skill_id_map(db) -> dict[str, int]:
    return {skill.name.lower(): skill.id for skill in db.query(Skill).all()}


def _new_user(db, email: str, password: str, role: str) -> User:
    user = User(email=email, password_hash=hash_password(password), role=role, is_active=True)
    db.add(user)
    db.flush()
    return user


def _job(db, recruiter: User, title: str, company: str, description: str, location: str, job_type: str, exp_min: int, exp_max: int, skills: list[str]) -> Job:
    job = Job(
        recruiter_id=recruiter.id,
        title=title,
        company=company,
        description=description,
        location=location,
        job_type=job_type,
        experience_min=exp_min,
        experience_max=exp_max,
        required_skills=skills,
    )
    db.add(job)
    db.flush()
    catalog = _skill_id_map(db)
    for name in skills:
        key = name.lower()
        db.add(JobSkill(job_id=job.id, skill_id=catalog.get(key), skill_name=name, normalized_name=key, required=True))
    return job


def seed() -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_skill_catalog(db)
        get_or_create_config(db)

        if not db.query(User).filter(User.email == "admin@skillproof.ai").first():
            admin = _new_user(db, "admin@skillproof.ai", DEMO_PASSWORD_ADMIN, "admin")
            create_notification(
                db, admin.id, "Administrator account ready",
                "Review evidence, manage verification and configure scoring from this dashboard.", "info", "/admin/overview",
            )

        if not db.query(User).filter(User.email == "recruiter@skillproof.ai").first():
            recruiter = _new_user(db, "recruiter@skillproof.ai", DEMO_PASSWORD_RECRUITER, "recruiter")
            db.add(
                RecruiterProfile(
                    user_id=recruiter.id,
                    full_name="Meera Nair",
                    company="TalentBridge Labs",
                    designation="Early Talent Lead",
                    phone="+91 90000 20002",
                )
            )
            db.flush()
            _job(
                db, recruiter, "Junior Backend Engineer", "TalentBridge Labs",
                "Build and maintain REST APIs with Python and FastAPI. Write SQL queries, add tests and work with Docker in a small product team. You will ship features with senior review and document your work clearly.",
                "Bengaluru (Hybrid)", "Full-time", 0, 2, ["Python", "FastAPI", "SQL", "REST APIs", "Docker", "Git"],
            )
            _job(
                db, recruiter, "Associate Data Analyst", "Northstar Retail Group",
                "Turn operational data into clear decisions. Use SQL and Python for analysis, build dashboards in Power BI and present findings to non-technical teams. Evidence of real analysis work matters more than college name.",
                "Remote", "Full-time", 0, 2, ["SQL", "Python", "Data Analysis", "Power BI", "Excel", "Communication"],
            )
            create_notification(
                db, recruiter.id, "Welcome to SkillProof AI",
                "Create a job and browse the blind candidate pool. Request an identity reveal only when it is justified.", "success", "/recruiter/jobs",
            )

        if not db.query(User).filter(User.email == "candidate@skillproof.ai").first():
            user = _new_user(db, "candidate@skillproof.ai", DEMO_PASSWORD_CANDIDATE, "candidate")
            profile = CandidateProfile(
                user_id=user.id,
                public_id="SP-DEMO2026",
                full_name="Aarav Sharma",
                headline="Final-year Computer Science student building evidence-backed web products",
                phone="+91 90000 10001",
                location="Pune, Maharashtra",
                career_objective="Join a product engineering team where I can build reliable backend services, learn from code review and prove my skills through real shipped work.",
                education="Savitribai Phule Pune University",
                degree="B.Tech",
                department="Computer Science and Engineering",
                graduation_year=2026,
                technical_skills=["Python", "FastAPI", "React", "TypeScript", "SQL", "PostgreSQL", "Docker", "Git", "REST APIs"],
                soft_skills=["Communication", "Teamwork", "Problem Solving"],
                github_url="https://github.com/example-aarav",
                linkedin_url="https://linkedin.com/in/example-aarav",
                portfolio_url="https://example.com/aarav-portfolio",
            )
            db.add(profile)
            db.flush()
            db.add_all(
                [
                    Evidence(
                        candidate_id=profile.id,
                        title="Campus lost-and-found web application",
                        category="Projects",
                        description=(
                            "Built a full-stack lost-and-found portal for my campus with a React and TypeScript frontend and a FastAPI backend. "
                            "Students can post found items, upload a photo and search by category. I designed a PostgreSQL schema, added JWT login, "
                            "wrote pytest tests for the claim workflow and documented the local Docker setup. The pilot handled 140 test listings "
                            "during a two-week class trial and reduced manual searching for the student council."
                        ),
                        skills=["Python", "FastAPI", "React", "TypeScript", "PostgreSQL", "Docker", "REST APIs", "Git"],
                        date=date(2025, 11, 20),
                        external_url="https://example.com/lost-and-found",
                        verification_status="SELF_REPORTED",
                        source="manual",
                    ),
                    Evidence(
                        candidate_id=profile.id,
                        title="Smart India Hackathon internal round - public transport tracker",
                        category="Hackathons",
                        description=(
                            "Worked in a team of four for a 36-hour hackathon. I built the FastAPI endpoints that estimated bus arrival windows from "
                            "sample GPS data and made a React dashboard that refreshed every 30 seconds. We presented a working prototype to two "
                            "faculty mentors. My main contribution was the backend API, data cleaning in Python and the final technical demonstration."
                        ),
                        skills=["Python", "FastAPI", "React", "REST APIs", "Teamwork", "Communication"],
                        date=date(2025, 9, 14),
                        verification_status="SELF_REPORTED",
                        source="manual",
                    ),
                    Evidence(
                        candidate_id=profile.id,
                        title="Web development internship at a local startup",
                        category="Internships",
                        description=(
                            "Completed a six-week summer internship with a small logistics startup. I added invoice filters to an internal dashboard, "
                            "fixed accessibility issues in forms and wrote SQL reports used by the operations team. I used Git for daily commits, "
                            "joined code reviews and documented setup steps in the team wiki. The supervisor confirmed completion in my internship certificate."
                        ),
                        date=date(2025, 7, 31),
                        skills=["SQL", "Git", "Communication", "Problem Solving"],
                        verification_status="SELF_REPORTED",
                        source="manual",
                    ),
                ]
            )
            db.flush()
            run_ai_analysis(db, profile, commit=False)
            compute_score(db, profile, record_history=True, commit=False)
            create_notification(
                db, user.id, "Welcome to SkillProof AI",
                "Complete your profile, add evidence and analyse a GitHub repository to build your Proof-of-Work score.", "success", "/candidate/profile",
            )
            create_notification(
                db, user.id, "Demo evidence loaded",
                "Three synthetic evidence records were added for local testing. They are Self-Reported and not verified.", "info", "/candidate/evidence",
            )

        if not db.query(User).filter(User.email == "rohan@skillproof.ai").first():
            user = _new_user(db, "rohan@skillproof.ai", DEMO_PASSWORD_CANDIDATE, "candidate")
            profile = CandidateProfile(
                user_id=user.id,
                public_id="SP-DEMO2027",
                full_name="Rohan Verma",
                headline="Data analyst focused on clear dashboards and reliable SQL",
                phone="+91 90000 10002",
                location="Hyderabad, Telangana",
                career_objective="Start as an associate data analyst and build decision tools from messy real-world data.",
                education="Osmania University",
                degree="B.Sc.",
                department="Statistics",
                graduation_year=2025,
                technical_skills=["SQL", "Python", "Pandas", "Power BI", "Excel", "Data Analysis", "Data Visualization"],
                soft_skills=["Communication", "Problem Solving", "Time Management"],
                linkedin_url="https://linkedin.com/in/example-rohan",
                portfolio_url="https://example.com/rohan-portfolio",
            )
            db.add(profile)
            db.flush()
            db.add_all(
                [
                    Evidence(
                        candidate_id=profile.id,
                        title="Retail sales analysis for a family store",
                        category="Projects",
                        description=(
                            "Analysed two years of anonymised sales records for a local stationery store using SQL and Python with Pandas. "
                            "Cleaned duplicate invoices, built monthly revenue and stock-turn reports, and created a Power BI dashboard with five views. "
                            "The owner used the findings to reduce slow-moving stock before the new academic term."
                        ),
                        skills=["SQL", "Python", "Pandas", "Power BI", "Data Analysis", "Data Visualization"],
                        date=date(2025, 10, 5),
                        external_url="https://example.com/retail-analysis",
                        verification_status="SELF_REPORTED",
                        source="manual",
                    ),
                    Evidence(
                        candidate_id=profile.id,
                        title="Data analytics virtual internship certificate",
                        category="Certifications",
                        description=(
                            "Completed a self-paced data analytics program with modules on SQL joins, spreadsheet modelling, data cleaning and dashboard design. "
                            "The final assessment required a customer segmentation analysis and a presentation of recommendations. Certificate issued in 2025."
                        ),
                        skills=["SQL", "Excel", "Data Analysis", "Communication"],
                        date=date(2025, 4, 18),
                        verification_status="SELF_REPORTED",
                        source="manual",
                    ),
                ]
            )
            db.flush()
            run_ai_analysis(db, profile, commit=False)
            compute_score(db, profile, record_history=True, commit=False)
            create_notification(
                db, user.id, "Welcome to SkillProof AI",
                "Complete your profile, add evidence and analyse a GitHub repository to build your Proof-of-Work score.", "success", "/candidate/profile",
            )

        if not db.query(User).filter(User.email == "newgrad@skillproof.ai").first():
            user = _new_user(db, "newgrad@skillproof.ai", DEMO_PASSWORD_CANDIDATE, "candidate")
            profile = CandidateProfile(
                user_id=user.id,
                public_id="SP-DEMO2028",
                full_name="Sana Khan",
                headline="",
                location="Bhopal, Madhya Pradesh",
                education="Regional Institute of Technology",
                degree="B.E.",
                department="Information Technology",
                graduation_year=2026,
                technical_skills=["Java", "SQL", "Git"],
                soft_skills=[],
            )
            db.add(profile)
            db.flush()
            run_ai_analysis(db, profile, commit=False)
            compute_score(db, profile, record_history=True, commit=False)
            create_notification(
                db, user.id, "Welcome to SkillProof AI",
                "Your profile is started. Add evidence to move your Proof-of-Work score above zero.", "info", "/candidate/evidence",
            )

        db.commit()
        print("Seed complete. Demo accounts:")
        print("  Admin:     admin@skillproof.ai / Admin@123")
        print("  Recruiter: recruiter@skillproof.ai / Recruiter@123")
        print("  Candidate: candidate@skillproof.ai / Candidate@123  (Aarav Sharma, 3 evidence records)")
        print("  Candidate: rohan@skillproof.ai / Candidate@123      (Rohan Verma, 2 evidence records)")
        print("  Candidate: newgrad@skillproof.ai / Candidate@123    (Sana Khan, no evidence)")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
