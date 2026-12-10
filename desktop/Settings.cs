using System;
using System.Globalization;
using System.IO;
using System.Security;
using System.Text;
using Microsoft.Win32;

namespace NurungjiDesk
{
    internal sealed class DeskSettings
    {
        internal string Language = "auto";
        internal int IntervalMinutes = 30;
        internal bool WorkRestMode;
        internal int EffectiveIntervalMinutes { get { return WorkRestMode ? 50 : IntervalMinutes; } }
        internal int Treats;
        internal bool Paused = true;
        internal bool ShowPet = true;
        internal bool HasPosition;
        internal int X, Y;
        internal DateTime SnoozeUntilUtc = DateTime.MinValue;

        internal void Parse(string[] lines)
        {
            bool xRead = false, yRead = false, intervalRead = false, pauseKeySeen = false;
            foreach (string line in lines)
            {
                int sep = line.IndexOf('=');
                if (sep < 1) continue;
                string key = line.Substring(0, sep), value = line.Substring(sep + 1);
                int n; long ticks; bool on;
                switch (key)
                {
                    case "language":
                        if (value == "ko" || value == "en" || value == "ja") Language = value;
                        else Language = "auto";
                        break;
                    case "interval":
                        if (int.TryParse(value, out n) && n >= 1 && n <= 240)
                        {
                            IntervalMinutes = n; intervalRead = true;
                        }
                        break;
                    case "treats":
                        if (int.TryParse(value, out n) && n >= 0) Treats = n;
                        break;
                    case "workRest":
                        if (bool.TryParse(value, out on)) WorkRestMode = on;
                        break;
                    case "paused":
                        pauseKeySeen = true;
                        if (bool.TryParse(value, out on)) Paused = on;
                        break;
                    case "showPet":
                        if (bool.TryParse(value, out on)) ShowPet = on;
                        break;
                    case "x": xRead = int.TryParse(value, out X); break;
                    case "y": yRead = int.TryParse(value, out Y); break;
                    case "snoozeUtc":
                        if (long.TryParse(value, out ticks) && ticks > 0 && ticks <= DateTime.MaxValue.Ticks)
                            SnoozeUntilUtc = new DateTime(ticks, DateTimeKind.Utc);
                        break;
                }
            }
            // Older interval-only profiles used their saved interval immediately.
            if (intervalRead && !pauseKeySeen) Paused = false;
            HasPosition = xRead && yRead;
        }

        internal string Serialize()
        {
            StringBuilder text = new StringBuilder();
            text.AppendLine("version=1");
            text.AppendLine("language=" + Language);
            text.AppendLine("interval=" + IntervalMinutes.ToString(CultureInfo.InvariantCulture));
            text.AppendLine("treats=" + Treats.ToString(CultureInfo.InvariantCulture));
            text.AppendLine("workRest=" + WorkRestMode.ToString());
            text.AppendLine("paused=" + Paused.ToString());
            text.AppendLine("showPet=" + ShowPet.ToString());
            if (HasPosition)
            {
                text.AppendLine("x=" + X.ToString(CultureInfo.InvariantCulture));
                text.AppendLine("y=" + Y.ToString(CultureInfo.InvariantCulture));
            }
            text.AppendLine("snoozeUtc=" + SnoozeUntilUtc.Ticks.ToString(CultureInfo.InvariantCulture));
            return text.ToString();
        }
    }

    internal sealed class SettingsStore
    {
        internal readonly string FilePath;
        internal SettingsStore(string path) { FilePath = path; }

        internal static bool IsIoFailure(Exception ex)
        {
            return ex is IOException || ex is UnauthorizedAccessException || ex is SecurityException ||
                   ex is ArgumentException || ex is NotSupportedException;
        }

        internal DeskSettings Load(out bool firstRun, out string error)
        {
            DeskSettings data = new DeskSettings();
            error = null;
            firstRun = false;
            if (string.IsNullOrEmpty(FilePath))
            {
                error = "사용자 설정 폴더를 찾지 못해 기본값을 사용합니다.";
                return data;
            }
            try
            {
                FileInfo file = new FileInfo(FilePath);
                if (!file.Exists) { firstRun = true; return data; }
                if (file.Length > 32768) throw new InvalidDataException("설정 파일이 너무 큽니다.");
                data.Parse(File.ReadAllLines(FilePath, Encoding.UTF8));
            }
            catch (Exception ex)
            {
                if (!IsIoFailure(ex) && !(ex is InvalidDataException)) throw;
                error = "설정을 읽지 못해 기본값을 사용합니다.";
            }
            return data;
        }

        internal bool Save(DeskSettings data)
        {
            if (string.IsNullOrEmpty(FilePath)) return false;
            string temp = null;
            try
            {
                string dir = Path.GetDirectoryName(FilePath);
                Directory.CreateDirectory(dir);
                temp = Path.Combine(dir, ".settings-" + Guid.NewGuid().ToString("N") + ".tmp");
                byte[] bytes = new UTF8Encoding(false).GetBytes(data.Serialize());
                using (FileStream file = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    file.Write(bytes, 0, bytes.Length);
                    file.Flush(true);
                }
                if (File.Exists(FilePath)) File.Replace(temp, FilePath, null);
                else File.Move(temp, FilePath);
                temp = null;
                return true;
            }
            catch (Exception ex)
            {
                if (!IsIoFailure(ex)) throw;
                return false;
            }
            finally
            {
                if (temp != null)
                {
                    try { File.Delete(temp); }
                    catch (Exception ex) { if (!IsIoFailure(ex)) throw; }
                }
            }
        }
    }

    internal static class StartupRegistration
    {
        private const string KeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
        private const string ValueName = "NurungjiDesk";

        internal static bool IsEnabled(string executable)
        {
            using (RegistryKey key = Registry.CurrentUser.OpenSubKey(KeyPath))
            {
                if (key == null) return false;
                string stored = key.GetValue(ValueName) as string;
                return stored != null && string.Equals(stored.Trim().Trim('"'), executable, StringComparison.OrdinalIgnoreCase);
            }
        }

        internal static void SetEnabled(string executable, bool on)
        {
            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(KeyPath))
            {
                if (key == null) throw new IOException("시작 프로그램 설정을 열 수 없습니다.");
                if (on) key.SetValue(ValueName, "\"" + executable + "\"", RegistryValueKind.String);
                else key.DeleteValue(ValueName, false);
            }
        }
    }

    // Poll the wall clock once per UI tick. A missed interval produces one invitation.
    internal sealed class ReminderSchedule
    {
        private int intervalMinutes = 30;
        internal DateTime DueUtc { get; private set; }
        internal bool Pending { get; private set; }

        internal void Reset(DateTime now, int minutes)
        {
            intervalMinutes = minutes;
            Pending = false;
            DueUtc = now.AddMinutes(minutes);
        }

        internal void Snooze(DateTime now)
        {
            Pending = false;
            DueUtc = now.AddMinutes(5);
        }

        internal void Restore(DateTime now, DeskSettings settings)
        {
            Reset(now, settings.EffectiveIntervalMinutes);
            if (!settings.Paused && settings.SnoozeUntilUtc > now && settings.SnoozeUntilUtc <= now.AddMinutes(5))
                DueUtc = settings.SnoozeUntilUtc;
        }

        internal void ChangeMode(DateTime now, DeskSettings settings)
        {
            bool keepInvitation = Pending;
            Restore(now, settings);
            Pending = keepInvitation && !settings.Paused;
        }

        internal bool Poll(DateTime now, bool paused, bool busy)
        {
            if (paused || busy || now < DueUtc) return false;
            Pending = true;
            // Refresh the same invitation on the normal cadence, even if ignored.
            // Rebase from now so waking from sleep cannot replay missed reminders.
            DueUtc = now.AddMinutes(intervalMinutes);
            return true;
        }
    }
}
