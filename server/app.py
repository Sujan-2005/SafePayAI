from flask import Flask, request, jsonify
import pickle
import numpy as np
from flask_cors import CORS

app = Flask(__name__)
CORS(app) 

# Load the saved model
model_path = "best_rf_model (1).pkl"
with open(model_path, "rb") as file:
    model = pickle.load(file)

@app.route('/')
def home():
    return "Welcome to the Random Forest Prediction API!"

@app.route('/predict', methods=['POST'])
def predict():
    # Get JSON data from the request
    data = request.get_json()
    if not data or 'features' not in data:
        return jsonify({"error": "No input data provided"}), 400

    try:
        # Extract features from the request
        features = np.array(data['features'], dtype=float).reshape(1, -1)
        # Make a prediction
        prediction = int(model.predict(features)[0])

        # Compute probability / risk score if supported by the model
        if hasattr(model, "predict_proba"):
            proba = model.predict_proba(features)[0]
            risk_score = float(proba[1]) if len(proba) > 1 else float(prediction)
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

if __name__ == '__main__':
    app.run(debug=True)
