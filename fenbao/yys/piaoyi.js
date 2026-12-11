import { lib, game, ui, get, _status } from "../../../../noname.js";

const watchers = new Map();
const mirrors = new Map(), stateReaders = new Map();
let viewPlayer, viewCards = [];
const topCards = () => Array.from(ui.cardPile?.childNodes || []).slice(0, 2 * (game.roundNumber || 1));
const isMirror = card => card?.hasGaintag?.("xinfan_piaoyi");

function clearMirrors(player) {
	for (const card of mirrors.get(player) || []) card.delete();
	mirrors.delete(player);
	if (player === game.me) ui.updatehl?.();
}
function protectState(player) {
	if (stateReaders.has(player) || !player.getState) return;
	const original = player.getState, own = Object.hasOwn(player, "getState");

	const reader = function (...args) {
		const state = original.apply(this, args);
		const kept = state.handcards.map((card, i) => ({ card, tag: state.gaintag[i] })).filter(item => !isMirror(item.card));
		return { ...state, handcards: kept.map(item => item.card), gaintag: kept.map(item => item.tag), specials: state.specials.filter(card => !isMirror(card)) };
	};
	player.getState = reader;
	stateReaders.set(player, { original, reader, own });
}
function restoreState(player) {
	const saved = stateReaders.get(player);
	if (saved && player.getState === saved.reader) {
		if (saved.own) player.getState = saved.original;
		else delete player.getState;
	}
	stateReaders.delete(player);
}
function placeMirrors(player, cards) {
	protectState(player);
	const old = mirrors.get(player) || [];
	const changed = old.length !== cards.length || old.some((card, i) => card !== cards[i]);
	for (const card of old) if (!cards.includes(card)) {
		ui.selected.cards.remove?.(card);
		card.delete();
	}
	mirrors.set(player, cards);
	player.directgains(cards.slice(), false, "xinfan_piaoyi");
	cards.forEach((card, i) => {
		card.dataset.xinfanPiaoyi = String(i + 1);
		card.node.gaintag.textContent = "飘逸";
		card.parentNode.appendChild(card);
	});
	if (player === game.me) ui.updatehl?.();
	const event = get.event();
	if (changed && _status.imchoosing && event.player === player && event.name === "chooseToUse" && event.isMine?.()) {
		event.resume();
		game.check();
	}
}

function closeView(player) {
	if (player) { clearMirrors(player); restoreState(player); }
	else for (const owner of [...mirrors.keys()]) { clearMirrors(owner); restoreState(owner); }
	if (player && player !== viewPlayer) return;
	viewPlayer = undefined;
	viewCards = [];
}
function renderView(player, cards, copies) {
	if (_status.over || !player.isUnderControl(true) || !player.isIn() || !player.hasSkill("xinfan_piaoyi")) {
		closeView(player);
		return;
	}
	if (viewPlayer && viewPlayer !== player) closeView(viewPlayer);
	viewPlayer = player;
	viewCards = cards;
	if (copies) {
		copies.forEach((card, i) => { card.isFake = true; card._cardid = cards[i].cardid; });
		placeMirrors(player, copies);
	}
}
function pushView(player) {
	if (_status.over || !player.isIn() || !player.hasSkill("xinfan_piaoyi")) return stopView(player);
	const cards = topCards();
	const old = mirrors.get(player) || [];
	const copies = cards.map(card => old.find(copy => copy._cardid === card.cardid) || game.createFakeCards(card)[0]);
	placeMirrors(player, copies);

	if (player.isOnline()) {
		player.send((owner, cards, copies) => lib.skill.xinfan_piaoyi.renderView(owner, cards, copies), player, cards, copies);
	} else if (player.isUnderControl(true)) renderView(player, cards);
}
function startView(player) {
	if (_status.over || !player.isIn() || !player.hasSkill("xinfan_piaoyi")) return stopView(player);
	if (game.online) {
		if (player.isUnderControl(true)) {
			game.requestSkillData("xinfan_piaoyi", "getTopCards", 5000).then(([ok, result]) => {
				if (ok) renderView(player, result.cards, result.copies);
			});
		}
		return;
	}
	if (!watchers.has(player) && ui.cardPile && typeof MutationObserver !== "undefined") {
		const observer = new MutationObserver(() => pushView(player));
		observer.observe(ui.cardPile, { childList: true });
		watchers.set(player, observer);
	}
	pushView(player);
}
function stopView(player) {
	watchers.get(player)?.disconnect();
	watchers.delete(player);
	closeView(player);
	restoreState(player);
	if (!game.online && player.isOnline()) {
		player.send(owner => lib.skill.xinfan_piaoyi.closeView(owner), player);
	}
}
function choiceSnapshot(event) {
	if (!game.online) {
		startView(event.player);
		event.set("xinfan_piaoyi_cards", topCards());
	}
}
function availableCards(player, event = get.event()) {
	if (!game.online) return topCards();
	const choice = event?.xinfan_piaoyi_cards ? event : event?.getParent(evt => Array.isArray(evt.xinfan_piaoyi_cards), true, true);
	return viewPlayer === player ? viewCards : choice?.xinfan_piaoyi_cards || [];
}

export const translate = {
	xinfan_piaoyi: "飘逸",
	xinfan_piaoyi_info: "锁定技，当你将获得牌时，改为将这些牌以任意顺序分别置于牌堆顶或牌堆底。牌堆顶前2X张牌始终对你可见，你可以无距离限制地使用这些牌（X为游戏轮数）。",
};

export default {
	xinfan_piaoyi: {
		enable: "chooseToUse",
		locked: true, audio: "yuhua",
		init: startView, onremove: stopView, ondisable: true,
		startView, renderView, closeView, getCards: availableCards,
		onChooseToUse: choiceSnapshot,
		mod: {
			cardEnabled2(card, player) {
				if (!isMirror(card)) return;
				const event = get.event();
				if (event.name !== "chooseToUse" || (event.skill && !get.info(event.skill)?.viewAs)
					|| !availableCards(player).some(real => real.cardid === card._cardid)) return false;
			},
			cardDiscardable(card) { if (isMirror(card)) return false; },
			targetInRange(card, player) {
				if (card.storage?.xinfan_piaoyi || [card, ...(card.cards || [])].some(current =>
					isMirror(current) || availableCards(player).some(real => real.cardid === current.cardid))) return true;
			},
		},
		filter(event, player) {
			return !event.responded && availableCards(player, event).some(card => event.filterCard(card, player, event));
		},
		hiddenCard(player, name) {
			return availableCards(player).some(card => get.name(card, player) === name);
		},
		chooseButton: {
			dialog(event, player) { return ui.create.dialog("飘逸：使用一张牌堆顶牌", availableCards(player, event), "hidden"); },
			filter(button, player) {
				const event = get.event().getParent();
				return event.filterCard(button.link, player, event);
			},
			check(button) { return get.player().getUseValue(button.link) + 1; },
			backup(links) {
				return {
					filterCard: () => false, selectCard: -1,
					viewAs: links[0], card: links[0],
					async precontent(event, trigger, player) {
						const card = lib.skill.xinfan_piaoyi_backup.card;
						if (!lib.skill.xinfan_piaoyi.getCards(player).includes(card)) {
							event.result.bool = false;
							event.result.cancel = true;
							return;
						}
						player.logSkill("xinfan_piaoyi");
						event.result.cards = [card];
						event.result.card = get.autoViewAs(card, [card]);
						event.result.card.storage = { ...event.result.card.storage, xinfan_piaoyi: true };
						lib.skill.xinfan_piaoyi.startView(player);
					},
				};
			},
			prompt(links) { return `飘逸：使用${get.translation(links[0])}`; },
		},
		sync: {
			getTopCards(player) {
				startView(player);
				return { cards: player.isIn() && player.hasSkill("xinfan_piaoyi") ? topCards() : [], copies: mirrors.get(player) || [] };
			},
		},
		mark: true, marktext: "逸",
		intro: { content: "锁定技，当你将获得牌时，改为将这些牌以任意顺序分别置于牌堆顶或牌堆底。牌堆顶前2X张牌始终对你可见，你可以无距离限制地使用这些牌（X为游戏轮数）。" },
		group: ["xinfan_piaoyi_gain", "xinfan_piaoyi_view", "xinfan_piaoyi_map"],
		subSkill: {
			gain: {
				trigger: { player: "gainBefore" },
				forced: true,
				firstDo: true,
				priority: 1000,
				filter(event, player) {
					return event.cards?.some(card => get.owner(card) !== player || get.position(card) !== "h");
				},
				async content(event, trigger, player) {
					let cards = [...new Set(trigger.cards.flatMap(card => card.cards || [card]))]
						.filter(card => !card.isFake && !card._selfDestroyed && (get.owner(card) !== player || get.position(card) !== "h"));
					trigger.cancel();
					const owners = new Map();
					for (const card of cards) {
						const owner = get.owner(card, "judge");
						if (owner) {
							if (!owners.has(owner)) owners.set(owner, []);
							owners.get(owner).push(card);
						}
					}
					for (const [owner, list] of owners) {
						await owner.lose(list, ui.special).set("type", "gain").set("getlx", false).set("forceDie", true);
					}
					cards = cards.filter(card => !card._selfDestroyed && !get.owner(card, "judge")
						&& (![...owners.values()].some(list => list.includes(card)) || card.parentNode === ui.special));
					if (!cards.length) return;
					await game.cardsGotoSpecial(cards);
					cards = cards.filter(card => !card._selfDestroyed && card.parentNode === ui.special);
					if (!cards.length) return;
					const result = await player.chooseToMove("飘逸：排列这些牌并分配至牌堆顶或牌堆底", true)
						.set("list", [["牌堆顶（左侧为最顶）", cards.slice()], ["牌堆底（右侧为最底）", []]])
						.set("processAI", list => [list[0][1].slice(), []])
						.forResult();
					const moved = result?.moved;
					const valid = Array.isArray(moved) && moved.length === 2 && moved.every(Array.isArray)
						&& moved.flat().length === cards.length && new Set(moved.flat()).size === cards.length
						&& moved.flat().every(card => cards.includes(card));
					const [top, bottom] = valid ? moved : [cards, []];
					const available = card => !card._selfDestroyed && card.parentNode === ui.special;
					const upper = top.filter(available), lower = bottom.filter(available);
					if (upper.length + lower.length) {
						await game.cardsGotoPile(upper.slice().reverse().concat(lower), ["top_cards", upper],
							(evt, card) => evt.top_cards.includes(card) ? ui.cardPile.firstChild : null);
						game.addCardKnower(upper.concat(lower), player);
						game.log(player, "将", get.cnNumber(upper.length), "张牌置于牌堆顶，", get.cnNumber(lower.length), "张牌置于牌堆底");
					}
				},
			},
			backup: {},
			map: {
				trigger: { player: "useCardBefore" },
				forced: true, popup: false, firstDo: true, priority: 100,
				filter(event) { return event.cards?.some(isMirror); },
				async content(event, trigger, player) {
					const copies = trigger.cards.filter(isMirror), pile = topCards();
					if (new Set(copies.map(card => card._cardid)).size !== copies.length || copies.some(copy => !pile.some(card => card.cardid === copy._cardid))) {
						trigger.cancel();
						startView(player);
						return;
					}
					trigger.cards = trigger.cards.map(card => isMirror(card) ? pile.find(real => real.cardid === card._cardid) : card);
					trigger.card.cards = trigger.cards.slice();
					trigger.card.storage = { ...trigger.card.storage, xinfan_piaoyi: true };
					player.logSkill("xinfan_piaoyi");
					startView(player);
				},
			},
			view: {
				trigger: { global: ["gameStart", "roundStart", "phaseBefore"], player: ["enterGame", "dieAfter"] },
				forced: true, silent: true, forceDie: true,
				async content(event, trigger, player) { startView(player); },
			},
		},
		ai: {
			order: 8, respondSha: true, respondShan: true, save: true,
			skillTagFilter(player, tag) {
				if (get.event()?.name === "chooseToRespond") return false;
				const names = tag === "respondSha" ? ["sha"] : tag === "respondShan" ? ["shan"] : ["tao", "jiu"];
				return availableCards(player).some(card => names.includes(get.name(card, player)));
			},
			result: { player: 1 },
		},
	},
};
