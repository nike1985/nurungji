// From desktop/: csc /nologo /out:"%TEMP%\NurungjiStateTests.exe" Settings.cs tests\ResidentStateTests.cs
using System;
using System.IO;

namespace NurungjiDesk.Tests
{
    internal static class ResidentStateTests
    {
        private static readonly DateTime Start = new DateTime(2026, 12, 10, 9, 0, 0, DateTimeKind.Utc);

        private static void Check(bool condition, string message)
        {
            if (!condition) throw new InvalidOperationException(message);
        }

        private static void OneInvitationAfterSleep()
        {
            ReminderSchedule clock = new ReminderSchedule();
            clock.Reset(Start, 30);
            Check(!clock.Poll(Start.AddMinutes(29), false, false), "Invitation before interval");
            DateTime wake = Start.AddHours(12);
            Check(clock.Poll(wake, false, false), "Missing invitation after sleep");
            Check(clock.Pending && !clock.Poll(wake, false, false) && !clock.Poll(wake.AddMinutes(29), false, false),
                  "Repeated timers queued extra invitations");
            Check(clock.Poll(wake.AddMinutes(30), false, false) && clock.Pending &&
                  !clock.Poll(wake.AddMinutes(30), false, false), "An ignored invitation did not repeat at its full interval");
            DateTime nextWake = wake.AddDays(2);
            Check(clock.Poll(nextWake, false, false) && !clock.Poll(nextWake, false, false) &&
                  clock.DueUtc == nextWake.AddMinutes(30), "Multiple missed intervals caused a burst");
            clock.Reset(wake, 1);
            Check(!clock.Pending && clock.Poll(wake.AddMinutes(1), false, false),
                  "A new interval must create a new invitation");
        }

        private static void NoPromptsDuringBreakOrQuiet()
        {
            ReminderSchedule clock = new ReminderSchedule();
            clock.Reset(Start, 1);
            DateTime due = Start.AddMinutes(1);
            Check(!clock.Poll(due, true, false) && !clock.Pending, "Quiet mode created an invitation");
            Check(!clock.Poll(due, false, true) && !clock.Pending, "An activity queued a second prompt");
            Check(clock.Poll(due, false, false), "Idle schedule lost its invitation");
        }

        private static void SnoozeSurvivesRestart()
        {
            ReminderSchedule clock = new ReminderSchedule();
            clock.Snooze(Start);
            Check(clock.DueUtc == Start.AddMinutes(5), "Snooze is not five minutes");
            DeskSettings settings = new DeskSettings { Paused = false, IntervalMinutes = 45, SnoozeUntilUtc = clock.DueUtc };
            ReminderSchedule restored = new ReminderSchedule();
            restored.Restore(Start.AddMinutes(3), settings);
            Check(!restored.Poll(Start.AddMinutes(4), false, false), "Restart canceled the snooze");
            Check(restored.Poll(Start.AddMinutes(5), false, false), "Restart extended the snooze");
            Check(restored.DueUtc == Start.AddMinutes(50), "Snooze permanently changed the regular interval");
            restored.Restore(Start.AddHours(2), settings);
            Check(restored.DueUtc == Start.AddHours(2).AddMinutes(45), "Expired snooze caused a stale prompt");
        }

        private static void SettingsSurviveReplacement(string directory)
        {
            string path = Path.Combine(directory, "설정 폴더", "settings.txt");
            SettingsStore store = new SettingsStore(path);
            bool firstRun; string error;
            DeskSettings fresh = store.Load(out firstRun, out error);
            Check(firstRun && error == null && fresh.IntervalMinutes == 30 && fresh.Treats == 0 && fresh.Paused && fresh.ShowPet,
                  "Unexpected first-run defaults");
            fresh.Treats = 4;
            Check(store.Save(fresh), "Initial save failed");
            fresh.Treats++;
            fresh.IntervalMinutes = 240; fresh.HasPosition = true; fresh.X = -700; fresh.Y = 35;
            fresh.ShowPet = false; fresh.Paused = true; fresh.SnoozeUntilUtc = Start;
            Check(store.Save(fresh), "Replacing an existing settings file failed");
            DeskSettings loaded = store.Load(out firstRun, out error);
            Check(!firstRun && error == null && loaded.IntervalMinutes == 240 && loaded.Treats == 5 &&
                  loaded.HasPosition && loaded.X == -700 && loaded.Y == 35 && !loaded.ShowPet &&
                  loaded.Paused && loaded.SnoozeUntilUtc == Start,
                  "Settings or treats changed across a save/load");
        }

        private static void WorkRestModePreservesCustomInterval(string directory)
        {
            string path = Path.Combine(directory, "work-rest.ini");
            File.WriteAllText(path, "interval=17\ntreats=3\n"); // Existing file from before work/rest mode.
            SettingsStore store = new SettingsStore(path);
            bool firstRun; string error;
            DeskSettings settings = store.Load(out firstRun, out error);
            Check(!firstRun && error == null && !settings.Paused && !settings.WorkRestMode && settings.EffectiveIntervalMinutes == 17,
                  "An existing user was switched to the 50-minute work block");
            settings.WorkRestMode = true;
            Check(store.Save(settings), "Could not save work/rest opt-in");
            settings = store.Load(out firstRun, out error);
            Check(settings.WorkRestMode && settings.EffectiveIntervalMinutes == 50 && settings.IntervalMinutes == 17 &&
                  settings.Treats == 3, "Enabling work/rest overwrote a custom setting");
            ReminderSchedule clock = new ReminderSchedule();
            clock.Restore(Start, settings);
            Check(!clock.Poll(Start.AddMinutes(49), false, false) && clock.Poll(Start.AddMinutes(50), false, false),
                  "Work block should first be due at 50 minutes");
            clock.Snooze(Start.AddMinutes(50));
            Check(clock.Poll(Start.AddMinutes(55), false, false) && clock.DueUtc == Start.AddMinutes(105),
                  "Snooze did not return to the 50-minute cadence");
            settings.WorkRestMode = false;
            Check(store.Save(settings), "Could not save work/rest opt-out");
            settings = store.Load(out firstRun, out error);
            clock.ChangeMode(Start.AddMinutes(56), settings);
            Check(!settings.WorkRestMode && clock.Pending && clock.DueUtc == Start.AddMinutes(73),
                  "Turning off work/rest lost the pending invitation or the custom interval");
        }

        private static void RawReminderPreferences()
        {
            string[] profiles = { "interval=30\npaused=False", "interval=30\npaused=True", "interval=47", "interval=47\npaused=broken", "", "interval=bad" };
            bool[] expected = { false, true, false, true, true, true };
            for (int i = 0; i < profiles.Length; i++)
            {
                DeskSettings settings = new DeskSettings();
                settings.Parse(profiles[i].Split('\n'));
                Check(settings.Paused == expected[i], "Incorrect reminder state for old profile: " + profiles[i]);
            }
        }

        private static void InvalidSettingsRecover(string directory)
        {
            string path = Path.Combine(directory, "damaged.txt");
            File.WriteAllText(path, "interval=241\ntreats=-3\nx=12\npaused=true\nnew-key=ok\n");
            SettingsStore store = new SettingsStore(path);
            bool firstRun; string error;
            DeskSettings data = store.Load(out firstRun, out error);
            Check(data.IntervalMinutes == 30 && data.Treats == 0 && !data.HasPosition && data.Paused,
                  "Malformed values or an incomplete screen position escaped validation");
            File.WriteAllText(path, new string('x', 65536));
            data = store.Load(out firstRun, out error);
            Check(error != null && data.IntervalMinutes == 30, "Large damaged file was accepted");
        }

        private static void FailedWriteLeavesNoTempFile(string directory)
        {
            string target = Path.Combine(directory, "blocked-target");
            Directory.CreateDirectory(target);
            SettingsStore store = new SettingsStore(target);
            Check(!store.Save(new DeskSettings()), "Writing on top of a directory should fail");
            Check(Directory.Exists(target), "A failed save damaged the target directory");
            Check(Directory.GetFiles(directory, ".settings-*.tmp").Length == 0,
                  "A failed save abandoned temporary data");
        }

        public static int Main()
        {
            string directory = Path.Combine(Path.GetTempPath(), "nurungji-state-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(directory);
            try
            {
                OneInvitationAfterSleep();
                NoPromptsDuringBreakOrQuiet();
                SnoozeSurvivesRestart();
                SettingsSurviveReplacement(directory);
                WorkRestModePreservesCustomInterval(directory);
                RawReminderPreferences();
                InvalidSettingsRecover(directory);
                FailedWriteLeavesNoTempFile(directory);
                Console.WriteLine("PASS: 8 scheduling and settings scenarios");
                return 0;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine(ex);
                return 1;
            }
            finally
            {
                Directory.Delete(directory, true);
            }
        }
    }
}
