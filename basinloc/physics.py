"""Matched local signal models. Coordinates in meters, power in dBm."""

import numpy as np


def blocks(xy, cell):
    # Relative to the receiver footprint, independent of the map's origin.
    tiles = np.floor((xy - xy.min(0)) / 100).astype(int)
    return np.unique(np.c_[cell, tiles], axis=0, return_inverse=True)[1].reshape(-1)


def gls_cost(errors, groups, rho=0.5):
    """Quadratic form for compound symmetry within each cell/tile."""
    counts = np.bincount(groups)
    weights = rho / (1 - rho + rho * counts)
    sums = np.array(
        [np.bincount(groups, weights=r, minlength=len(counts)) for r in errors]
    )
    return ((errors**2).sum(1) - (sums**2) @ weights) / (1 - rho)


def local_models(xy, power, cells, base, p0, beta):
    """Compare a common grid under isotropic, sector and block GLS likelihoods."""
    if base is None:
        return [None] * 3
    _, cell, counts = np.unique(cells, return_inverse=True, return_counts=True)
    cell = cell.reshape(-1)
    groups = blocks(xy, cell)
    # Up to 24 boresights per cell, fixed 65 degree beam and 20 dB cap.
    # Sparse cells share the isotropic model. Center gain within each cell
    # to preserve the supplied reference power averaged over observed bearings.
    order = np.argsort(cell)
    runs = [g for g in np.split(order, np.cumsum(counts)[:-1]) if len(g) >= 4]
    azimuth = np.arange(0, 360, 15)

    def score(candidates, model):
        chunks = []
        for a in range(0, len(candidates), max(1, 100000 // len(xy))):
            part = candidates[a : a + max(1, 100000 // len(xy))]
            dx = xy[:, 0] - part[:, 0, None]
            dy = xy[:, 1] - part[:, 1, None]
            e = power - p0 + 5 * beta * np.log10(np.maximum(100.0, dx * dx + dy * dy))
            if model == 2:
                cost = gls_cost(e, groups)
            else:
                cost = (e * e).sum(1)
                if model == 1:
                    bearing = np.degrees(np.arctan2(dy, dx))
                    for g in runs:
                        offset = (bearing[:, g, None] - azimuth + 180) % 360 - 180
                        gain = -np.minimum(12 * (offset / 65) ** 2, 20)
                        gain -= gain.mean(1, keepdims=True)
                        cost += ((gain - 2 * e[:, g, None]) * gain).sum(1).min(1)
            chunks.append(cost)
        return np.concatenate(chunks)

    def search(model):
        center = base.copy()
        for step in (100.0, 20.0, 5.0):
            axes = np.arange(-2, 3) * step
            candidates = center + np.array(np.meshgrid(axes, axes)).reshape(2, -1).T
            center = candidates[np.argmin(score(candidates, model))]
        return center

    return [search(0), search(1) if runs else None, search(2)]
