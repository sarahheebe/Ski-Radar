/** How many people one chair or cabin of a lift carries, read from its type: "High-speed quad", "Triple chair", "10-person gondola". */
const WORD = { double: 2, triple: 3, quad: 4, six: 6 };
export const holds = (l) => +(/(\d+)-person/.exec(l.ty ?? '')?.[1] ?? WORD[/double|triple|quad|six/i.exec(l.ty ?? '')?.[0].toLowerCase()] ?? (l.t ? 8 : 4));
/** Its picture: a chair with that many seats, a small cabin, or a large one. */
export const liftIcon = (l) => (l.t ? (holds(l) > 6 ? 'l-gg' : 'l-g') : `l-${holds(l)}`);
