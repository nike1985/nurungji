using System;
using System.Drawing;

namespace NurungjiDesk
{
    internal enum HuntPhase { Chase, Corner, Catch, Miss, Caught, Won, Lost }

    internal sealed class HuntRules
    {
        internal const int RequiredCatches = 3, MaxRounds = 5, HitRadius = 22;
        internal const int RoundMilliseconds = 8000, CornerStarts = 4000, CatchOpens = 5200, CatchCloses = 7300;
        private const int HalfSprite = 48, GuardDistance = 52;
        private static readonly PointF[] Corners = {
            new PointF(.12f, .73f), new PointF(.87f, .25f), new PointF(.18f, .18f),
            new PointF(.78f, .83f), new PointF(.14f, .72f), new PointF(.85f, .30f)
        };

        private Rectangle area;
        private long elapsed;
        private int claimedRound;
        internal int Catches { get; private set; }
        internal int Round { get; private set; }
        internal int RemainingMilliseconds { get; private set; }
        internal HuntPhase Phase { get; private set; }
        internal Point CatPosition { get; private set; }
        internal Point BugPosition { get; private set; }

        internal HuntRules(Rectangle workingArea) { Reset(workingArea); }

        private static Rectangle ValidArea(Rectangle workingArea)
        {
            if (workingArea.Width < 1 || workingArea.Height < 1)
                throw new ArgumentOutOfRangeException("workingArea");
            return workingArea;
        }

        internal void SetWorkingArea(Rectangle workingArea)
        {
            area = ValidArea(workingArea);
            Move((int)elapsed - (Round - 1) * RoundMilliseconds);
        }

        internal void Reset(Rectangle workingArea)
        {
            area = ValidArea(workingArea);
            Catches = claimedRound = 0;
            elapsed = 0;
            Phase = HuntPhase.Chase;
            Update(0);
        }

        internal void Update(long elapsedMilliseconds)
        {
            if (Phase == HuntPhase.Won || Phase == HuntPhase.Lost) return;
            // A queued timer can follow newer input. Never replay an old opportunity.
            int lastPossibleRound = MaxRounds - RequiredCatches + Catches + 1;
            int failureTime = (lastPossibleRound - 1) * RoundMilliseconds + CatchCloses;
            elapsed = Math.Min(Math.Max(elapsed, elapsedMilliseconds), failureTime);
            Round = Math.Min(MaxRounds, 1 + (int)elapsed / RoundMilliseconds);
            int local = (int)elapsed - (Round - 1) * RoundMilliseconds;
            RemainingMilliseconds = RoundMilliseconds * MaxRounds - (int)elapsed;
            Move(local);
            if (elapsed == failureTime)
            {
                Phase = HuntPhase.Lost;
                RemainingMilliseconds = 0;
            }
            else if (claimedRound == Round) Phase = HuntPhase.Caught;
            else if (local < CornerStarts) Phase = HuntPhase.Chase;
            else if (local < CatchOpens) Phase = HuntPhase.Corner;
            else if (local < CatchCloses) Phase = HuntPhase.Catch;
            else Phase = HuntPhase.Miss;
        }

        private static double Unit(double value) { return Math.Max(0, Math.Min(1, value)); }
        private static double Mix(double from, double to, double t) { return from + (to - from) * t; }
        private static int Inset(int size) { return Math.Min(HalfSprite, (size - 1) / 2); }

        private static int Coordinate(int origin, int size, double fraction)
        {
            int margin = Inset(size);
            return origin + margin + (int)Math.Round((size - 1 - 2 * margin) * Unit(fraction));
        }

        private Point Path(double fraction)
        {
            PointF from = Corners[Round - 1], to = Corners[Round];
            double t = Unit(fraction);
            // Alternate a shallow sweep between corners without displacing its endpoints.
            double wave = Math.Sin(t * 2 * Math.PI) * Math.Sin(t * Math.PI);
            double y = Mix(from.Y, to.Y, t) + (Round % 2 == 0 ? .10 : -.10) * wave;
            return new Point(Coordinate(area.X, area.Width, Mix(from.X, to.X, t)),
                             Coordinate(area.Y, area.Height, y));
        }

        private void Move(int local)
        {
            BugPosition = Path((double)local / CatchOpens);
            // The cat trails the bug, closes the lag while cornering, then guards beside it.
            double corner = Unit((double)(local - CornerStarts) / (CatchOpens - CornerStarts));
            double catProgress = Unit((local - 630 * (1 - corner)) / CatchOpens);
            Point trail = Path(catProgress);
            double fromSide = Corners[Round - 1].X < .5f ? GuardDistance : -GuardDistance;
            double toSide = Corners[Round].X < .5f ? GuardDistance : -GuardDistance;
            int margin = Inset(area.Width);
            int guardX = (int)Math.Round(trail.X + Mix(fromSide, toSide, catProgress));
            guardX = Math.Max(area.Left + margin, Math.Min(area.Right - 1 - margin, guardX));
            CatPosition = new Point(guardX, trail.Y);
        }

        private static bool Near(Point a, Point b, int radius)
        {
            double dx = (double)a.X - b.X, dy = (double)a.Y - b.Y;
            return radius >= 0 && dx * dx + dy * dy <= (double)radius * radius;
        }

        internal bool TryCatch(long elapsedMilliseconds)
        {
            if (elapsedMilliseconds < elapsed) return false;
            Update(elapsedMilliseconds);
            if (Phase != HuntPhase.Catch || !Near(CatPosition, BugPosition, GuardDistance)) return false;
            claimedRound = Round;
            Catches++;
            Phase = Catches == RequiredCatches ? HuntPhase.Won : HuntPhase.Caught;
            if (Phase == HuntPhase.Won) RemainingMilliseconds = 0;
            return true;
        }

        internal bool TryCatchAt(long elapsedMilliseconds, Point screenPoint)
        {
            return TryCatchAt(elapsedMilliseconds, screenPoint, HitRadius);
        }

        internal bool TryCatchAt(long elapsedMilliseconds, Point screenPoint, int hitRadius)
        {
            Update(elapsedMilliseconds);
            return Near(screenPoint, BugPosition, hitRadius) && TryCatch(elapsedMilliseconds);
        }
    }
}
