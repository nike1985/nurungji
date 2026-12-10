using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace NurungjiDesk
{
    internal static class BugHunt
    {
        // Only the HUD is modal. Both play surfaces are small, shaped, owned windows.
        internal static bool? Play(IWin32Window owner)
        {
            using (HuntHud hud = new HuntHud(owner))
            {
                if (owner == null) hud.ShowDialog();
                else hud.ShowDialog(owner);
                return hud.Result;
            }
        }
    }

    internal sealed class HuntHud : Form
    {
        internal bool? Result { get; private set; }

        private readonly Stopwatch clock = new Stopwatch();
        private readonly Timer timer = new Timer();
        private readonly Label heading, tally, guide;
        private readonly Button catchButton, leaveButton;
        private readonly Font uiFont, headingFont;
        private readonly HuntCat cat = new HuntCat();
        private readonly HuntFirefly bug = new HuntFirefly();
        private HuntRules rules;
        private Rectangle work, board;
        private string displayName;
        private int dpi = 96;
        private long displayCheck, finishAt;
        private bool ending;
        private HuntPhase? displayedPhase;

        internal HuntHud(IWin32Window owner)
        {
            Text = UiLang.T("반딧불이 사냥"); Name = "HuntHud";
            AccessibleName = UiLang.T("누룽지와 반딧불이 사냥");
            Icon = CatArt.Icon;
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false; TopMost = true;
            StartPosition = FormStartPosition.Manual; AutoScaleMode = AutoScaleMode.None;
            BackColor = Color.FromArgb(29, 49, 50); KeyPreview = true;
            uiFont = new Font("Malgun Gothic", 9.25f, FontStyle.Regular);
            headingFont = new Font(uiFont.FontFamily, 11f, FontStyle.Bold);
            Font = uiFont;
            heading = MakeLabel("HuntTitle", UiLang.T("반딧불이 사냥"), Color.FromArgb(255, 241, 202));
            heading.Font = headingFont;
            tally = MakeLabel("HuntTally", "", Color.FromArgb(169, 224, 190));
            tally.TextAlign = ContentAlignment.MiddleRight;
            guide = MakeLabel("HuntGuide", "", Color.WhiteSmoke);
            catchButton = MakeButton("HuntCatch", UiLang.T("잡기 (Space)"), Color.FromArgb(181, 221, 180));
            leaveButton = MakeButton("HuntCancel", UiLang.T("그만두기"), Color.FromArgb(238, 224, 196));
            catchButton.Click += delegate { CatchWithKeyboard(); };
            leaveButton.Click += delegate { End(null); };
            bug.Hit += OnFlyClicked;
            timer.Interval = 33; timer.Tick += delegate { Advance(); };
            Screen screen = owner != null && owner.Handle != IntPtr.Zero
                ? Screen.FromHandle(owner.Handle) : Screen.FromPoint(Cursor.Position);
            displayName = screen.DeviceName;
            Place(screen.WorkingArea, ReadDpi(owner == null ? IntPtr.Zero : owner.Handle));
        }

        private Label MakeLabel(string name, string text, Color color)
        {
            Label label = new Label { Name = name, Text = text, ForeColor = color,
                TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true };
            Controls.Add(label); return label;
        }

        private Button MakeButton(string name, string text, Color color)
        {
            Button button = new Button { Name = name, Text = text, FlatStyle = FlatStyle.Flat,
                BackColor = color, ForeColor = Color.FromArgb(36, 58, 51), TabStop = true,
                UseVisualStyleBackColor = false };
            button.FlatAppearance.BorderSize = 0; Controls.Add(button); return button;
        }

        [DllImport("user32.dll")] private static extern uint GetDpiForWindow(IntPtr hwnd);
        private static int ReadDpi(IntPtr hwnd)
        {
            if (hwnd != IntPtr.Zero && Environment.OSVersion.Platform == PlatformID.Win32NT)
            {
                try { uint value = GetDpiForWindow(hwnd); if (value > 0) return (int)value; }
                catch (EntryPointNotFoundException) { }
            }
            using (Graphics g = Graphics.FromHwnd(hwnd)) return (int)Math.Round(g.DpiX);
        }

        private int U(int value) { return Math.Max(1, (int)Math.Round(value * dpi / 96.0)); }

        private void Place(Rectangle area, int newDpi)
        {
            work = area;
            dpi = Math.Max(72, Math.Min(384, newDpi));
            int pad = Math.Min(U(12), Math.Max(1, area.Width / 32));
            int w = Math.Min(U(334), Math.Max(1, area.Width - 2 * pad));
            int h = Math.Min(U(113), Math.Max(1, area.Height / 3));
            Bounds = new Rectangle(area.Left + pad, area.Top + pad, w, h);
            int inner = Math.Max(1, w - 2 * pad), row = Math.Max(1, (h - pad * 2) / 3);
            int badge = Math.Min(U(120), Math.Max(1, inner * 2 / 5));
            heading.SetBounds(pad, pad, Math.Max(1, inner - badge), row);
            tally.SetBounds(w-pad-badge, pad, badge, row);
            guide.SetBounds(pad, pad+row, inner, row);
            int cancelWidth = Math.Min(U(86), Math.Max(1, inner/3));
            catchButton.SetBounds(pad, pad+2*row+1, inner-cancelWidth-pad/2, row);
            leaveButton.SetBounds(w-pad-cancelWidth, pad+2*row+1, cancelWidth, row);
            board = Rectangle.FromLTRB(area.Left, Math.Min(area.Bottom-1, Bottom+pad), area.Right, area.Bottom);
            int maxSize = Math.Max(2, Math.Min(board.Width, board.Height));
            cat.SetDiameter(Math.Min(maxSize, U(96)));
            // Keep the visible target within the rules' 48 px insets on large monitors.
            bug.SetDiameter(Math.Min(maxSize, Math.Min(88, U(48))));
            if (rules == null) rules = new HuntRules(board);
            else rules.SetWorkingArea(board);
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            int measured = ReadDpi(Handle);
            if (measured != dpi) Place(work, measured);
            clock.Start(); PaintRound(0);
            cat.Show(this); bug.Show(this);
            Activate(); catchButton.Select(); timer.Start();
        }

        private void CheckDisplay(long now)
        {
            if (now < displayCheck) return;
            displayCheck = now+700;
            Screen chosen = null;
            foreach (Screen s in Screen.AllScreens)
                if (s.DeviceName == displayName) { chosen = s; break; }
            if (chosen == null) chosen = Screen.FromRectangle(Bounds);
            int measured = ReadDpi(Handle);
            if (chosen.WorkingArea != work || measured != dpi)
            {
                displayName = chosen.DeviceName;
                Place(chosen.WorkingArea, measured);
            }
        }

        private void Advance()
        {
            if (ending) return;
            long now=clock.ElapsedMilliseconds;
            if (Result.HasValue && now >= finishAt) { End(Result); return; }
            CheckDisplay(now);
            rules.Update(now); PaintRound(now);
        }

        private void OnFlyClicked(Point point)
        {
            if (ending || Result.HasValue) return;
            long now=clock.ElapsedMilliseconds;
            rules.TryCatchAt(now, point, bug.HitRadius);
            PaintRound(now);
        }

        private void CatchWithKeyboard()
        {
            if (ending || Result.HasValue) return;
            long now=clock.ElapsedMilliseconds;
            rules.TryCatch(now); PaintRound(now);
        }

        private void PaintRound(long now)
        {
            HuntPhase phase = rules.Phase;
            bool ready = phase == HuntPhase.Catch;
            bool success = phase == HuntPhase.Caught || phase == HuntPhase.Won;
            int frame = (int)((now / (success ? 104 : 134)) % 8);
            string pose = success ? "happy" : ready ? "paw" : phase == HuntPhase.Corner ? "alert" : "idle";
            cat.SetPose(pose,frame); cat.AtCenter(rules.CatPosition,board);
            bug.SetMoment(ready, (int)(now / 100 % 4));
            bug.AtCenter(rules.BugPosition,board);
            if (cat.Visible && bug.Visible == success) bug.Visible = !success;
            if (displayedPhase != phase)
            {
                displayedPhase = phase;
                switch(phase)
                {
                    case HuntPhase.Chase: guide.Text=UiLang.T("누룽지가 몰고 있어요. 금빛 고리를 기다려요."); break;
                    case HuntPhase.Corner: guide.Text=UiLang.T("구석에 몰렸어요! 반딧불이를 잘 보세요."); break;
                    case HuntPhase.Catch: guide.Text=UiLang.T("지금! 금빛 반딧불이를 클릭하거나 Space!"); break;
                    case HuntPhase.Caught: guide.Text=UiLang.T("잡았다! 누룽지와 손발이 맞았어요."); break;
                    case HuntPhase.Miss: guide.Text=UiLang.T("반딧불이가 빠져나갔어요."); break;
                    case HuntPhase.Won: guide.Text=UiLang.T("세 마리 모두 잡았어요. 누룽지가 신났어요!"); break;
                    default: guide.Text=UiLang.T("반딧불이가 풀숲으로 돌아갔어요."); break;
                }
                catchButton.BackColor=ready ? Color.FromArgb(255, 206, 108) : Color.FromArgb(181, 221, 180);
                catchButton.Text=UiLang.T(ready ? "지금 잡기 (Space)" : "잡기 (Space)");
            }
            string count=UiLang.F("{0}/{1} 마리 · {2}/{3}판", rules.Catches,
                HuntRules.RequiredCatches, rules.Round, HuntRules.MaxRounds);
            if(tally.Text!=count)tally.Text=count;
            if (!Result.HasValue && (phase == HuntPhase.Won || phase == HuntPhase.Lost))
            {
                Result = phase == HuntPhase.Won; finishAt = now + 850;
            }
        }

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            if (keyData == Keys.Escape) { End(null); return true; }
            if ((keyData == Keys.Space || keyData == Keys.Enter) && !leaveButton.Focused)
            { CatchWithKeyboard(); return true; }
            return base.ProcessCmdKey(ref msg,keyData);
        }

        private void End(bool? result)
        {
            if (ending) return;
            ending = true;
            Result = result;
            timer.Stop(); Close();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            // Alt+F4 or an owner close is an abandonment, even during terminal feedback.
            if (!ending) Result = null;
            ending = true; timer.Stop(); cat.Hide(); bug.Hide();
            base.OnFormClosing(e);
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                timer.Dispose(); clock.Stop();
                cat.Dispose(); bug.Dispose();
            }
            base.Dispose(disposing);
            if (disposing) { headingFont.Dispose(); uiFont.Dispose(); }
        }
    }

    internal abstract class HuntSprite : Form
    {
        protected static readonly Color ClearKey = Color.FromArgb(17, 14, 28);
        protected HuntSprite(string title)
        {
            Name=title; Text=UiLang.T(title); AccessibleName=Text;
            FormBorderStyle=FormBorderStyle.None; AutoScaleMode=AutoScaleMode.None;
            StartPosition=FormStartPosition.Manual; ShowInTaskbar=false; TopMost=true;
            BackColor=ClearKey; TransparencyKey=ClearKey;
            SetStyle(ControlStyles.UserPaint | ControlStyles.OptimizedDoubleBuffer |
                ControlStyles.AllPaintingInWmPaint | ControlStyles.ResizeRedraw, true);
        }
        protected override bool ShowWithoutActivation { get { return true; } }
        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp=base.CreateParams;
                cp.ExStyle |= 0x08000000 | 0x00000080; // NOACTIVATE, TOOLWINDOW
                return cp;
            }
        }
        protected override void WndProc(ref Message m)
        {
            if (m.Msg==0x0021) { m.Result=new IntPtr(3); return; } // MA_NOACTIVATE
            base.WndProc(ref m);
        }
        internal void SetDiameter(int size)
        {
            size=Math.Max(2,size);
            if (ClientSize.Width==size && ClientSize.Height==size) return;
            ClientSize=new Size(size,size); RebuildRegion(); Invalidate();
        }
        protected abstract void RebuildRegion();
        protected void ReplaceRegion(Region shape)
        {
            Region old=Region; Region=shape;
            if(old!=null)old.Dispose();
        }
        internal void AtCenter(Point center, Rectangle area)
        {
            Point target=new Point(
                Math.Max(area.Left,Math.Min(center.X-Width/2,area.Right-Width)),
                Math.Max(area.Top,Math.Min(center.Y-Height/2,area.Bottom-Height)));
            if(Location!=target)Location=target;
        }
    }

    internal sealed class HuntCat : HuntSprite
    {
        private readonly Dictionary<Bitmap,Region> masks=new Dictionary<Bitmap,Region>();
        private Bitmap sprite;
        internal HuntCat() : base("누룽지 도우미") { }
        protected override CreateParams CreateParams
        {
            get { CreateParams cp=base.CreateParams; cp.ExStyle |= 0x00080000 | 0x20; return cp; }
        }
        protected override void WndProc(ref Message m)
        {
            if(m.Msg==0x0084) { m.Result=new IntPtr(-1);return; } // HTTRANSPARENT
            base.WndProc(ref m);
        }
        internal void SetPose(string pose,int frame)
        {
            Bitmap current=CatArt.Frame(pose,frame);
            if(current==sprite)return;
            sprite=current; ApplyMask();Invalidate();
        }
        protected override void RebuildRegion()
        {
            foreach(Region region in masks.Values)region.Dispose();
            masks.Clear();ApplyMask();
        }
        private void ApplyMask()
        {
            if(sprite==null)return;
            Region mask;
            if(!masks.TryGetValue(sprite,out mask))
            {
                using(GraphicsPath rows=new GraphicsPath(FillMode.Winding))
                {
                    BitmapData data=sprite.LockBits(new Rectangle(0,0,sprite.Width,sprite.Height),
                        ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
                    try
                    {
                        byte[] row=new byte[sprite.Width*4];
                        for(int y=0;y<sprite.Height;y++)
                        {
                            Marshal.Copy(IntPtr.Add(data.Scan0,y*data.Stride),row,0,row.Length);
                            int first=-1;
                            for(int x=0;x<=sprite.Width;x++)
                            {
                                bool opaque=x<sprite.Width && row[x*4+3]>=32;
                                if(opaque && first<0)first=x;
                                if(!opaque && first>=0){rows.AddRectangle(new Rectangle(first,y,x-first,1));first=-1;}
                            }
                        }
                    }
                    finally { sprite.UnlockBits(data); }
                    using(Matrix scale=new Matrix()) { scale.Scale((float)Width/sprite.Width,(float)Height/sprite.Height);rows.Transform(scale); }
                    mask=new Region(rows);
                }
                masks.Add(sprite,mask);
            }
            ReplaceRegion(mask.Clone());
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            if(sprite==null)return;
            e.Graphics.InterpolationMode=InterpolationMode.HighQualityBicubic;
            e.Graphics.DrawImage(sprite,ClientRectangle);
        }
        protected override void Dispose(bool disposing)
        {
            if(disposing){foreach(Region region in masks.Values)region.Dispose();masks.Clear();}
            base.Dispose(disposing);
        }
    }

    internal sealed class HuntFirefly : HuntSprite
    {
        internal event Action<Point> Hit;
        private bool ready;
        private int wing;
        internal int HitRadius { get { return Math.Max(1,ClientSize.Width*22/48); } }
        internal HuntFirefly() : base("반딧불이") { Cursor=Cursors.Hand; }
        internal void SetMoment(bool catching,int beat)
        {
            if(ready==catching && wing==beat)return;
            ready=catching;wing=beat;RebuildRegion();Invalidate();
        }
        private RectangleF LeftWing { get { return new RectangleF(4,wing%2==0?11:14,20,13); } }
        private RectangleF RightWing { get { return new RectangleF(24,wing%2==0?8:11,19,14); } }
        protected override void RebuildRegion()
        {
            using(GraphicsPath shape=new GraphicsPath(FillMode.Winding))
            {
                if(ready)shape.AddEllipse(2,2,44,44);
                else
                {
                    shape.AddEllipse(LeftWing);shape.AddEllipse(RightWing);
                    shape.AddEllipse(16,12,16,27);shape.AddEllipse(16,7,5,10);shape.AddEllipse(27,6,5,10);
                }
                using(Matrix m=new Matrix()){m.Scale(Width/48f,Height/48f);shape.Transform(m);}
                ReplaceRegion(new Region(shape));
            }
        }
        protected override void OnMouseDown(MouseEventArgs e)
        {
            base.OnMouseDown(e);
            if(e.Button==MouseButtons.Left && Hit!=null)Hit(PointToScreen(e.Location));
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;g.ScaleTransform(Width/48f,Height/48f);
            if(ready)
            {
                using(Brush halo=new SolidBrush(Color.FromArgb(113,96,51)))g.FillEllipse(halo,2,2,44,44);
                using(Pen ring=new Pen(Color.FromArgb(255,224,129),wing%2==0?2.8f:1.9f))g.DrawEllipse(ring,3.5f,3.5f,41,41);
            }
            using(Brush wingColor=new SolidBrush(Color.FromArgb(176,227,207)))
            using(Pen edge=new Pen(Color.FromArgb(47,75,70),1.4f))
            using(Brush body=new SolidBrush(Color.FromArgb(70,64,44)))
            using(Brush glow=new SolidBrush(Color.FromArgb(255,221,100)))
            {
                g.FillEllipse(wingColor,LeftWing);g.DrawEllipse(edge,LeftWing);
                g.FillEllipse(wingColor,RightWing);g.DrawEllipse(edge,RightWing);
                g.FillEllipse(body,16,15,16,24);g.FillEllipse(glow,18,25,12,12);
                g.FillEllipse(body,18,12,12,12);
                g.DrawLine(edge,21,16,18,8);g.DrawLine(edge,27,16,30,7);
                g.FillEllipse(Brushes.Ivory,20,14,3,3);g.FillEllipse(Brushes.Ivory,20,27,4,4);
            }
        }
    }
}
