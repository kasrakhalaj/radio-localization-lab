"""Label-free site selection and uncertainty proxy in local meters."""

import numpy as np


def decide(xy, power, huber, threshold=300.0):
    strong = xy[np.argmax(power)]
    if huber is None:
        return dict(choice="strong", reason="sparse", gap=None, spread=None, scale=None)
    delta = xy - huber
    delta = delta[np.linalg.norm(delta, axis=1) > 1e-6]
    bearings = np.sort(np.arctan2(delta[:, 1], delta[:, 0]))
    gap = (
        float(np.degrees(np.diff(bearings, append=bearings[0] + 2 * np.pi).max()))
        if len(bearings)
        else 360.0
    )
    spread = float(np.linalg.norm(huber - strong))
    one_side = gap >= 180 - 1e-9
    reason = "oneSide" if one_side else "diverge" if spread > threshold else "supported"
    return dict(
        choice="robust" if reason == "supported" else "strong",
        reason=reason,
        gap=gap,
        spread=spread,
        scale=max(100.0, spread) * (1.5 if one_side else 1.0),
    )


def guarded(info):
    """Exploratory joint condition. Keep Huber when only one warning fires."""
    return (
        "strong"
        if (info["gap"] is None or (info["gap"] >= 45 and info["spread"] > 200))
        else "robust"
    )
