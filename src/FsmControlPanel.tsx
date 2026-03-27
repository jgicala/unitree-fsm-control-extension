import { PanelExtensionContext } from "@foxglove/extension";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { reachableFrom, getState, HIDDEN_STATE_IDS } from "./fsmData";
import { FsmGraphView, getTheme, ColorScheme } from "./FsmGraphView";

const STATE_TOPIC = "/sportmodestate";
const CMD_TOPIC = "/api/sport/request";
const CMD_SCHEMA = "unitree_api/msg/Request";

interface FsmControlPanelProps {
  context: PanelExtensionContext;
}

export function FsmControlPanel({ context }: FsmControlPanelProps) {
  const [currentFsmId, setCurrentFsmId] = useState<number | null>(null);
  const [flashId, setFlashId] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isAdvertised, setIsAdvertised] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [colorScheme, setColorScheme] = useState<ColorScheme>("dark");
  const renderDone = useRef<(() => void) | undefined>();

  const T = getTheme(colorScheme);

  useEffect(() => {
    context.subscribe([{ topic: STATE_TOPIC }]);
  }, [context]);

  useEffect(() => {
    try {
      context.advertise?.(CMD_TOPIC, CMD_SCHEMA);
      setIsAdvertised(true);
    } catch (err) {
      console.warn("advertise failed:", err);
    }
    return () => {
      try {
        context.unadvertise?.(CMD_TOPIC);
      } catch {
        // ignore
      }
    };
  }, [context]);

  useLayoutEffect(() => {
    context.onRender = (renderState, done) => {
      renderDone.current = done;

      if (renderState.colorScheme) {
        setColorScheme(renderState.colorScheme as ColorScheme);
      }

      for (const msg of renderState.currentFrame ?? []) {
        if (msg.topic === STATE_TOPIC) {
          const data = msg.message as { fsm_id?: number };
          if (data.fsm_id != null) {
            setCurrentFsmId(data.fsm_id);
          }
        }
      }
      done();
    };
    context.watch("currentFrame");
    context.watch("colorScheme");
  }, [context]);

  useEffect(() => {
    renderDone.current?.();
  });

  const sendFsmCommand = useCallback(
    (targetId: number) => {
      if (!isAdvertised) {
        setStatusMsg("Not connected — cannot publish");
        return;
      }
      context.publish?.(CMD_TOPIC, {
        header: {
          identity: { id: Date.now(), api_id: 7101 },
          lease: { id: 0 },
          policy: { priority: 0, noreply: false },
        },
        parameter: JSON.stringify({ data: targetId }),
        binary: new Uint8Array(),
      });

      setFlashId(targetId);
      setStatusMsg(
        `Command sent: ${getState(targetId)?.name ?? targetId}`,
      );
      setTimeout(() => setFlashId(null), 300);
    },
    [context, isAdvertised],
  );

  useEffect(() => {
    if (!statusMsg) return;
    const t = setTimeout(() => setStatusMsg(null), 3000);
    return () => clearTimeout(t);
  }, [statusMsg]);

  const handleNodeClick = useCallback(
    (targetId: number, ctrlKey: boolean) => {
      if (currentFsmId == null) {
        setStatusMsg("No robot state data");
        return;
      }
      const reachable = reachableFrom(currentFsmId);
      if (!reachable.has(targetId)) {
        setStatusMsg(`Transition ${currentFsmId} -> ${targetId} not allowed`);
        return;
      }
      if (!ctrlKey) {
        setStatusMsg("Hold Ctrl and click to change state");
        return;
      }
      sendFsmCommand(targetId);
    },
    [currentFsmId, sendFsmCommand],
  );

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: T.bg,
        color: T.headerText,
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "8px 14px",
          borderBottom: `1px solid ${T.border}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}>
          Unitree FSM Control
          <label
            style={{
              fontSize: 10,
              fontWeight: 400,
              color: T.textDim,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <input
              type="checkbox"
              checked={showAll}
              onChange={(e) => setShowAll(e.target.checked)}
              style={{ width: 12, height: 12, cursor: "pointer" }}
            />
            All modes
          </label>
        </span>
        <div
          style={{
            fontSize: 11,
            display: "flex",
            gap: 10,
            alignItems: "center",
          }}
        >
          <span>
            State:{" "}
            <strong
              style={{
                color: currentFsmId != null ? T.activeGreen : T.dampRed,
              }}
            >
              {currentFsmId != null
                ? `${getState(currentFsmId)?.name ?? "?"} (${currentFsmId})`
                : "UNKNOWN"}
            </strong>
          </span>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: isAdvertised ? T.activeGreen : T.dampRed,
            }}
          />
        </div>
      </div>

      <div style={{ flex: 1, padding: 4 }}>
        <FsmGraphView
          currentId={currentFsmId}
          flashId={flashId}
          statusMsg={statusMsg}
          hiddenIds={showAll ? new Set() : HIDDEN_STATE_IDS}
          colorScheme={colorScheme}
          onNodeClick={handleNodeClick}
        />
      </div>

      <div
        style={{
          padding: "6px 14px",
          borderTop: `1px solid ${T.border}`,
          fontSize: 10,
          color: T.footerText,
          display: "flex",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <span>
          Sub: <code>{STATE_TOPIC}</code> | Pub: <code>{CMD_TOPIC}</code>
        </span>
        <span>api_id: 7101 | Ctrl+Click = send</span>
      </div>
    </div>
  );
}
