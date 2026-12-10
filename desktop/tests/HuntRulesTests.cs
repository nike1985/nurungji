// From desktop/: csc /nologo /r:System.Drawing.dll /out:"%TEMP%\NurungjiHuntTests.exe" HuntRules.cs tests\HuntRulesTests.cs
using System;
using System.Drawing;

namespace NurungjiDesk.Tests
{
    internal static class HuntRulesTests
    {
        private static readonly Rectangle Screen = new Rectangle(-1920, -80, 1920, 1040);

        private static void Check(bool good, string detail)
        {
            if (!good) throw new InvalidOperationException(detail);
        }

        private static void EqualState(HuntRules a, HuntRules b)
        {
            Check(a.Round == b.Round && a.Phase == b.Phase && a.Catches == b.Catches &&
                  a.RemainingMilliseconds == b.RemainingMilliseconds && a.CatPosition == b.CatPosition &&
                  a.BugPosition == b.BugPosition, "State depended on the number of timer ticks");
        }

        private static void TimingAndInputs()
        {
            HuntRules h = new HuntRules(Screen);
            Point initial = h.CatPosition;
            Check(h.Phase == HuntPhase.Chase && !h.TryCatch(-1) && !h.TryCatch(0), "Early keyboard input scored");
            h.Update(4000);
            Check(h.Phase == HuntPhase.Corner && h.CatPosition != initial, "Cat did not pursue");
            Check(!h.TryCatchAt(5199, h.BugPosition, 10000), "Early click scored");
            h.Update(5200);
            Point guarded = h.BugPosition;
            Check(h.Phase == HuntPhase.Catch && Math.Abs(h.CatPosition.X - guarded.X) <= 52 &&
                  h.CatPosition.Y == guarded.Y, "Ring opened before cat reached the target");
            Check(!h.TryCatch(100), "An early input queued before the opportunity scored");
            h.Update(7299);
            Check(h.BugPosition == guarded && h.Phase == HuntPhase.Catch, "Guarded target moved or closed early");
            Check(!h.TryCatchAt(7299, new Point(guarded.X + 16, guarded.Y + 16)), "Outside the circular ring scored");
            Check(h.TryCatchAt(7299, new Point(guarded.X - HuntRules.HitRadius, guarded.Y)),
                  "Last reachable millisecond or ring edge rejected");
            Check(h.Phase == HuntPhase.Caught && !h.TryCatch(7300) && h.Catches == 1, "Duplicate input scored");

            h.Update(13200);
            guarded = h.BugPosition;
            Check(!h.TryCatchAt(13200, new Point(guarded.X + 30, guarded.Y)), "Default radius was inflated");
            Check(h.TryCatchAt(13200, new Point(guarded.X + 30, guarded.Y), 30), "DPI-scaled ring rejected");
            Check(h.TryCatch(21200) && h.Catches == 3 && h.Phase == HuntPhase.Won, "Third joint catch did not win");
            h.Update(long.MaxValue);
            Check(!h.TryCatch(long.MaxValue) && h.RemainingMilliseconds == 0 && h.Round == 3, "Win was replayed");
        }

        private static void MissAndRetry()
        {
            HuntRules h = new HuntRules(Screen);
            h.Update(5200);
            Check(!h.TryCatch(7300) && h.Phase == HuntPhase.Miss, "Input relied on a stale visible frame");
            h.Update(8000);
            Check(h.Round == 2 && h.Phase == HuntPhase.Chase, "Miss did not start next round");
            h.Update(16000);
            Check(h.Round == 3 && h.Phase == HuntPhase.Chase, "Second miss ended a recoverable session");
            Check(h.TryCatch(21200) && h.TryCatch(29200) && h.TryCatch(37200),
                  "Missed first two rounds made later valid catches impossible");
            h.Reset(Screen);
            EqualState(h, new HuntRules(Screen));
            h.Update(23299);
            Check(h.Phase == HuntPhase.Catch, "Last chance expired early");
            h.Update(23300);
            Check(h.Phase == HuntPhase.Lost && h.Round == 3 && h.Catches == 0 && h.RemainingMilliseconds == 0,
                  "Third miss did not finish immediately");
            Check(!h.TryCatch(5200), "Lost game revived on a stale input");
            h.Reset(Screen);
            Check(h.TryCatch(5200), "Retry retained a loss or a claimed opportunity");
        }

        private static void GeometryAndMonitorChanges()
        {
            Rectangle[] areas = {
                Screen, new Rectangle(0, 0, 3840, 2160), new Rectangle(1080, -1600, 900, 1600),
                new Rectangle(-120, -200, 74, 48), new Rectangle(20, 80, 1, 1)
            };
            foreach (Rectangle area in areas)
            {
                HuntRules h = new HuntRules(area);
                int mx = Math.Min(48, (area.Width - 1) / 2), my = Math.Min(48, (area.Height - 1) / 2);
                Rectangle safe = Rectangle.FromLTRB(area.Left + mx, area.Top + my, area.Right - mx, area.Bottom - my);
                for (int ms = 0; ms < 40000; ms += 11)
                {
                    h.Update(ms);
                    Check(safe.Contains(h.BugPosition) && safe.Contains(h.CatPosition), "Off-screen sprite in " + area);
                    if (h.Round % 2 == 1 && h.Phase == HuntPhase.Catch) h.TryCatch(ms);
                }
                Check(h.Phase == HuntPhase.Won && h.Round == 5, "Constrained area was unwinnable");
            }
            HuntRules moved = new HuntRules(Screen);
            Check(moved.TryCatch(5200), "First catch missing before monitor change");
            moved.Update(13200);
            int left = moved.RemainingMilliseconds;
            moved.SetWorkingArea(areas[2]);
            Check(moved.Phase == HuntPhase.Catch && moved.Catches == 1 && moved.Round == 2 &&
                  moved.RemainingMilliseconds == left && areas[2].Contains(moved.BugPosition) &&
                  moved.TryCatchAt(13200, moved.BugPosition), "Changed monitor reset or broke current round");
        }

        private static void IrregularTicks()
        {
            foreach (int firstCatches in new int[] { 0, 1, 2 })
            {
                HuntRules slow = new HuntRules(Screen), fast = new HuntRules(Screen);
                for (int i = 0; i < firstCatches; i++)
                {
                    int time = 5200 + 8000 * i;
                    Check(slow.TryCatch(time) && fast.TryCatch(time), "Precondition");
                }
                for (int t = 0; t < 50000; t += 37) fast.Update(t);
                slow.Update(long.MaxValue);
                EqualState(slow, fast);
                Check(slow.Phase == HuntPhase.Lost && slow.Round == 3 + firstCatches, "Lost at incorrect opportunity");
            }
            HuntRules rules = new HuntRules(Screen), baseline = new HuntRules(Screen);
            rules.Update(9100); rules.Update(7000); baseline.Update(9100);
            EqualState(rules, baseline);
        }

        private static void Main()
        {
            TimingAndInputs();
            MissAndRetry();
            GeometryAndMonitorChanges();
            IrregularTicks();
            Console.WriteLine("HuntRules: timing, inputs, retries, geometry, monitor changes and delayed timers passed.");
        }
    }
}
