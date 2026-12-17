"""Local-only, bounded gateway for the original GENESIS research code."""
import argparse
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
from time import perf_counter
from urllib.parse import urlsplit

from .research import Research

MAX_BODY = 4096


def bounded(value, low, high):
    if type(value) is not int or not low <= value <= high:
        raise ValueError(f"Integer required in [{low}, {high}]")
    return value


def keys(payload, required):
    if type(payload) is not dict or set(payload) != set(required.split()):
        raise ValueError("Invalid fields")


def numbers(values, length, maximum):
    if type(values) is not list or len(values) > length:
        raise ValueError("Invalid sequence")
    return [bounded(item, 0, maximum) for item in values]


class Handler(BaseHTTPRequestHandler):
    server_version = "GENESIS-local/1"

    def setup(self):
        super().setup()
        self.connection.settimeout(4)

    def send(self, status, result=None):
        body = json.dumps(result, allow_nan=False, separators=(",", ":")).encode() if result is not None else b""
        self.send_response(status)
        if self.headers.get("Origin") == self.server.origin:
            self.send_header("Access-Control-Allow-Origin", self.server.origin)
            self.send_header("Vary", "Origin")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if body:
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def authorized(self):
        local_hosts = {f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}"}
        if self.headers.get("Host") not in local_hosts or self.headers.get("Origin") not in (None, self.server.origin):
            self.send(403, {"error": "Loopback host and configured origin required"})
            return False
        return True

    def do_OPTIONS(self):
        if self.authorized():
            self.send(204)

    def do_GET(self):
        if not self.authorized():
            return
        if self.path == "/api/health":
            self.send(200, {"value": {"status": "ready", "mode": "original-python"}})
        elif self.path == "/api/architectures":
            self.send(200, {"value": self.server.research.sources})
        else:
            self.send(404, {"error": "Unknown endpoint"})

    def do_POST(self):
        if not self.authorized():
            return
        try:
            if self.headers.get_content_type() != "application/json":
                raise ValueError("JSON body required")
            size = bounded(int(self.headers.get("Content-Length", 0)), 1, MAX_BODY)
            payload = json.loads(self.rfile.read(size))
            started = perf_counter()
            value = self.operation(payload)
            self.send(200, {"value": value, "elapsed": (perf_counter() - started) * 1000})
        except (ValueError, KeyError, TypeError, TimeoutError) as error:
            self.send(400, {"error": str(error)})

    def operation(self, payload):
        research = self.server.research
        if self.path == "/api/compare":
            keys(payload, "architecture world budget frames horizon goal arm")
            model = payload["architecture"]
            arm = payload["arm"]
            frames = payload["frames"]
            if model not in research.memory or arm not in ("persistent", "slow_decay", "always_write"):
                raise ValueError("Unsupported architecture or policy")
            if (type(frames) is not list or not 2 <= len(frames) <= 18
                or any(type(frame) is not str or frame not in research.frame_vocab() for frame in frames)
                or not frames[0].startswith(("cue:", "erasure:"))
                or not frames[-1].startswith("object:")
                or any(not frame.startswith("filler:") for frame in frames[1:-1])):
                raise ValueError("Invalid framed observation sequence")
            _, rows = research.experiences(bounded(payload["world"], 0, len(research.worlds)-1))
            return research.comparison(model, frames, rows[:bounded(payload["budget"], 1, 72)],
                                       bounded(payload["horizon"], 1, 8), bounded(payload["goal"], 0, 11), arm)
        if self.path == "/api/commit":
            keys(payload, "world mode source actions")
            actions = numbers(payload["actions"], 8, 1)
            if not actions:
                raise ValueError("An action sequence is required")
            world, _ = research.experiences(bounded(payload["world"], 0, len(research.worlds)-1))
            return world.run(bounded(payload["mode"], 0, 1), bounded(payload["source"], 0, 11), actions)
        if self.path == "/api/rerun":
            keys(payload, "protocol seed")
            protocol = payload["protocol"]
            if protocol not in ("dream", "initiative", "adaptation"):
                raise ValueError("Unsupported benchmark protocol")
            return research.rerun(protocol, bounded(payload["seed"], 1, 99999))
        if self.path == "/api/autonomous":
            if "architecture" in payload:
                from .eden import load_agent, prepare_agent, run_agent

                keys(payload, "architecture seed food_energy")
                name = payload["architecture"]
                seed = bounded(payload["seed"], 1, 99999)
                food = bounded(payload["food_energy"], 6, 24)
                brain, checkpoint = load_agent(research.root, name)
                prepare_agent(brain, name, seed, food)
                return run_agent(brain, name, checkpoint, seed, 300)
            keys(payload, "steps food_energy")
            return research.autonomous_eden(bounded(payload["steps"], 1, 80),
                                            bounded(payload["food_energy"], 6, 24))
        if self.path == "/api/eden":
            from src.environment.eden import Eden
            keys(payload, "seed actions")
            world = Eden(max_steps=30)
            seed = bounded(payload["seed"], 1, 9999)
            observation = world.reset(seed)
            steps = [{"position": world.position, "observation": observation.tolist()}]
            for action in numbers(payload["actions"], 30, 3):
                if world.done:
                    break
                observed, reward, done = world.step(action)
                steps.append({"position": world.position, "observation": observed.tolist(),
                              "action": action, "reward": float(reward), "done": bool(done)})
            return {"seed": seed, "food": world.food, "walls": sorted(world.walls), "hazard": world.hazard,
                    "steps": steps, "done": bool(world.done), "success": bool(world.success)}
        raise ValueError("Unsupported operation")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("research", type=Path)
    parser.add_argument("--origin", default="http://127.0.0.1:5173")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if not 1024 <= args.port <= 65535:
        parser.error("--port must be between 1024 and 65535")
    origin = urlsplit(args.origin)
    if origin.scheme != "http" or origin.hostname not in ("127.0.0.1", "localhost") or not origin.port or origin.path or origin.query or origin.fragment or origin.username:
        parser.error("--origin must be an exact HTTP loopback origin with port")
    research = Research(args.research)
    with HTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.origin = args.origin
        server.research = research
        print(f"Original GENESIS engine listening at http://127.0.0.1:{args.port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
