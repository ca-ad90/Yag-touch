export const CSS = `
:host { font: 500 14px/1.3 system-ui, sans-serif; color: #f2f2ee; user-select: none; -webkit-user-select: none; }
* { box-sizing: border-box; touch-action: none; -webkit-tap-highlight-color: transparent; }
.surface { position: absolute; inset: 0; }
.surface.editing { background: rgba(0,0,0,.45); }
.marker { position: absolute; left: -7px; top: -7px; width: 14px; height: 14px; border-radius: 50%; pointer-events: none;
  border: 2px solid #ffb44d; box-shadow: 0 0 0 1px #000; opacity: 0; transition: opacity .25s .15s; will-change: transform; }
.marker.visible { opacity: 1; transition: none; }
.controls { position: absolute; inset: 0; pointer-events: none; }
.item { position: absolute; width: var(--size); height: var(--size); transform: translate(-50%,-50%); pointer-events: auto;
  opacity: var(--opacity); display: grid; place-items: center; text-align: center; overflow: hidden;
  background: rgba(24,26,28,.75); border: 1.5px solid rgba(242,242,238,.6); }
.button { border-radius: 14px; font-size: clamp(9px, calc(var(--size) * var(--fit)), 26px); padding: 2px; overflow-wrap: anywhere; }
.macro { border-radius: 50%; border-style: dashed; padding: 2px; font-size: clamp(9px, calc(var(--size) * var(--fit) * .9), 24px); overflow-wrap: anywhere; }
.item.off { opacity: .35; }
.steps { min-height: 34px; max-height: 60px; overflow-y: auto; flex: none; padding: 6px 10px; background: #0f1011; border-radius: 6px; }
.joystick { border-radius: 50%; }
.knob { width: 42%; height: 42%; border-radius: 50%; background: rgba(242,242,238,.7); pointer-events: none; }
.item.on { background: rgba(196,120,30,.9); border-color: #ffd9a0; }
.item.selected { border: 2.5px solid #ffb44d; }
button { font: inherit; color: inherit; min-height: 40px; padding: 6px 12px; border-radius: 8px;
  background: #34383b; border: 1px solid #565b5f; }
button:active { background: #565b5f; }
button.primary { background: #ffb44d; border-color: #ffb44d; color: #201500; }
button.danger { background: #6e2323; border-color: #a04040; }
button.quiet { opacity: var(--opacity); min-height: 34px; padding: 2px 12px; background: rgba(24,26,28,.75); }
.bar { position: absolute; top: 6px; left: 50%; transform: translateX(-50%); display: flex; gap: 6px; white-space: nowrap; }
.row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.panel { position: absolute; top: 54px; right: 8px; width: 270px; max-height: calc(100% - 62px); overflow-y: auto;
  display: flex; flex-direction: column; gap: 8px; padding: 10px; background: #1b1d1f; border: 1px solid #565b5f; border-radius: 10px; }
.panel, .panel * , .sheet, .sheet * { touch-action: pan-y; }
.panel:empty { display: none; }
.panel.left { right: auto; left: 8px; }
label { display: flex; align-items: center; gap: 10px; min-height: 36px; }
input[type=range] { flex: 1; min-width: 0; accent-color: #ffb44d; touch-action: none; }
input[type=checkbox] { width: 22px; height: 22px; accent-color: #ffb44d; flex: none; }
input[type=text], textarea { font: 16px system-ui; color: #f2f2ee; background: #0f1011; border: 1px solid #565b5f; border-radius: 6px;
  padding: 6px 8px; min-width: 0; flex: 1; user-select: text; -webkit-user-select: text; }
.sheet { display: none; }
.sheet.open { position: absolute; display: flex; flex-direction: column; gap: 8px; padding: 10px; background: #1b1d1f;
  border: 1px solid #565b5f; border-radius: 10px; max-height: calc(100% - 12px); overflow-y: auto; }
.menu, .transfer { top: 6px; left: 50%; transform: translateX(-50%); width: min(460px, calc(100% - 12px)); }
.transfer textarea { min-height: 110px; flex: none; }
p { margin: 0; }
.picker { inset: 6px; }
.typing.open { left: 6px; right: 6px; bottom: 6px; background: rgba(27,29,31,.8); }
.keys { display: flex; flex-direction: column; gap: 4px; }
.keyrow { display: flex; gap: 4px; }
.key { flex: 1 1 0; min-width: 0; min-height: 36px; padding: 2px; font-size: 13px; overflow: hidden; }
.key.wide { flex-grow: 5; }
.typing .key { touch-action: none; }
`;
