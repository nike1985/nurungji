using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

namespace NurungjiDesk
{
    internal static class Activities
    {
        public static void Game(IWin32Window owner, Action<bool> done)
        {
            bool? result;
            using (var window = new FishingWindow())
            {
                window.ShowDialog(owner);
                result = window.Result;
            }
            // Leaving a round early is a forfeit, so it awards no treat or loss.
            if (result.HasValue && done != null) done(result.Value);
        }

        public static void Stretch(IWin32Window owner)
        {
            using (var window = new StretchWindow()) window.ShowDialog(owner);
        }

        public static bool MissionStretch(IWin32Window owner)
        {
            using (var window = new StretchWindow(true))
                return window.ShowDialog(owner) == DialogResult.OK;
        }

        public static bool Water(IWin32Window owner, TimeSpan remaining)
        {
            using (var window = new WaterWindow(remaining))
                return window.ShowDialog(owner) == DialogResult.OK;
        }

        public static void Paw(IWin32Window owner)
        {
            using (var window = new PawWindow()) window.ShowDialog(owner);
        }
    }

    internal static class FishingRules
    {
        internal const int Rounds = 3;
        internal const int Needed = 2;
        private static readonly double[] Centers = { 0.65, 0.31, 0.73 };

        internal static double Center(int round)
        {
            return Centers[round];
        }

        internal static double Radius(int round)
        {
            return 0.115 - round * 0.013;
        }

        internal static double Position(int round, double seconds)
        {
            // A continuous round trip; the canvas and the catch use this same clock.
            double phase = (seconds * (0.43 + round * 0.07) + round * 0.19) % 2.0;
            return phase <= 1.0 ? phase : 2.0 - phase;
        }

        internal static bool Caught(int round, double position)
        {
            return Math.Abs(position - Center(round)) <= Radius(round);
        }
    }

    internal sealed class ActivityCanvas : Panel
    {
        private const int SceneWidth = 440, SceneHeight = 200;
        internal Action<Graphics> DrawScene;

        internal ActivityCanvas()
        {
            DoubleBuffered = true;
            ResizeRedraw = true;
            BackColor = Color.FromArgb(244, 239, 220);
            AccessibleRole = AccessibleRole.Graphic;
        }

        private float SceneScale()
        {
            return Math.Min(ClientSize.Width / (float)SceneWidth, ClientSize.Height / (float)SceneHeight);
        }

        internal PointF ToScene(Point point)
        {
            float scale = SceneScale();
            if (scale <= 0) return new PointF(-1, -1);
            return new PointF((point.X - (ClientSize.Width - SceneWidth * scale) / 2) / scale,
                (point.Y - (ClientSize.Height - SceneHeight * scale) / 2) / scale);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            if (DrawScene == null || ClientSize.Width < 1 || ClientSize.Height < 1) return;
            var g = e.Graphics;
            var state = g.Save();
            try
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                float scale = SceneScale();
                g.TranslateTransform((ClientSize.Width - SceneWidth * scale) / 2, (ClientSize.Height - SceneHeight * scale) / 2);
                g.ScaleTransform(scale, scale);
                DrawScene(g);
            }
            finally { g.Restore(state); }
        }
    }

    internal abstract class ActivityWindow : Form
    {
        protected static readonly Color Ink = Color.FromArgb(55, 45, 35);
        protected static readonly Color Green = Color.FromArgb(44, 95, 73);
        protected static readonly Color Water = Color.FromArgb(186, 216, 210);
        protected static readonly Color Gold = Color.FromArgb(224, 159, 69);
        protected readonly Label Heading;
        protected readonly Label Guide;
        protected readonly Label Status;
        protected readonly Button ActionButton;
        protected readonly Button LeaveButton;
        protected readonly ActivityCanvas Canvas;
        private readonly Stopwatch clock = new Stopwatch();
        private readonly Timer timer = new Timer();
        private readonly Font headingFont;
        private readonly Font uiFont;
        protected double Seconds { get { return clock.Elapsed.TotalSeconds; } }

        protected ActivityWindow(string title, string guide, string action, string leave)
        {
            AutoScaleDimensions = new SizeF(96f, 96f);
            AutoScaleMode = AutoScaleMode.Dpi;
            StartPosition = FormStartPosition.CenterScreen;
            Text = UiLang.F("누룽지 · {0}", title);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            MinimizeBox = false;
            ShowIcon = false;
            KeyPreview = true;
            uiFont = new Font("Malgun Gothic", 10f, FontStyle.Regular);
            headingFont = new Font(uiFont.FontFamily, 16f, FontStyle.Bold);
            Font = uiFont;
            ForeColor = Ink;
            BackColor = Color.FromArgb(254, 251, 241);
            ClientSize = new Size(490, 425);

            var layout = new TableLayoutPanel {
                Dock = DockStyle.Fill, Padding = new Padding(18, 12, 18, 14), RowCount = 5, ColumnCount = 1
            };
            layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            Controls.Add(layout);
            Heading = MakeLabel(title, new Padding(0, 0, 0, 3));
            Heading.Font = headingFont;
            Guide = MakeLabel(guide, new Padding(0, 0, 0, 10));
            Canvas = new ActivityCanvas { Dock = DockStyle.Fill, Margin = Padding.Empty, AccessibleName = title };
            Canvas.DrawScene = Draw;
            Status = MakeLabel(" ", new Padding(0, 8, 0, 8));
            var actions = new FlowLayoutPanel {
                Dock = DockStyle.Fill, AutoSize = true, WrapContents = true, Margin = Padding.Empty
            };
            ActionButton = MakeButton(action, true);
            LeaveButton = MakeButton(leave, false);
            ActionButton.Click += delegate { Act(); };
            LeaveButton.DialogResult = DialogResult.Cancel;
            CancelButton = LeaveButton;
            AcceptButton = ActionButton;
            actions.Controls.Add(ActionButton);
            actions.Controls.Add(LeaveButton);
            layout.Controls.Add(Heading, 0, 0);
            layout.Controls.Add(Guide, 0, 1);
            layout.Controls.Add(Canvas, 0, 2);
            layout.Controls.Add(Status, 0, 3);
            layout.Controls.Add(actions, 0, 4);
            timer.Interval = 32;
            timer.Tick += delegate { Tick(); if (!IsDisposed) Canvas.Invalidate(); };
        }

        private static Label MakeLabel(string text, Padding margin)
        {
            return new Label {
                AutoSize = true, Dock = DockStyle.Fill, Margin = margin,
                Text = text, UseMnemonic = false, TextAlign = ContentAlignment.MiddleLeft
            };
        }

        protected static Button MakeButton(string text, bool primary)
        {
            var button = new Button {
                AutoSize = true, Padding = new Padding(10, 3, 10, 3), MinimumSize = new Size(106, 36),
                Margin = new Padding(0, 0, 8, 0), FlatStyle = FlatStyle.Flat,
                Text = text, UseMnemonic = false, ForeColor = primary ? Color.White : Ink,
                BackColor = primary ? Green : Color.FromArgb(249, 245, 230), UseVisualStyleBackColor = false
            };
            button.FlatAppearance.BorderColor = primary ? Green : Color.FromArgb(201, 186, 154);
            return button;
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            clock.Start();
            timer.Start();
            ActionButton.Focus();
        }

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            if (keyData == Keys.Escape) { Close(); return true; }
            if (keyData == Keys.Enter && (msg.LParam.ToInt64() & (1L << 30)) != 0)
                return true; // Holding Enter should not start the next round.
            return base.ProcessCmdKey(ref msg, keyData);
        }

        protected override void OnActivated(EventArgs e)
        {
            base.OnActivated(e);
            if (timer == null) return;
            clock.Start();
            timer.Start();
        }

        protected override void OnDeactivate(EventArgs e)
        {
            if (timer != null) { timer.Stop(); clock.Stop(); }
            base.OnDeactivate(e);
        }

        protected abstract void Act();
        protected abstract void Draw(Graphics g);
        protected virtual void Tick() { }

        protected static void Cat(Graphics g, string pose, double seconds, float x, float y, float w, float h)
        {
            Image img = CatArt.Frame(pose, ((int)(seconds * 6)) % 8);
            float scale = Math.Min(w / img.Width, h / img.Height);
            float width = img.Width * scale, height = img.Height * scale;
            g.DrawImage(img, x + (w - width) / 2, y + h - height, width, height);
        }

        protected static void Oval(Graphics g, Color color, float x, float y, float width, float height)
        {
            using (var b = new SolidBrush(color)) g.FillEllipse(b, x, y, width, height);
        }

        protected static void Line(Graphics g, Color color, float width, float x, float y, float toX, float toY)
        {
            using (var p = new Pen(color, width) { StartCap = LineCap.Round, EndCap = LineCap.Round })
                g.DrawLine(p, x, y, toX, toY);
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                timer.Dispose();
                clock.Stop();
            }
            base.Dispose(disposing);
            if (disposing) { headingFont.Dispose(); uiFont.Dispose(); }
        }
    }

    internal sealed class FishingWindow : ActivityWindow
    {
        private enum Phase { Ready, Swimming, Review, Finished }
        private Phase phase = Phase.Ready;
        private int round, catches;
        private bool lastHit;
        private double start, frozenPosition, retryAt;
        internal bool? Result { get; private set; }

        internal FishingWindow() : base(UiLang.T("연못 낚시"), UiLang.T("물고기 가운데가 두 말뚝 사이 초록 구역에 오면 낚으세요.\n버튼이나 그림을 누르거나 스페이스 키를 사용하세요."),
            UiLang.T("낚시 시작"), UiLang.T("그만두기"))
        {
            Status.Text = UiLang.T("세 번 던져 두 마리를 잡으면 성공이에요.");
            Canvas.AccessibleDescription = UiLang.T("물고기가 초록 구역을 오갑니다. 서두르지 않고 다음 기회를 기다려도 돼요.");
            Canvas.MouseClick += delegate(object sender, MouseEventArgs args) {
                if (args.Button == MouseButtons.Left && phase != Phase.Finished) Act();
            };
        }

        protected override void Act()
        {
            if (phase == Phase.Finished)
            {
                Result = catches >= FishingRules.Needed;
                Close();
                return;
            }
            if (phase != Phase.Swimming)
            {
                if (phase == Phase.Review) round++;
                phase = Phase.Swimming;
                start = Seconds;
                Status.Text = UiLang.F("던지기 {0} / 3    ·    잡은 물고기 {1} / 2", round + 1, catches);
                ActionButton.Text = UiLang.T("지금 낚기");
            }
            else
            {
                frozenPosition = FishingRules.Position(round, Seconds - start);
                lastHit = FishingRules.Caught(round, frozenPosition);
                if (lastHit) catches++;
                phase = round + 1 == FishingRules.Rounds ? Phase.Finished : Phase.Review;
                if (phase == Phase.Finished)
                {
                    bool won = catches >= FishingRules.Needed;
                    Heading.Text = UiLang.T(won ? "누룽지의 만선!" : "물고기가 더 빨랐어요");
                    Guide.Text = UiLang.T(won ? "성공! 누룽지와 다음 단계로 넘어가요." : "잠시 후 연못 낚시에 다시 도전해요.");
                    Status.Text = UiLang.F("세 번 중 {0}마리를 잡았어요.", catches);
                    ActionButton.Text = UiLang.T(won ? "다음 단계로" : "바로 재도전");
                    LeaveButton.Text = UiLang.T("미션 종료");
                    retryAt = Seconds + 3;
                }
                else
                {
                    Status.Text = UiLang.T(lastHit ? "한 마리 잡았어요!" : "조금 빗나갔어요.") +
                        UiLang.F("    ·    잡은 물고기 {0}마리", catches);
                    ActionButton.Text = UiLang.T("다음 물고기");
                }
            }
            Canvas.Invalidate();
        }

        protected override void Tick()
        {
            if (phase == Phase.Finished && catches < FishingRules.Needed && Seconds >= retryAt) Act();
        }

        protected override void Draw(Graphics g)
        {
            const int left = 40, span = 360;
            bool done = phase == Phase.Review || phase == Phase.Finished;
            double pos = done ? frozenPosition : phase == Phase.Ready ? 0.1 : FishingRules.Position(round, Seconds - start);
            float a = left + (float)(FishingRules.Center(round) - FishingRules.Radius(round)) * span;
            float b = left + (float)(FishingRules.Center(round) + FishingRules.Radius(round)) * span;
            var spring = Color.FromArgb(142, 194, 160);
            Oval(g, Color.FromArgb(216, 207, 181), 35, 79, 106, 15);
            Cat(g, done && lastHit ? "happy" : "alert", Seconds, 28, 5, 120, 86);
            Line(g, Ink, 3, 120, 79, 154, 46);
            Line(g, Color.FromArgb(160, 135, 93), 1, 154, 46, 171, 97);
            Oval(g, Color.FromArgb(238, 126, 105), 167, 91, 9, 12);
            Oval(g, Water, 12, 98, 416, 81);
            using (var fill = new SolidBrush(spring)) g.FillRectangle(fill, a, 105, b - a, 55);
            foreach (float boundary in new[] { a, b })
            {
                Line(g, Green, 3, boundary, 97, boundary, 166);
                Oval(g, Green, boundary - 4, 93, 8, 8);
            }
            float fishX = left + span * (float)pos;
            float fishY = 133 + (done ? 0 : 2 * (float)Math.Sin(Seconds * 5));
            using (var fish = new SolidBrush(Color.FromArgb(212, 109, 69)))
            {
                g.FillPolygon(fish, new[] { new PointF(fishX - 8, fishY), new PointF(fishX - 22, fishY - 9), new PointF(fishX - 22, fishY + 9) });
                g.FillEllipse(fish, fishX - 14, fishY - 9, 29, 18);
            }
            Oval(g, Ink, fishX + 6, fishY - 4, 3, 3);
            for (int i = 0; i < FishingRules.Rounds; i++)
                Oval(g, i <= round ? Gold : Color.FromArgb(219, 209, 183), 350 + i * 17, 33, 10, 10);
        }
    }

    internal sealed class StretchWindow : ActivityWindow
    {
        private static readonly string[] Titles = { "발을 바닥에", "어깨를 살짝", "두 팔을 위로" };
        private static readonly string[] Guides = {
            "의자에 편하게 앉아 두 발을 바닥에 놓고 천천히 숨을 쉬어요.",
            "어깨를 귀 쪽으로 살짝 올렸다가, 숨을 내쉬며 내려요.",
            "두 팔을 편한 높이까지 천천히 올렸다가 무릎 위로 내려요."
        };
        private static readonly string[] Poses = { "idle", "shoulders", "stretch" };
        private int step, displayedRemaining = -1;
        private double start;
        private const int Duration = 8;

        private readonly bool mission;

        internal StretchWindow(bool mission = false) : base(UiLang.T("의자에서 기지개"), "", UiLang.T("다음 동작"), UiLang.T(mission ? "미션 종료" : "그만하기"))
        {
            this.mission = mission;
            SetStep(0);
        }

        private void SetStep(int next)
        {
            step = next;
            start = Seconds;
            displayedRemaining = -1;
            if (step < Guides.Length)
            {
                Heading.Text = (step + 1) + " / 3   " + UiLang.T(Titles[step]);
                Guide.Text = UiLang.T(Guides[step]);
                ActionButton.Text = UiLang.T(step < Guides.Length - 1 ? "다음 동작" :
                    mission ? "세 동작 완료 · 물 마시기" : "마치기");
                Tick();
            }
            else
            {
                if (mission) { DialogResult = DialogResult.OK; return; }
                Heading.Text = UiLang.T("가볍게 한 바퀴!");
                Guide.Text = UiLang.T("누룽지와 함께한 세 동작이 끝났어요.");
                Status.Text = UiLang.T("이제 편한 자세로 돌아가세요.");
                ActionButton.Text = UiLang.T("닫기");
                LeaveButton.Visible = false;
            }
            Canvas.Invalidate();
        }

        protected override void Act()
        {
            if (step >= Guides.Length - 1)
            {
                if (mission) DialogResult = DialogResult.OK;
                else Close();
            }
            else SetStep(step + 1);
        }

        protected override void Tick()
        {
            if (step >= Guides.Length) return;
            int remaining = Math.Max(0, Duration - (int)(Seconds - start));
            if (remaining == 0) { SetStep(step + 1); return; }
            if (remaining != displayedRemaining)
            {
                displayedRemaining = remaining;
                Status.Text = UiLang.F("{0}초   ·   편한 범위만큼 따라 해요.", remaining);
            }
        }

        protected override void Draw(Graphics g)
        {
            double t = Seconds - start;
            int active = Math.Min(step, Guides.Length - 1);
            float lift = (float)((1 - Math.Cos(t * 2.1)) / 2);
            Oval(g, Color.FromArgb(233, 217, 176), 109, 153, 222, 23);
            Cat(g, step == Guides.Length ? "happy" : Poses[active], Seconds, 113, 8 - 4 * lift, 214, 157);
            for (int i = 0; i < Guides.Length; i++)
                Line(g, i <= active ? Green : Color.FromArgb(215, 204, 177), 5, 146 + 54 * i, 185, 180 + 54 * i, 185);
        }
    }

    internal sealed class WaterWindow : ActivityWindow
    {
        private readonly TimeSpan balance;
        private readonly Stopwatch rest = Stopwatch.StartNew();
        private readonly Timer countdown = new Timer();
        private readonly Button earlyReturn;
        private bool drank;
        private int lastSeconds = -1;

        internal WaterWindow(TimeSpan remaining)
            : base(UiLang.T("물 한 모금"), UiLang.T("컵을 들어 물을 마신 뒤 아래 버튼을 눌러 주세요."), UiLang.T("물 마셨어요 · 업무 복귀"), UiLang.T("미션 종료"))
        {
            balance = remaining > TimeSpan.Zero ? remaining : TimeSpan.Zero;
            earlyReturn = MakeButton(UiLang.T("휴식 일찍 마치고 복귀"), false);
            earlyReturn.Visible = false;
            earlyReturn.Click += delegate { if (drank) DialogResult = DialogResult.OK; };
            ActionButton.Parent.Controls.Add(earlyReturn);
            if (balance == TimeSpan.Zero)
            {
                Status.Text = UiLang.T("누룽지도 옆에서 잠깐 쉬고 있어요.");
            }
            else
            {
                ActionButton.Text = UiLang.T("물 마셨어요 · 계속 쉬기");
                countdown.Interval = 250;
                countdown.Tick += delegate { UpdateBalance(); };
                UpdateBalance();
                countdown.Start();
            }
        }

        protected override void Act()
        {
            if (drank) return;
            drank = true;
            if (rest.Elapsed >= balance) { DialogResult = DialogResult.OK; return; }
            Heading.Text = UiLang.T("시원하게 한 모금!");
            Guide.Text = UiLang.T("남은 시간은 편히 쉬세요. 시간이 다 되면 업무로 돌아가요.");
            ActionButton.Text = UiLang.T("물 마심");
            ActionButton.BackColor = BackColor;
            ActionButton.FlatAppearance.BorderColor = BackColor;
            ActionButton.Enabled = false;
            AcceptButton = null;
            earlyReturn.Visible = true;
            earlyReturn.Focus();
            lastSeconds = -1;
            UpdateBalance();
            Canvas.Invalidate();
        }

        private void UpdateBalance()
        {
            int seconds = Math.Max(0, (int)Math.Ceiling((balance - rest.Elapsed).TotalSeconds));
            if (seconds == lastSeconds) return;
            lastSeconds = seconds;
            if (seconds == 0)
            {
                countdown.Stop();
                if (drank) { DialogResult = DialogResult.OK; return; }
                Status.Text = UiLang.T("쉬는 시간이 끝났어요. 물을 마시면 업무로 복귀해요.");
                ActionButton.Text = UiLang.T("물 마셨어요 · 업무 복귀");
                return;
            }
            Status.Text = UiLang.F("10분 휴식 중   ·   남은 시간 {0}:{1:00}", seconds / 60, seconds % 60);
        }

        protected override void Draw(Graphics g)
        {
            Oval(g, Color.FromArgb(224, 214, 183), 50, 149, 336, 30);
            Cat(g, drank ? "happy" : "blink", Seconds, 45, 9, 202, 151);
            // The handle sits behind the glass. A shallow ripple marks the water level.
            using (var handle = new Pen(Green, 5))
                g.DrawEllipse(handle, 304, 92, 36, 39);
            PointF[] glass = { new PointF(232, 78), new PointF(321, 78),
                new PointF(310, 151), new PointF(244, 151) };
            float level = drank ? 125 : 99;
            PointF[] liquid = { new PointF(236 + (level - 99) / 6, level), new PointF(317 - (level - 99) / 6, level),
                new PointF(308, 149), new PointF(246, 149) };
            using (var glaze = new SolidBrush(Color.FromArgb(236, 247, 238)))
            using (var aqua = new SolidBrush(Color.FromArgb(125, 204, 195)))
            using (var rim = new Pen(Green, 3) { LineJoin = LineJoin.Round })
            {
                g.FillPolygon(glaze, glass);
                g.FillPolygon(aqua, liquid);
                g.DrawPolygon(rim, glass);
                g.DrawEllipse(rim, 232, 72, 89, 12);
            }
            Line(g, Color.White, 3, 244, 88, 247, 113);
            float bob = (float)Math.Sin(Seconds * 2.4) * 2;
            Line(g, Color.FromArgb(226, 251, 239), 2, 263, level + 3 + bob, 291, level + 3 + bob);
            Oval(g, Gold, 266, 131, 6, 6);
            Oval(g, Gold, 274, 128, 6, 6);
            Oval(g, Gold, 282, 131, 6, 6);
            Oval(g, Gold, 270, 136, 14, 8);
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { countdown.Dispose(); rest.Stop(); }
            base.Dispose(disposing);
        }
    }

    internal sealed class PawWindow : ActivityWindow
    {
        private double start, lastTouch, lastTick, swat = -2;
        private bool following, inReach;
        private PointF target, toy = new PointF(223, 101), trail1 = new PointF(223, 101), trail2 = new PointF(223, 101);

        internal PawWindow() : base(UiLang.T("누룽지의 앞발 장난"), UiLang.T("누룽지가 창 안의 장난감 화살표를 톡 건드려요."), UiLang.T("처음부터 보기"), UiLang.T("닫기"))
        {
            Status.Text = UiLang.T("그림 안에서 마우스를 움직이거나 톡 눌러 보세요. Esc로 닫기.");
            Canvas.MouseMove += delegate(object sender, MouseEventArgs e) { PointAt(e.Location, false); };
            Canvas.MouseDown += delegate(object sender, MouseEventArgs e) {
                if (e.Button == MouseButtons.Left) PointAt(e.Location, true);
            };
            Canvas.MouseLeave += delegate { following = false; inReach = false; };
        }

        private void PointAt(Point pixel, bool tap)
        {
            PointF p = Canvas.ToScene(pixel);
            following = p.X >= 0 && p.X <= 440 && p.Y >= 0 && p.Y <= 200;
            if (!following) { inReach = false; return; }
            target = new PointF(p.X + 14, p.Y - 12);
            lastTouch = Seconds;
            bool near = p.X > 60 && p.X < 246 && p.Y > 44 && p.Y < 170;
            if (tap || (near && !inReach)) swat = Seconds;
            inReach = near;
        }

        protected override void Act()
        {
            start = lastTouch = Seconds;
            following = inReach = false;
            swat = -2;
            Canvas.Invalidate();
        }

        private static PointF Drift(PointF from, PointF to, float amount)
        {
            return new PointF(from.X + (to.X - from.X) * amount, from.Y + (to.Y - from.Y) * amount);
        }

        protected override void Tick()
        {
            double now = Seconds;
            if (now - lastTouch >= 6) { Close(); return; }
            double dt = Math.Min(0.1, Math.Max(0, now - lastTick));
            lastTick = now;
            double cycle = ((now - start) % 2.0) / 2.0;
            double swing = (1 - Math.Cos(2 * Math.PI * cycle)) / 2;
            var desired = following ? target : new PointF(223 + 108 * (float)swing, 101 - 38 * (float)Math.Sin(cycle * Math.PI));
            double age = now - swat;
            float kick = age >= 0 && age < 0.5 ? 46 * (float)Math.Sin(age * 2 * Math.PI) : 0;
            desired.X = Math.Max(4, Math.Min(410, desired.X + kick));
            desired.Y = Math.Max(4, Math.Min(166, desired.Y - kick / 2));
            float easing = (float)(1 - Math.Exp(-dt * 11));
            trail2 = Drift(trail2, trail1, easing);
            trail1 = Drift(trail1, toy, easing);
            toy = Drift(toy, desired, easing);
        }

        private static void Pointer(Graphics g, PointF pos, int alpha)
        {
            float x = pos.X, y = pos.Y;
            PointF[] points = { new PointF(x, y), new PointF(x + 1, y + 26), new PointF(x + 8, y + 19),
                new PointF(x + 15, y + 30), new PointF(x + 20, y + 27), new PointF(x + 13, y + 17), new PointF(x + 25, y + 16) };
            using (var fill = new SolidBrush(Color.FromArgb(alpha, 255, 248, 227)))
            using (var edge = new Pen(Color.FromArgb(alpha, Ink), 2) { LineJoin = LineJoin.Round })
            {
                g.FillPolygon(fill, points);
                g.DrawPolygon(edge, points);
            }
        }

        protected override void Draw(Graphics g)
        {
            double t = Seconds - start;
            Oval(g, Color.FromArgb(229, 215, 184), 36, 158, 192, 21);
            double age = Seconds - swat;
            bool hit = age < 0.8 || (!following && t % 2 < 0.7);
            Cat(g, hit ? "paw" : "alert", age < 0.8 ? age * 1.6 : Seconds, 37, 15, 193, 154);
            Pointer(g, trail2, 42);
            Pointer(g, trail1, 90);
            Pointer(g, toy, 255);
            if (age < 0.38)
            {
                Line(g, Gold, 3, toy.X - 8, toy.Y - 5, toy.X - 15, toy.Y - 10);
                Line(g, Gold, 3, toy.X, toy.Y - 9, toy.X - 1, toy.Y - 17);
            }
        }
    }
}
