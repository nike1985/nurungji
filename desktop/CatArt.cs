using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Reflection;

[assembly: AssemblyTitle("누룽지")]
[assembly: AssemblyProduct("Nurungji Desktop")]
[assembly: AssemblyDescription("누룽지와 함께하는 Windows 데스크톱 휴식 시간")]
[assembly: AssemblyCompany("nike1985")]
[assembly: AssemblyCopyright("Copyright © 2026 nike1985")]
[assembly: AssemblyVersion("0.4.0.0")]
[assembly: AssemblyFileVersion("0.4.0.0")]

namespace NurungjiDesk
{
    internal static class CatArt
    {
        private const int Size = 160;
        private const int FrameCount = 8;
        private static readonly string[] Poses = {
            "idle", "blink", "happy", "paw", "stretch", "shoulders", "alert", "sleepy", "loaf"
        };
        private static readonly Bitmap[,] Sprites = new Bitmap[Poses.Length, FrameCount];
        internal static readonly Icon Icon;

        static CatArt()
        {
            Assembly assembly = typeof(CatArt).Assembly;
            using (Stream image = assembly.GetManifestResourceStream("NurungjiDesk.kitten.png"))
            using (Bitmap atlas = new Bitmap(image))
            {
                if (atlas.Width != FrameCount * Size || atlas.Height != Poses.Length * Size)
                    throw new InvalidDataException("누룽지 그림 크기가 맞지 않습니다.");
                for (int row = 0; row < Poses.Length; row++)
                {
                    for (int col = 0; col < FrameCount; col++)
                    {
                        Rectangle tile = new Rectangle(col * Size, row * Size, Size, Size);
                        Sprites[row, col] = atlas.Clone(tile, PixelFormat.Format32bppArgb);
                    }
                }
            }
            using (Stream file = assembly.GetManifestResourceStream("NurungjiDesk.kitten.ico"))
            using (Icon icon = new Icon(file, 32, 32))
                Icon = (Icon)icon.Clone();
        }

        // The process owns these cached images. Paint handlers only borrow them.
        internal static Bitmap Frame(string pose, int frame)
        {
            int row = Array.IndexOf(Poses, pose);
            return Sprites[Math.Max(0, row), (frame & (FrameCount - 1))];
        }
    }
}
