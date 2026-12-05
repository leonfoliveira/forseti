import logging

from flask import Flask, jsonify
from opentelemetry.instrumentation.flask import FlaskInstrumentor

from autojudge.config.aws_config import s3_client, sqs_client
from autojudge.config.env import env

app = Flask(__name__)

FlaskInstrumentor().instrument_app(
    app,
    excluded_urls="health,healthcheck",
)


def start_flask_app():
    @app.route("/health")
    def health_check():
        try:
            s3_client.head_bucket(Bucket=env.aws.s3.bucket)
            sqs_client.get_queue_url(
                QueueName=env.aws.sqs.submission_queue.rsplit("/", 1)[-1]
            )
            return jsonify({"status": "healthy"}), 200
        except Exception as e:
            logging.error(f"Health check failed: {e}")
            return jsonify({"status": "unhealthy"}), 503

    logging.info(f"Flask server starting on port {env.server.port}")
    app.run(host="0.0.0.0", port=env.server.port, debug=False, use_reloader=False)
