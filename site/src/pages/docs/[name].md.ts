import { DOCS, md, text } from "../../lib/docs.ts";
export const getStaticPaths = () => [...DOCS.map((n) => ({ params: { name: n }, props: { file: `docs/${n}.md` } })), { params: { name: "assets" }, props: { file: "ASSETS.md" } }];
export const GET = ({ props }: { props: { file: string } }) => md(text(props.file));
