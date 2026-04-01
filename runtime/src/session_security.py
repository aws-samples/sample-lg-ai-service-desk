"""Session isolation and hijacking prevention."""

import hashlib
import logging
import time

logger = logging.getLogger(__name__)

# Session-to-identity binding store
_session_bindings: dict[str, dict] = {}
# Max session age in seconds (1 hour)
SESSION_MAX_AGE = 3600


def bind_session(session_id: str, identity_hint: str) -> bool:
    """Bind a session to an identity. Returns False if session is already bound to a different identity."""
    if not session_id:
        return False

    identity_hash = hashlib.sha256(identity_hint.encode()).hexdigest()
    now = time.time()

    if session_id in _session_bindings:
        binding = _session_bindings[session_id]
        # Check if session expired
        if now - binding["created_at"] > SESSION_MAX_AGE:
            logger.warning(f"Session {session_id[:8]}... expired, rebinding")
            _session_bindings[session_id] = {"identity": identity_hash, "created_at": now}
            return True
        # Check if same identity
        if binding["identity"] != identity_hash:
            logger.warning(f"Session hijacking attempt detected for session {session_id[:8]}...")
            return False
    else:
        _session_bindings[session_id] = {"identity": identity_hash, "created_at": now}

    return True


def validate_session(session_id: str, identity_hint: str) -> bool:
    """Validate that a session belongs to the given identity."""
    if not session_id:
        return False

    identity_hash = hashlib.sha256(identity_hint.encode()).hexdigest()
    binding = _session_bindings.get(session_id)

    if not binding:
        return True  # New session, will be bound on first use

    if time.time() - binding["created_at"] > SESSION_MAX_AGE:
        return True  # Expired, allow rebind

    return binding["identity"] == identity_hash


def cleanup_expired_sessions():
    """Remove expired session bindings."""
    now = time.time()
    expired = [sid for sid, b in _session_bindings.items() if now - b["created_at"] > SESSION_MAX_AGE]
    for sid in expired:
        del _session_bindings[sid]
    if expired:
        logger.info(f"Cleaned up {len(expired)} expired sessions")
