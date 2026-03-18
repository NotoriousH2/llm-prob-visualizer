import React, { useMemo } from "react";
import { hierarchy, tree as d3tree } from "d3-hierarchy";
import { linkHorizontal } from "d3-shape";
import { probToColor, fmtToken, fmtProb } from "../utils";

const NODE_W = 120;
const NODE_H = 52;
const TREE_MARGIN = { top: 20, right: 40, bottom: 20, left: 60 };

export default function TokenTree({ tree }) {
  const { root, width, height, links, nodes } = useMemo(() => {
    if (!tree || tree.length === 0) return { nodes: [], links: [], width: 0, height: 0 };

    // Build hierarchy data
    const rootData = {
      token_str: "context",
      prob: null,
      children: tree.map(n => ({
        ...n,
        children: n.children?.length ? n.children : undefined,
      })),
    };

    const root = hierarchy(rootData);
    const treeLayout = d3tree().nodeSize([NODE_H + 8, NODE_W + 40]);
    treeLayout(root);

    // compute bounds
    let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
    root.each(node => {
      minY = Math.min(minY, node.x);
      maxY = Math.max(maxY, node.x);
      minX = Math.min(minX, node.y);
      maxX = Math.max(maxX, node.y);
    });

    const w = maxX - minX + TREE_MARGIN.left + TREE_MARGIN.right + NODE_W;
    const h = maxY - minY + TREE_MARGIN.top + TREE_MARGIN.bottom + NODE_H;

    // offset so everything is visible
    root.each(node => {
      node.x -= minY - TREE_MARGIN.top - NODE_H / 2;
      node.y -= minX - TREE_MARGIN.left;
    });

    const nodes = [];
    root.each(node => nodes.push(node));

    const links = root.links();

    return { root, width: Math.max(w, 400), height: Math.max(h, 200), links, nodes };
  }, [tree]);

  if (!tree || tree.length === 0) {
    return <div className="tree-empty">트리 데이터가 없습니다.</div>;
  }

  const linkGen = linkHorizontal()
    .x(d => d.y + NODE_W / 2)
    .y(d => d.x);

  return (
    <>
      <div className="panel-title">Next-Token Prediction Tree</div>
      <div className="tree-container">
        <svg className="tree-svg" width={width} height={height}>
          {/* Links */}
          {links.map((link, i) => (
            <path
              key={`link-${i}`}
              className="tree-link"
              d={linkGen({ source: link.source, target: link.target })}
              stroke={probToColor(link.target.data.prob, 0.6)}
              strokeWidth={Math.max(1.5, (link.target.data.prob || 0) * 6)}
            />
          ))}

          {/* Nodes */}
          {nodes.map((node, i) => {
            const isRoot = node.depth === 0;
            const p = node.data.prob;
            const fill = isRoot ? "var(--accent-dim)" : probToColor(p, 0.7);
            const r = isRoot ? 18 : 10 + (p || 0) * 14;

            return (
              <g key={`node-${i}`} className="tree-node" transform={`translate(${node.y + NODE_W / 2}, ${node.x})`}>
                <circle r={r} fill={fill} stroke={probToColor(p, 1)} strokeWidth={1.5} />
                {/* Token label */}
                <text dy={-r - 6} fontSize={isRoot ? 12 : 10} fill="var(--text-secondary)">
                  {isRoot ? "Context" : fmtToken(node.data.token_str)}
                </text>
                {/* Probability */}
                {!isRoot && (
                  <text dy={r + 14} fontSize={9} fill="var(--text-dim)">
                    {fmtProb(p)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </>
  );
}
