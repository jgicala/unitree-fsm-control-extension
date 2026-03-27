import { useMemo } from "react";
import {
  FSM_STATES,
  FSM_EDGES,
  FsmState,
  reachableFrom,
  isBidirectional,
  getState,
} from "./fsmData";

const NODE_W = 110;
const NODE_H = 44;
const NODE_RX = 6;
const PAD = 12;
const HEADER_H = 22;

export type ColorScheme = "dark" | "light";

interface Theme {
  bg: string;
  nodeBg: string;
  nodeStroke: string;
  activeGreen: string;
  reachBlue: string;
  dampRed: string;
  edgeDefault: string;
  edgeActive: string;
  textDim: string;
  textLight: string;
  flashYellow: string;
  border: string;
  headerText: string;
  footerText: string;
}

// Official Foxglove Studio palette
const THEMES: Record<ColorScheme, Theme> = {
  dark: {
    bg: "#15151a",
    nodeBg: "#27272b",
    nodeStroke: "#585861",
    activeGreen: "#92c353",
    reachBlue: "#9480ed",
    dampRed: "#f54966",
    edgeDefault: "#585861",
    edgeActive: "#9480ed",
    textDim: "#a7a6af",
    textLight: "#e1e1e4",
    flashYellow: "#eba800",
    border: "#585861",
    headerText: "#e1e1e4",
    footerText: "#a7a6af",
  },
  light: {
    bg: "#f4f4f5",
    nodeBg: "#ffffff",
    nodeStroke: "#d6d6d6",
    activeGreen: "#107c10",
    reachBlue: "#6f3be8",
    dampRed: "#db3553",
    edgeDefault: "#d6d6d6",
    edgeActive: "#6f3be8",
    textDim: "#6f6d79",
    textLight: "#393939",
    flashYellow: "#eba800",
    border: "#d6d6d6",
    headerText: "#393939",
    footerText: "#6f6d79",
  },
};

export function getTheme(scheme: ColorScheme): Theme {
  return THEMES[scheme];
}

const COL_LABELS = ["INIT", "POSES", "ACTIVE"];

interface Props {
  currentId: number | null;
  flashId: number | null;
  statusMsg: string | null;
  hiddenIds: Set<number>;
  colorScheme: ColorScheme;
  onNodeClick: (targetId: number, ctrlKey: boolean) => void;
}

export function FsmGraphView({
  currentId,
  flashId,
  statusMsg,
  hiddenIds,
  colorScheme,
  onNodeClick,
}: Props) {
  const T = THEMES[colorScheme];

  const reachable = useMemo(
    () => (currentId != null ? reachableFrom(currentId) : new Set<number>()),
    [currentId],
  );

  const visibleStates = useMemo(
    () => FSM_STATES.filter((s) => !hiddenIds.has(s.id)),
    [hiddenIds],
  );

  const layout = useMemo(() => {
    const cols: FsmState[][] = [[], [], []];
    for (const s of visibleStates) {
      cols[s.col]!.push(s);
    }
    for (const col of cols) col.sort((a, b) => a.row - b.row);

    const maxRows = Math.max(1, ...cols.map((c) => c.length));
    const rowGap = maxRows <= 2 ? 60 : 64;
    const colGap = maxRows <= 2 ? 120 : 140;

    const contentH = HEADER_H + maxRows * (NODE_H + rowGap) - rowGap + 30;
    const numCols = cols.filter((c) => c.length > 0).length;
    const contentW = PAD + numCols * (NODE_W + colGap) - colGap + PAD;

    const visibleColIndices = [0, 1, 2].filter((i) => cols[i]!.length > 0);
    const colX = new Map<number, number>();
    visibleColIndices.forEach((ci, vi) => {
      colX.set(ci, PAD + vi * (NODE_W + colGap));
    });

    const positions = new Map<number, { x: number; y: number }>();
    for (const [ci, col] of cols.entries()) {
      const cx = colX.get(ci);
      if (cx == null) continue;
      const colH = col.length * (NODE_H + rowGap) - rowGap;
      const totalH = maxRows * (NODE_H + rowGap) - rowGap;
      const offsetY = (totalH - colH) / 2;
      col.forEach((s, ri) => {
        positions.set(s.id, {
          x: cx,
          y: HEADER_H + offsetY + ri * (NODE_H + rowGap),
        });
      });
    }

    return { positions, colX, contentW, contentH, visibleColIndices };
  }, [visibleStates]);

  const nodePos = (id: number) => {
    const p = layout.positions.get(id);
    return p ? { cx: p.x + NODE_W / 2, cy: p.y + NODE_H / 2 } : { cx: 0, cy: 0 };
  };

  // Oblicz punkt na krawędzi prostokąta węzła w kierunku dx,dy
  const edgePoint = (id: number, dx: number, dy: number) => {
    const c = nodePos(id);
    const hw = NODE_W / 2;
    const hh = NODE_H / 2;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    // Który bok przecina promień z centrum?
    let t: number;
    if (adx * hh > ady * hw) {
      // Lewa/prawa krawędź
      t = hw / adx;
    } else {
      // Góra/dół
      t = hh / ady;
    }
    return { x: c.cx + dx * t, y: c.cy + dy * t };
  };

  const drawnEdges = useMemo(() => {
    const seen = new Set<string>();
    const result: {
      from: FsmState;
      to: FsmState;
      bidir: boolean;
      isActive: boolean;
      isEmergency: boolean;
    }[] = [];

    for (const [fId, tId] of FSM_EDGES) {
      if (hiddenIds.has(fId) || hiddenIds.has(tId)) continue;

      const key = [Math.min(fId, tId), Math.max(fId, tId)].join("-");
      if (seen.has(key)) continue;

      const from = getState(fId);
      const to = getState(tId);
      if (!from || !to) continue;

      const bidir = isBidirectional(fId, tId);
      if (bidir) seen.add(key);

      const isActive =
        (currentId === fId && reachable.has(tId)) ||
        (bidir && currentId === tId && reachableFrom(tId).has(fId));
      const isEmergency = tId === 1 && fId !== 0;

      result.push({ from, to, bidir, isActive, isEmergency });
    }
    return result;
  }, [currentId, reachable, hiddenIds]);

  const svgW = layout.contentW;
  const svgH = layout.contentH + (statusMsg ? 20 : 0);

  const ARROW_SIZE = 12;
  const ARROW_GAP = 2; // gap between arrowhead tip and node edge

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      preserveAspectRatio="xMidYMid meet"
      style={{ width: "100%", height: "100%", display: "block", userSelect: "none" }}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Nagłówki kolumn */}
      {layout.visibleColIndices.map((ci) => {
        const cx = layout.colX.get(ci)!;
        return (
          <text
            key={ci}
            x={cx + NODE_W / 2}
            y={14}
            textAnchor="middle"
            fill={T.textDim}
            fontSize={10}
            fontWeight={600}
            fontFamily="monospace"
            letterSpacing={2}
          >
            {COL_LABELS[ci]}
          </text>
        );
      })}

      <defs>
        <marker
          id="ah"
          markerWidth={ARROW_SIZE}
          markerHeight={ARROW_SIZE}
          refX={ARROW_SIZE}
          refY={ARROW_SIZE / 2}
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <polygon
            points={`0 0,${ARROW_SIZE} ${ARROW_SIZE / 2},0 ${ARROW_SIZE}`}
            fill={T.edgeActive}
          />
        </marker>
        <marker
          id="ah-dim"
          markerWidth={ARROW_SIZE}
          markerHeight={ARROW_SIZE}
          refX={ARROW_SIZE}
          refY={ARROW_SIZE / 2}
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <polygon
            points={`0 0,${ARROW_SIZE} ${ARROW_SIZE / 2},0 ${ARROW_SIZE}`}
            fill={T.edgeDefault}
          />
        </marker>
        <marker
          id="ah-red"
          markerWidth={ARROW_SIZE}
          markerHeight={ARROW_SIZE}
          refX={ARROW_SIZE}
          refY={ARROW_SIZE / 2}
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <polygon
            points={`0 0,${ARROW_SIZE} ${ARROW_SIZE / 2},0 ${ARROW_SIZE}`}
            fill={T.dampRed}
            opacity={0.5}
          />
        </marker>
      </defs>

      {/* Krawędzie */}
      {drawnEdges.map(({ from, to, bidir, isActive, isEmergency }) => {
        const a = nodePos(from.id);
        const b = nodePos(to.id);
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = dx / len;
        const ny = dy / len;
        // Wektor prostopadly dla dwukierunkowych
        const px = -ny;
        const py = nx;
        const off = bidir ? 6 : 0;

        const marker = isEmergency
          ? "url(#ah-red)"
          : isActive
            ? "url(#ah)"
            : "url(#ah-dim)";
        const color = isEmergency
          ? T.dampRed
          : isActive
            ? T.edgeActive
            : T.edgeDefault;
        const opacity = isEmergency ? 0.3 : isActive ? 1 : 0.4;
        const sw = isActive ? 2 : 1;

        const lines = bidir
          ? (() => {
              // A→B
              const startAB = edgePoint(from.id, dx, dy);
              const endAB = edgePoint(to.id, -dx, -dy);
              // B→A
              const startBA = edgePoint(to.id, -dx, -dy);
              const endBA = edgePoint(from.id, dx, dy);
              return [
                <line
                  key={`${from.id}-${to.id}`}
                  x1={startAB.x + px * off} y1={startAB.y + py * off}
                  x2={endAB.x - nx * ARROW_GAP + px * off}
                  y2={endAB.y - ny * ARROW_GAP + py * off}
                  stroke={color} strokeWidth={sw} opacity={opacity}
                  markerEnd={marker}
                />,
                <line
                  key={`${to.id}-${from.id}`}
                  x1={startBA.x - px * off} y1={startBA.y - py * off}
                  x2={endBA.x + nx * ARROW_GAP - px * off}
                  y2={endBA.y + ny * ARROW_GAP - py * off}
                  stroke={color} strokeWidth={sw} opacity={opacity}
                  markerEnd={marker}
                />,
              ];
            })()
          : (() => {
              const start = edgePoint(from.id, dx, dy);
              const end = edgePoint(to.id, -dx, -dy);
              return [
                <line
                  key={`${from.id}-${to.id}`}
                  x1={start.x} y1={start.y}
                  x2={end.x - nx * ARROW_GAP} y2={end.y - ny * ARROW_GAP}
                  stroke={color} strokeWidth={sw} opacity={opacity}
                  markerEnd={marker}
                />,
              ];
            })();

        return <g key={`e-${from.id}-${to.id}`}>{lines}</g>;
      })}

      {/* Węzły */}
      {visibleStates.map((s) => {
        const pos = layout.positions.get(s.id);
        if (!pos) return null;
        const { x, y } = pos;

        const isCurrent = s.id === currentId;
        const isReachable = reachable.has(s.id) && !isCurrent;
        const isDamp = s.id === 1;
        const isFlash = s.id === flashId;

        let fill = T.nodeBg;
        let stroke = T.nodeStroke;
        let textFill = T.textDim;
        let opacity = 0.5;
        let cursor = "default";

        if (isCurrent) {
          fill = T.activeGreen;
          stroke = T.activeGreen;
          textFill = "#fff";
          opacity = 1;
        } else if (isFlash) {
          fill = T.flashYellow;
          stroke = T.flashYellow;
          textFill = colorScheme === "dark" ? "#000" : "#000";
          opacity = 1;
        } else if (isReachable) {
          stroke = T.reachBlue;
          textFill = T.textLight;
          opacity = 1;
          cursor = "pointer";
        }

        if (isDamp && !isCurrent) {
          stroke = T.dampRed;
          opacity = Math.max(opacity, 0.7);
        }

        return (
          <g
            key={s.id}
            style={{ cursor }}
            onClick={(e) => onNodeClick(s.id, e.ctrlKey || e.metaKey)}
          >
            {isCurrent && (
              <rect
                x={x - 4} y={y - 4}
                width={NODE_W + 8} height={NODE_H + 8}
                rx={NODE_RX + 2}
                fill="none" stroke={T.activeGreen} strokeWidth={2}
              >
                <animate
                  attributeName="opacity" values="0.6;0.15;0.6"
                  dur="2s" repeatCount="indefinite"
                />
              </rect>
            )}

            <rect
              x={x} y={y}
              width={NODE_W} height={NODE_H}
              rx={NODE_RX}
              fill={fill} stroke={stroke}
              strokeWidth={isCurrent || isReachable ? 2 : 1}
              opacity={opacity}
            />

            <text
              x={x + NODE_W / 2} y={y + 22}
              textAnchor="middle"
              fill={textFill}
              fontSize={12}
              fontWeight={isCurrent ? 700 : 500}
              fontFamily="'Inter', sans-serif"
              opacity={opacity}
            >
              {s.name}
            </text>

            <text
              x={x + NODE_W / 2} y={y + 38}
              textAnchor="middle"
              fill={textFill}
              fontSize={9}
              fontFamily="monospace"
              opacity={opacity * 0.7}
            >
              id: {s.id}
            </text>

          </g>
        );
      })}

      {statusMsg && (
        <text
          x={svgW / 2} y={svgH - 6}
          textAnchor="middle"
          fill={T.flashYellow}
          fontSize={11}
          fontFamily="'Inter', sans-serif"
        >
          {statusMsg}
        </text>
      )}
    </svg>
  );
}
