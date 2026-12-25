import { createPinMap } from "@truckmoov/app-core/geo/pinMap";
import {
  beforeAll, expect, it, vi,
} from "vitest";

const HERE = {
  lat: 6.6, lng: 3.35,
};
// Leaflet reads `which`, which jsdom leaves at 0.
function mouse(type: string, x: number, y: number) {
  return Object.defineProperty(
    new MouseEvent(
      type,
      {
        bubbles: true, clientX: x, clientY: y,
      },
    ),
    "which",
    { value: 1 },
  );
}

beforeAll(() => vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  },
));

it(
  "keeps a drag going when the form redraws in the middle of it",
  async () => {
    const box = document.body.appendChild(document.createElement("div"));
    Object.defineProperties(
      box,
      {
        clientWidth: { value: 600 }, clientHeight: { value: 300 },
      },
    );
    const onChange = vi.fn();
    const map = createPinMap(
      box,
      {
        tiles: "http://tiles.test/{z}/{x}/{y}.png", attribution: "", mode: "drag", onChange,
      },
    );
    map.show(
      HERE,
      null,
    );
    const pin = box.querySelector(".leaflet-marker-icon")!;
    pin.dispatchEvent(mouse(
      "mousedown",
      300,
      150,
    ));
    // Leaving the address field redraws the form with an equal, but new, point.
    map.show(
      { ...HERE },
      null,
    );
    box.dispatchEvent(mouse(
      "mousemove",
      350,
      170,
    ));
    await new Promise(resolve => setTimeout(
      resolve,
      50,
    ));
    box.dispatchEvent(mouse(
      "mouseup",
      350,
      170,
    ));
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange.mock.calls[0][0].lng).toBeGreaterThan(HERE.lng);
    map.destroy();
  },
);
