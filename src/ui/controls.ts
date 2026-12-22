export interface Controls {
  /** Kierunek marszu: x w prawo, y w dół ekranu. Długość od 0 do 1. */
  direction(): { x: number; y: number };
  /** Obrót kamery w pikselach od poprzedniego wywołania. */
  takeLook(): { x: number; y: number };
}

const RADIUS = 52;
const keys: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

/**
 * Dotyk w lewej dolnej części ekranu to joystick, wszędzie indziej obrót kamery.
 * Mysz zawsze obraca kamerę, a chodzi się klawiaturą.
 */
export function createControls(surface: HTMLElement, stick: HTMLElement, knob: HTMLElement): Controls {
  const pressed = new Set<string>(), look = { x: 0, y: 0 }, move = { x: 0, y: 0 };
  let movePointer: number | null = null, origin = { x: 0, y: 0 };
  const looking = new Map<number, { x: number; y: number }>();

  const showStick = (active: boolean) => {
    stick.classList.toggle("active", active);
    knob.style.transform = `translate(${move.x * RADIUS}px, ${move.y * RADIUS}px)`;
    if (active) { stick.style.left = `${origin.x}px`; stick.style.top = `${origin.y}px`; } else stick.removeAttribute("style");
  };
  surface.addEventListener("pointerdown", (e) => {
    surface.setPointerCapture(e.pointerId);
    if (e.pointerType !== "mouse" && movePointer === null && e.clientX < window.innerWidth * 0.55 && e.clientY > window.innerHeight * 0.45) {
      movePointer = e.pointerId;
      origin = { x: e.clientX, y: e.clientY };
      showStick(true);
    } else looking.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  surface.addEventListener("pointermove", (e) => {
    if (e.pointerId === movePointer) {
      const dx = (e.clientX - origin.x) / RADIUS, dy = (e.clientY - origin.y) / RADIUS, length = Math.max(1, Math.hypot(dx, dy));
      move.x = dx / length;
      move.y = dy / length;
      showStick(true);
      return;
    }
    const from = looking.get(e.pointerId);
    if (!from) return;
    look.x += e.clientX - from.x;
    look.y += e.clientY - from.y;
    looking.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  const release = (e: PointerEvent) => {
    looking.delete(e.pointerId);
    if (e.pointerId !== movePointer) return;
    movePointer = null;
    move.x = move.y = 0;
    showStick(false);
  };
  surface.addEventListener("pointerup", release);
  surface.addEventListener("pointercancel", release);
  window.addEventListener("keydown", (e) => { if (keys[e.code]) { pressed.add(e.code); e.preventDefault(); } });
  window.addEventListener("keyup", (e) => pressed.delete(e.code));
  // Po przełączeniu karty postać nie może iść dalej sama.
  window.addEventListener("blur", () => pressed.clear());

  return {
    direction() {
      let { x, y } = move;
      for (const code of pressed) { x += keys[code]![0]; y += keys[code]![1]; }
      const length = Math.max(1, Math.hypot(x, y));
      return { x: x / length, y: y / length };
    },
    takeLook() {
      const taken = { ...look };
      look.x = look.y = 0;
      return taken;
    },
  };
}
