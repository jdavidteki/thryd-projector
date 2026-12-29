#!/usr/bin/env python3
import json, os, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import live_agenda as L


class LiveAgendaClock(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = self.tmp.name
        self.repo = os.path.join(self.root, "repo")
        os.makedirs(os.path.join(self.repo, "data"))

    def agenda(self, scenes, posted=None):
        d = os.path.join(self.root, "run-aaaa")
        os.makedirs(os.path.join(d, "run"), exist_ok=True)
        os.makedirs(os.path.join(d, "jobs"), exist_ok=True)
        for key, scene in scenes.items():
            with open(os.path.join(d, "jobs", key + ".json"), "w") as f:
                json.dump({"prompt": "j: header".replace("j:", "j1:") + "\n" + scene}, f)
        if posted is None:
            posted = {k: {"ts": 100} for k in scenes}
        with open(os.path.join(d, "run", "cards_posted.json"), "w") as f:
            json.dump(posted, f)
        return d

    def previous(self, run, place="Surulere"):
        with open(os.path.join(self.repo, "data", "live_time.json"), "w") as f:
            json.dump({"run": run, "story_time": "7:20am, Thursday 20 February 1997",
                       "place": place, "tz": "Africa/Lagos"}, f)

    def export(self):
        return L.export_live_time(self.repo, self.root)

    def test_continuation_cards_flashbacks_and_unposted_cards(self):
        d = self.agenda({
            "w1": "Flashback: 3 May 1990, 4pm. Back to the main timeline: 2:15pm, Friday 14 February 2020.",
            "w2": "no date",
            "w2_continue": "12:00 noon, Saturday 15 February 2020, backstage.",
            "w3": "still no date",
            "w4": "1:00pm, Thursday 17 March 2022, banked."
        }, {
            "w1_continue": "posted by CoS",
            "w1": {"ts": 90},
            "w2_continue": "posted by CoS",
            "w3": {"ts": 120},
        })
        self.previous("run-bbbb")
        out = self.export()
        self.assertEqual(out["run"], "run-aaaa")
        self.assertEqual(out["story_time"], "12:00pm, Saturday 15 February 2020")
        self.assertEqual(L.world_time_for_card(d, 1), "2:15pm, Friday 14 February 2020")

    def test_new_agenda_without_time_does_not_inherit(self):
        self.agenda({"w1": "No date here."})
        self.previous("run-bbbb")
        out = self.export()
        self.assertIsNone(out["story_time"])
        self.assertIsNone(out["place"])

    def test_same_agenda_discards_previously_cached_wrong_time(self):
        self.agenda({"w1": "No date here."})
        self.previous("run-aaaa", "Lagos")
        out = self.export()
        self.assertIsNone(out["story_time"])
        self.assertEqual(out["place"], "Lagos")

    def test_keeps_latest_card_time_even_when_time_goes_back(self):
        d = self.agenda({
            "w1": "7:35pm, Saturday 17 October 2026, Lagos.",
            "w2": "It was February 15, 2020 at 9am.",
            "w3": "No date."
        })
        self.assertEqual(self.export()["story_time"], "9:00am, Saturday 15 February 2020")
        self.assertEqual(L.story_time_for_run(d, "j1"), "7:35pm, Saturday 17 October 2026")


if __name__ == "__main__":
    unittest.main(verbosity=2)
