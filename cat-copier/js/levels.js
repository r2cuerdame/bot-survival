const ledge = (x0, y0, x1, y1, h = 12) => ({ kind: 'ruler', pts: [[x0, y0], [x1, y1], [x1, y1 + h], [x0, y0 + h]] })
const box = (x0, y0, x1, y1, kind = 'eraser') => ({ kind, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] })
const cat = (y0, y1, cx, amp, per, ph, fur = 0) => ({ kind: 'cat', y0, y1, cx, amp, per, ph, fur })
const cactus = (y0, y1, cx, amp, per, ph) => ({ kind: 'cactus', y0, y1, cx, amp, per, ph })
export const levels = [
  { name: '미끄럼틀', tip: '화면을 아래로 천천히 끌어요', push: 90, mouse: [24, 114], fixed: [ledge(0, 124, 84, 134), box(290, 520, 390, 534)], things: [cat(200, 600, 192, 88, 6, 0)], cheese: [350, 503] },
  { name: '다리', tip: '느리게 끌수록 납작해져요', push: 90, mouse: [24, 114], fixed: [ledge(0, 124, 78, 132), box(300, 390, 390, 404)], things: [cat(180, 600, 204, 100, 6, 0, 1)], cheese: [358, 373] },
  { name: '선인장', tip: '빨리 끌면 홀쭉해져요', push: 90, mouse: [24, 84], fixed: [ledge(0, 94, 84, 104), box(280, 590, 390, 604)], things: [cat(160, 370, 188, 84, 6, 0), cactus(410, 580, 275, 90, 4.4, .1)], cheese: [345, 573] },
  { name: '두 마리', tip: '멈추고 기다려도 돼요', push: 90, mouse: [24, 74], fixed: [ledge(0, 84, 84, 94), box(0, 325, 185, 337, 'pin'), box(0, 580, 110, 594), ledge(325, 340, 390, 320)], things: [cat(150, 310, 188, 84, 6, 0), cat(400, 610, 195, 90, 6, .5, 1)], cheese: [40, 563] },
  { name: '한꺼번에', tip: '느리게, 빠르게, 때를 골라요', push: 90, mouse: [24, 74], fixed: [ledge(0, 84, 84, 94), box(290, 570, 390, 584)], things: [cat(150, 600, 188, 84, 7, 0, 2), cactus(300, 360, 305, 60, 3.1, .3)], cheese: [350, 553] }
]
