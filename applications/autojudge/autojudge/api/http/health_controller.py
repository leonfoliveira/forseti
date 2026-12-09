import logging

from flask import Flask, jsonify
from opentelemetry.instrumentation.flask import FlaskInstrumentor

from autojudge.config.composition import composition
from autojudge.config.env import env

app = Flask(__name__)

FlaskInstrumentor().instrument_app(
    app,
    excluded_urls="health,healthcheck",
)


@app.route("/health")
def health_check():
    if composition.check_health_use_case.execute():
        return jsonify({"status": "healthy"}), 200
    return jsonify({"status": "unhealthy"}), 503


def start_flask_app():
    logging.info(f"Flask server starting on port {env.server.port}")
    app.run(host="0.0.0.0", port=env.server.port, debug=False, use_reloader=False)
