"""Read-only image diagnostics. No screenshot is modified.
Optional dependencies: numpy and opencv-python. Run from project root.
The reference is an optional build with identical camera intrinsics.
"""

from pathlib import Path
import json
import sys
import cv2
import numpy as np


def report(directory: Path):
    data = json.loads((directory / "shots.json").read_text(encoding="utf8"))
    rows = data["rows"]

    def read(row):
        frame = cv2.imread(str(directory / row["file"]), cv2.IMREAD_GRAYSCALE)
        if frame is None:
            raise RuntimeError(row["file"])
        return frame

    base = read(rows[0])
    x, y = round(rows[0]["x"]), round(rows[0]["y"])
    # One centered 98 x 82 px template, no multi-scale search, training or
    # knowledge of the legal spawn region. Search every pixel in the view.
    template = base[y-41:y+41, x-49:x+49]
    errs, snr = [], []
    for row in rows[1:]:
        test = read(row)
        matches = cv2.matchTemplate(test, template, cv2.TM_CCOEFF_NORMED)
        _, peak, _, (u, v) = cv2.minMaxLoc(matches)
        errs.append(np.hypot(u+49-row["x"], v+41-row["y"]))
        snr.append(peak)

    def contrasts(patches):
        # Share of samples with a >=20/255 grayscale jump to the right or
        # down. Crops are fixed for the 1366 x 816 control layout.
        all_edges = []
        for x1, y1, x2, y2 in patches:
            patch = base[y1:y2, x1:x2].astype(np.int16)
            samples = patch[:-1, :-1]
            diffs = np.maximum(np.abs(samples-patch[1:, :-1]), np.abs(samples-patch[:-1, 1:]))
            all_edges.append((diffs >= 20).ravel())
        return round(float(np.concatenate(all_edges).mean())*100, 3)

    return {
        "backend": data["backend"],
        "stagePx": [base.shape[1], base.shape[0]],
        "templateSeed": rows[0]["seed"],
        "tested": len(errs),
        "within20px": int(np.sum(np.array(errs) <= 20)),
        "medianErrorPx": round(float(np.median(errs)), 2),
        "p95ErrorPx": round(float(np.percentile(errs, 95)), 2),
        "medianCorrelation": round(float(np.median(snr)), 4),
        "windowEdgePercent": contrasts([(64, 65, 194, 191), (467, 65, 730, 182)]),
        "feltEdgePercent": contrasts([(322, 274, 487, 472), (40, 290, 155, 455)]),
    }


if __name__ == "__main__":
    suffix = "" if "--development" in sys.argv else "-held"
    results = {
        "description": "Full-frame grayscale template matching on initial front views, compared to the projected simulated head center. No arm movement or Skydive inference.",
        "builds": {
            name: report(Path(".cache") / (name + suffix))
            for name in ("reference", "visibility")
            if (Path(".cache") / (name + suffix) / "shots.json").exists()
        },
    }
    if "visibility" not in results["builds"]:
        raise RuntimeError("Collect the screenshots with npm run visibility first.")
    payload = json.dumps(results, indent=2)
    print(payload)
    Path(".cache/visibility" + suffix + ".json").write_text(payload + "\n", encoding="utf8")
