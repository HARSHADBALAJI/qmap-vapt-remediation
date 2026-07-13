import html
from typing import Any


def sanitize_text(value: str) -> str:
    """Escape HTML special characters in a plain-text string."""
    if not isinstance(value, str):
        return value
    return html.escape(value, quote=True)


def sanitize_json_value(value: Any) -> Any:
    """Recursively sanitize all string values in a JSON structure."""
    if isinstance(value, str):
        return sanitize_text(value)
    elif isinstance(value, list):
        return [sanitize_json_value(item) for item in value]
    elif isinstance(value, dict):
        return {key: sanitize_json_value(val) for key, val in value.items()}
    return value
