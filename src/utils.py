"""
NETRIQ V2
Utility Helpers
"""

import os
from datetime import datetime


def get_timestamp():
    """
    Return a formatted current timestamp string.
    """
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def file_exists(path):
    """
    Check whether a file exists at the given path.
    """
    return os.path.isfile(path)


def format_confidence(confidence):
    """
    Return confidence as a rounded percentage string.
    Example: 97.456 -> '97.46%'
    """
    return f"{round(float(confidence), 2)}%"


def severity_to_color(severity):
    """
    Map a severity label to a display colour name.
    """
    mapping = {
        "Critical":      "red",
        "High":          "orange",
        "Medium":        "yellow",
        "Low":           "blue",
        "Informational": "grey",
        "None":          "green",
    }
    return mapping.get(severity, "white")
