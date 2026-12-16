import asyncio


class ConcurrencyLimitMiddleware:
    """Lets at most `limit` HTTP requests run at once; the rest wait on the event loop.

    Endpoints are sync functions, so FastAPI runs each step of a request (dependencies,
    the endpoint, serializing the response) on a shared pool of worker threads, and a
    request can hold a database connection between those steps. Without a limit, a
    burst of requests can fill every worker thread with requests waiting for a
    connection while every connection is held by a request waiting for a thread: the
    API stops answering, even health checks. Keeping in-flight requests at or below
    half the connection pool makes that impossible, even for a request that briefly
    holds two connections. Waiting requests hold neither a thread nor a connection.
    """

    def __init__(self, app, limit: int):
        self.app = app
        self.semaphore = asyncio.Semaphore(limit)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        async with self.semaphore:
            await self.app(scope, receive, send)
