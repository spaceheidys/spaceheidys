import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import TaroCell from "./TaroCell";

class TestPointerEvent extends MouseEvent { pointerType: string; pointerId: number; constructor(type: string, init: MouseEventInit & { pointerType?: string } = {}) { super(type, init); this.pointerType = init.pointerType ?? "mouse"; this.pointerId = 1; } }
window.PointerEvent = TestPointerEvent as unknown as typeof PointerEvent;

afterEach(() => { cleanup(); vi.useRealTimers(); });
describe("TARO touch hold", () => {
  it("opens the hidden screen after a still 35-second touch hold", () => {
    vi.useFakeTimers(); const onFall = vi.fn();
    render(<TaroCell index={2} opacity={0.05} onClick={() => {}} onFall={onFall} />);
    fireEvent.pointerDown(screen.getByRole("button"), { pointerType: "touch", clientX: 10, clientY: 10 });
    act(() => { vi.advanceTimersByTime(35000); });
    expect(onFall).toHaveBeenCalledWith(2);
  });
  it("moving a finger more than 6px cancels the hidden-screen countdown", () => {
    vi.useFakeTimers(); const onFall = vi.fn();
    render(<TaroCell index={0} opacity={0.05} onClick={() => {}} onFall={onFall} />);
    const cell = screen.getByRole("button");
    fireEvent.pointerDown(cell, { pointerType: "touch", clientX: 10, clientY: 10 });
    fireEvent.pointerMove(cell, { pointerType: "touch", clientX: 20, clientY: 10 });
    act(() => { vi.advanceTimersByTime(35000); });
    expect(onFall).not.toHaveBeenCalled();
  });
});
