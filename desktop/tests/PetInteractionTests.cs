using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

namespace NurungjiDesk.Tests
{
    // Input events are dispatched only to forms on the runner's private display.
    internal static class PetInteractionTests
    {
        private const BindingFlags Private = BindingFlags.Instance | BindingFlags.NonPublic;

        private static void Check(bool ok, string explanation)
        {
            if (!ok) throw new InvalidOperationException(explanation);
        }

        private static T Field<T>(object obj, string name)
        {
            return (T)obj.GetType().GetField(name, Private).GetValue(obj);
        }

        private static void Invoke(object obj, string method, params object[] args)
        {
            obj.GetType().GetMethod(method, Private).Invoke(obj, args);
        }

        private static void ClickCat(PetForm pet, MouseButtons button)
        {
            MouseEventArgs e = new MouseEventArgs(button, 1, 55, 75, 0);
            Invoke(pet, "OnMouseDown", e);
            Invoke(pet, "OnMouseUp", e);
        }

        private static void CheckLoaf(PetForm pet)
        {
            Check(Field<string>(pet, "pose") == "loaf" && Field<string>(pet, "message") == "", "Idle pet must be a silent loaf");
        }

        private static void PetOnly(ResidentContext context, bool pending)
        {
            PetForm pet = Field<PetForm>(context, "pet");
            ReminderSchedule schedule = Field<ReminderSchedule>(context, "schedule");
            DateTime due = schedule.DueUtc;
            int windows = Application.OpenForms.Count;
            ClickCat(pet, MouseButtons.Left);
            Check(!Field<bool>(context, "busy") && !Field<ContextMenuStrip>(context, "menu").Visible, "Petting launched a menu or activity");
            Application.DoEvents();
            Check(Field<string>(pet, "pose") == "happy" && Field<string>(pet, "message") == "", "Petting should show silent happy pose");
            Check(Application.OpenForms.Count == windows && schedule.DueUtc == due && schedule.Pending == pending,
                  "Petting changed the reminder or opened a window");
            Stopwatch elapsed = Stopwatch.StartNew();
            while (Field<string>(pet, "pose") == "happy" && elapsed.ElapsedMilliseconds < 5000)
            {
                Application.DoEvents();
                Thread.Sleep(20);
            }
            Check(elapsed.ElapsedMilliseconds >= 1800 && elapsed.ElapsedMilliseconds < 5000, "Petting response was not brief");
            Check(Field<string>(pet, "pose") == (pending ? "alert" : "loaf"), "Pet did not return to its previous state");
        }

        private static void OpenMenu(ResidentContext context, bool fromTray)
        {
            if (fromTray)
                Invoke(Field<NotifyIcon>(context, "tray"), "OnMouseClick", new MouseEventArgs(MouseButtons.Left, 1, 0, 0, 0));
            else
                ClickCat(Field<PetForm>(context, "pet"), MouseButtons.Right);
            Check(!Field<bool>(context, "busy"), "A menu click launched a mission");
            Application.DoEvents();
            Check(Field<ContextMenuStrip>(context, "menu").Visible, "Expected the settings menu");
        }

        private static ToolStripMenuItem Item(ResidentContext c, string name)
        {
            return Field<ToolStripMenuItem>(c, name);
        }

        private static void Interval(ResidentContext context, int value, bool save)
        {
            OpenMenu(context, false);
            bool seen = false;
            using (System.Windows.Forms.Timer driver = new System.Windows.Forms.Timer { Interval = 35 })
            {
                driver.Tick += delegate {
                    Form dialog = Application.OpenForms.Cast<Form>().FirstOrDefault(f => f.Modal);
                    if (dialog == null) return;
                    driver.Stop();
                    dialog.Controls.OfType<NumericUpDown>().Single().Value = value;
                    seen = true;
                    ((Button)(save ? dialog.AcceptButton : dialog.CancelButton)).PerformClick();
                };
                driver.Start();
                Item(context, "interval").PerformClick();
                Application.DoEvents();
            }
            Check(seen, "Tray interval action did not open the editor");
        }

        private static void NearlyDue(ReminderSchedule schedule, int minutes)
        {
            Check(Math.Abs((schedule.DueUtc - DateTime.UtcNow).TotalSeconds - 60 * minutes) < 4, "Unexpected next reminder");
        }

        private static void CheckStored(ResidentContext context, bool paused, bool workRest, int interval)
        {
            bool fresh;
            string error;
            DeskSettings stored = Field<SettingsStore>(context, "store").Load(out fresh, out error);
            Check(!fresh && error == null && stored.Paused == paused && stored.WorkRestMode == workRest &&
                  stored.IntervalMinutes == interval, "Stored reminder choices differ from the UI");
        }

        private static void Fresh(ResidentContext context)
        {
            PetForm pet = Field<PetForm>(context, "pet");
            DeskSettings settings = Field<DeskSettings>(context, "settings");
            ReminderSchedule schedule = Field<ReminderSchedule>(context, "schedule");
            ContextMenuStrip menu = Field<ContextMenuStrip>(context, "menu");
            Rectangle area = Screen.FromControl(pet).WorkingArea;
            Check(settings.Paused && !settings.WorkRestMode && pet.Visible && !pet.ShowInTaskbar && !menu.Visible,
                  "First start should show only the quiet, visible pet and tray");
            Check(area.Contains(pet.Bounds) && area.Right - pet.Right < 30 && area.Bottom - pet.Bottom < 30, "Fresh cat is not in the lower-right corner");
            Check(Application.OpenForms.Count == 1 && !Application.OpenForms.Cast<Form>().Any(f => f.Modal), "Startup opened another window");
            // Mono does not emulate every Win32 window style. Validate the activation contract on the real form.
            Check((bool)typeof(PetForm).GetProperty("ShowWithoutActivation", Private).GetValue(pet, null), "Showing the pet requests focus");
            var style = (CreateParams)typeof(PetForm).GetProperty("CreateParams", Private).GetValue(pet, null);
            Check((style.ExStyle & 0x08000000) != 0, "Missing WS_EX_NOACTIVATE");
            object[] activate = { Message.Create(pet.Handle, 0x0021, IntPtr.Zero, IntPtr.Zero) };
            Invoke(pet, "WndProc", activate);
            Check(((Message)activate[0]).Result == (IntPtr)3, "Pet click did not return MA_NOACTIVATE");
            CheckLoaf(pet);
            schedule.Reset(DateTime.UtcNow.AddMinutes(-10), 1);
            Invoke(context, "Tick");
            Check(!schedule.Pending, "A reminder fired before opt-in");
            CheckLoaf(pet);
            PetOnly(context, false);

            OpenMenu(context, false);
            Check(Item(context, "pause").Text == "Turn on break reminders" && !Item(context, "workRest").Checked, "Off menu does not offer explicit opt-in");
            menu.Close();
            OpenMenu(context, true);
            Item(context, "workRest").PerformClick();
            Check(!settings.Paused && settings.WorkRestMode, "Selecting 50/10 did not enable reminders");
            NearlyDue(schedule, 50);
            CheckStored(context, false, true, 30);

            schedule.Reset(DateTime.UtcNow.AddHours(-1), 1);
            Invoke(context, "Tick");
            Check(schedule.Pending, "An enabled reminder did not become pending");
            PetOnly(context, true);
            OpenMenu(context, true);
            Check(Item(context, "pause").Text == "Turn off break reminders" && Item(context, "workRest").Checked && Item(context, "invite").Visible,
                  "An open invitation hid the tray settings");
            menu.Close();
            OpenMenu(context, false);
            Item(context, "pause").PerformClick();
            Check(settings.Paused && !schedule.Pending, "Turning off reminders left an invitation pending");
            DateTime pausedDue = schedule.DueUtc;
            Interval(context, 38, false);
            Check(settings.Paused && settings.IntervalMinutes == 30 && schedule.DueUtc == pausedDue, "Cancel changed reminder settings");
            Interval(context, 38, true);
            Check(!settings.Paused && !settings.WorkRestMode && settings.IntervalMinutes == 38, "Saving a custom interval did not enable regular reminders");
            NearlyDue(schedule, 38);
            CheckStored(context, false, false, 38);
            OpenMenu(context, true);
            Item(context, "pause").PerformClick();
            OpenMenu(context, true);
            Item(context, "pause").PerformClick();
            Check(!settings.Paused && !settings.WorkRestMode, "Explicit on/off changed the chosen mode");
            NearlyDue(schedule, 38);
        }

        internal static void Run(string phase, string profile)
        {
            string path = Path.Combine(profile, "NurungjiDesk", "settings.ini");
            Check(!File.Exists(path), "Pet tests require a fresh private profile");
            bool legacy = phase != "pet-fresh", paused = phase == "pet-old-off";
            if (legacy)
            {
                Check(phase == "pet-old-on" || paused, "Unknown pet test case");
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.WriteAllText(path, "version=1\ninterval=47\ntreats=5\nworkRest=True\npaused=" + paused + "\nx=140\ny=60\n");
            }
            using (ResidentContext context = new ResidentContext())
            {
                try
                {
                    if (!legacy) Fresh(context);
                    else
                    {
                        DeskSettings settings = Field<DeskSettings>(context, "settings");
                        PetForm pet = Field<PetForm>(context, "pet");
                        Check(settings.Paused == paused && settings.Treats == 5 && settings.WorkRestMode && settings.IntervalMinutes == 47,
                              "Restoring an existing profile reset its preferences");
                        Check(pet.Left == 140 && pet.Top == 60, "Restoring an existing profile moved the cat");
                        OpenMenu(context, true);
                        Check(Item(context, "workRest").Checked == !paused, "50/10 appears active while reminders are off");
                        Check(Item(context, "pause").Text == (paused ? "Turn on break reminders" : "Turn off break reminders"), "Old profile menu mislabels reminders");
                        if (paused)
                        {
                            Item(context, "workRest").PerformClick();
                            CheckStored(context, false, true, 47);
                            NearlyDue(Field<ReminderSchedule>(context, "schedule"), 50);
                        }
                    }
                }
                finally { context.ExitThread(); }
            }
        }
    }
}
