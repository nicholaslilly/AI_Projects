/**
 * SHEARLINE — Precision SVG Epistemic Arc Gutter Renderer
 * Aligns cubic Bézier dependency filaments to real DOM sentence midpoints
 * and highlights active counterfactual & abductive fault chains.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const EDGE_PALETTE = {
  PHYSICAL_CAUSAL: '#475569',
  EVIDENTIARY_WARRANT: '#1D4ED8',
  TEMPORAL_ORDER: '#0F766E',
  PRAGMATIC_SCALE: '#7C3AED',
  DEONTIC_OBLIGATION: '#9333EA',
};

export function renderEpistemicArcs({
  svgEl,
  listEl,
  baseEdges = [],
  activeFaultEdges = [],
  hoveredSentenceId = null,
  resolutionMode = null,
}) {
  if (!svgEl || !listEl) return;

  // Clear previous children
  while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);

  const totalHeight = Math.max(listEl.offsetHeight, 120);
  const gutterWidth = 112;
  svgEl.setAttribute('viewBox', `0 0 ${gutterWidth} ${totalHeight}`);
  svgEl.setAttribute('width', String(gutterWidth));
  svgEl.setAttribute('height', String(totalHeight));

  // Measure vertical center of every [data-sentence-id] card relative to listEl
  const rowMap = new Map();
  const cards = listEl.querySelectorAll('[data-sentence-id]');
  const listRect = listEl.getBoundingClientRect();

  for (const card of cards) {
    const id = card.getAttribute('data-sentence-id');
    const rect = card.getBoundingClientRect();
    const y = rect.top - listRect.top + rect.height / 2;
    const index = Number.parseInt(id.replace(/\D+/g, ''), 10) || 1;
    rowMap.set(id, { id, y, index });
  }

  if (rowMap.size < 2) return;

  // Define crisp directional arrowheads
  const defs = document.createElementNS(SVG_NS, 'defs');
  const markers = [
    { id: 'arrow-muted', color: '#94A3B8' },
    { id: 'arrow-focus', color: '#1D4ED8' },
    { id: 'arrow-amber', color: '#D97706' },
    { id: 'arrow-vermilion', color: '#DC2626' },
  ];

  for (const m of markers) {
    const marker = document.createElementNS(SVG_NS, 'marker');
    marker.setAttribute('id', m.id);
    marker.setAttribute('viewBox', '0 0 8 8');
    marker.setAttribute('refX', '6.5');
    marker.setAttribute('refY', '4');
    marker.setAttribute('markerWidth', '5.5');
    marker.setAttribute('markerHeight', '5.5');
    marker.setAttribute('orient', 'auto');

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M 0 1 L 7 4 L 0 7 z');
    path.setAttribute('fill', m.color);
    marker.appendChild(path);
    defs.appendChild(marker);
  }
  svgEl.appendChild(defs);

  const faultKeySet = new Set(activeFaultEdges.map((e) => `${e.from}->${e.to}`));

  // Helper to compute smooth non-overlapping horizontal arc depth based on span distance
  const buildArcPath = (y1, y2, spanSteps, laneBias = 0) => {
    const startX = 6;
    const maxDepth = gutterWidth - 12;
    const rawReach = 22 + spanSteps * 11 + laneBias * 6;
    const ctrlX = Math.min(maxDepth, rawReach);
    const dy = y2 - y1;
    const c1y = y1 + dy * 0.2;
    const c2y = y2 - dy * 0.2;
    return `M ${startX} ${y1.toFixed(1)} C ${ctrlX.toFixed(1)} ${c1y.toFixed(1)}, ${ctrlX.toFixed(
      1
    )} ${c2y.toFixed(1)}, ${startX + 3} ${y2.toFixed(1)}`;
  };

  // 1. Render base Web of Belief edges (muted unless hovered)
  baseEdges.forEach((edge, idx) => {
    const src = rowMap.get(edge.from);
    const dst = rowMap.get(edge.to);
    if (!src || !dst) return;
    const key = `${edge.from}->${edge.to}`;
    if (faultKeySet.has(key)) return; // Drawn in active fault pass on top

    const isHovered =
      hoveredSentenceId && (edge.from === hoveredSentenceId || edge.to === hoveredSentenceId);
    const spanSteps = Math.max(1, Math.abs(dst.index - src.index));
    const pathEl = document.createElementNS(SVG_NS, 'path');
    pathEl.setAttribute('d', buildArcPath(src.y, dst.y, spanSteps, idx % 2));
    pathEl.setAttribute('fill', 'none');

    if (isHovered) {
      pathEl.setAttribute('stroke', EDGE_PALETTE[edge.type] || '#1D4ED8');
      pathEl.setAttribute('stroke-width', '2.1');
      pathEl.setAttribute('stroke-opacity', '0.92');
      pathEl.setAttribute('marker-end', 'url(#arrow-focus)');
    } else {
      pathEl.setAttribute('stroke', '#94A3B8');
      pathEl.setAttribute('stroke-width', '1.25');
      pathEl.setAttribute('stroke-opacity', activeFaultEdges.length > 0 ? '0.24' : '0.46');
      pathEl.setAttribute('marker-end', 'url(#arrow-muted)');
    }

    const title = document.createElementNS(SVG_NS, 'title');
    title.textContent = `${edge.from} → ${edge.to} [${edge.type}]: ${edge.warrant}`;
    pathEl.appendChild(title);
    svgEl.appendChild(pathEl);
  });

  // 2. Render active Shearline fault / abductive filaments on top
  activeFaultEdges.forEach((edge, idx) => {
    const src = rowMap.get(edge.from);
    const dst = rowMap.get(edge.to);
    if (!src || !dst) return;

    const isUnsat = resolutionMode === 'UNSATISFIABLE_PARADOX' || edge.type === 'CONTRADICTED';
    const isHovered =
      !hoveredSentenceId || edge.from === hoveredSentenceId || edge.to === hoveredSentenceId;

    const spanSteps = Math.max(1, Math.abs(dst.index - src.index));
    const d = buildArcPath(src.y, dst.y, spanSteps, (idx % 3) * 0.7);

    // Subtle glow underlay
    const glowEl = document.createElementNS(SVG_NS, 'path');
    glowEl.setAttribute('d', d);
    glowEl.setAttribute('fill', 'none');
    glowEl.setAttribute('stroke', isUnsat ? '#DC2626' : '#D97706');
    glowEl.setAttribute('stroke-width', '5.5');
    glowEl.setAttribute('stroke-opacity', isHovered ? '0.16' : '0.06');
    svgEl.appendChild(glowEl);

    const pathEl = document.createElementNS(SVG_NS, 'path');
    pathEl.setAttribute('d', d);
    pathEl.setAttribute('fill', 'none');
    pathEl.setAttribute('stroke', isUnsat ? '#DC2626' : '#D97706');
    pathEl.setAttribute('stroke-width', isHovered ? '2.35' : '1.6');
    pathEl.setAttribute('stroke-opacity', isHovered ? '0.96' : '0.45');
    if (dst.index < src.index) {
      // Upstream abductive arc gets a crisp dashed rhythm so backward causation is visually unmistakable!
      pathEl.setAttribute('stroke-dasharray', '5 3');
    }
    pathEl.setAttribute('marker-end', isUnsat ? 'url(#arrow-vermilion)' : 'url(#arrow-amber)');
    pathEl.classList.add('shear-fault-arc');

    const title = document.createElementNS(SVG_NS, 'title');
    title.textContent = `${edge.from} → ${edge.to} [${edge.type}]: ${edge.reason}`;
    pathEl.appendChild(title);
    svgEl.appendChild(pathEl);
  });

  // 3. Render crisp terminal anchor dots at each sentence midpoint
  for (const [, node] of rowMap) {
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('cx', '5');
    dot.setAttribute('cy', node.y.toFixed(1));
    dot.setAttribute('r', hoveredSentenceId === node.id ? '3.6' : '2.3');
    dot.setAttribute('fill', hoveredSentenceId === node.id ? '#1D4ED8' : '#64748B');
    svgEl.appendChild(dot);
  }
}
