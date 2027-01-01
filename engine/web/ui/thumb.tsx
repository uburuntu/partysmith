// The small picture of a game: games/<id>/public/thumb.webp, somebody from the key art up close.
import type { GameId } from "../../shared/types.ts";
export const Thumb = ({ id }: { id: GameId }) => <i className="thumb" style={{ backgroundImage: `url(/games/${id}/thumb.webp)` }} />;
