# FSM Control — Foxglove Extension

Foxglove Studio panel for visualizing and controlling the Unitree G1 robot finite state machine.

![FSM Control panel](assets/screenshot.png)

## Features

- Interactive FSM graph — nodes represent robot states, edges represent allowed transitions
- Real-time state tracking via `/sportmodestate` topic
- State transitions via `/api/sport/request` topic (Unitree `Request` message, `api_id: 7101`)
- Ctrl+Click on a reachable node to send a transition command (two-step action to prevent accidental state changes)
- Automatic edge highlighting — active transitions shown in accent color, emergency edges (to Damp) in red
- Compact mode by default — rarely used states hidden; toggle "All modes" to show full graph
- Responsive SVG layout — adapts to panel size
- Follows Foxglove dark/light theme

## Requirements

- Unitree G1 with firmware **v1.4.8**
- [Foxglove Bridge](https://docs.foxglove.dev/docs/connecting-to-data/frameworks/ros2#foxglove-bridge) running on the robot

## States

Based on FSM states supported by Unitree G1 firmware v1.4.8:

| ID | Name | Category |
|----|------|----------|
| 0 | ZeroTorque | Init |
| 1 | Damp | Init (emergency) |
| 2 | Squat | Pose (hidden by default) |
| 3 | Sit | Pose (hidden by default) |
| 4 | StandUp | Pose |
| 501 | Walk | Active |
| 503 | Dancing | Active (hidden by default) |
| 802 | Expert | Active |
| 812 | Climbing | Active (hidden by default) |

All states have an emergency edge to Damp (id: 1).

## Installation

1. Download the latest `.foxe` file from [Releases](../../releases)
2. Open Foxglove Studio
3. Drag and drop the `.foxe` file onto the Foxglove window

The "FSM Control" panel will be available in the **Add panel** menu.

## Topics

| Direction | Topic | Schema |
|-----------|-------|--------|
| Subscribe | `/sportmodestate` | `fsm_id: number` |
| Publish | `/api/sport/request` | `unitree_api/msg/Request` |

## License

MIT
