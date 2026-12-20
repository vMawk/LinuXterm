#!/usr/bin/env python3
# LinuXterm: the area of an RDP tab inside the application window (X11 only). LinuXterm starts this helper with the
# X id of its window; the helper makes a child window there (the "container"), prints its id, and FreeRDP draws the
# remote desktop into it (/parent-window:<id>). Commands come on stdin, one JSON object per line:
#   {"op": "bounds", "x": 0, "y": 0, "w": 800, "h": 600}   place and size the container (window pixels)
#   {"op": "show"} / {"op": "hide"}                         the tab is shown or not
# The keyboard follows the pointer: while it is over the remote desktop, the keys go there; when it leaves, they go
# back to LinuXterm. The helper ends, and the container with it, when stdin closes.
# It only talks to the local X server; it reads no file and opens no network connection.
import json
import os
import select
import sys

from Xlib import X, display, error


def main() -> int:
    if len(sys.argv) != 2:
        return 2
    parent_id = int(sys.argv[1], 0)
    d = display.Display()
    parent = d.create_resource_object("window", parent_id)
    container = parent.create_window(
        0, 0, 1, 1, 0,
        X.CopyFromParent, X.InputOutput, X.CopyFromParent,
        background_pixel=0,
        event_mask=X.SubstructureNotifyMask | X.EnterWindowMask | X.LeaveWindowMask,
    )
    d.flush()
    print(json.dumps({"container": container.id}), flush=True)

    size = [1, 1]
    shown = False

    def children():
        try:
            return container.query_tree().children
        except error.XError:
            return []

    def fit_children():
        # FreeRDP's window fills the container: with /dynamic-resolution it then asks the server for that size
        for child in children():
            child.configure(x=0, y=0, width=size[0], height=size[1])

    def focus(window):
        try:
            d.set_input_focus(window, X.RevertToParent, X.CurrentTime)
        except error.XError:
            pass

    stdin = sys.stdin.fileno()
    buffer = b""
    while True:
        readable, _, _ = select.select([stdin, d.fileno()], [], [], 1.0)
        if stdin in readable:
            chunk = os.read(stdin, 65536)
            if not chunk:
                break
            buffer += chunk
            while b"\n" in buffer:
                line, buffer = buffer.split(b"\n", 1)
                try:
                    cmd = json.loads(line)
                except ValueError:
                    continue
                op = cmd.get("op")
                if op == "bounds":
                    x, y = int(cmd["x"]), int(cmd["y"])
                    size = [max(1, int(cmd["w"])), max(1, int(cmd["h"]))]
                    container.configure(x=x, y=y, width=size[0], height=size[1])
                    fit_children()
                elif op == "show" and not shown:
                    container.map()
                    container.raise_window()
                    shown = True
                elif op == "hide" and shown:
                    container.unmap()
                    focus(parent)
                    shown = False
                d.flush()
        while d.pending_events():
            event = d.next_event()
            if event.type in (X.CreateNotify, X.ReparentNotify, X.MapNotify):
                fit_children()
            elif event.type == X.EnterNotify and event.window == container:
                kids = children()
                if kids:
                    focus(kids[-1])
            elif event.type == X.LeaveNotify and event.window == container and event.detail != X.NotifyInferior:
                focus(parent)
            d.flush()
    try:
        container.destroy()
        d.flush()
    except error.XError:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
