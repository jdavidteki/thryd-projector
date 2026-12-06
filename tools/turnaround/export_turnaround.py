#!/usr/bin/env python3
"""Write data/turnaround.json: the seats the projector's 🔄 turn-around button cycles through.

For each job in tools/turnaround/seats_<run>.json:
  - the protagonist seat (`"from": "hand"`) reads the banked milk narration the writer already produced
    (<run_dir>/run/milk/<job>.hand.json  -> what / now; falls back to a 'used' bank entry for that job);
  - every other seat is the authored text in the seats file (same milk voice, grounded in that job).
Jobs with fewer than two seats are skipped, and a job is only exported if it is seated in answers.json.
Static JSON only; the page just reads it (GitHub Pages friendly). Idempotent. Never touches the engine.

usage: export_turnaround.py [--repo /workspace/chief-x-ship] [--runs-root /workspace]
Re-run after new seats are authored (add jobs to the seats file) and commit data/turnaround.json.
"""
import argparse, glob, json, os, re, sys, time

def load(p):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return None

def banked_what(run_dir, job):
    hand = load(os.path.join(run_dir, "run", "milk", job + ".hand.json"))
    if hand and hand.get("what"):
        return hand["what"].strip(), (hand.get("now") or "").strip(), "banked"
    for f in sorted(glob.glob(os.path.join(run_dir, "run", "milk", "bank", job, "*.json"))):
        d = load(f)
        if d and d.get("status") == "used" and d.get("what"):
            return d["what"].strip(), (d.get("now") or "").strip(), "banked"
    return None

BAD = re.compile(r"sweducer|artist|decide what|\[\[|#thryd", re.I)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default="/workspace/chief-x-ship")
    ap.add_argument("--runs-root", default="/workspace")
    a = ap.parse_args()
    here = os.path.dirname(os.path.abspath(__file__))
    out = {"v": 1, "runs": {}}
    for sf in sorted(glob.glob(os.path.join(here, "seats_run-*.json"))):
        src = load(sf)
        if not src:
            continue
        run = src["run"]
        run_dir = os.path.join(a.runs_root, run)
        ans = load(os.path.join(run_dir, "answers.json")) or {}
        jobs = {}
        for job, rec in (src.get("jobs") or {}).items():
            if not (isinstance(ans.get(job), dict) and (ans[job].get("seat") or ans[job].get("picks"))):
                continue  # only seated jobs
            seats = []
            for s in rec.get("seats", []):
                text, now, source = s.get("text"), s.get("now") or "", s.get("source") or "written"
                if s.get("from") == "hand":
                    b = banked_what(run_dir, job)
                    if not b:
                        continue
                    text, now, source = b
                if not text:
                    continue
                if BAD.search(text) or BAD.search(now):
                    sys.exit("internal label or call text in %s/%s/%s" % (run, job, s.get("id")))
                seat = {"id": s["id"], "label": s["label"], "kind": s.get("kind", ""), "text": text, "source": source}
                if now:
                    seat["now"] = now
                seats.append(seat)
            if len(seats) >= 2:
                jobs[job] = {"title": rec.get("title", job), "seats": seats}
        out["runs"][run] = {"jobs": jobs}
    out["updated"] = time.strftime("%Y-%m-%dT%H:%M:%S%z")
    dst = os.path.join(a.repo, "data", "turnaround.json")
    tmp = dst + ".tmp"
    json.dump(out, open(tmp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    os.replace(tmp, dst)
    n_jobs = sum(len(r["jobs"]) for r in out["runs"].values())
    n_seats = sum(len(j["seats"]) for r in out["runs"].values() for j in r["jobs"].values())
    print("wrote %s: %d runs, %d jobs, %d seats" % (dst, len(out["runs"]), n_jobs, n_seats))

main()
