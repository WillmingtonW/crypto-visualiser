const LISTEN_HREF = "https://hypeddit.com/inossi/mymusic";
const WATCH_HREF = "https://youtube.com/@inossi?si=SdnSmLoD5yYpt8iT";

export function MusicCredit({ raised = false }: { raised?: boolean }) {
  return (
    <p className={raised ? "music-credit is-raised" : "music-credit"}>
      Music by INOSSI, Listen:{" "}
      <a href={LISTEN_HREF} target="_blank" rel="noreferrer">
        {LISTEN_HREF}
      </a>{" "}
      Watch:{" "}
      <a href={WATCH_HREF} target="_blank" rel="noreferrer">
        {WATCH_HREF}
      </a>
    </p>
  );
}
