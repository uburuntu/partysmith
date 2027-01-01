import { letters } from "../../engine/web/i18n.ts";
// The four answer marks, shared by the TV and the phones: letter, shape and colour always go together.
/** Keeps short prepositions with the next word: no line should end in «в». */
export const glue = (s: string) => s.replace(/(^|[\s«(])([А-Яа-яЁё]{1,2}) (?=\S)/g, "$1$2\u00a0");
const star8 = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 36 : 49; return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`; }).join(" ");

export function Mark({ i, size }: { i: number; size: number }) {
  const p = { className: "ck-mark-s" };
  return (
    <svg className={`ck-mark m${i}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {i === 0 ? <polygon {...p} points="50,1 99,50 50,99 1,50" /> : i === 1 ? <circle {...p} cx="50" cy="50" r="45" /> : i === 2 ? <rect {...p} x="9" y="9" width="82" height="82" rx="9" /> : <polygon {...p} points={star8} />}
      <text x="50" y="66" textAnchor="middle">{letters(4)[i]}</text>
    </svg>
  );
}
