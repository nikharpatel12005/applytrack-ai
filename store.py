import json
import os
import uuid

FILE = os.path.join(os.path.dirname(__file__), "..", ".local_apps.json")


def load_applications():
    if not os.path.exists(FILE):
        return []
    with open(FILE, "r") as f:
        return json.load(f)


def _save_all(apps):
    with open(FILE, "w") as f:
        json.dump(apps, f, indent=2)


def save_application(company, role, status="Applied", applied_date="2026-12-10", deadline="", user_id="user123"):
    apps = load_applications()
    app = {
        "user_id": user_id,
        "application_id": "app-" + uuid.uuid4().hex[:8],
        "company": company,
        "role": role,
        "status": status,
        "applied_date": applied_date,
        "deadline": deadline,
    }
    apps.append(app)
    _save_all(apps)
    return app


def list_applications(user_id="user123", status=None, search=None):
    apps = [a for a in load_applications() if a["user_id"] == user_id]
    if status:
        apps = [a for a in apps if a["status"] == status]
    if search:
        search = search.lower()
        apps = [a for a in apps if search in a["company"].lower() or search in a["role"].lower()]
    return apps


def update_application(application_id, updates, user_id="user123"):
    apps = load_applications()
    for app in apps:
        if app["application_id"] == application_id and app["user_id"] == user_id:
            app.update(updates)
            _save_all(apps)
            return app
    return None


def delete_application(application_id, user_id="user123"):
    apps = load_applications()
    new_apps = [a for a in apps if not (a["application_id"] == application_id and a["user_id"] == user_id)]
    if len(new_apps) == len(apps):
        return False
    _save_all(new_apps)
    return True


def get_dashboard(user_id="user123"):
    apps = list_applications(user_id)
    counts = {"Applied": 0, "Interview": 0, "Offer": 0, "Rejected": 0}
    for app in apps:
        if app["status"] in counts:
            counts[app["status"]] += 1
    upcoming = [a for a in apps if a.get("deadline")]
    upcoming.sort(key=lambda a: a["deadline"])
    return {
        "total": len(apps),
        "counts": counts,
        "upcoming_deadlines": upcoming,
    }