import os
from flask import Flask, render_template, request, jsonify
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure, OperationFailure
from dotenv import load_dotenv
from datetime import datetime
import re

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY", "supersecretkey123")

# ── MongoDB connection ──────────────────────────────────────────────────────
MONGO_URI        = os.getenv("MONGO_URI")
MONGO_DB         = os.getenv("MONGO_DB", "formdb")
MONGO_COLLECTION = os.getenv("MONGO_COLLECTION", "submissions")

try:
    client     = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    client.admin.command("ping")          # verify connection
    db         = client[MONGO_DB]
    collection = db[MONGO_COLLECTION]
    print("[OK] Connected to MongoDB Atlas successfully!")
except (ConnectionFailure, OperationFailure) as exc:
    print(f"[ERROR] MongoDB connection failed: {exc}")
    client = db = collection = None


# ── Helpers ─────────────────────────────────────────────────────────────────
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
PHONE_RE = re.compile(r"^\+?[\d\s\-().]{7,20}$")


def validate(name: str, email: str, number: str) -> list[str]:
    errors = []
    if not name or len(name.strip()) < 2:
        errors.append("Name must be at least 2 characters.")
    if not email or not EMAIL_RE.match(email.strip()):
        errors.append("Please enter a valid email address.")
    if not number or not PHONE_RE.match(number.strip()):
        errors.append("Please enter a valid phone number.")
    return errors


# ── Routes ───────────────────────────────────────────────────────────────────
@app.route("/")
def index():
    return render_template("index.html")


@app.route("/submit", methods=["POST"])
def submit():
    data = request.get_json(silent=True) or {}

    name   = data.get("name", "").strip()
    email  = data.get("email", "").strip()
    number = data.get("number", "").strip()

    # Validation
    errors = validate(name, email, number)
    if errors:
        return jsonify({"success": False, "errors": errors}), 400

    if collection is None:
        return jsonify({"success": False, "errors": ["Database unavailable. Please try again later."]}), 503

    try:
        doc = {
            "name":       name,
            "email":      email,
            "number":     number,
            "submitted_at": datetime.utcnow().isoformat() + "Z",
        }
        result = collection.insert_one(doc)
        return jsonify({
            "success": True,
            "message": "Your details have been submitted successfully!",
            "id":      str(result.inserted_id),
        }), 201
    except Exception as exc:
        print(f"Insert error: {exc}")
        return jsonify({"success": False, "errors": ["Failed to save data. Please try again."]}), 500


@app.route("/submissions")
def submissions():
    """View all stored submissions (for dev/admin purposes)."""
    if collection is None:
        return jsonify({"error": "Database unavailable"}), 503
    docs = list(collection.find({}, {"_id": 0}).sort("submitted_at", -1).limit(50))
    return jsonify(docs)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
