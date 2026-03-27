import { ExtensionContext } from "@foxglove/extension";
import { createRoot } from "react-dom/client";
import { FsmControlPanel } from "./FsmControlPanel";
import React from "react";

export function activate(extensionContext: ExtensionContext): void {
  extensionContext.registerPanel({
    name: "FSM Control",
    initPanel(context) {
      const root = createRoot(context.panelElement);
      root.render(React.createElement(FsmControlPanel, { context }));
      return () => root.unmount();
    },
  });
}
