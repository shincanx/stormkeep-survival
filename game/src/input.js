// Keyboard + mouse input, with a scripted override the self-test drives.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.clicked = false;
    this.pressedKeys = new Set();
    this.scripted = null;
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressedKeys.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mouseDown = true; this.clicked = true; }
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseDown = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // The self-test sets this to { keys:Set, mouseX, mouseY, clicked } each frame.
  setScripted(s) { this.scripted = s; }

  down(key) {
    if (this.scripted) return this.scripted.keys.has(key);
    return this.keys.has(key);
  }

  pressed(key) {
    if (this.scripted) return !!this.scripted.pressedKeys && this.scripted.pressedKeys.has(key);
    return this.pressedKeys.has(key);
  }

  wasClicked() {
    if (this.scripted) return !!this.scripted.clicked;
    return this.clicked;
  }

  mouse() {
    if (this.scripted) return { x: this.scripted.mouseX, y: this.scripted.mouseY };
    return { x: this.mouseX, y: this.mouseY };
  }

  endFrame() {
    this.pressedKeys.clear();
    this.clicked = false;
  }

  moveVector() {
    let x = 0, y = 0;
    if (this.down('w') || this.down('arrowup')) y -= 1;
    if (this.down('s') || this.down('arrowdown')) y += 1;
    if (this.down('a') || this.down('arrowleft')) x -= 1;
    if (this.down('d') || this.down('arrowright')) x += 1;
    if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
    return { x, y };
  }
}
