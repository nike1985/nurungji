using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace NurungjiDesk
{
    internal static class Program
    {
        [DllImport("user32.dll")] private static extern bool SetProcessDpiAwarenessContext(IntPtr context);
        [DllImport("user32.dll")] private static extern bool SetProcessDPIAware();

        private static void EnableDpi()
        {
            if (Environment.OSVersion.Platform != PlatformID.Win32NT) return;
            try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; }
            catch (EntryPointNotFoundException) { }
            try { SetProcessDPIAware(); }
            catch (EntryPointNotFoundException) { }
        }

        [STAThread]
        private static void Main()
        {
            bool first;
            using (Mutex guard = new Mutex(true, @"Local\NurungjiDesk.Resident.v1", out first))
            {
                if (!first) return;
                try
                {
                    EnableDpi();
                    Application.EnableVisualStyles();
                    Application.SetCompatibleTextRenderingDefault(false);
                    using (ResidentContext context = new ResidentContext()) Application.Run(context);
                }
                finally { guard.ReleaseMutex(); }
            }
        }
    }

    internal sealed class PetForm : Form
    {
        [DllImport("user32.dll")] private static extern uint GetDpiForWindow(IntPtr hwnd);
        internal event Action PetClicked, MenuRequested, PositionChangedByUser;
        private string pose = "loaf", message = "";
        private int frame;
        private float scale = 1f;
        private bool pressed, dragged;
        private Point pressAt, pressOrigin;
        private readonly Color transparent = Color.FromArgb(29, 22, 33);

        internal PetForm()
        {
            ApplyLanguage();
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            AutoScaleMode = AutoScaleMode.None;
            ShowInTaskbar = false;
            TopMost = true;
            BackColor = transparent;
            TransparencyKey = transparent;
            Cursor = Cursors.Hand;
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                     ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);
            ClientSize = new Size(164, 130);
            Icon = CatArt.Icon;
        }

        internal void ApplyLanguage()
        {
            Text = UiLang.T("누룽지");
            AccessibleName = UiLang.T("바탕화면 고양이 누룽지");
        }

        protected override bool ShowWithoutActivation { get { return true; } }
        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                cp.ExStyle |= 0x08000000 | 0x00000080; // WS_EX_NOACTIVATE and WS_EX_TOOLWINDOW
                return cp;
            }
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == 0x0021) { m.Result = new IntPtr(3); return; } // MA_NOACTIVATE
            if (m.Msg == 0x02E0) // WM_DPICHANGED, suggested monitor coordinates
            {
                Rectangle bounds = Rectangle.Empty;
                if (m.LParam != IntPtr.Zero)
                {
                    NativeRect r = (NativeRect)Marshal.PtrToStructure(m.LParam, typeof(NativeRect));
                    bounds = Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom);
                }
                base.WndProc(ref m);
                SetScale((m.WParam.ToInt64() & 0xffff) / 96f);
                if (!bounds.IsEmpty) Location = bounds.Location;
                Constrain();
                return;
            }
            base.WndProc(ref m);
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct NativeRect { internal int Left, Top, Right, Bottom; }

        internal void Place(DeskSettings s)
        {
            Rectangle work = Screen.FromPoint(Cursor.Position).WorkingArea;
            Location = s.HasPosition ? new Point(s.X, s.Y) : BottomRight(work);
            float dpi;
            using (Graphics g = CreateGraphics()) dpi = g.DpiX;
            if (Environment.OSVersion.Platform == PlatformID.Win32NT)
            {
                try { uint value = GetDpiForWindow(Handle); if (value > 0) dpi = value; }
                catch (EntryPointNotFoundException) { }
            }
            SetScale(dpi / 96f);
            if (!s.HasPosition) Location = BottomRight(work);
            Constrain();
        }

        internal void MoveToBottomRight()
        {
            Rectangle work = Screen.FromRectangle(Bounds).WorkingArea;
            Location = BottomRight(work);
            Constrain();
            if (PositionChangedByUser != null) PositionChangedByUser();
        }

        private Point BottomRight(Rectangle work)
        {
            return new Point(work.Right - Width - (int)Math.Round(16 * scale),
                             work.Bottom - Height - (int)Math.Round(12 * scale));
        }

        private void SetScale(float newScale)
        {
            scale = Math.Max(0.75f, Math.Min(5f, newScale));
            ClientSize = new Size((int)Math.Round(164 * scale), (int)Math.Round(130 * scale));
        }

        private Point Fit(Point at, Rectangle work)
        {
            return new Point(Math.Max(work.Left, Math.Min(at.X, work.Right - Width)),
                             Math.Max(work.Top, Math.Min(at.Y, work.Bottom - Height)));
        }

        internal void Constrain()
        {
            if (pressed || IsDisposed) return;
            Point best = Fit(Location, Screen.FromRectangle(Bounds).WorkingArea);
            if (best != Location) Location = best;
        }

        internal void DrawPose(string newPose, int newFrame, string speech)
        {
            if (newPose == pose && newFrame == frame && speech == message) return;
            pose = newPose; frame = newFrame; message = speech;
            if (Visible) Invalidate();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            Graphics g = e.Graphics;
            g.Clear(transparent);
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            int size = (int)Math.Round(94 * scale);
            g.DrawImage(CatArt.Frame(pose, frame), (ClientSize.Width - size) / 2,
                        ClientSize.Height - size - (int)(3 * scale), size, size);
            string caption = message;
            if (caption.Length == 0) return;
            Rectangle r = new Rectangle((int)(5 * scale), (int)(4 * scale), ClientSize.Width - (int)(10 * scale), (int)(27 * scale));
            using (GraphicsPath bubble = Rounded(r, (int)(10 * scale)))
            using (Brush fill = new SolidBrush(Color.FromArgb(54, 48, 57)))
            {
                g.FillPath(fill, bubble);
                TextRenderer.DrawText(g, caption, Font, r, Color.FromArgb(255, 240, 208),
                    TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding |
                    TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis);
            }
        }

        private static GraphicsPath Rounded(Rectangle r, int radius)
        {
            int d = Math.Max(2, radius * 2);
            GraphicsPath path = new GraphicsPath();
            path.AddArc(r.Left, r.Top, d, d, 180, 90);
            path.AddArc(r.Right - d, r.Top, d, d, 270, 90);
            path.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            path.AddArc(r.Left, r.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }

        protected override void OnMouseDown(MouseEventArgs e)
        {
            base.OnMouseDown(e);
            if (e.Button != MouseButtons.Left) return;
            pressAt = Cursor.Position; pressOrigin = Location;
            pressed = true; dragged = false; Capture = true;
        }
        protected override void OnMouseMove(MouseEventArgs e)
        {
            base.OnMouseMove(e);
            if (!pressed) return;
            Point here = Cursor.Position;
            int dx = here.X - pressAt.X, dy = here.Y - pressAt.Y;
            if (!dragged && (Math.Abs(dx) >= SystemInformation.DragSize.Width / 2 ||
                             Math.Abs(dy) >= SystemInformation.DragSize.Height / 2)) dragged = true;
            if (dragged) Location = Fit(new Point(pressOrigin.X + dx, pressOrigin.Y + dy), Screen.FromPoint(here).WorkingArea);
        }
        protected override void OnMouseUp(MouseEventArgs e)
        {
            base.OnMouseUp(e);
            if (e.Button == MouseButtons.Right) { if (MenuRequested != null) MenuRequested(); return; }
            if (e.Button != MouseButtons.Left || !pressed) return;
            bool moved = dragged; pressed = false; Capture = false;
            if (moved) { if (PositionChangedByUser != null) PositionChangedByUser(); }
            else if (PetClicked != null) PetClicked();
        }
        protected override void OnMouseCaptureChanged(EventArgs e)
        {
            base.OnMouseCaptureChanged(e);
            if (!Capture) pressed = false;
        }
    }

    internal enum PetAction { None, Invite, Game, BugHunt, Stretch, Paw, Snooze, Interval, GuestLink, Duel }

    internal sealed class ResidentContext : ApplicationContext
    {
        private readonly PetForm pet;
        private readonly NotifyIcon tray;
        private readonly ContextMenuStrip menu = new ContextMenuStrip();
        private readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
        private readonly ReminderSchedule schedule = new ReminderSchedule();
        private readonly Stopwatch animation = Stopwatch.StartNew();
        private readonly SettingsStore store;
        private readonly DeskSettings settings;
        private ToolStripMenuItem info, invite, game, hunt, stretch, paw, feed, guestLink, duel, snooze, pause, interval, workRest, showPet, resetPosition, startup, saveStatus, language;
        private bool busy, closing;
        private string persistMessage, transientPose = "loaf", transientText = "";
        private DateTime transientUntil = DateTime.MinValue, lastPositionCheck = DateTime.MinValue;

        internal ResidentContext()
        {
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            store = new SettingsStore(string.IsNullOrEmpty(local) ? null : Path.Combine(local, "NurungjiDesk", "settings.ini"));
            bool first;
            settings = store.Load(out first, out persistMessage);
            UiLang.Select(settings.Language);
            schedule.Restore(DateTime.UtcNow, settings);
            pet = new PetForm();
            // Application.Run auto-shows MainForm. Keep the tray loop independent
            // so a saved hidden pet stays hidden, and close explicitly on exit.
            pet.FormClosed += delegate { if (!closing) ExitThread(); };
            pet.Place(settings);
            pet.PetClicked += PetCat;
            pet.MenuRequested += OpenMenu;
            pet.PositionChangedByUser += delegate
            {
                settings.HasPosition = true; settings.X = pet.Left; settings.Y = pet.Top; Save();
            };
            BuildMenu();
            tray = new NotifyIcon { Icon = CatArt.Icon, ContextMenuStrip = menu };
            RefreshTrayText();
            tray.Visible = true;
            tray.MouseClick += delegate(object sender, MouseEventArgs e) { if (e.Button == MouseButtons.Left && !busy) OpenMenu(); };
            tray.BalloonTipClicked += delegate { if (schedule.Pending) Queue(PetAction.Invite); };
            if (settings.ShowPet) pet.Show();
            if (first) Save();
            timer.Interval = settings.ShowPet ? 125 : 1000;
            timer.Tick += delegate { Tick(); };
            Tick();
            timer.Start();
        }

        private void Save()
        {
            persistMessage = store.Save(settings) ? null : "설정을 저장하지 못했어요. 이번 실행에는 적용돼요.";
        }

        private ToolStripMenuItem Add(string text, Action action)
        {
            ToolStripMenuItem item = new ToolStripMenuItem(UiLang.T(text)) { Tag = text };
            if (action != null) item.Click += delegate { action(); };
            menu.Items.Add(item);
            return item;
        }

        private void BuildMenu()
        {
            info = Add("", null); info.Enabled = false;
            invite = Add("누룽지의 초대 열기", delegate { Queue(PetAction.Invite); });
            game = Add("낚싯대 잡기 미션", delegate { Queue(PetAction.Game); });
            hunt = Add("책상 벌레 잡기 미션", delegate { Queue(PetAction.BugHunt); });
            paw = Add("앞발과 놀기", delegate { Queue(PetAction.Paw); });
            stretch = Add("지금 스트레칭 하기", delegate { Queue(PetAction.Stretch); });
            feed = Add("간식 한 개 주기", Feed);
            guestLink = Add("친구용 초대 링크 복사", delegate { Queue(PetAction.GuestLink); });
            duel = Add("친구와 기록 대결", delegate { Queue(PetAction.Duel); });
            menu.Items.Add(new ToolStripSeparator());
            snooze = Add("5분 뒤에 알려 주기", Snooze);
            pause = Add("휴식 알림 끄기", TogglePause);
            workRest = Add("50분 업무 · 10분 휴식", ToggleWorkRest);
            interval = Add("알림 간격 설정…", delegate { Queue(PetAction.Interval); });
            menu.Items.Add(new ToolStripSeparator());
            showPet = Add("바탕화면에 고양이 표시", delegate
            {
                settings.ShowPet = !settings.ShowPet;
                if (settings.ShowPet) { pet.Constrain(); pet.Show(); }
                else pet.Hide();
                timer.Interval = settings.ShowPet ? 125 : 1000;
                Save();
            });
            resetPosition = Add("오른쪽 아래로 보내기", pet.MoveToBottomRight);
            startup = Add("Windows 로그인 시 자동 시작", ToggleStartup);
            language = Add("언어", null);
            AddLanguage("auto", UiLang.T("Windows 표시 언어 사용"));
            AddLanguage("ko", "한국어");
            AddLanguage("en", "English");
            AddLanguage("ja", "日本語");
            saveStatus = Add("", null); saveStatus.Enabled = false;
            menu.Items.Add(new ToolStripSeparator());
            Add("누룽지 종료", delegate { pet.BeginInvoke(new Action(ExitThread)); });
            menu.Opening += delegate { UpdateMenu(); };
        }

        private void AddLanguage(string code, string label)
        {
            ToolStripMenuItem choice = new ToolStripMenuItem(label) { Tag = code };
            choice.Click += delegate
            {
                if (busy || closing) return;
                settings.Language = code;
                UiLang.Select(code);
                Save();
                pet.ApplyLanguage();
                RefreshTrayText();
                transientUntil = DateTime.MinValue;
                Tick();
                UpdateMenu();
            };
            language.DropDownItems.Add(choice);
        }

        private void RefreshTrayText()
        {
            tray.Text = settings.Paused ? UiLang.T("누룽지 · 휴식 알림 꺼짐")
                      : schedule.Pending ? UiLang.T("누룽지 · 쉬는 시간이 왔어요")
                      : settings.SnoozeUntilUtc > DateTime.UtcNow ? UiLang.T("누룽지 · 알림 미루는 중")
                      : UiLang.T("누룽지 · 쉬는 시간");
        }

        private void UpdateMenu()
        {
            DateTime now = DateTime.UtcNow;
            foreach (ToolStripItem item in menu.Items)
                if (item.Tag is string) item.Text = UiLang.T((string)item.Tag);
            language.Enabled = !busy;
            foreach (ToolStripMenuItem choice in language.DropDownItems)
            {
                string code = (string)choice.Tag;
                choice.Checked = code == settings.Language;
                if (code == "auto") choice.Text = UiLang.T("Windows 표시 언어 사용");
            }
            string when = settings.Paused ? UiLang.T("휴식 알림 꺼짐") : schedule.Pending ? UiLang.T("쉬는 시간") :
                          UiLang.F("다음 {0}", schedule.DueUtc.ToLocalTime().ToString("HH:mm"));
            info.Text = UiLang.F("간식 {0}개  ·  {1}", settings.Treats, when);
            invite.Visible = schedule.Pending;
            invite.Enabled = game.Enabled = hunt.Enabled = stretch.Enabled = paw.Enabled = interval.Enabled = !busy;
            workRest.Enabled = !busy; workRest.Checked = settings.WorkRestMode && !settings.Paused;
            guestLink.Enabled = duel.Enabled = resetPosition.Enabled = !busy;
            feed.Enabled = !busy && settings.Treats > 0;
            snooze.Enabled = !busy && !settings.Paused;
            pause.Enabled = !busy;
            pause.Text = settings.Paused ? UiLang.T("휴식 알림 켜기") : UiLang.T("휴식 알림 끄기");
            interval.Text = settings.WorkRestMode ? UiLang.F("일반 모드로 전환 · 간격 설정… ({0}분)", settings.IntervalMinutes)
                                                 : UiLang.F("알림 간격 설정… ({0}분)", settings.IntervalMinutes);
            if (!settings.Paused && settings.SnoozeUntilUtc > now) snooze.Text = UiLang.T("5분 더 미루기");
            else snooze.Text = UiLang.T("5분 뒤에 알려 주기");
            showPet.Checked = settings.ShowPet;
            showPet.Enabled = !busy;
            try
            {
                startup.Checked = StartupRegistration.IsEnabled(Application.ExecutablePath);
                startup.Enabled = !busy;
            }
            catch (Exception ex)
            {
                if (!SettingsStore.IsIoFailure(ex)) throw;
                startup.Enabled = false; startup.Checked = false;
            }
            saveStatus.Text = UiLang.T(persistMessage ?? "");
            saveStatus.Visible = persistMessage != null;
        }

        private void OpenMenu()
        {
            if (!closing) menu.Show(Cursor.Position);
        }
        private void PetCat()
        {
            if (closing || busy) return;
            Hint("happy", "", 3);
            Tick();
        }

        private void Hint(string pose, string text, int seconds)
        {
            transientPose = pose; transientText = text; transientUntil = DateTime.UtcNow.AddSeconds(seconds);
        }

        private void Notice(string title, string text)
        {
            // A tray notification never activates an activity window.
            tray.ShowBalloonTip(4000, title, text, ToolTipIcon.None);
        }

        private void Tick()
        {
            if (closing) return;
            DateTime now = DateTime.UtcNow;
            if (schedule.Poll(now, settings.Paused, busy))
            {
                Notice(UiLang.T("누룽지의 쉬는 시간"), UiLang.T("이 알림을 누르거나 고양이를 우클릭해 쉬는 시간을 열어 보세요."));
                RefreshTrayText();
            }
            if ((now - lastPositionCheck).TotalSeconds >= 2 || now < lastPositionCheck)
            {
                pet.Constrain(); lastPositionCheck = now;
            }
            string pose = "loaf", text = "";
            int frameMs = 450;
            if (now < transientUntil) { pose = transientPose; text = transientText; frameMs = 190; }
            else if (!settings.Paused && schedule.Pending) { pose = "alert"; text = UiLang.T("잠깐 같이 쉴래요?"); frameMs = 190; }
            pet.DrawPose(pose, (int)(animation.ElapsedMilliseconds / frameMs % 8), text);
        }

        private void ResetSchedule()
        {
            schedule.Reset(DateTime.UtcNow, settings.EffectiveIntervalMinutes);
            if (settings.SnoozeUntilUtc != DateTime.MinValue)
            {
                settings.SnoozeUntilUtc = DateTime.MinValue; Save();
            }
            RefreshTrayText();
        }

        private void ToggleWorkRest()
        {
            if (busy || closing) return;
            bool wasPaused = settings.Paused;
            settings.WorkRestMode = wasPaused || !settings.WorkRestMode;
            settings.Paused = false;
            if (wasPaused) ResetSchedule();
            else
            {
                schedule.ChangeMode(DateTime.UtcNow, settings);
                RefreshTrayText();
            }
            Save();
            transientUntil = DateTime.MinValue;
            Tick();
        }

        private void TogglePause()
        {
            if (busy || closing) return;
            settings.Paused = !settings.Paused;
            ResetSchedule(); Save();
            transientUntil = DateTime.MinValue;
            Tick();
        }

        private void Snooze()
        {
            if (closing || settings.Paused) return;
            schedule.Snooze(DateTime.UtcNow);
            settings.SnoozeUntilUtc = schedule.DueUtc;
            Save();
            RefreshTrayText();
            transientUntil = DateTime.MinValue;
            Tick();
        }

        private void Feed()
        {
            if (busy || closing || settings.Treats <= 0) return;
            settings.Treats--;
            Save();
            Hint("happy", UiLang.T("냠냠, 고마워요!"), 6);
            if (!pet.Visible) Notice(UiLang.T("누룽지가 간식을 먹었어요"), UiLang.F("남은 간식은 {0}개예요.", settings.Treats));
            Tick();
        }

        private void ToggleStartup()
        {
            try { StartupRegistration.SetEnabled(Application.ExecutablePath, !StartupRegistration.IsEnabled(Application.ExecutablePath)); }
            catch (Exception ex)
            {
                if (!SettingsStore.IsIoFailure(ex)) throw;
                MessageBox.Show(pet, UiLang.T("Windows 로그인 시 자동 시작 설정을 바꾸지 못했어요. 사용자 계정 권한을 확인해 주세요."),
                                UiLang.T("누룽지"), MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
        }

        private void Queue(PetAction action)
        {
            if (closing || busy) return;
            busy = true;
            pet.BeginInvoke(new Action(delegate { Run(action, null); }));
        }

        private bool? PlayRound(PetAction action)
        {
            if (action == PetAction.Game)
            {
                bool? outcome = null;
                Activities.Game(pet, delegate(bool won) { if (!outcome.HasValue) outcome = won; });
                return outcome;
            }
            bool restorePet = pet.Visible;
            if (restorePet) pet.Hide();
            try { return BugHunt.Play(pet); }
            finally
            {
                if (restorePet && !closing && !pet.IsDisposed && settings.ShowPet) pet.Show();
            }
        }

        private void Run(PetAction action, Stopwatch mission)
        {
            bool restart = true, queuedRetry = false;
            try
            {
                if (closing) return;
                if (action == PetAction.GuestLink)
                {
                    restart = false;
                    CopyGuestLink();
                    return;
                }
                if (action == PetAction.Duel)
                {
                    restart = false;
                    OpenDuel();
                    return;
                }
                if (action == PetAction.Interval)
                {
                    int? chosen = ResidentDialogs.Interval(pet, settings.IntervalMinutes, settings.WorkRestMode);
                    restart = chosen.HasValue;
                    if (chosen.HasValue)
                    {
                        settings.Paused = false;
                        settings.IntervalMinutes = chosen.Value;
                        settings.WorkRestMode = false;
                        Save();
                    }
                    return;
                }
                if (action == PetAction.Invite) action = ResidentDialogs.Invitation(pet, settings.WorkRestMode);
                if (closing) return;
                if (action == PetAction.Snooze) { restart = false; Snooze(); return; }
                if (action == PetAction.Game || action == PetAction.BugHunt)
                {
                    if (mission == null) mission = Stopwatch.StartNew();
                    bool? result = PlayRound(action);
                    if (closing || !result.HasValue) return;
                    if (!result.Value)
                    {
                        // Only one attempt per dispatch. A failed round must have disposed
                        // its windows before the next starts. Keep busy across this handoff.
                        pet.BeginInvoke(new Action(delegate { Run(action, mission); }));
                        queuedRetry = true;
                        return;
                    }
                    if (settings.Treats < int.MaxValue) settings.Treats++;
                    Save();
                    Hint("happy", UiLang.T("간식 한 개 획득!"), 5);
                    if (closing) return;
                    bool stretched = Activities.MissionStretch(pet);
                    if (!stretched || closing) return;
                    TimeSpan remaining = TimeSpan.Zero;
                    if (settings.WorkRestMode)
                    {
                        remaining = TimeSpan.FromMinutes(10) - mission.Elapsed;
                        if (remaining < TimeSpan.Zero) remaining = TimeSpan.Zero;
                    }
                    if (Activities.Water(pet, remaining) && !closing)
                        Hint("happy", UiLang.T("물 한 모금, 업무 복귀!"), 6);
                    return;
                }
                if (action == PetAction.Stretch) Activities.Stretch(pet);
                else if (action == PetAction.Paw) Activities.Paw(pet);
            }
            finally
            {
                if (!queuedRetry)
                {
                    busy = false;
                    if (!closing)
                    {
                        if (restart) ResetSchedule();
                        Tick();
                    }
                }
            }
        }

        private void CopyGuestLink()
        {
            const string address = "https://nurungji-midnight.sean53.chatgpt.site/guest";
            try { Clipboard.SetText(address); }
            catch (Exception ex)
            {
                if (!(ex is ExternalException) && !(ex is ThreadStateException) &&
                    !(ex is System.Security.SecurityException)) throw;
                if (!closing) ResidentDialogs.LinkFallback(pet, UiLang.T("친구용 초대 링크"), UiLang.T("클립보드를 사용할 수 없어요. 아래 주소를 직접 복사해 주세요."), address);
                return;
            }
            Hint("happy", UiLang.T("친구 초대 링크 복사했어요!"), 5);
            if (!pet.Visible) Notice(UiLang.T("초대 링크를 복사했어요"), UiLang.T("친구에게 붙여넣어 주세요. 링크를 열면 브라우저에서 누룽지를 만나요."));
        }

        private void OpenDuel()
        {
            const string address = "https://nurungji-midnight.sean53.chatgpt.site/duel";
            try
            {
                using (Process browser = Process.Start(new ProcessStartInfo(address) { UseShellExecute = true })) { }
            }
            catch (Exception ex)
            {
                if (!(ex is System.ComponentModel.Win32Exception) && !(ex is InvalidOperationException) &&
                    !(ex is System.Security.SecurityException) && !(ex is NotSupportedException) &&
                    !(ex is IOException)) throw;
                if (!closing) ResidentDialogs.LinkFallback(pet, UiLang.T("친구와 기록 대결"), UiLang.T("기본 브라우저를 열 수 없어요. 주소를 복사해 브라우저에 붙여넣어 주세요."), address);
            }
        }

        protected override void ExitThreadCore()
        {
            if (closing) return;
            closing = true;
            timer.Stop();
            tray.Visible = false;
            List<Form> forms = new List<Form>();
            foreach (Form form in Application.OpenForms) if (form != pet) forms.Add(form);
            foreach (Form form in forms) if (!form.IsDisposed) form.Close();
            if (!pet.IsDisposed) pet.Close();
            base.ExitThreadCore();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                closing = true;
                timer.Dispose();
                tray.Visible = false;
                tray.Dispose();
                menu.Dispose();
                pet.Dispose();
            }
            base.Dispose(disposing);
        }
    }

    internal static class ResidentDialogs
    {
        private static Form Card(string title, int height)
        {
            return new Form
            {
                Text = title, Icon = CatArt.Icon, ClientSize = new Size(352, height),
                Font = SystemFonts.MessageBoxFont, BackColor = Color.FromArgb(253, 247, 230),
                ForeColor = Color.FromArgb(54, 46, 51), FormBorderStyle = FormBorderStyle.FixedDialog,
                StartPosition = FormStartPosition.CenterScreen, MaximizeBox = false, MinimizeBox = false,
                ShowInTaskbar = false, AutoScaleDimensions = new SizeF(96, 96), AutoScaleMode = AutoScaleMode.Dpi
            };
        }
        private static void Text(Form form, string text, int top, int height)
        {
            form.Controls.Add(new Label { Text = text, Left = 17, Top = top, Width = 318, Height = height,
                                          TextAlign = ContentAlignment.MiddleLeft });
        }
        private static Button AddButton(Form form, string text, int top)
        {
            Button b = new Button { Text = text, Left = 17, Top = top, Width = 318, Height = 34, UseVisualStyleBackColor = true };
            form.Controls.Add(b); return b;
        }
        private static PetAction Choose(IWin32Window owner, string title, string intro, string[] labels, PetAction[] actions)
        {
            using (Form form = Card(title, 72 + 41 * labels.Length))
            {
                Text(form, intro, 10, 44);
                PetAction chosen = PetAction.None;
                for (int i = 0; i < labels.Length; i++)
                {
                    PetAction value = actions[i];
                    Button b = AddButton(form, labels[i], 58 + 41 * i);
                    b.Click += delegate { chosen = value; form.DialogResult = DialogResult.OK; };
                    if (i == 0) form.AcceptButton = b;
                }
                form.KeyPreview = true;
                form.KeyDown += delegate(object sender, KeyEventArgs e)
                {
                    if (e.KeyCode == Keys.Escape) { e.SuppressKeyPress = true; form.DialogResult = DialogResult.Cancel; }
                };
                form.ShowDialog(owner);
                return chosen;
            }
        }

        internal static PetAction Invitation(IWin32Window owner, bool workRest)
        {
            return Choose(owner, UiLang.T("누룽지의 쉬는 시간"),
                workRest ? UiLang.T("10분 휴식을 시작할까요? 놀이 후 스트레칭과 물 한 모금까지 함께해요.")
                         : UiLang.T("어떤 미션을 할까요? 놀이 후 스트레칭과 물 한 모금까지 함께해요."),
                new[] { UiLang.T("낚싯대 잡기"), UiLang.T("책상 벌레 잡기"), UiLang.T("5분 뒤에 알려 주세요") },
                new[] { PetAction.Game, PetAction.BugHunt, PetAction.Snooze });
        }

        internal static void LinkFallback(IWin32Window owner, string title, string explanation, string address)
        {
            using (Form form = Card(title, 174))
            {
                Text(form, explanation, 9, 43);
                TextBox field = new TextBox
                {
                    Left = 17, Top = 57, Width = 318, Height = 53, Multiline = true,
                    ReadOnly = true, WordWrap = true, HideSelection = false,
                    Text = address, AccessibleName = title
                };
                form.Controls.Add(field);
                Button close = AddButton(form, UiLang.T("닫기"), 124);
                close.DialogResult = DialogResult.OK;
                form.AcceptButton = close; form.CancelButton = close;
                form.Shown += delegate { field.Focus(); field.SelectAll(); };
                form.ShowDialog(owner);
            }
        }

        internal static int? Interval(IWin32Window owner, int current, bool workRest)
        {
            using (Form form = Card(UiLang.T("알림 간격 설정"), 148))
            {
                Text(form, workRest ? UiLang.T("저장하면 50/10 모드 대신 정한 간격으로 휴식 알림을 켭니다. (1~240분)") : UiLang.T("저장하면 정한 간격으로 휴식 알림을 켭니다. (1~240분)"), 4, 42);
                NumericUpDown field = new NumericUpDown
                {
                    AccessibleName = UiLang.T("알림 간격(분)"), Minimum = 1, Maximum = 240, Value = current,
                    Left = 17, Top = 49, Width = 105
                };
                form.Controls.Add(field);
                Label unit = new Label { Text = UiLang.T("분"), Left = 129, Top = 50, Height = 23, Width = 100 };
                form.Controls.Add(unit);
                Button ok = AddButton(form, UiLang.T("저장"), 96);
                ok.Width = 154; ok.DialogResult = DialogResult.OK;
                Button cancel = AddButton(form, UiLang.T("취소"), 96);
                cancel.Left = 181; cancel.Width = 154; cancel.DialogResult = DialogResult.Cancel;
                form.AcceptButton = ok; form.CancelButton = cancel;
                form.Shown += delegate { field.Focus(); field.Select(0, field.Text.Length); };
                return form.ShowDialog(owner) == DialogResult.OK ? (int?)field.Value : null;
            }
        }
    }
}
