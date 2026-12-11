import { lib, game, ui, get, _status } from "../../../../noname.js";

// 单独的选择事件由本体sendAsync在客机重建，不替换公共拖拽或选牌逻辑。
export function createAllocation(prompt, forced) {
	const next = this.chooseToMove(prompt, forced);
	next.name = "xinfan_liangqihe_allocate";
	next.setContent(lib.skill.xinfan_liangqihe.allocateContent);
	return next;
}

export async function allocateContent(event, trigger, player) {
	let result;
	if (event.isMine()) result = await lib.skill.xinfan_liangqihe.openAllocation(event);
	else if (event.isOnline()) result = await event.sendAsync();
	else result = "ai";
	if ((!result || result === "ai" || !result.bool) && event.processAI) {
		result = { bool: true, moved: event.processAI(event.list) };
	}
	event.result = result;
}

export function openAllocation(event) {
	return new Promise(resolve => {
		const targets = event.xinfan_liangqihe_targets;
		const moved = event.list.map(() => []);
		moved[0] = event.list[0][1][0].slice();
		event.moved = moved;
		const panel = ui.create.div(".lzgl-qihe-panel", ui.window);
		ui.create.div(".lzgl-qihe-title", panel).textContent = event.prompt;
		const pool = ui.create.div(".lzgl-qihe-pool", panel);
		const reset = ui.create.div(".lzgl-qihe-reset", panel);
		reset.textContent = "重置分配";
		const zones = [pool, ...targets.map(target => ui.create.div(".lzgl-qihe-assigned", target))];
		const badges = targets.map(target => {
			target.classList.add("lzgl-qihe-target");
			return ui.create.div(".lzgl-qihe-count", target);
		});
		const tokens = moved[0].map(link => {
			const node = ui.create.div(".lzgl-qihe-flame", pool);
			node.dataset.cardName = "xinfan_liangqihe_fire";
			node.link = link;
			node.title = "拖到武将牌上";
			return node;
		});
		let selected, drag, ghost, hover, finished = false;
		// 美化可改写HTMLElement的坐标；原生Element坐标与PointerEvent始终同属视口。
		const rect = node => Element.prototype.getBoundingClientRect.call(node);
		const inside = (node, x, y) => {
			const r = rect(node);
			return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
		};
		const destination = (x, y) => {
			// 采用视口坐标直接命中武将牌，避免documentZoom与CSS缩放重复换算。
			const i = targets.findIndex(target => inside(target, x, y));
			return i >= 0 ? i + 1 : inside(panel, x, y) ? 0 : -1;
		};
		const clearGhost = () => {
			ghost?.remove(); ghost = undefined;
			hover?.classList.remove("lzgl-qihe-hover"); hover = undefined;
		};
		const update = () => {
			zones.forEach((zone, i) => {
				moved[i] = tokens.filter(node => node.parentNode === zone).map(node => node.link);
				if (i) badges[i - 1].textContent = moved[i].length ? `${moved[i].length}点火焰伤害` : "";
			});
			if (event.filterOk(moved)) ui.create.confirm("o");
			else ui.confirm?.close();
		};
		const move = (node, index) => {
			if (index < 0) return;
			zones[index].appendChild(node);
			node.classList.remove("selected"); selected = undefined;
			update();
		};
		const down = e => {
			const node = tokens.find(node => node.contains(e.target));
			if (!node || e.button !== 0) return;
			e.preventDefault(); e.stopImmediatePropagation();
			selected?.classList.remove("selected"); selected = node; node.classList.add("selected");
			const r = rect(node);
			drag = { node, id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, width: r.width, height: r.height };
		};
		const pointerMove = e => {
			if (!drag || e.pointerId !== drag.id) return;
			e.preventDefault(); e.stopImmediatePropagation();
			if (!ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
			if (!ghost) {
				ghost = drag.node.cloneNode(true);
				ghost.className = "lzgl-qihe-flame lzgl-qihe-ghost";
				ghost.style.width = `${drag.width}px`; ghost.style.height = `${drag.height}px`;
				// 放在body缩放之外；保留按下点相对火焰的偏移，拖动时不跳位。
				document.documentElement.appendChild(ghost);
			}
			ghost.style.left = `${e.clientX - drag.dx}px`; ghost.style.top = `${e.clientY - drag.dy}px`;
			hover?.classList.remove("lzgl-qihe-hover");
			const index = destination(e.clientX, e.clientY);
			hover = index > 0 ? targets[index - 1] : undefined;
			hover?.classList.add("lzgl-qihe-hover");
		};
		const up = e => {
			if (!drag || e.pointerId !== drag.id) return;
			e.preventDefault(); e.stopImmediatePropagation();
			if (ghost) move(drag.node, destination(e.clientX, e.clientY));
			drag = undefined; clearGhost();
		};
		const cancel = () => { drag = undefined; clearGhost(); };
		const click = e => {
			if (reset.contains(e.target)) {
				e.preventDefault(); e.stopImmediatePropagation();
				tokens.forEach(node => pool.appendChild(node));
				selected?.classList.remove("selected"); selected = undefined; update();
			} else if (tokens.some(node => node.contains(e.target))) {
				e.preventDefault(); e.stopImmediatePropagation();
			} else if (selected) {
				const index = destination(e.clientX, e.clientY);
				if (index >= 0) { e.preventDefault(); e.stopImmediatePropagation(); move(selected, index); }
			}
		};
		const blockMouse = e => {
			if (panel.contains(e.target) || targets.some(target => target.contains(e.target))) e.stopImmediatePropagation();
		};
		const listeners = [["pointerdown", down], ["pointermove", pointerMove], ["pointerup", up], ["pointercancel", cancel], ["click", click], ["mousedown", blockMouse], ["mouseup", blockMouse]];
		const finish = value => {
			if (finished) return;
			finished = true; cancel();
			listeners.forEach(([type, fn]) => document.removeEventListener(type, fn, true));
			panel.remove(); zones.slice(1).forEach(node => node.remove()); badges.forEach(node => node.remove());
			targets.forEach(target => target.classList.remove("lzgl-qihe-target", "lzgl-qihe-hover"));
			lib.onover.remove(finish);
			ui.confirm?.close();
			event._result = value || { bool: false };
			_status.imchoosing = false; game.resume(); resolve(event._result);
		};
		event.switchToAuto = () => finish(event.filterOk(moved) ? { bool: true, moved } : "ai");
		event.custom.replace.confirm = bool => {
			if (bool && event.filterOk(moved)) finish({ bool: true, moved });
		};
		listeners.forEach(([type, fn]) => document.addEventListener(type, fn, { capture: true, passive: false }));
		lib.onover.push(finish);
		update(); game.pause(); game.countChoose(); event.choosing = true;
	});
}
