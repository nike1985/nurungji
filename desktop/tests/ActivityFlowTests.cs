// Compile desktop/*.cs plus this file and both CatArt resources, with
// /main:NurungjiDesk.Tests.ActivityFlowTests /r:System.Drawing.dll /r:System.Windows.Forms.dll.
using System;
using System.Diagnostics;
using System.Windows.Forms;

namespace NurungjiDesk.Tests
{
    internal static class ActivityFlowTests
    {
        private static void Check(bool ok, string message)
        {
            if (!ok) throw new InvalidOperationException(message);
        }

        // Drive the actual modal message loop. This suite can run on Windows or under Xvfb.
        private static void Drive(Action show, Action<Form, int> step)
        {
            Exception failure = null;
            int ticks = 0;
            using (Timer driver = new Timer { Interval = 40 })
            {
                driver.Tick += delegate {
                    if (Application.OpenForms.Count == 0) return;
                    Form f = Application.OpenForms[0];
                    if (!f.Visible) return;
                    try
                    {
                        Check(++ticks < 160, "Timed out waiting for " + f.Text);
                        step(f, ticks);
                    }
                    catch (Exception ex) { failure = ex; f.Close(); }
                };
                driver.Start();
                show();
            }
            if (failure != null) throw failure;
            Check(ticks > 0, "Activity did not show");
        }

        private static Button Primary(Form f) { return (Button)f.AcceptButton; }

        private static Button FindButton(Control parent, string text)
        {
            foreach (Control c in parent.Controls)
            {
                Button b = c as Button;
                if (b != null && b.Visible && b.Text == text) return b;
                Button child = FindButton(c, text);
                if (child != null) return child;
            }
            return null;
        }

        private static void Stretch(bool finish)
        {
            bool complete = false;
            Drive(delegate { complete = Activities.MissionStretch(null); }, delegate(Form f, int step) {
                if (step == 3)
                    Check(Primary(f).Text.Contains("세 동작 완료"), "Missing third stretch");
                if (step == 3 && !finish) f.Close();
                else Primary(f).PerformClick();
            });
            Check(complete == finish, "Stretch completion was lost or granted on cancel");
        }

        private static void WaterConfirmation()
        {
            bool complete = false;
            Drive(delegate { complete = Activities.Water(null, TimeSpan.Zero); }, delegate(Form f, int step) {
                Check(Primary(f).Text == "물 마셨어요 · 업무 복귀", "Missing explicit sip action");
                Primary(f).PerformClick();
            });
            Check(complete, "Ordinary drink confirmation failed");

            complete = false;
            Drive(delegate { complete = Activities.Water(null, TimeSpan.FromMilliseconds(80)); }, delegate(Form f, int step) {
                // A spent countdown must keep the window open until the user has actually confirmed.
                if (step == 9) { Check(Primary(f).Text == "물 마셨어요 · 업무 복귀", "Timer did not finish"); f.Close(); }
            });
            Check(!complete, "Timer marked water as drunk");

            bool returnedEarly = false;
            Drive(delegate { returnedEarly = Activities.Water(null, TimeSpan.FromMinutes(2)); }, delegate(Form f, int step) {
                if (step == 1) Primary(f).PerformClick();
                else
                {
                    Button early = FindButton(f, "휴식 일찍 마치고 복귀");
                    Check(early != null, "Early return unavailable after drinking");
                    early.PerformClick();
                }
            });
            Check(returnedEarly, "Explicit early return failed");

            var elapsed = Stopwatch.StartNew();
            Drive(delegate { complete = Activities.Water(null, TimeSpan.FromMilliseconds(600)); }, delegate(Form f, int step) {
                if (step == 1) Primary(f).PerformClick();
            });
            Check(complete && elapsed.ElapsedMilliseconds >= 550, "Confirmed drink failed to wait for balance");

            Drive(delegate { complete = Activities.Water(null, TimeSpan.FromMinutes(2)); }, delegate(Form f, int step) {
                if (step == 1) Primary(f).PerformClick(); else f.Close();
            });
            Check(!complete, "Closing the rest window completed the mission");
        }

        private static void FishingLoss(bool abandon)
        {
            bool? outcome = null;
            Drive(delegate { Activities.Game(null, delegate(bool won) { outcome = won; }); }, delegate(Form f, int step) {
                Button b = Primary(f);
                if (b.Text == "바로 재도전")
                {
                    if (abandon) f.Close();
                    // Otherwise wait for the visible loss message and automatic retry.
                }
                else b.PerformClick();
            });
            Check(abandon ? !outcome.HasValue : outcome == false, "Abandon was confused with retry");
        }

        private static void LanguageChange(string lang, string title, string firstStep, string next)
        {
            UiLang.Select(lang);
            Drive(delegate { Activities.MissionStretch(null); }, delegate(Form f, int step) {
                Check(f.Text == title && Primary(f).Text == next, "Activity did not use the selected language");
                Control panel = f.Controls[0];
                bool found = false;
                foreach (Control c in panel.Controls)
                    if (c is Label && c.Text.EndsWith(firstStep)) found = true;
                Check(found, "Stretch directions kept the previous language");
                f.Close();
            });
        }

        [STAThread]
        public static int Main()
        {
            try
            {
                Application.EnableVisualStyles();
                UiLang.Select("ko");
                Stretch(false); Stretch(true);
                WaterConfirmation();
                FishingLoss(true); FishingLoss(false);
                LanguageChange("en", "Nurungji · Seated stretches", "Feet on the floor", "Next stretch");
                LanguageChange("ja", "ヌルンジ · 椅子でストレッチ", "足を床につける", "次の動き");
                LanguageChange("ko", "누룽지 · 의자에서 기지개", "발을 바닥에", "다음 동작");
                Console.WriteLine("PASS: mission flow, retry/cancel and activity language changes");
                return 0;
            }
            catch (Exception ex) { Console.Error.WriteLine(ex); return 1; }
        }
    }
}
