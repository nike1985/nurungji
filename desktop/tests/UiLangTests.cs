using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

namespace NurungjiDesk.Tests
{
    // Run test-locales.sh to exercise three independent launches on a private display and profile.
    internal static class UiLangTests
    {
        private static void Check(bool ok, string explanation)
        {
            if (!ok) throw new InvalidOperationException(explanation);
        }

        private static T Field<T>(ResidentContext context, string name)
        {
            return (T)typeof(ResidentContext).GetField(name, BindingFlags.NonPublic | BindingFlags.Instance)
                .GetValue(context);
        }

        private static void RefreshMenu(ResidentContext context)
        {
            ContextMenuStrip menu = Field<ContextMenuStrip>(context, "menu");
            menu.Show(10, 10);
            Application.DoEvents();
            menu.Close();
        }

        private static ToolStripMenuItem Choice(ResidentContext context, string code)
        {
            return Field<ToolStripMenuItem>(context, "language").DropDownItems.OfType<ToolStripMenuItem>()
                .Single(item => object.Equals(item.Tag, code));
        }

        private static bool HasHangul(string value)
        {
            return value.Any(ch => ch >= '\uac00' && ch <= '\ud7a3');
        }

        private static void CheckLabels(ResidentContext context, string preference, string code)
        {
            RefreshMenu(context);
            Check(UiLang.Code == code, "Expected active locale " + code + ", got " + UiLang.Code);
            Check(Choice(context, preference).Checked, "Language checkmark does not match saved preference");
            int checkedCount = Field<ToolStripMenuItem>(context, "language").DropDownItems
                .OfType<ToolStripMenuItem>().Count(item => item.Checked);
            Check(checkedCount == 1, "Language menu should have exactly one selected item");

            PetForm pet = Field<PetForm>(context, "pet");
            string brand = code == "ja" ? "ヌルンジ" : code == "ko" ? "누룽지" : "Nurungji";
            Check(pet.Text.Contains(brand) && pet.AccessibleName.Contains(brand), "Pet window/accessible name: " + pet.AccessibleName);
            Check(Field<NotifyIcon>(context, "tray").Text.Contains(brand), "Tray label did not change language");
            var topLevel = Field<ContextMenuStrip>(context, "menu").Items.OfType<ToolStripMenuItem>();
            if (code != "ko")
            {
                foreach (ToolStripMenuItem item in topLevel)
                    Check(!HasHangul(item.Text), "Untranslated tray item in " + code + ": " + item.Text);
            }
            Check(Field<ToolStripMenuItem>(context, "game").Text == UiLang.T("낚싯대 잡기 미션"), "Stale game menu text");
        }

        private static void Choose(ResidentContext context, string preference, string expected)
        {
            Choice(context, preference).PerformClick();
            Application.DoEvents();
            CheckLabels(context, preference, expected);
        }

        private static void CheckIntervalDialog(ResidentContext context, string code)
        {
            string title = null, accessibleName = null, save = null;
            // Drive the real modal loop. The script timeout catches a missing or unresponsive dialog.
            using (System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer { Interval = 40 })
            {
                timer.Tick += delegate {
                    Form f = Application.OpenForms.Cast<Form>().SingleOrDefault(form => form != Field<PetForm>(context, "pet"));
                    if (f == null) return;
                    title = f.Text;
                    accessibleName = f.Controls.OfType<NumericUpDown>().Single().AccessibleName;
                    save = ((Button)f.AcceptButton).Text;
                    timer.Stop();
                    ((Button)f.CancelButton).PerformClick();
                };
                timer.Start();
                Check(!ResidentDialogs.Interval(Field<PetForm>(context, "pet"), 18, false).HasValue, "Cancel saved the interval");
            }
            Check(title == UiLang.T("알림 간격 설정") && accessibleName == UiLang.T("알림 간격(분)"), "Interval dialog language");
            string expected = code == "ko" ? "저장" : code == "ja" ? "保存" : "Save";
            Check(save == expected, "Interval dialog confirmation: " + save);
        }

        private static void CheckDisk(ResidentContext context, string preference)
        {
            bool fresh;
            string error;
            DeskSettings disk = Field<SettingsStore>(context, "store").Load(out fresh, out error);
            Check(!fresh && error == null && disk.Language == preference, "Language was not persisted");
            Check(disk.Treats == 7 && disk.IntervalMinutes == 43 && disk.WorkRestMode, "Other settings changed with language");
        }

        private static void CheckResolution()
        {
            Check(UiLang.Resolve("auto", "ja-JP") == "ja" && UiLang.Resolve("auto", "ko-KR") == "ko", "Windows locale resolution");
            Check(UiLang.Resolve("auto", "fr-FR") == "en" && UiLang.Resolve("auto", "") == "en", "English fallback");
            Check(UiLang.Resolve("ko", "ja-JP") == "ko" && UiLang.Resolve("en", "ko-KR") == "en", "Manual preference must win");
            Check(UiLang.Preference("unknown") == "auto" && new DeskSettings().Language == "auto", "Default preference");
        }

        [STAThread]
        public static int Main(string[] args)
        {
            try
            {
                Check(args.Length == 3, "Use test-locales.sh to provide a private test profile");
                string expectedProfile = Path.GetFullPath(args[2]);
                string actualProfile = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                Check(File.Exists(Path.Combine(expectedProfile, ".nurungji-locale-test"))
                      && Path.GetFullPath(actualProfile) == expectedProfile, "Refusing to touch a real user profile");
                Thread.CurrentThread.CurrentUICulture = CultureInfo.GetCultureInfo(args[1]);
                CheckResolution();
                Application.EnableVisualStyles();
                if (args[0].StartsWith("pet-", StringComparison.Ordinal))
                {
                    PetInteractionTests.Run(args[0], expectedProfile);
                    Console.WriteLine("PASS desktop " + args[0]);
                    return 0;
                }
                using (ResidentContext context = new ResidentContext())
                {
                    try
                    {
                        if (args[0] == "fresh")
                        {
                            CheckLabels(context, "auto", "ja");
                            DeskSettings settings = Field<DeskSettings>(context, "settings");
                            settings.Treats = 7;
                            settings.IntervalMinutes = 43;
                            settings.WorkRestMode = true;
                            DateTime due = Field<ReminderSchedule>(context, "schedule").DueUtc;
                            foreach (string locale in new[] { "en", "ko", "ja" })
                            {
                                Choose(context, locale, locale);
                                CheckIntervalDialog(context, locale);
                                CheckDisk(context, locale);
                                Check(Field<ReminderSchedule>(context, "schedule").DueUtc == due, "Switching language reset the reminder clock");
                            }
                        }
                        else if (args[0] == "restore")
                        {
                            CheckLabels(context, "ja", "ja");
                            CheckDisk(context, "ja");
                            Choose(context, "auto", "ko");
                            CheckDisk(context, "auto");
                        }
                        else
                        {
                            Check(args[0] == "fallback", "Unknown scenario");
                            CheckLabels(context, "auto", "en");
                            CheckDisk(context, "auto");
                        }
                    }
                    finally { context.ExitThread(); }
                }
                Console.WriteLine("PASS desktop locale " + args[0] + " (" + args[1] + ")");
                return 0;
            }
            catch (Exception ex) { Console.Error.WriteLine(ex); return 1; }
        }
    }
}
