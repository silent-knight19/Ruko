import { describe,it,expect } from 'vitest';
import { clampMicPosition } from '../src/ui/FloatingVoice';
describe('floating microphone viewport bounds',()=>{
  it('clamps drag and keyboard movement on narrow and large screens',()=>{
    expect(clampMicPosition({x:-120,y:-80},320,640)).toEqual({x:0,y:0});
    expect(clampMicPosition({x:999,y:999},320,640)).toEqual({x:232,y:552});
    expect(clampMicPosition({x:140,y:100},1280,720)).toEqual({x:140,y:100});
    expect(clampMicPosition({x:20,y:20},60,60)).toEqual({x:0,y:0});
  });
});
