// jigumi favicon 案。rigo と同じ 32 単位の格子（16px で 2 単位 = 1px）。
// 3×3 のマス（8 単位）を 2 単位の溝で区切り、外周に 2 単位の余白。ピース = マスの和集合（中の溝は埋める）。
// 部品 = 矩形。k はキーフレームごとの位置 [x,y]（1 つなら動かない）。同じピースの矩形は同じ k で動く。
// fav は favicon に使うフレーム。slot は「着地する場所」の破線枠。
// 採用：E — Outline（2026-11-30）。ほかの案は比較用に残す。
(function (root) {
const C = 8, G = 2, M = 2, s = i => M + i * (C + G);
// マス (x0,y0)〜(x1,y1) を覆う矩形 [x, y, w, h]
const box = (x0, y0, x1 = x0, y1 = y0) => [s(x0), s(y0), s(x1) + C - s(x0), s(y1) + C - s(y0)];
// 輪郭（2 単位）：矩形 [x,y,w,h] の四辺
const ring = ([x, y, w, h]) => [[x, y, w, 2], [x, y + h - 2, w, 2], [x, y, 2, h], [x + w - 2, y, 2, h]];
// ピース：矩形の集まりを、同じずれ（moves）で動かす
function piece(rects, moves = [[0, 0]], slot = false) {
  return rects.map(([x, y, w, h]) => ({ r: [w, h], k: moves.map(([dx, dy]) => [x + dx, y + dy]), slot }));
}
const D = [
  {
    id: 'fit', name: 'A — Fit（噛み合い）',
    desc: '⊏ の囲みの口に塊が収まり、その口を縦長の長方形がふさぐ。囲みの穴が別のピースで埋まる、jigumi の「噛み合い」そのもの。静止。',
    fav: 0, p: [
      ...piece([box(0, 0, 1, 0), box(0, 0, 0, 2), box(0, 2, 1, 2)]),   // ⊏
      ...piece([box(1, 1)]),                                           // 中身
      ...piece([box(2, 0, 2, 2)]),                                     // 縦長
    ],
  },
  {
    id: 'drop', name: 'B — Drop（落下）',
    desc: '下は敷き詰まっていて、真ん中に 1 マスの空き。上から最後のピースが落ちてくる途中。Export の動画の一コマ。',
    fav: 0, p: [
      ...piece([box(0, 2, 2, 2)]),
      ...piece([box(0, 1)]), ...piece([box(2, 1)]),
      ...piece([box(1, 0)], [[0, 0], [0, 10], [0, 0]]),                // 落ちるピース
    ],
  },
  {
    id: 'hole', name: 'C — Hole（囲みと中身）',
    desc: '∪ の囲みの穴に、縦長の中身が上から入って底に着く。囲みが着地したら中身を落とす、という落とす順番を一枚で。',
    fav: 1, p: [
      ...piece([box(0, 0, 0, 2), box(2, 0, 2, 2), box(0, 2, 2, 2)]),   // ∪
      ...piece([box(1, 0, 1, 1)], [[0, -20], [0, 0], [0, 0]]),          // 中身
    ],
  },
  {
    id: 'tile', name: 'D — Tile（敷き詰め）',
    desc: 'Γ・1 マス・縦長・横長の 4 ピースで正方形がちょうど埋まる。版を組んだ状態。いちばん静かで、図面に近い。',
    fav: 0, p: [
      ...piece([box(0, 0, 1, 0), box(0, 0, 0, 1)]),                    // Γ
      ...piece([box(1, 1)]),
      ...piece([box(2, 0, 2, 2)]),
      ...piece([box(0, 2, 1, 2)]),
    ],
  },
  {
    id: 'outline', name: 'E — Outline（枠と塊）',
    desc: 'D と同じ敷き詰めを、ピースの輪郭（2 単位の線）で描き、真ん中の 1 マスだけ塗る。画面の Boxes 表示に近く、rigo の Frame のように白が多い。',
    fav: 0, p: [
      ...piece([[2, 2, 18, 2], [18, 2, 2, 8], [10, 8, 10, 2], [8, 8, 2, 12], [2, 18, 8, 2], [2, 2, 2, 18]]), // Γ の輪郭
      ...piece(ring(box(2, 0, 2, 2))),                                 // 縦長の輪郭
      ...piece(ring(box(0, 2, 1, 2))),                                 // 横長の輪郭
      ...piece([box(1, 1)]),                                           // 塗った 1 マス
    ],
  },
];

const INK = '#111', PAPER = '#fff';
function at(pc, f) { return pc.k[Math.min(f, pc.k.length - 1)]; }
function svg(d, f = d.fav, bg = true) {
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">`;
  if (bg) s += `<rect width="32" height="32" fill="${PAPER}"/>`;
  for (const pc of d.p) {
    const [x, y] = at(pc, f), [w, h] = pc.r;
    s += pc.slot
      ? `<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="1 1"/>`
      : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${INK}"/>`;
  }
  return s + '</svg>\n';
}
const api = { D, svg, at, INK, PAPER };
if (typeof module !== 'undefined') module.exports = api; else root.JIGUMI_FAV = api;
})(this);
