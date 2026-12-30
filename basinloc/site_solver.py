"""Site localization in local metres. No site label is an input."""

import cyipopt
import numpy as np

from .propagation import MeasurementConfig, RssiParams
from .solver import SolverConfig, solve_localization


class Profile:
    """Same 10 m floor and profiled RSS objective as the browser grid."""

    def __init__(self, xy, power, cells, bounds):
        self.xy = xy
        self.index = np.unique(cells, return_inverse=True)[1].reshape(-1)
        self.count = np.bincount(self.index)
        self.y = self.center(power)
        self.bounds = bounds

    def center(self, v):
        return v - (np.bincount(self.index, weights=v) / self.count)[self.index]

    def evaluate(self, p):
        d = p - self.xy
        r2 = (d * d).sum(axis=1)
        x = self.center(-5 * np.log10(np.maximum(r2, 100)))
        beta = np.clip(x @ self.y / max(x @ x, 1e-12), *self.bounds)
        residual = beta * x - self.y
        # Envelope derivative. Residual sums to zero within each cell.
        w = (r2 > 100) / np.maximum(100, r2)
        grad = -20 * beta / np.log(10) * ((residual * w) @ d)
        return residual @ residual, grad, beta

    def objective(self, p):
        return self.evaluate(p)[0]

    def gradient(self, p):
        return self.evaluate(p)[1]


class _ScaledProfile:
    """Same loss in units of 100 m around the grid seed."""

    def __init__(self, profile, seed):
        self.profile, self.seed = profile, seed

    def objective(self, u):
        return self.profile.objective(self.seed + 100 * u)

    def gradient(self, u):
        return 100 * self.profile.gradient(self.seed + 100 * u)


def refine(profile, seed):
    for scale in (1.0, 100.0):
        target = profile if scale == 1 else _ScaledProfile(profile, seed)
        problem = cyipopt.Problem(n=2, m=0, problem_obj=target)
        for k, v in dict(
            print_level=0,
            sb="yes",
            hessian_approximation="limited-memory",
            max_iter=150,
            tol=1e-6,
        ).items():
            problem.add_option(k, v)
        p, info = problem.solve(seed if scale == 1 else np.zeros(2))
        if scale != 1:
            p = seed + scale * p
        if (
            info["status"] in (0, 1)
            and np.isfinite(p).all()
            and profile.objective(p) <= profile.objective(seed) + 1e-6
        ):
            return p
    return None


def fixed(xy, power, starts, p0=-30.0, beta=3.0, loss="squared"):
    cfg = SolverConfig(p0_nominal_dbm=p0, beta_nominal=beta, loss=loss)
    meas = MeasurementConfig(rssi=RssiParams(p0_dbm=p0, beta=beta, sigma_db=6.0))
    fits = [solve_localization(power, xy, cfg, meas, x0=s) for s in starts]
    valid = [f for f in fits if f.converged]
    if valid:
        return min(valid, key=lambda f: f.objective).position


def screen(xy, power, p0=-30.0, beta=3.0, robust=False, count=1):
    """Prescreen a box spanning the receiver route with a 1 km margin."""
    axes = np.linspace(xy.min(0) - 1000, xy.max(0) + 1000, 21)
    grid = np.array(np.meshgrid(*axes.T)).reshape(2, -1).T
    scores = []
    for part in np.array_split(grid, max(1, len(grid) * len(xy) // 250000)):
        r = np.maximum(np.linalg.norm(part[:, None] - xy, axis=2), 1e-6)
        e = np.abs(power - p0 + 10 * beta * np.log10(r))
        if robust:
            e2 = np.where(e <= 9, e**2, 18 * e - 81)
        else:
            e2 = e**2
        scores.extend(e2.sum(1))
    if count == 1:
        return grid[np.argmin(scores)]
    chosen = []
    for i in np.argsort(scores):
        if all(np.linalg.norm(grid[i] - p) >= 150 for p in chosen):
            chosen.append(grid[i])
            if len(chosen) == count:
                break
    return chosen


def estimate(xy, power, cells, seed, bounds, p0, beta):
    if len(np.unique(xy, axis=0)) < 3 or np.linalg.matrix_rank(xy - xy.mean(0)) < 2:
        return [None, None, None]
    top = xy[np.argsort(-power, kind="stable")[:10]].mean(0)
    starts = [top, xy.mean(0)]
    fitted = None
    if seed is not None:
        starts.append(seed)
        fitted = refine(Profile(xy, power, cells, bounds), seed)
    robust = starts + [screen(xy, power, p0, beta, True)]
    return [
        fixed(xy, power, starts + screen(xy, power, p0, beta, count=4), p0, beta),
        fitted,
        fixed(xy, power, robust, p0, beta, loss="huber"),
    ]
