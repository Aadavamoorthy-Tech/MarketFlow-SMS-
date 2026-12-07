import os

def service_url(env_key: str) -> str:
    """Base URL of an internal service from an env var, e.g. 'engine:10000' -> 'http://engine:10000'."""
    url = os.environ[env_key].rstrip('/')
    return url if '://' in url else f'http://{url}'

ENGINE_HOST = service_url('ENGINE_HOST')
MIRA_HOST = service_url('MIRA_HOST')
