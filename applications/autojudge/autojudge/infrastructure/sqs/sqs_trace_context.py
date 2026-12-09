from opentelemetry import propagate
from opentelemetry.context import Context


def inject() -> dict:
    """Return SQS message attributes carrying the current trace context."""

    carrier: dict[str, str] = {}
    propagate.inject(carrier)
    return {
        key: {"DataType": "String", "StringValue": value}
        for key, value in carrier.items()
    }


def extract(message: dict) -> Context:
    """Return the trace context carried by the attributes of an SQS message."""

    return propagate.extract(
        {
            key: attribute["StringValue"]
            for key, attribute in message.get("MessageAttributes", {}).items()
        }
    )
