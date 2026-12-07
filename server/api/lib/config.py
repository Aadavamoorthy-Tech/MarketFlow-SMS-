import os

def service_url(env_key: str) -> str | None:
    """Base URL of a service from an env var, e.g. 'engine:10000' -> 'http://engine:10000'. None if unset."""
    url = os.environ.get(env_key, '').strip().rstrip('/')
    if not url: return None
    return url if '://' in url else f'http://{url}'

ENGINE_HOST = service_url('ENGINE_HOST')
if ENGINE_HOST is None: raise RuntimeError("ENGINE_HOST must be set")

# Sent with every request to the engine; must match the engine's ENGINE_KEY (if it has one)
ENGINE_HEADERS = {'X-Engine-Key': os.environ['ENGINE_KEY']} if os.environ.get('ENGINE_KEY') else {}

# Optional: Mira is not deployed on the free tier
MIRA_HOST = service_url('MIRA_HOST')
