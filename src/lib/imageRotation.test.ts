import { describe, it, expect } from 'vitest';
import { canRotateImage, nextImageRotation } from './imageRotation';
describe('illustration rotation', () => {
  it('defaults to disabled and requires the image toggle', () => {
    expect(canRotateImage()).toBe(false);
    expect(canRotateImage(false)).toBe(false);
    expect(canRotateImage(true)).toBe(true);
  });
  it('turns the image 90 degrees on each click', () => {
    expect(nextImageRotation(0)).toBe(90);
    expect(nextImageRotation(90)).toBe(180);
    expect(nextImageRotation(270)).toBe(360);
  });
});
