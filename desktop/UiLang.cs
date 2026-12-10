using System;
using System.Collections.Generic;
using System.Globalization;

namespace NurungjiDesk
{
    internal static class UiLang
    {
        internal static string Code { get; private set; }
        private static CultureInfo culture;

        static UiLang() { Select("auto"); }

        internal static string Preference(string value)
        {
            switch ((value ?? "").Trim().ToLowerInvariant())
            {
                case "ko": return "ko";
                case "en": return "en";
                case "ja": return "ja";
                default: return "auto";
            }
        }

        internal static string Resolve(string preference, string osName)
        {
            string code = Preference(preference);
            if (code != "auto") return code;
            string osCode = (osName ?? "").Split('-', '_')[0];
            code = Preference(osCode);
            return code == "auto" ? "en" : code;
        }

        internal static void Select(string preference)
        {
            Code = Resolve(preference, CultureInfo.CurrentUICulture.Name);
            culture = CultureInfo.GetCultureInfo(Code);
        }

        internal static string T(string korean)
        {
            if (Code == "ko" || string.IsNullOrEmpty(korean)) return korean;
            string[] pair;
            if (Words.TryGetValue(korean, out pair) || ActivityWords.Words.TryGetValue(korean, out pair))
                return pair[Code == "ja" ? 1 : 0];
            return korean;
        }

        internal static string F(string korean, params object[] args)
        {
            return string.Format(culture, T(korean), args);
        }

        private static readonly Dictionary<string, string[]> Words = new Dictionary<string, string[]>
        {
            { "누룽지", new[] { "Nurungji", "ヌルンジ" } },
            { "바탕화면 고양이 누룽지", new[] { "Nurungji the desktop cat", "デスクトップの猫、ヌルンジ" } },
            { "설정을 저장하지 못했어요. 이번 실행에는 적용돼요.", new[] { "Settings could not be saved. They apply for this session.", "設定を保存できませんでした。今回はこの設定で動作します。" } },
            { "사용자 설정 폴더를 찾지 못해 기본값을 사용합니다.", new[] { "Settings folder unavailable. Using defaults.", "設定フォルダーが見つからないため、初期設定を使います。" } },
            { "설정을 읽지 못해 기본값을 사용합니다.", new[] { "Settings could not be read. Using defaults.", "設定を読み込めないため、初期設定を使います。" } },
            { "누룽지의 초대 열기", new[] { "Open Nurungji’s invitation", "ヌルンジの休憩のお誘いを開く" } },
            { "낚싯대 잡기 미션", new[] { "Play pond fishing", "池で魚釣りをする" } },
            { "책상 벌레 잡기 미션", new[] { "Play firefly hunt", "ホタル捕りで遊ぶ" } },
            { "앞발과 놀기", new[] { "Play with a paw", "前足と遊ぶ" } },
            { "지금 스트레칭 하기", new[] { "Stretch now", "今すぐストレッチ" } },
            { "간식 한 개 주기", new[] { "Give one treat", "おやつを1つあげる" } },
            { "친구용 초대 링크 복사", new[] { "Copy invitation link for a friend", "友だち用の招待リンクをコピー" } },
            { "친구와 기록 대결", new[] { "Challenge a friend", "友だちと記録対決" } },
            { "5분 뒤에 알려 주기", new[] { "Remind me in 5 minutes", "5分後に知らせる" } },
            { "휴식 알림 끄기", new[] { "Turn off break reminders", "休憩のお知らせをオフにする" } },
            { "50분 업무 · 10분 휴식", new[] { "50 min work · 10 min break", "50分作業・10分休憩" } },
            { "알림 간격 설정…", new[] { "Set reminder interval…", "お知らせの間隔を設定…" } },
            { "바탕화면에 고양이 표시", new[] { "Show cat on desktop", "デスクトップに猫を表示" } },
            { "오른쪽 아래로 보내기", new[] { "Move cat to bottom right", "猫を右下に移動" } },
            { "Windows 로그인 시 자동 시작", new[] { "Start when I sign in to Windows", "Windows サインイン時に起動" } },
            { "언어", new[] { "Language", "言語" } },
            { "Windows 표시 언어 사용", new[] { "Use Windows display language", "Windows の表示言語を使う" } },
            { "누룽지 종료", new[] { "Exit", "終了" } },
            { "누룽지 · 휴식 알림 꺼짐", new[] { "Nurungji · Break reminders off", "ヌルンジ・休憩のお知らせはオフ" } },
            { "누룽지 · 쉬는 시간이 왔어요", new[] { "Nurungji · Time for a break", "ヌルンジ・休憩の時間です" } },
            { "누룽지 · 알림 미루는 중", new[] { "Nurungji · Reminders snoozed", "ヌルンジ・お知らせを延期中" } },
            { "누룽지 · 쉬는 시간", new[] { "Nurungji · Break time", "ヌルンジ・休憩のお誘い" } },
            { "휴식 알림 꺼짐", new[] { "Break reminders off", "休憩のお知らせはオフ" } },
            { "쉬는 시간", new[] { "Break time", "休憩の時間" } },
            { "다음 {0}", new[] { "Next at {0}", "次は {0}" } },
            { "간식 {0}개  ·  {1}", new[] { "Treats: {0}  ·  {1}", "おやつ {0}個 ・ {1}" } },
            { "휴식 알림 켜기", new[] { "Turn on break reminders", "休憩のお知らせをオンにする" } },
            { "일반 모드로 전환 · 간격 설정… ({0}분)", new[] { "Switch to regular reminders… ({0} min)", "通常モードに切り替えて間隔を設定…（{0}分）" } },
            { "알림 간격 설정… ({0}분)", new[] { "Set reminder interval… ({0} min)", "お知らせの間隔を設定…（{0}分）" } },
            { "5분 더 미루기", new[] { "Snooze for 5 more minutes", "あと5分延期" } },
            { "누룽지의 쉬는 시간", new[] { "A break with Nurungji", "ヌルンジとひと休み" } },
            { "이 알림을 누르거나 고양이를 우클릭해 쉬는 시간을 열어 보세요.", new[] { "Click this notification or right-click the cat to open your break invitation.", "このお知らせをクリックするか、猫を右クリックして休憩のお誘いを開きましょう。" } },
            { "잠깐 같이 쉴래요?", new[] { "Take a break with me?", "いっしょに休もう？" } },
            { "냠냠, 고마워요!", new[] { "Yum, thank you!", "もぐもぐ、ありがとう！" } },
            { "누룽지가 간식을 먹었어요", new[] { "Nurungji ate a treat", "ヌルンジがおやつを食べました" } },
            { "남은 간식은 {0}개예요.", new[] { "Treats left: {0}.", "残りのおやつは{0}個です。" } },
            { "Windows 로그인 시 자동 시작 설정을 바꾸지 못했어요. 사용자 계정 권한을 확인해 주세요.", new[] { "Could not change the startup setting. Check your Windows account permissions.", "自動起動の設定を変更できませんでした。Windows アカウントの権限をご確認ください。" } },
            { "간식 한 개 획득!", new[] { "You earned a treat!", "おやつを1つ獲得！" } },
            { "물 한 모금, 업무 복귀!", new[] { "Sip done. Back to work!", "水を飲んで、お仕事へ！" } },
            { "친구용 초대 링크", new[] { "Invitation link", "友だち用の招待リンク" } },
            { "클립보드를 사용할 수 없어요. 아래 주소를 직접 복사해 주세요.", new[] { "Clipboard unavailable. Select and copy the address below.", "クリップボードを使えません。下のアドレスを選んでコピーしてください。" } },
            { "친구 초대 링크 복사했어요!", new[] { "Invite link copied!", "招待リンクをコピーしたよ！" } },
            { "초대 링크를 복사했어요", new[] { "Invitation link copied", "招待リンクをコピーしました" } },
            { "친구에게 붙여넣어 주세요. 링크를 열면 브라우저에서 누룽지를 만나요.", new[] { "Paste the link into a message. Your friend can open it to meet Nurungji in their browser.", "メッセージに貼り付けてください。友だちがリンクを開くと、ブラウザーでヌルンジに会えます。" } },
            { "기본 브라우저를 열 수 없어요. 주소를 복사해 브라우저에 붙여넣어 주세요.", new[] { "Your browser could not open. Copy this address into your browser.", "ブラウザーを開けませんでした。このアドレスをコピーし、ブラウザーに貼り付けてください。" } },
            { "10분 휴식을 시작할까요? 놀이 후 스트레칭과 물 한 모금까지 함께해요.", new[] { "Start a 10-minute break? Pick a game, then stretch and take a sip of water.", "10分休憩にしませんか？ ゲームのあとに体を伸ばして、水をひと口飲みましょう。" } },
            { "어떤 미션을 할까요? 놀이 후 스트레칭과 물 한 모금까지 함께해요.", new[] { "Pick a game for your break, then stretch and take a sip of water.", "どのゲームで遊ぶ？ 終わったら体を伸ばして、水をひと口飲みましょう。" } },
            { "낚싯대 잡기", new[] { "Pond fishing", "池で魚釣り" } },
            { "책상 벌레 잡기", new[] { "Firefly hunt", "ホタル捕り" } },
            { "5분 뒤에 알려 주세요", new[] { "Remind me in 5 minutes", "5分後に知らせて" } },
            { "닫기", new[] { "Close", "閉じる" } },
            { "알림 간격 설정", new[] { "Reminder interval", "お知らせの間隔" } },
            { "저장하면 50/10 모드 대신 정한 간격으로 휴식 알림을 켭니다. (1~240분)", new[] { "Save to switch from 50/10 to break reminders every 1–240 minutes.", "保存すると50/10モードから、指定した間隔の休憩のお知らせに切り替わります（1〜240分）。" } },
            { "저장하면 정한 간격으로 휴식 알림을 켭니다. (1~240분)", new[] { "Save to turn on break reminders at this interval (1–240 minutes).", "保存すると、この間隔で休憩のお知らせが届きます（1〜240分）。" } },
            { "알림 간격(분)", new[] { "Reminder interval in minutes", "お知らせの間隔（分）" } },
            { "분", new[] { "min", "分" } },
            { "저장", new[] { "Save", "保存" } },
            { "취소", new[] { "Cancel", "キャンセル" } }
        };
    }
}
