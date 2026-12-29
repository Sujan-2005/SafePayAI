import os
import pickle
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)

allowed_origins_raw = os.environ.get("ALLOWED_ORIGINS", "*").strip()
if allowed_origins_raw == "*" or not allowed_origins_raw:
    cors_origins = "*"
else:
    cors_origins = [o.strip().rstrip("/") for o in allowed_origins_raw.split(",") if o.strip()]

CORS(app, resources={r"/*": {"origins": cors_origins}})

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
model_path = os.path.join(BASE_DIR, "best_rf_model (1).pkl")
with open(model_path, "rb") as file:
    model = pickle.load(file)


@app.route("/")
def home():
    return "Welcome to the Random Forest Prediction API!"


@app.route("/health")
def health():
    return jsonify({"status": "ok"}), 200


@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json(silent=True)
    if not data or "features" not in data:
        return jsonify({"error": "No input data provided"}), 400

    raw_features = data["features"]
    if not isinstance(raw_features, list) or len(raw_features) == 0:
        return jsonify({"error": "'features' must be a non-empty list"}), 400

    try:
        features = np.array(raw_features, dtype=float).reshape(1, -1)
        prediction = int(model.predict(features)[0])

        if hasattr(model, "predict_proba"):
            proba = model.predict_proba(features)[0]
            risk_score = float(proba[1]) if len(proba) > 1 else float(proba[0])
        else:
            risk_score = float(prediction)

        if risk_score < 0.35:
            risk_level = "LOW"
        elif risk_score <= 0.70:
            risk_level = "MEDIUM"
        else:
            risk_level = "HIGH"

        return jsonify({
            "prediction": prediction,
            "risk_score": round(risk_score, 4),
            "risk_level": risk_level,
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)