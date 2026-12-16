import copy
import json
from functools import lru_cache, wraps

from backend.app.core.config import settings


def cached_result(maxsize: int = 256):
    """Caches an analytics function's result, keyed by its arguments.

    Every dataset is stored in its own table and never changes after upload, so a
    result computed for a table name stays correct for as long as the table exists.
    Errors are not cached. Callers get a deep copy, so they can't alter the cached
    value by mistake.
    """

    def decorator(fn):
        @lru_cache(maxsize=maxsize)
        def cached(key: str):
            args, kwargs = json.loads(key)
            return fn(*args, **kwargs)

        @wraps(fn)
        def wrapper(*args, **kwargs):
            if not settings.ANALYTICS_CACHE:
                return fn(*args, **kwargs)
            key = json.dumps([args, kwargs], sort_keys=True, default=str)
            return copy.deepcopy(cached(key))

        wrapper.cache_clear = cached.cache_clear
        return wrapper

    return decorator
