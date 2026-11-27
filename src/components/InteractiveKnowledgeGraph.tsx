import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Expand,
  Filter,
  GitBranch,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { KnowledgeGraphEdge, KnowledgeGraphNode } from '../shared/types';

interface InteractiveKnowledgeGraphProps {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  documentName: string;
  isDark: boolean;
  onSaveConcept?: (node: KnowledgeGraphNode) => void;
}

interface PositionedNode extends KnowledgeGraphNode {
  x: number;
  y: number;
}

const NODE_TYPE_COLORS: Record<KnowledgeGraphNode['type'], { dark: string; light: string; hex: number }> = {
  concept: { dark: '#F5F5F5', light: '#18181B', hex: 0xe4e4e7 },
  topic: { dark: '#D4D4D8', light: '#3F3F46', hex: 0xa1a1aa },
  entity: { dark: '#A1A1AA', light: '#52525B', hex: 0x71717a },
  idea: { dark: '#E4E4E7', light: '#27272A', hex: 0xd4d4d8 },
};

function computeForceLayout(
  nodes: KnowledgeGraphNode[],
  edges: KnowledgeGraphEdge[],
  width = 760,
  height = 460,
): PositionedNode[] {
  if (nodes.length === 0) return [];
  const cx = width / 2;
  const cy = height / 2;

  const pos = nodes.map((n, idx) => {
    const angle = (idx / Math.max(1, nodes.length - 1)) * Math.PI * 2;
    const rx = idx === 0 ? 0 : width * 0.34;
    const ry = idx === 0 ? 0 : height * 0.31;
    return {
      ...n,
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    };
  });

  const idxById = new Map(pos.map((n, i) => [n.id, i]));

  // Deterministic spring-repulsion relaxation with generous spacing
  for (let iter = 0; iter < 120; iter++) {
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const dx = pos[j].x - pos[i].x || 0.5;
        const dy = pos[j].y - pos[i].y || 0.5;
        const distSq = dx * dx + dy * dy;
        const dist = Math.sqrt(distSq) || 1;
        const minDist = 158;
        if (dist < 320) {
          const repulse = (minDist * minDist) / Math.max(distSq, 220);
          const fx = (dx / dist) * repulse * 0.52;
          const fy = (dy / dist) * repulse * 0.52;
          pos[i].x -= fx;
          pos[i].y -= fy;
          pos[j].x += fx;
          pos[j].y += fy;
        }
      }
    }

    for (const edge of edges) {
      const sIdx = idxById.get(edge.source);
      const tIdx = idxById.get(edge.target);
      if (sIdx === undefined || tIdx === undefined) continue;
      const dx = pos[tIdx].x - pos[sIdx].x;
      const dy = pos[tIdx].y - pos[sIdx].y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const targetLen = 190;
      const pull = (dist - targetLen) * 0.035;
      const fx = (dx / dist) * pull;
      const fy = (dy / dist) * pull;
      pos[sIdx].x += fx;
      pos[sIdx].y += fy;
      pos[tIdx].x -= fx;
      pos[tIdx].y -= fy;
    }

    // Gentle centering gravity & viewport bounds
    for (const p of pos) {
      p.x += (cx - p.x) * 0.008;
      p.y += (cy - p.y) * 0.008;
      p.x = Math.max(92, Math.min(width - 92, p.x));
      p.y = Math.max(54, Math.min(height - 64, p.y));
    }
  }

  return pos;
}

export const InteractiveKnowledgeGraph: React.FC<InteractiveKnowledgeGraphProps> = ({
  nodes,
  edges,
  documentName,
  isDark,
  onSaveConcept,
}) => {
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | KnowledgeGraphNode['type']>('all');
  const [showAllNodes, setShowAllNodes] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(nodes[0]?.id || null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });
  const threeContainerRef = useRef<HTMLDivElement | null>(null);

  const visibleNodesRaw = useMemo(() => {
    let filtered = nodes;
    if (typeFilter !== 'all') {
      filtered = filtered.filter((n) => n.type === typeFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (n) =>
          n.label.toLowerCase().includes(q) ||
          n.explanation.toLowerCase().includes(q) ||
          n.chapter.toLowerCase().includes(q),
      );
    }
    if (!showAllNodes && filtered.length > 14) {
      return [...filtered].sort((a, b) => b.importance - a.importance).slice(0, 14);
    }
    return filtered;
  }, [nodes, typeFilter, searchQuery, showAllNodes]);

  const visibleIdSet = useMemo(() => new Set(visibleNodesRaw.map((n) => n.id)), [visibleNodesRaw]);
  const visibleEdges = useMemo(
    () => edges.filter((e) => visibleIdSet.has(e.source) && visibleIdSet.has(e.target)),
    [edges, visibleIdSet],
  );

  const positionedNodes = useMemo(
    () => computeForceLayout(visibleNodesRaw, visibleEdges),
    [visibleNodesRaw, visibleEdges],
  );

  const positionedMap = useMemo(
    () => new Map(positionedNodes.map((n) => [n.id, n])),
    [positionedNodes],
  );

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) || positionedNodes[0] || null,
    [nodes, selectedId, positionedNodes],
  );

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return edges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id);
  }, [edges, selectedNode]);

  // Reset selected node if nodes list changes cleanly
  useEffect(() => {
    if (nodes.length > 0 && (!selectedId || !nodes.some((n) => n.id === selectedId))) {
      setSelectedId(nodes[0].id);
    }
  }, [nodes, selectedId]);

  // 3D spatial graph view using Three.js + OrbitControls + on-demand coalesced rendering
  useEffect(() => {
    if (viewMode !== '3d') return;
    const container = threeContainerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const debugInfo = gl?.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo && gl ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);

    const w = container.clientWidth || 640;
    const h = container.clientHeight || 420;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    camera.position.set(0, 1.5, 9.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
    dirLight.position.set(5, 8, 6);
    scene.add(dirLight);

    const meshes: THREE.Mesh[] = [];
    const disposables: { dispose: () => void }[] = [];
    const coords3D = new Map<string, THREE.Vector3>();

    visibleNodesRaw.forEach((node, idx) => {
      const phi = Math.acos(1 - (2 * (idx + 0.5)) / Math.max(1, visibleNodesRaw.length));
      const theta = Math.PI * (1 + Math.sqrt(5)) * idx;
      const r = 2.8;
      const vec = new THREE.Vector3(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) * 0.85,
        r * Math.sin(phi) * Math.sin(theta),
      );
      coords3D.set(node.id, vec);

      const radius = 0.18 + (node.importance / 100) * 0.16;
      const geo = new THREE.SphereGeometry(radius, 18, 18);
      const isSelected = node.id === selectedNode?.id;
      const mat = new THREE.MeshStandardMaterial({
        color: isSelected ? (isDark ? 0xffffff : 0x09090b) : NODE_TYPE_COLORS[node.type].hex,
        roughness: 0.28,
        metalness: 0.25,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(vec);
      mesh.userData = { nodeId: node.id };
      scene.add(mesh);
      meshes.push(mesh);
      disposables.push(geo, mat);
    });

    const lineMat = new THREE.LineBasicMaterial({
      color: isDark ? 0x52525b : 0xa1a1aa,
      transparent: true,
      opacity: 0.55,
    });
    disposables.push(lineMat);

    for (const edge of visibleEdges) {
      const a = coords3D.get(edge.source);
      const b = coords3D.get(edge.target);
      if (!a || !b) continue;
      const lGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
      disposables.push(lGeo);
      scene.add(new THREE.Line(lGeo, lineMat));
    }

    let rafId = 0;
    let renderPending = false;
    const requestRender = () => {
      if (renderPending) return;
      renderPending = true;
      rafId = requestAnimationFrame(() => {
        renderPending = false;
        controls.update();
        renderer?.render(scene, camera);
      });
    };

    controls.addEventListener('change', requestRender);
    requestRender();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerClick = (ev: MouseEvent) => {
      if (!renderer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData?.nodeId;
        if (typeof hitId === 'string') {
          setSelectedId(hitId);
        }
      }
    };
    renderer.domElement.addEventListener('click', onPointerClick);

    const resizeObserver = new ResizeObserver((entries) => {
      if (!renderer) return;
      for (const entry of entries) {
        const cw = Math.max(240, Math.round(entry.contentRect.width));
        const ch = Math.max(240, Math.round(entry.contentRect.height));
        camera.aspect = cw / ch;
        camera.updateProjectionMatrix();
        renderer.setSize(cw, ch);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer?.domElement.removeEventListener('click', onPointerClick);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer?.dispose();
    };
  }, [viewMode, visibleNodesRaw, visibleEdges, isDark, selectedNode?.id]);

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSearchQuery('');
    setTypeFilter('all');
  };

  if (nodes.length === 0) {
    return (
      <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-8 text-center">
        <p className="text-sm text-zinc-600 dark:text-[#A1A1AA]">
          No connected concept relationships were detected in this document.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
      <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="p-3 border-b border-black/10 dark:border-[#292C2E] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search concepts..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-100 dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-zinc-900 dark:text-[#F5F5F5] placeholder:text-zinc-400 dark:placeholder:text-[#71717A] focus:outline-none focus:border-zinc-400 dark:focus:border-white/25 w-44"
              />
            </div>

            <div className="flex items-center gap-1 bg-zinc-100 dark:bg-[#141516] border border-black/10 dark:border-[#292C2E] rounded-lg p-0.5">
              <Filter className="w-3 h-3 text-zinc-400 dark:text-[#71717A] ml-1.5 mr-0.5" />
              {(['all', 'concept', 'topic', 'entity', 'idea'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2 py-1 text-[11px] rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === t
                      ? 'bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] font-medium'
                      : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-[#F5F5F5]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {nodes.length > 14 && (
              <button
                type="button"
                onClick={() => setShowAllNodes((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg text-xs border border-black/10 dark:border-[#292C2E] text-zinc-700 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#202223] flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Expand className="w-3.5 h-3.5" />
                {showAllNodes ? 'Focus Core (14)' : `Show All (${nodes.length})`}
              </button>
            )}

            <button
              type="button"
              onClick={() => setViewMode((v) => (v === '2d' ? '3d' : '2d'))}
              className="px-2.5 py-1.5 rounded-lg text-xs border border-black/10 dark:border-[#292C2E] text-zinc-700 dark:text-[#F5F5F5] hover:bg-zinc-100 dark:hover:bg-[#202223] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {viewMode === '2d' ? <Box className="w-3.5 h-3.5" /> : <GitBranch className="w-3.5 h-3.5" />}
              {viewMode === '2d' ? '3D View' : '2D Graph'}
            </button>

            {viewMode === '2d' && (
              <>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
                  className="p-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] text-zinc-600 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#202223]"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
                  className="p-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] text-zinc-600 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#202223]"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              aria-label="Reset graph view"
              onClick={handleResetView}
              className="p-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] text-zinc-600 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#202223]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Canvas area */}
        {viewMode === '3d' ? (
          <div className="relative h-[440px] bg-zinc-50 dark:bg-[#101112]">
            <div ref={threeContainerRef} className="w-full h-full" />
            <div className="absolute bottom-3 left-3 text-[11px] font-mono text-zinc-500 dark:text-[#71717A] pointer-events-none">
              Drag to orbit · Scroll to zoom · Click node to inspect
            </div>
          </div>
        ) : (
          <div
            className="relative h-[440px] bg-zinc-50 dark:bg-[#101112] overflow-hidden cursor-grab active:cursor-grabbing"
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).closest('[data-node-id]')) return;
              setIsPanning(true);
              panStartRef.current = { x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y };
            }}
            onMouseMove={(e) => {
              if (!isPanning) return;
              setPan({
                x: panStartRef.current.origX + (e.clientX - panStartRef.current.x),
                y: panStartRef.current.origY + (e.clientY - panStartRef.current.y),
              });
            }}
            onMouseUp={() => setIsPanning(false)}
            onMouseLeave={() => setIsPanning(false)}
          >
            <svg viewBox="0 0 760 460" className="w-full h-full select-none">
              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`} style={{ transformOrigin: '380px 230px' }}>
                {visibleEdges.map((edge, i) => {
                  const s = positionedMap.get(edge.source);
                  const t = positionedMap.get(edge.target);
                  if (!s || !t) return null;
                  const isHighlighted =
                    selectedNode && (edge.source === selectedNode.id || edge.target === selectedNode.id);
                  const mx = (s.x + t.x) / 2;
                  const my = (s.y + t.y) / 2;
                  return (
                    <g key={`${edge.source}-${edge.target}-${i}`}>
                      <line
                        x1={s.x}
                        y1={s.y}
                        x2={t.x}
                        y2={t.y}
                        stroke={
                          isHighlighted
                            ? isDark
                              ? '#F5F5F5'
                              : '#18181B'
                            : isDark
                              ? 'rgba(255,255,255,0.16)'
                              : 'rgba(24,24,27,0.16)'
                        }
                        strokeWidth={isHighlighted ? 2 : 1.15}
                      />
                      {isHighlighted && (
                        <text
                          x={mx}
                          y={my - 4}
                          textAnchor="middle"
                          fontSize="9"
                          fill={isDark ? '#A1A1AA' : '#52525B'}
                          className="font-mono pointer-events-none"
                        >
                          {edge.relation}
                        </text>
                      )}
                    </g>
                  );
                })}

                {positionedNodes.map((node) => {
                  const isSelected = selectedNode?.id === node.id;
                  const r = 14 + (node.importance / 100) * 10;
                  const fill = isDark ? NODE_TYPE_COLORS[node.type].dark : NODE_TYPE_COLORS[node.type].light;
                  const displayLabel =
                    node.label.length > 24 ? `${node.label.slice(0, 22)}...` : node.label;
                  const labelWidth = Math.max(64, displayLabel.length * 6.4 + 14);

                  return (
                    <g
                      key={node.id}
                      data-node-id={node.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedId(node.id)}
                    >
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={r + (isSelected ? 5 : 0)}
                        fill="transparent"
                        stroke={isSelected ? (isDark ? '#F5F5F5' : '#18181B') : 'transparent'}
                        strokeWidth="1.5"
                        strokeOpacity="0.6"
                      />
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={r}
                        fill={isDark ? '#181A1B' : '#FFFFFF'}
                        stroke={fill}
                        strokeWidth={isSelected ? 2.5 : 1.5}
                      />
                      <circle cx={node.x} cy={node.y} r={4} fill={fill} />
                      <rect
                        x={node.x - labelWidth / 2}
                        y={node.y + r + 3}
                        width={labelWidth}
                        height={16}
                        rx={4}
                        fill={isDark ? '#101112' : '#FAFAFA'}
                        fillOpacity="0.88"
                      />
                      <text
                        x={node.x}
                        y={node.y + r + 14.5}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={isSelected ? '600' : '500'}
                        fill={isDark ? '#F5F5F5' : '#18181B'}
                      >
                        {displayLabel}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            <div className="absolute bottom-3 left-3 text-[11px] font-mono text-zinc-500 dark:text-[#71717A] pointer-events-none">
              {visibleNodesRaw.length} nodes · {visibleEdges.length} relationships · Drag canvas to pan
            </div>
          </div>
        )}
      </div>

      {/* Node Inspector Sidebar */}
      <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-4 flex flex-col justify-between gap-4">
        {selectedNode ? (
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-[#71717A]">
                {selectedNode.type} · {selectedNode.pageRef} · Importance {selectedNode.importance}/100
              </div>
              <h3 className="mt-1 text-base font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                {selectedNode.label}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#71717A]">
                {documentName} · {selectedNode.chapter}
              </p>
            </div>

            <div>
              <div className="text-xs font-medium text-zinc-700 dark:text-[#A1A1AA] mb-1">
                Concept Explanation
              </div>
              <p className="text-sm leading-relaxed text-zinc-800 dark:text-[#F5F5F5]">
                {selectedNode.explanation}
              </p>
            </div>

            {selectedNode.sourcePassage && (
              <div>
                <div className="text-xs font-medium text-zinc-700 dark:text-[#A1A1AA] mb-1">
                  Source Passage
                </div>
                <blockquote className="text-xs leading-relaxed text-zinc-600 dark:text-[#A1A1AA] bg-zinc-50 dark:bg-[#141516] border border-black/10 dark:border-[#292C2E] rounded-lg p-3 italic">
                  "{selectedNode.sourcePassage}"
                </blockquote>
              </div>
            )}

            <div>
              <div className="text-xs font-medium text-zinc-700 dark:text-[#A1A1AA] mb-1.5">
                Connected Concepts ({connectedEdges.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {connectedEdges.length > 0 ? (
                  connectedEdges.map((edge, idx) => {
                    const otherId = edge.source === selectedNode.id ? edge.target : edge.source;
                    const other = nodes.find((n) => n.id === otherId);
                    if (!other) return null;
                    return (
                      <button
                        key={`${other.id}-${idx}`}
                        type="button"
                        onClick={() => setSelectedId(other.id)}
                        className="px-2 py-1 rounded-md text-xs bg-zinc-100 dark:bg-[#202223] border border-black/10 dark:border-[#292C2E] text-zinc-800 dark:text-[#F5F5F5] hover:border-zinc-400 dark:hover:border-white/25 transition-colors text-left"
                      >
                        <span className="text-zinc-500 dark:text-[#71717A] mr-1">{edge.relation}:</span>
                        {other.label}
                      </button>
                    );
                  })
                ) : (
                  <span className="text-xs text-zinc-500 dark:text-[#71717A]">
                    {selectedNode.relatedConcepts.join(' · ') || 'No direct edges in current filter.'}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-zinc-500 dark:text-[#71717A]">
            Select any node in the knowledge graph to inspect its explanation and document evidence.
          </p>
        )}

        {selectedNode && onSaveConcept && (
          <button
            type="button"
            onClick={() => onSaveConcept(selectedNode)}
            className="w-full py-2 px-3 rounded-lg bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            Save Concept to Knowledge Base
          </button>
        )}
      </div>
    </div>
  );
};
