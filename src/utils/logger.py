"""
NETRIQ V2
Central Logging Configuration
"""

import logging
import sys

# Configure global logging format
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout)
    ]
)

def get_logger(name: str) -> logging.Logger:
    """Return a standard configured logger for a given module name."""
    return logging.getLogger(name)
