/** Short words stick to the next one instead of hanging at the end of a line. */
export const glue = (s: string) => s.replace(/(^|[\s«])([\p{L}]{1,2}) /gu, "$1$2\u00a0").replace(/(\d) /g, "$1\u00a0");
/** The fact with its gap, or with the gap filled in. */
export function Gap({ text, fill }: { text: string; fill?: string }) {
  const [a, b] = glue(text).replace(/ ____/, "\u00a0____").split("____");
  return <>{a}{fill ? <mark className="lg-fill">{glue(fill)}</mark> : <span className="lg-gap" />}{b}</>;
}
