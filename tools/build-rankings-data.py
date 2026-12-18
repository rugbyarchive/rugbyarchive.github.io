"""Split the canonical rankings export without changing any published values."""
from pathlib import Path
import json
import sys
import csv
import io
from datetime import date
from decimal import Decimal, ROUND_HALF_UP


COMPARISON_DATE = date(2026, 11, 30)
DORMANT_DAYS = 4 * 365


def comparison(data, official):
    """Use the same eligible matches, ordering and inactivity cutoff as tableAt."""
    day = (COMPARISON_DATE - date.fromisoformat(data["epoch"])).days
    tables = [values for stamp, values in official["snapshots"] if stamp == day]
    if len(tables) != 1 or not tables[0] or len(tables[0]) % 3:
        raise ValueError("Expected one complete official table for the comparison date")
    names = data["teams"]
    rule = data["sets"]["official_no_lions"]
    if len(rule["r"]) != len(rule["rows"]) * 2:
        raise ValueError("Missing post-match ratings")
    active = {}
    for k, index in enumerate(rule["rows"]):
        stamp, home, away = data["matches"][index][:3]
        if stamp > day:
            break
        if day - stamp <= DORMANT_DAYS:
            active[home], active[away] = rule["r"][2*k:2*k+2]
    order = sorted(active, key=lambda i: (-active[i], names[i].encode("utf-16-be")))
    positions = {team: rank for rank, team in enumerate(order, 1)}
    flat = tables[0]
    seen, gaps, close = set(), [], 0
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(["Comparison date", "Team", "Official rank", "Reconstructed active rank", "Absolute rank gap"])
    for i in range(0, len(flat), 3):
        team, rank, _ = flat[i:i+3]
        if team in seen or not 0 <= team < len(names) or rank != i//3 + 1:
            raise ValueError("Duplicate team, unknown team or misplaced official rank")
        seen.add(team)
        place = positions.get(team)
        gap = None
        if place is not None:
            gap = abs(rank - place)
            gaps.append(gap)
            if rank <= 20 and gap <= 1:
                close += 1
        writer.writerow([COMPARISON_DATE.isoformat(), names[team], rank, place, gap])
    if len(seen) < 20 or not gaps:
        raise ValueError("Insufficient teams to compare")
    mean = (Decimal(sum(gaps)) / len(gaps)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    return buf.getvalue(), dict(active=len(active), official=len(seen), paired=len(gaps),
                                excluded=len(seen)-len(gaps), close=close, mean=mean)


def publish_comparison(site, data, official):
    csv_text, totals = comparison(data, official)
    about = site / "about.html"
    page = about.read_text(encoding="utf-8")
    start = "<!-- ranking-comparison:start -->"
    end = "<!-- ranking-comparison:end -->"
    if page.count(start) != 1 or page.count(end) != 1 or page.index(start) >= page.index(end):
        raise ValueError("Expected a single ranking comparison block on About")
    summary = """
      <p>On <strong>30 November 2026</strong>, {close} of the 20 highest-ranked
        World Rugby teams were within one place of their reconstructed position.
        Across the {paired} teams in both tables, the average absolute gap
        was <strong>{mean} places</strong>.</p>
      <p>The reconstruction uses its default rules, excludes the Lions and
        hides teams with no counted match in the preceding 1,460 days.
        Its {active} active teams overlap with {paired} of the {official} officially ranked
        teams. The average excludes the other {excluded} official teams.
        Each team keeps its position in the full table.</p>
      """.format(**totals)
    path = site / "data" / f"ranking-comparison-{COMPARISON_DATE:%Y%m%d}.csv"
    if path.name not in page or page.count("date=" + COMPARISON_DATE.isoformat()) < 2:
        raise ValueError("Comparison links do not point to both dated rankings and the CSV")
    path.write_text(csv_text, encoding="utf-8", newline="\n")
    about.write_text(page.split(start)[0] + start + summary + end + page.split(end)[1],
                     encoding="utf-8", newline="\n")


def build(site):
    data = json.loads((site/'data/rankings-data.js').read_text(encoding='utf-8').split('=', 1)[1].strip().rstrip(';'))
    official = data.pop('official', {})
    publish_comparison(site, data, official)
    for filename, variable, value in [('rankings-core.js', 'RUGBY_RANKINGS', data), ('rankings-official.js', 'RUGBY_OFFICIAL', official)]:
        (site/'data'/filename).write_text('window.'+variable+'='+json.dumps(value, ensure_ascii=False, separators=(',', ':'))+';\n', encoding='utf-8', newline='\n')

if __name__ == '__main__':
    build(Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent.parent)
