// 游戏配置
const CONFIG = {
    cardWidth: 1.5,
    cardHeight: 2.1,
    cardDepth: 0.02,
    spacing: 0.5,
    playerSpacing: 0.3
};

// 牌的定义
const SUITS = ['♠', '♥', '♣', '♦'];
const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
const RANK_VALUES = {
    '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
    'J': 11, 'Q': 12, 'K': 13, 'A': 14, '2': 15, '小王': 16, '大王': 17
};

// 牌型枚举
const CARD_TYPES = {
    INVALID: 0,
    SINGLE: 1,          // 单牌
    PAIR: 2,            // 对子
    TRIPLE: 3,          // 三张
    TRIPLE_ONE: 4,      // 三带一
    TRIPLE_TWO: 5,      // 三带二
    STRAIGHT: 6,        // 顺子
    STRAIGHT_PAIR: 7,   // 连对
    PLANE: 8,           // 飞机
    PLANE_WINGS: 9,     // 飞机带翅膀
    FOUR_TWO: 10,       // 四带二
    BOMB: 11,           // 炸弹
    ROCKET: 12          // 王炸
};

// 游戏状态
const GAME_STATE = {
    IDLE: 'idle',
    DEALING: 'dealing',
    CALLING: 'calling',      // 叫地主阶段
    PLAYING: 'playing',      // 出牌阶段
    GAME_OVER: 'gameOver'
};

class Card {
    constructor(suit, rank) {
        this.suit = suit;
        this.rank = rank;
        this.value = RANK_VALUES[rank];
        this.isJoker = !suit;
        this.color = (suit === '♥' || suit === '♦') ? '#ff0000' : '#000000';
        if (this.isJoker) {
            this.color = rank === '大王' ? '#ff0000' : '#000000';
        }
    }

    toString() {
        return this.isJoker ? this.rank : this.rank + this.suit;
    }

    getDisplayText() {
        if (this.isJoker) {
            return this.rank === '大王' ? '大\n王' : '小\n王';
        }
        return this.rank + '\n' + this.suit;
    }
}

class Deck {
    constructor() {
        this.cards = [];
        this.reset();
    }

    reset() {
        this.cards = [];
        // 创建52张普通牌
        for (let suit of SUITS) {
            for (let rank of RANKS) {
                this.cards.push(new Card(suit, rank));
            }
        }
        // 添加大小王
        this.cards.push(new Card(null, '小王'));
        this.cards.push(new Card(null, '大王'));
    }

    shuffle() {
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }

    deal() {
        // 发牌：每人17张，3张底牌
        const hands = [[], [], []];
        for (let i = 0; i < 51; i++) {
            hands[i % 3].push(this.cards[i]);
        }
        const landlordCards = this.cards.slice(51, 54);
        return { hands, landlordCards };
    }
}

class Player {
    constructor(name, isHuman = false, position = 0) {
        this.name = name;
        this.isHuman = isHuman;
        this.position = position; // 0: 下方(玩家), 1: 右边, 2: 左边
        this.cards = [];
        this.isLandlord = false;
        this.cardMeshes = [];
    }

    sortCards() {
        this.cards.sort((a, b) => b.value - a.value);
    }

    addCards(cards) {
        this.cards = this.cards.concat(cards);
        this.sortCards();
    }

    removeCards(cards) {
        for (let card of cards) {
            const index = this.cards.findIndex(c => 
                c.suit === card.suit && c.rank === card.rank
            );
            if (index !== -1) {
                this.cards.splice(index, 1);
            }
        }
    }

    hasCards() {
        return this.cards.length > 0;
    }
}

// 牌型判断工具
class CardAnalyzer {
    static getCardType(cards) {
        if (!cards || cards.length === 0) return { type: CARD_TYPES.INVALID };

        const len = cards.length;
        const sorted = [...cards].sort((a, b) => a.value - b.value);
        const values = sorted.map(c => c.value);
        const counts = this.getCounts(values);
        const countValues = Object.values(counts);

        // 王炸
        if (len === 2 && values.includes(16) && values.includes(17)) {
            return { type: CARD_TYPES.ROCKET, value: 17 };
        }

        // 单牌
        if (len === 1) {
            return { type: CARD_TYPES.SINGLE, value: values[0] };
        }

        // 对子
        if (len === 2 && countValues[0] === 2) {
            return { type: CARD_TYPES.PAIR, value: values[0] };
        }

        // 三张
        if (len === 3 && countValues[0] === 3) {
            return { type: CARD_TYPES.TRIPLE, value: this.getValueByCount(counts, 3) };
        }

        // 炸弹
        if (len === 4 && countValues[0] === 4) {
            return { type: CARD_TYPES.BOMB, value: values[0] };
        }

        // 三带一
        if (len === 4 && countValues.includes(3) && countValues.includes(1)) {
            return { type: CARD_TYPES.TRIPLE_ONE, value: this.getValueByCount(counts, 3) };
        }

        // 三带二
        if (len === 5 && countValues.includes(3) && countValues.includes(2)) {
            return { type: CARD_TYPES.TRIPLE_TWO, value: this.getValueByCount(counts, 3) };
        }

        // 顺子 (5张及以上连续单牌，不含2和王)
        if (len >= 5 && this.isStraight(values) && Math.max(...values) <= 14) {
            return { type: CARD_TYPES.STRAIGHT, value: Math.max(...values), length: len };
        }

        // 连对 (3对及以上连续对子)
        if (len >= 6 && len % 2 === 0 && countValues.every(c => c === 2)) {
            const uniqueValues = [...new Set(values)].sort((a, b) => a - b);
            if (this.isStraight(uniqueValues) && Math.max(...uniqueValues) <= 14) {
                return { type: CARD_TYPES.STRAIGHT_PAIR, value: Math.max(...uniqueValues), length: len / 2 };
            }
        }

        // 飞机不带 (2个及以上连续三张)
        if (len >= 6 && len % 3 === 0 && countValues.every(c => c === 3)) {
            const tripleValues = this.getValuesByCount(counts, 3).sort((a, b) => a - b);
            if (this.isStraight(tripleValues) && Math.max(...tripleValues) <= 14) {
                return { type: CARD_TYPES.PLANE, value: Math.max(...tripleValues), length: tripleValues.length };
            }
        }

        // 飞机带单
        const tripleCount = countValues.filter(c => c >= 3).length;
        if (tripleCount >= 2) {
            const tripleValues = this.getValuesByCount(counts, 3).sort((a, b) => a - b);
            if (tripleValues.length >= 2 && this.isStraight(tripleValues) && Math.max(...tripleValues) <= 14) {
                const remaining = len - tripleValues.length * 3;
                if (remaining === tripleValues.length) {
                    return { type: CARD_TYPES.PLANE_WINGS, value: Math.max(...tripleValues), length: tripleValues.length, wingType: 1 };
                }
                if (remaining === tripleValues.length * 2) {
                    return { type: CARD_TYPES.PLANE_WINGS, value: Math.max(...tripleValues), length: tripleValues.length, wingType: 2 };
                }
            }
        }

        // 四带二（单或对）
        if (countValues.includes(4)) {
            const fourValue = this.getValueByCount(counts, 4);
            if (len === 6) {
                return { type: CARD_TYPES.FOUR_TWO, value: fourValue, wingType: 1 };
            }
            if (len === 8) {
                const others = Object.keys(counts).filter(v => counts[v] !== 4);
                if (others.every(v => counts[v] === 2)) {
                    return { type: CARD_TYPES.FOUR_TWO, value: fourValue, wingType: 2 };
                }
            }
        }

        return { type: CARD_TYPES.INVALID };
    }

    static getCounts(values) {
        const counts = {};
        for (let v of values) {
            counts[v] = (counts[v] || 0) + 1;
        }
        return counts;
    }

    static getValueByCount(counts, targetCount) {
        for (let [value, count] of Object.entries(counts)) {
            if (count === targetCount) return parseInt(value);
        }
        return 0;
    }

    static getValuesByCount(counts, targetCount) {
        const result = [];
        for (let [value, count] of Object.entries(counts)) {
            if (count >= targetCount) result.push(parseInt(value));
        }
        return result;
    }

    static isStraight(values) {
        if (values.length < 2) return true;
        const sorted = [...values].sort((a, b) => a - b);
        for (let i = 1; i < sorted.length; i++) {
            if (sorted[i] - sorted[i - 1] !== 1) return false;
        }
        return true;
    }

    static canBeat(newCards, lastCards) {
        const newType = this.getCardType(newCards);
        const lastType = this.getCardType(lastCards);

        if (newType.type === CARD_TYPES.INVALID) return false;
        if (!lastCards || lastCards.length === 0) return newType.type !== CARD_TYPES.INVALID;

        // 王炸最大
        if (newType.type === CARD_TYPES.ROCKET) return true;
        if (lastType.type === CARD_TYPES.ROCKET) return false;

        // 炸弹可以打非炸弹
        if (newType.type === CARD_TYPES.BOMB && lastType.type !== CARD_TYPES.BOMB) return true;
        if (lastType.type === CARD_TYPES.BOMB && newType.type !== CARD_TYPES.BOMB) return false;

        // 同类型比较
        if (newType.type === lastType.type) {
            // 需要长度相同
            if (newType.length && newType.length !== lastType.length) return false;
            if (newType.wingType && newType.wingType !== lastType.wingType) return false;
            return newType.value > lastType.value;
        }

        return false;
    }
}

// AI 玩家逻辑
class AIPlayer {
    static findPlay(player, lastCards, lastPlayer) {
        // 如果是新一轮（没有上家出牌或者上家是自己）
        if (!lastCards || lastCards.length === 0 || lastPlayer === player) {
            return this.findBestPlay(player.cards);
        }

        // 尝试压过上家的牌
        return this.findBeatingPlay(player.cards, lastCards);
    }

    static findBestPlay(cards) {
        // 优先出单牌（最小的）
        if (cards.length > 0) {
            const sorted = [...cards].sort((a, b) => a.value - b.value);
            return [sorted[0]];
        }
        return null;
    }

    static findBeatingPlay(cards, lastCards) {
        const lastType = CardAnalyzer.getCardType(lastCards);
        const sorted = [...cards].sort((a, b) => a.value - b.value);

        // 根据上家牌型寻找能压过的牌
        switch (lastType.type) {
            case CARD_TYPES.SINGLE:
                // 找一张能压过的单牌
                for (let card of sorted) {
                    if (card.value > lastType.value) {
                        return [card];
                    }
                }
                break;

            case CARD_TYPES.PAIR:
                // 找能压过的对子
                const pairs = this.findPairs(sorted);
                for (let pair of pairs) {
                    if (pair[0].value > lastType.value) {
                        return pair;
                    }
                }
                break;

            case CARD_TYPES.TRIPLE:
            case CARD_TYPES.TRIPLE_ONE:
            case CARD_TYPES.TRIPLE_TWO:
                const triples = this.findTriples(sorted);
                for (let triple of triples) {
                    if (triple[0].value > lastType.value) {
                        let result = [...triple];
                        if (lastType.type === CARD_TYPES.TRIPLE_ONE) {
                            const single = sorted.find(c => !triple.includes(c));
                            if (single) result.push(single);
                            else continue;
                        }
                        if (lastType.type === CARD_TYPES.TRIPLE_TWO) {
                            const pair = this.findPairs(sorted.filter(c => !triple.includes(c)))[0];
                            if (pair) result = result.concat(pair);
                            else continue;
                        }
                        return result;
                    }
                }
                break;

            case CARD_TYPES.STRAIGHT:
                const straights = this.findStraights(sorted, lastType.length);
                for (let straight of straights) {
                    if (straight[straight.length - 1].value > lastType.value) {
                        return straight;
                    }
                }
                break;

            case CARD_TYPES.BOMB:
                const bombs = this.findBombs(sorted);
                for (let bomb of bombs) {
                    if (bomb[0].value > lastType.value) {
                        return bomb;
                    }
                }
                break;
        }

        // 检查是否有炸弹或王炸可以出
        if (lastType.type !== CARD_TYPES.BOMB && lastType.type !== CARD_TYPES.ROCKET) {
            const bombs = this.findBombs(sorted);
            if (bombs.length > 0) {
                // AI策略：只在必要时出炸弹（比如牌很少时）
                if (cards.length <= 6) {
                    return bombs[0];
                }
            }

            // 检查王炸
            const hasSmallJoker = sorted.find(c => c.rank === '小王');
            const hasBigJoker = sorted.find(c => c.rank === '大王');
            if (hasSmallJoker && hasBigJoker && cards.length <= 4) {
                return [hasSmallJoker, hasBigJoker];
            }
        }

        return null; // 不出
    }

    static findPairs(cards) {
        const pairs = [];
        const counts = {};
        for (let card of cards) {
            if (!counts[card.value]) counts[card.value] = [];
            counts[card.value].push(card);
        }
        for (let value in counts) {
            if (counts[value].length >= 2) {
                pairs.push([counts[value][0], counts[value][1]]);
            }
        }
        return pairs.sort((a, b) => a[0].value - b[0].value);
    }

    static findTriples(cards) {
        const triples = [];
        const counts = {};
        for (let card of cards) {
            if (!counts[card.value]) counts[card.value] = [];
            counts[card.value].push(card);
        }
        for (let value in counts) {
            if (counts[value].length >= 3) {
                triples.push([counts[value][0], counts[value][1], counts[value][2]]);
            }
        }
        return triples.sort((a, b) => a[0].value - b[0].value);
    }

    static findBombs(cards) {
        const bombs = [];
        const counts = {};
        for (let card of cards) {
            if (!counts[card.value]) counts[card.value] = [];
            counts[card.value].push(card);
        }
        for (let value in counts) {
            if (counts[value].length === 4) {
                bombs.push(counts[value]);
            }
        }
        return bombs.sort((a, b) => a[0].value - b[0].value);
    }

    static findStraights(cards, length) {
        const straights = [];
        const uniqueCards = {};
        
        for (let card of cards) {
            if (card.value <= 14) { // 不包含2和王
                if (!uniqueCards[card.value]) {
                    uniqueCards[card.value] = card;
                }
            }
        }

        const values = Object.keys(uniqueCards).map(Number).sort((a, b) => a - b);
        
        for (let i = 0; i <= values.length - length; i++) {
            let valid = true;
            const straight = [];
            for (let j = 0; j < length; j++) {
                if (j > 0 && values[i + j] !== values[i + j - 1] + 1) {
                    valid = false;
                    break;
                }
                straight.push(uniqueCards[values[i + j]]);
            }
            if (valid) {
                straights.push(straight);
            }
        }

        return straights;
    }
}

class Game {
    constructor() {
        this.container = document.getElementById('game-container');
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        this.deck = new Deck();
        this.players = [
            new Player('你', true, 0),      // 下方，玩家
            new Player('电脑1', false, 1),   // 右边
            new Player('电脑2', false, 2)    // 左边
        ];
        this.landlordCards = [];
        this.landlordCardMeshes = [];
        this.currentPlayer = 0;
        this.landlordIndex = -1;
        this.gameState = GAME_STATE.IDLE;
        this.lastPlayedCards = [];
        this.lastPlayedBy = -1;
        this.passCount = 0;
        this.playedCardMeshes = [];

        this.callingPlayer = 0;
        this.callScore = 0;
        this.highestCaller = -1;

        this.init();
        this.animate();
        this.setupEvents();
    }

    init() {
        // 创建场景
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a5c32);

        // 创建相机
        this.camera = new THREE.PerspectiveCamera(
            50,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 12, 14);
        this.camera.lookAt(0, 0, 0);

        // 创建渲染器
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.container.appendChild(this.renderer.domElement);

        // 添加灯光
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
        this.scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.6);
        directionalLight.position.set(5, 15, 10);
        directionalLight.castShadow = true;
        this.scene.add(directionalLight);

        // 添加桌面
        const planeGeometry = new THREE.PlaneGeometry(60, 40);
        const planeMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x1e6038,
            roughness: 0.8 
        });
        const plane = new THREE.Mesh(planeGeometry, planeMaterial);
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = -0.1;
        plane.receiveShadow = true;
        this.scene.add(plane);

        this.createPlayerLabels();
    }

    createPlayerLabels() {
        // 创建玩家标签的3D文字或使用HTML覆盖层
        // 这里用简单方式：在HTML中添加
    }

    createCardTexture(card, isFaceDown = false) {
        const canvas = document.createElement('canvas');
        canvas.width = 200;
        canvas.height = 280;
        const ctx = canvas.getContext('2d');

        if (isFaceDown) {
            // 牌背
            ctx.fillStyle = '#1a4a7c';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#0d3a6e';
            ctx.lineWidth = 8;
            ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
            
            // 简单花纹
            ctx.fillStyle = '#2a5a8c';
            for (let i = 0; i < 5; i++) {
                for (let j = 0; j < 7; j++) {
                    ctx.beginPath();
                    ctx.arc(30 + i * 35, 30 + j * 35, 8, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        } else {
            // 牌面
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // 圆角边框
            ctx.strokeStyle = '#888888';
            ctx.lineWidth = 3;
            ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);

            ctx.fillStyle = card.color;
            
            if (card.isJoker) {
                // 大小王特殊显示
                ctx.font = 'bold 40px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const lines = card.getDisplayText().split('\n');
                ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 - 25);
                ctx.fillText(lines[1], canvas.width / 2, canvas.height / 2 + 25);
            } else {
                // 普通牌
                // 左上角
                ctx.font = 'bold 36px Arial';
                ctx.textAlign = 'left';
                ctx.fillText(card.rank, 12, 40);
                ctx.font = 'bold 28px Arial';
                ctx.fillText(card.suit, 14, 70);

                // 中心
                ctx.font = 'bold 50px Arial';
                ctx.textAlign = 'center';
                ctx.fillText(card.suit, canvas.width / 2, canvas.height / 2);

                // 右下角（倒转）
                ctx.save();
                ctx.translate(canvas.width - 12, canvas.height - 20);
                ctx.rotate(Math.PI);
                ctx.textAlign = 'left';
                ctx.font = 'bold 36px Arial';
                ctx.fillText(card.rank, 0, 20);
                ctx.font = 'bold 28px Arial';
                ctx.fillText(card.suit, 2, 50);
                ctx.restore();
            }
        }

        return new THREE.CanvasTexture(canvas);
    }

    createCardMesh(card, isFaceDown = false) {
        const geometry = new THREE.BoxGeometry(CONFIG.cardWidth, CONFIG.cardHeight, CONFIG.cardDepth);
        
        const frontTexture = this.createCardTexture(card, false);
        const backTexture = this.createCardTexture(card, true);

        const materials = [
            new THREE.MeshStandardMaterial({ color: 0xffffff }),
            new THREE.MeshStandardMaterial({ color: 0xffffff }),
            new THREE.MeshStandardMaterial({ color: 0xffffff }),
            new THREE.MeshStandardMaterial({ color: 0xffffff }),
            new THREE.MeshStandardMaterial({ map: isFaceDown ? backTexture : frontTexture }),
            new THREE.MeshStandardMaterial({ map: backTexture })
        ];

        const mesh = new THREE.Mesh(geometry, materials);
        mesh.castShadow = true;
        mesh.userData.card = card;
        mesh.userData.selected = false;

        return mesh;
    }

    dealCards() {
        // 清除场上所有牌
        this.clearAllCards();

        // 重置游戏状态
        this.gameState = GAME_STATE.DEALING;
        this.deck.reset();
        this.deck.shuffle();

        const { hands, landlordCards } = this.deck.deal();
        this.landlordCards = landlordCards;

        // 给每个玩家发牌
        for (let i = 0; i < 3; i++) {
            this.players[i].cards = [];
            this.players[i].isLandlord = false;
            this.players[i].addCards(hands[i]);
        }

        // 显示玩家的牌
        this.renderPlayerCards(0, false); // 玩家的牌正面朝上
        this.renderPlayerCards(1, true);  // 电脑1牌背面
        this.renderPlayerCards(2, true);  // 电脑2牌背面

        // 显示底牌（背面朝上）
        this.renderLandlordCards(true);

        // 开始叫地主
        setTimeout(() => {
            this.startCalling();
        }, 1000);
    }

    clearAllCards() {
        // 清除所有玩家的牌
        for (let player of this.players) {
            for (let mesh of player.cardMeshes) {
                this.scene.remove(mesh);
            }
            player.cardMeshes = [];
            player.cards = [];
        }

        // 清除底牌
        for (let mesh of this.landlordCardMeshes) {
            this.scene.remove(mesh);
        }
        this.landlordCardMeshes = [];

        // 清除打出的牌
        for (let mesh of this.playedCardMeshes) {
            this.scene.remove(mesh);
        }
        this.playedCardMeshes = [];

        this.lastPlayedCards = [];
        this.lastPlayedBy = -1;
    }

    renderPlayerCards(playerIndex, faceDown = false) {
        const player = this.players[playerIndex];
        
        // 清除旧的牌mesh
        for (let mesh of player.cardMeshes) {
            this.scene.remove(mesh);
        }
        player.cardMeshes = [];

        const cardCount = player.cards.length;
        const spacing = playerIndex === 0 ? CONFIG.spacing : CONFIG.playerSpacing;

        for (let i = 0; i < cardCount; i++) {
            const card = player.cards[i];
            const mesh = this.createCardMesh(card, faceDown);
            
            const totalWidth = (cardCount - 1) * spacing;
            const x = -totalWidth / 2 + i * spacing;

            if (playerIndex === 0) {
                // 玩家位置 - 下方
                mesh.position.set(x, 0.05, 6);
                mesh.rotation.x = -Math.PI / 4;
            } else if (playerIndex === 1) {
                // 电脑1 - 右边
                mesh.position.set(10, 0.05, -2 + i * 0.15);
                mesh.rotation.x = -Math.PI / 2;
                mesh.rotation.z = Math.PI / 2;
                mesh.scale.set(0.6, 0.6, 0.6);
            } else {
                // 电脑2 - 左边
                mesh.position.set(-10, 0.05, -2 + i * 0.15);
                mesh.rotation.x = -Math.PI / 2;
                mesh.rotation.z = -Math.PI / 2;
                mesh.scale.set(0.6, 0.6, 0.6);
            }

            mesh.userData.playerIndex = playerIndex;
            mesh.userData.cardIndex = i;

            this.scene.add(mesh);
            player.cardMeshes.push(mesh);
        }
    }

    renderLandlordCards(faceDown = true) {
        for (let mesh of this.landlordCardMeshes) {
            this.scene.remove(mesh);
        }
        this.landlordCardMeshes = [];

        for (let i = 0; i < this.landlordCards.length; i++) {
            const card = this.landlordCards[i];
            const mesh = this.createCardMesh(card, faceDown);
            mesh.position.set(-2 + i * 2, 0.1, -6);
            mesh.rotation.x = -Math.PI / 2;
            mesh.scale.set(0.8, 0.8, 0.8);
            this.scene.add(mesh);
            this.landlordCardMeshes.push(mesh);
        }
    }

    startCalling() {
        this.gameState = GAME_STATE.CALLING;
        this.callingPlayer = Math.floor(Math.random() * 3);
        this.callScore = 0;
        this.highestCaller = -1;

        this.showMessage(`叫地主阶段开始！`);
        this.nextCaller();
    }

    nextCaller() {
        if (this.callScore >= 3 || 
            (this.highestCaller !== -1 && this.callingPlayer === this.highestCaller)) {
            // 叫地主结束
            this.finishCalling();
            return;
        }

        const player = this.players[this.callingPlayer];
        
        if (player.isHuman) {
            // 玩家叫地主
            this.showCallButtons();
        } else {
            // AI叫地主
            setTimeout(() => {
                this.aiCall();
            }, 1000);
        }
    }

    aiCall() {
        // 简单AI：根据手牌强度决定是否叫地主
        const player = this.players[this.callingPlayer];
        const strength = this.evaluateHandStrength(player.cards);
        
        let call = 0;
        if (strength > 70 && this.callScore < 3) {
            call = 3;
        } else if (strength > 50 && this.callScore < 2) {
            call = Math.max(this.callScore + 1, 2);
        } else if (strength > 30 && this.callScore < 1) {
            call = 1;
        }

        if (call > this.callScore) {
            this.callScore = call;
            this.highestCaller = this.callingPlayer;
            this.showMessage(`${player.name} 叫 ${call} 分！`);
        } else {
            this.showMessage(`${player.name} 不叫`);
        }

        this.callingPlayer = (this.callingPlayer + 1) % 3;
        setTimeout(() => this.nextCaller(), 1000);
    }

    evaluateHandStrength(cards) {
        let strength = 0;
        for (let card of cards) {
            if (card.rank === '大王') strength += 20;
            else if (card.rank === '小王') strength += 15;
            else if (card.rank === '2') strength += 8;
            else if (card.rank === 'A') strength += 5;
            else if (card.rank === 'K') strength += 3;
        }
        
        // 检查炸弹
        const counts = {};
        for (let card of cards) {
            counts[card.value] = (counts[card.value] || 0) + 1;
        }
        for (let count of Object.values(counts)) {
            if (count === 4) strength += 15;
        }

        return strength;
    }

    showCallButtons() {
        const callBtns = document.getElementById('call-btns');
        callBtns.style.display = 'flex';
        
        // 根据当前分数显示可用按钮
        document.getElementById('call-1').style.display = this.callScore < 1 ? 'inline-block' : 'none';
        document.getElementById('call-2').style.display = this.callScore < 2 ? 'inline-block' : 'none';
        document.getElementById('call-3').style.display = this.callScore < 3 ? 'inline-block' : 'none';
    }

    hideCallButtons() {
        document.getElementById('call-btns').style.display = 'none';
    }

    playerCall(score) {
        this.hideCallButtons();
        
        if (score > this.callScore) {
            this.callScore = score;
            this.highestCaller = 0;
            this.showMessage(`你叫了 ${score} 分！`);
        } else {
            this.showMessage(`你选择不叫`);
        }

        this.callingPlayer = (this.callingPlayer + 1) % 3;
        setTimeout(() => this.nextCaller(), 800);
    }

    finishCalling() {
        if (this.highestCaller === -1) {
            // 没人叫地主，重新发牌
            this.showMessage('没有人叫地主，重新发牌！');
            setTimeout(() => this.dealCards(), 2000);
            return;
        }

        this.landlordIndex = this.highestCaller;
        this.players[this.landlordIndex].isLandlord = true;
        this.players[this.landlordIndex].addCards(this.landlordCards);

        // 翻开底牌
        this.renderLandlordCards(false);
        
        this.showMessage(`${this.players[this.landlordIndex].name} 成为地主！`);
        this.updatePlayerLabels();

        // 重新渲染地主的牌
        if (this.landlordIndex === 0) {
            this.renderPlayerCards(0, false);
        }

        setTimeout(() => {
            this.startPlaying();
        }, 2000);
    }

    startPlaying() {
        this.gameState = GAME_STATE.PLAYING;
        this.currentPlayer = this.landlordIndex;
        this.lastPlayedCards = [];
        this.lastPlayedBy = -1;
        this.passCount = 0;

        this.showMessage('游戏开始！地主先出牌');
        this.showPlayButtons();
        this.nextTurn();
    }

    showPlayButtons() {
        document.getElementById('play-btns').style.display = 'flex';
    }

    hidePlayButtons() {
        document.getElementById('play-btns').style.display = 'none';
    }

    nextTurn() {
        if (this.gameState !== GAME_STATE.PLAYING) return;

        const player = this.players[this.currentPlayer];
        this.highlightCurrentPlayer();

        if (player.isHuman) {
            // 玩家回合
            this.showPlayButtons();
            document.getElementById('pass-btn').style.display = 
                this.lastPlayedBy !== this.currentPlayer && this.lastPlayedCards.length > 0 
                    ? 'inline-block' : 'none';
        } else {
            // AI回合
            this.hidePlayButtons();
            setTimeout(() => {
                this.aiPlay();
            }, 1500);
        }
    }

    highlightCurrentPlayer() {
        // 高亮当前玩家
        const labels = document.querySelectorAll('.player-label');
        labels.forEach((label, index) => {
            label.classList.toggle('active', index === this.currentPlayer);
        });
    }

    aiPlay() {
        const player = this.players[this.currentPlayer];
        const lastCards = this.lastPlayedBy === this.currentPlayer ? [] : this.lastPlayedCards;
        const play = AIPlayer.findPlay(player, lastCards, this.lastPlayedBy === this.currentPlayer ? player : null);

        if (play && play.length > 0) {
            this.executePlay(play);
        } else {
            this.pass();
        }
    }

    getSelectedCards() {
        const player = this.players[0];
        const selected = [];
        
        for (let i = 0; i < player.cardMeshes.length; i++) {
            if (player.cardMeshes[i].userData.selected) {
                selected.push(player.cards[i]);
            }
        }
        
        return selected;
    }

    playerPlay() {
        if (this.currentPlayer !== 0) return;

        const selectedCards = this.getSelectedCards();
        
        if (selectedCards.length === 0) {
            this.showMessage('请选择要出的牌！');
            return;
        }

        // 验证牌型
        const cardType = CardAnalyzer.getCardType(selectedCards);
        if (cardType.type === CARD_TYPES.INVALID) {
            this.showMessage('无效的牌型！');
            return;
        }

        // 验证是否能压过上家
        if (this.lastPlayedCards.length > 0 && this.lastPlayedBy !== this.currentPlayer) {
            if (!CardAnalyzer.canBeat(selectedCards, this.lastPlayedCards)) {
                this.showMessage('出的牌必须大过上家！');
                return;
            }
        }

        this.executePlay(selectedCards);
    }

    executePlay(cards) {
        const player = this.players[this.currentPlayer];
        
        // 从手牌中移除
        player.removeCards(cards);
        
        // 清除之前打出的牌
        for (let mesh of this.playedCardMeshes) {
            this.scene.remove(mesh);
        }
        this.playedCardMeshes = [];

        // 显示打出的牌
        this.renderPlayedCards(cards, this.currentPlayer);

        // 更新状态
        this.lastPlayedCards = cards;
        this.lastPlayedBy = this.currentPlayer;
        this.passCount = 0;

        const cardType = CardAnalyzer.getCardType(cards);
        const typeNames = {
            [CARD_TYPES.SINGLE]: '单牌',
            [CARD_TYPES.PAIR]: '对子',
            [CARD_TYPES.TRIPLE]: '三张',
            [CARD_TYPES.TRIPLE_ONE]: '三带一',
            [CARD_TYPES.TRIPLE_TWO]: '三带二',
            [CARD_TYPES.STRAIGHT]: '顺子',
            [CARD_TYPES.STRAIGHT_PAIR]: '连对',
            [CARD_TYPES.PLANE]: '飞机',
            [CARD_TYPES.PLANE_WINGS]: '飞机带翅膀',
            [CARD_TYPES.FOUR_TWO]: '四带二',
            [CARD_TYPES.BOMB]: '💣炸弹！',
            [CARD_TYPES.ROCKET]: '🚀王炸！！'
        };

        this.showMessage(`${player.name} 出了 ${typeNames[cardType.type] || '牌'}`);

        // 重新渲染玩家手牌
        if (this.currentPlayer === 0) {
            this.renderPlayerCards(0, false);
        } else {
            this.renderPlayerCards(this.currentPlayer, true);
        }

        // 检查是否获胜
        if (!player.hasCards()) {
            this.endGame(this.currentPlayer);
            return;
        }

        // 下一个玩家
        this.currentPlayer = (this.currentPlayer + 1) % 3;
        setTimeout(() => this.nextTurn(), 1000);
    }

    renderPlayedCards(cards, playerIndex) {
        const positions = [
            { x: 0, z: 2 },      // 玩家
            { x: 4, z: -1 },     // 电脑1
            { x: -4, z: -1 }     // 电脑2
        ];

        const pos = positions[playerIndex];
        const spacing = 0.8;
        const totalWidth = (cards.length - 1) * spacing;

        for (let i = 0; i < cards.length; i++) {
            const mesh = this.createCardMesh(cards[i], false);
            mesh.position.set(
                pos.x - totalWidth / 2 + i * spacing,
                0.15,
                pos.z
            );
            mesh.rotation.x = -Math.PI / 2;
            mesh.scale.set(0.7, 0.7, 0.7);
            this.scene.add(mesh);
            this.playedCardMeshes.push(mesh);
        }
    }

    pass() {
        const player = this.players[this.currentPlayer];
        this.showMessage(`${player.name} 不出`);
        this.passCount++;

        // 如果其他两家都不出，清空打出的牌
        if (this.passCount >= 2) {
            this.lastPlayedCards = [];
            this.lastPlayedBy = this.currentPlayer;
            // 清除显示的牌
            for (let mesh of this.playedCardMeshes) {
                this.scene.remove(mesh);
            }
            this.playedCardMeshes = [];
        }

        this.currentPlayer = (this.currentPlayer + 1) % 3;
        setTimeout(() => this.nextTurn(), 800);
    }

    playerPass() {
        if (this.currentPlayer !== 0) return;
        if (this.lastPlayedBy === 0 || this.lastPlayedCards.length === 0) {
            this.showMessage('你必须出牌！');
            return;
        }
        this.pass();
    }

    endGame(winner) {
        this.gameState = GAME_STATE.GAME_OVER;
        this.hidePlayButtons();

        const player = this.players[winner];
        const isLandlordWin = player.isLandlord;

        let message = '';
        if (winner === 0) {
            message = '🎉 恭喜你赢了！';
        } else if (this.players[0].isLandlord === isLandlordWin) {
            message = '🎉 你赢了！';
        } else {
            message = '😢 你输了...';
        }

        message += isLandlordWin ? '\n地主获胜！' : '\n农民获胜！';
        
        this.showMessage(message);
        document.getElementById('restart-btn').style.display = 'inline-block';
    }

    showMessage(msg) {
        const msgEl = document.getElementById('game-message');
        msgEl.textContent = msg;
        msgEl.style.opacity = 1;
    }

    updatePlayerLabels() {
        const labels = document.querySelectorAll('.player-label');
        labels.forEach((label, index) => {
            const player = this.players[index];
            const role = player.isLandlord ? '👑地主' : '🌾农民';
            label.innerHTML = `${player.name}<br><span class="role">${role}</span><br><span class="card-count">${player.cards.length}张</span>`;
        });
    }

    onMouseClick(event) {
        if (this.gameState !== GAME_STATE.PLAYING || this.currentPlayer !== 0) return;

        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.players[0].cardMeshes);

        if (intersects.length > 0) {
            const mesh = intersects[0].object;
            this.toggleCardSelection(mesh);
        }
    }

    toggleCardSelection(mesh) {
        mesh.userData.selected = !mesh.userData.selected;
        
        if (mesh.userData.selected) {
            mesh.position.y += 0.5;
        } else {
            mesh.position.y -= 0.5;
        }
    }

    setupEvents() {
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });

        // 发牌按钮
        document.getElementById('deal-btn').addEventListener('click', () => {
            this.dealCards();
        });

        // 叫地主按钮
        document.getElementById('call-1').addEventListener('click', () => this.playerCall(1));
        document.getElementById('call-2').addEventListener('click', () => this.playerCall(2));
        document.getElementById('call-3').addEventListener('click', () => this.playerCall(3));
        document.getElementById('no-call').addEventListener('click', () => this.playerCall(0));

        // 出牌按钮
        document.getElementById('play-btn').addEventListener('click', () => this.playerPlay());
        document.getElementById('pass-btn').addEventListener('click', () => this.playerPass());
        document.getElementById('hint-btn').addEventListener('click', () => this.showHint());

        // 重新开始
        document.getElementById('restart-btn').addEventListener('click', () => {
            document.getElementById('restart-btn').style.display = 'none';
            this.dealCards();
        });

        // 点击选牌
        window.addEventListener('click', (e) => {
            if (e.target.tagName !== 'BUTTON') {
                this.onMouseClick(e);
            }
        });
    }

    showHint() {
        if (this.currentPlayer !== 0) return;

        const player = this.players[0];
        const lastCards = this.lastPlayedBy === 0 ? [] : this.lastPlayedCards;
        const hint = AIPlayer.findPlay(player, lastCards, this.lastPlayedBy === 0 ? player : null);

        // 先取消所有选中
        for (let mesh of player.cardMeshes) {
            if (mesh.userData.selected) {
                this.toggleCardSelection(mesh);
            }
        }

        if (hint && hint.length > 0) {
            // 选中提示的牌
            for (let card of hint) {
                const index = player.cards.findIndex(c => 
                    c.suit === card.suit && c.rank === card.rank
                );
                if (index !== -1 && player.cardMeshes[index]) {
                    this.toggleCardSelection(player.cardMeshes[index]);
                }
            }
            this.showMessage('提示：可以出这些牌');
        } else {
            this.showMessage('提示：没有能出的牌，只能不出');
        }
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        this.renderer.render(this.scene, this.camera);
    }
}

// 启动游戏
window.onload = () => {
    new Game();
};