const LISTEN_HREF = "https://hypeddit.com/inossi/mymusic";
const WATCH_HREF = "https://youtube.com/@inossi?si=SdnSmLoD5yYpt8iT";

export function MusicCredit() {
  return (
    <p className="music-credit">
      <span>Music by INOSSI</span>
      <span aria-hidden="true">·</span>
      <a href={LISTEN_HREF} target="_blank" rel="noreferrer">Listen</a>
      <span aria-hidden="true">·</span>
      <a href={WATCH_HREF} target="_blank" rel="noreferrer">Watch</a>
    </p>
  );
}
