// Emberwild — keyboard and mouse input.
// One clear job: turn key and mouse events into the input object stepGame reads.
export function createInput() {
  return {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    // Edge-triggered actions, consumed once per press.
    pressed: { swing: false, interact: false, eat: false, craftTorch: false, lightTorch: false, campfire: false, palisade: false },
  };
}

const KEY_ACTIONS = {
  KeyE: 'interact',
  KeyF: 'eat',
  Digit1: 'craftTorch',
  KeyT: 'lightTorch',
  Digit2: 'campfire',
  Digit3: 'palisade',
};

export function attachInput(input, element) {
  const down = (e) => {
    if (e.repeat) return;
    input.keys.add(e.code);
    const action = KEY_ACTIONS[e.code];
    if (action) input.pressed[action] = true;
    if (e.code === 'Space') {
      input.pressed.swing = true;
      e.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  };
  const up = (e) => input.keys.delete(e.code);
  const move = (e) => {
    const r = element.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  };
  const mdown = (e) => {
    move(e);
    input.mouseDown = true;
    input.pressed.swing = true;
  };
  const mup = () => {
    input.mouseDown = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  element.addEventListener('mousemove', move);
  element.addEventListener('mousedown', mdown);
  window.addEventListener('mouseup', mup);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    element.removeEventListener('mousemove', move);
    element.removeEventListener('mousedown', mdown);
    window.removeEventListener('mouseup', mup);
  };
}

// Read the held keys into a movement vector + aim, and take the pressed edges.
export function readInput(input, camera, viewW, viewH) {
  const k = input.keys;
  const mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  const my = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
  const out = {
    mx,
    my,
    aimX: camera.x + (input.mouseX / viewW) * camera.w,
    aimY: camera.y + (input.mouseY / viewH) * camera.h,
    swing: input.pressed.swing || input.mouseDown,
    interact: input.pressed.interact,
    eat: input.pressed.eat,
    craftTorch: input.pressed.craftTorch,
    lightTorch: input.pressed.lightTorch,
    campfire: input.pressed.campfire,
    palisade: input.pressed.palisade,
  };
  for (const key of Object.keys(input.pressed)) input.pressed[key] = false;
  return out;
}
