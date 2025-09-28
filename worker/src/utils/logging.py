"""
Logging utilities for the worker
"""

import logging
import sys
from typing import Optional

def setup_logger(name: str, level: str = "INFO") -> logging.Logger:
    """
    Set up a logger with consistent formatting
    
    Args:
        name: Logger name
        level: Logging level (DEBUG, INFO, WARNING, ERROR)
    
    Returns:
        Configured logger instance
    """
    logger = logging.getLogger(name)
    
    # Clear any existing handlers
    logger.handlers.clear()
    
    # Set level
    log_level = getattr(logging, level.upper(), logging.INFO)
    logger.setLevel(log_level)
    
    # Create formatter
    formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    
    # Console handler
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setFormatter(formatter)
    logger.addHandler(console_handler)
    
    return logger

def log_progress(logger: logging.Logger, progress: int, message: Optional[str] = None):
    """
    Log progress in a format that can be parsed by the API
    
    Args:
        logger: Logger instance
        progress: Progress percentage (0-100)
        message: Optional message to include
    """
    progress_msg = f"Progress: {progress}%"
    if message:
        progress_msg += f" - {message}"
    
    logger.info(progress_msg)
