/**
 * 狼人杀游戏核心逻辑
 */

class WerewolfGame {
    constructor() {
        this.gameId = null;
        this.currentGame = null;
        this.players = [];
        this.userPlayer = null;
        this.currentPhase = 'init';
        this.dayCount = 1; // 游戏从第1天开始
        this.nightActionQueue = [];
        this.isProcessing = false;
        this.witchActionCompleted = false;
        this.forceNextPhase = false;
        
        // 初始化AI模型服务
        this.aiService = new AIModelService();
        
        // 游戏消息历史（用于AI上下文）
        this.gameMessages = [];
        
        // AI模型配置（可以通过界面控制）
        this.useAIModel = true; // 设置为true启用AI模型，false使用原有逻辑
        
        // 追踪之前死亡的玩家ID（用于正确统计夜晚死亡）
        this.previouslyDead = [];
    }

    // 生成唯一ID
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // 初始化游戏
    async initGame() {
        try {
            this.gameId = this.generateId();
            
            // 创建游戏记录
            await this.createGameRecord();
            
            // 创建玩家
            await this.createPlayers();
            
            // 分配身份
            await this.assignRoles();
            
            // 更新界面
            await this.updateUI();
            
            this.logMessage('游戏初始化完成！身份已分配。', 'system');
            
            return true;
        } catch (error) {
            console.error('游戏初始化失败:', error);
            this.logMessage('游戏初始化失败，请重试。', 'system');
            return false;
        }
    }

    // 创建游戏记录
    async createGameRecord() {
        const gameData = {
            id: this.gameId,
            status: 'init',
            phase: '游戏初始化',
            day_count: 0,
            winner: null,
            created_at: Date.now()
        };

        const response = await fetch('tables/games', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(gameData)
        });

        this.currentGame = await response.json();
    }

    // 创建玩家
    async createPlayers() {
        const playerNames = [
            { name: '你', isUser: true },
            { name: 'AI玩家A', isUser: false },
            { name: 'AI玩家B', isUser: false },
            { name: 'AI玩家C', isUser: false },
            { name: 'AI玩家D', isUser: false },
            { name: 'AI玩家E', isUser: false }
        ];

        this.players = [];

        for (let i = 0; i < playerNames.length; i++) {
            const playerData = {
                id: this.generateId(),
                game_id: this.gameId,
                name: playerNames[i].name,
                role: 'villager', // 临时设置，稍后会被正确分配
                is_alive: true,
                is_user: playerNames[i].isUser,
                has_spoken_today: false,
                has_voted_today: false,
                witch_antidote_used: false,
                witch_poison_used: false
            };

            const response = await fetch('tables/players', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(playerData)
            });

            const player = await response.json();
            this.players.push(player);

            if (player.is_user) {
                this.userPlayer = player;
            }
        }
    }

    // 分配身份
    async assignRoles() {
        const roles = ['werewolf', 'werewolf', 'prophet', 'witch', 'villager', 'villager'];
        const shuffledRoles = this.shuffleArray([...roles]);

        for (let i = 0; i < this.players.length; i++) {
            const player = this.players[i];
            const role = shuffledRoles[i];

            // 更新玩家身份
            const response = await fetch(`tables/players/${player.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...player,
                    role: role
                })
            });

            const updatedPlayer = await response.json();
            this.players[i] = updatedPlayer;
            
            // 同步更新用户玩家引用
            if (updatedPlayer.is_user) {
                this.userPlayer = updatedPlayer;
            }
        }

        // 记录游戏开始日志
        await this.addGameLog('game_start', '游戏开始，身份已分配', {
            players: this.players.map(p => ({ id: p.id, name: p.name, role: p.role }))
        });
    }

    // 洗牌算法
    shuffleArray(array) {
        const newArray = [...array];
        for (let i = newArray.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
        }
        return newArray;
    }

    // 获取玩家信息
    getPlayer(playerId) {
        return this.players.find(p => p.id === playerId);
    }
    
    // 刷新玩家数据，确保与数据库同步
    async refreshPlayersData() {
        try {
            const response = await fetch(`tables/players?search=${this.gameId}&limit=10`);
            if (response.ok) {
                const playersData = await response.json();
                const gamePlayers = playersData.data.filter(p => p.game_id === this.gameId);
                
                // 更新玩家数据，保持原有顺序
                gamePlayers.forEach(updatedPlayer => {
                    const index = this.players.findIndex(p => p.id === updatedPlayer.id);
                    if (index !== -1) {
                        this.players[index] = updatedPlayer;
                        // 更新用户玩家引用
                        if (updatedPlayer.is_user) {
                            this.userPlayer = updatedPlayer;
                        }
                    }
                });
                
                console.log('玩家数据已刷新:', this.players.map(p => ({
                    id: p.id, 
                    name: p.name, 
                    is_alive: p.is_alive,
                    role: p.role
                })));
            }
        } catch (error) {
            console.error('刷新玩家数据失败:', error);
        }
    }

    // 获取存活玩家
    getAlivePlayers() {
        return this.players.filter(p => p.is_alive);
    }

    // 获取特定身份的玩家
    getPlayersByRole(role) {
        return this.players.filter(p => p.role === role);
    }

    // 获取狼人队友（仅对狼人可见）
    getWerewolfTeammates(playerId) {
        const player = this.getPlayer(playerId);
        if (player && player.role === 'werewolf') {
            return this.getPlayersByRole('werewolf').filter(p => p.id !== playerId);
        }
        return [];
    }

    // 开始夜晚阶段
    async startNight() {
        this.currentPhase = 'night';
        this.nightActionQueue = [];

        // 重置玩家状态
        for (let player of this.players) {
            if (player.is_alive) {
                await this.updatePlayer(player.id, {
                    has_spoken_today: false,
                    has_voted_today: false
                });
            }
        }

        // 更新游戏状态
        await this.updateGameStatus('night', `第${this.dayCount}天夜晚`);

        this.logMessage(`--- 第${this.dayCount}天夜晚开始 ---`, 'night');
        await this.addGameLog('night_start', `第${this.dayCount}天夜晚开始`);

        // 处理夜晚行动
        await this.processNightActions();
    }

    // 处理夜晚行动 - 严格按照正确顺序执行
    async processNightActions() {
        const alivePlayers = this.getAlivePlayers();
        
        this.logMessage('🌙 夜幕降临，请有身份的玩家依次行动...', 'night');
        
        // 后台处理所有夜晚行动（不显示具体过程）
        await this.handleProphetAction(alivePlayers);
        await this.waitForActionPhase('prophet');
        
        await this.handleWerewolfActions(alivePlayers);
        await this.waitForActionPhase('werewolf');
        
        await this.handleWitchAction(alivePlayers);
        await this.waitForActionPhase('witch');
        
        this.logMessage('所有玩家行动完毕，等待天亮...', 'night');
        setTimeout(() => {
            this.startDay();
        }, 2000);
    }

    // 处理狼人行动（第二阶段）
    async handleWerewolfActions(alivePlayers) {
        const aliveWerewolves = alivePlayers.filter(p => p.role === 'werewolf');
        
        if (aliveWerewolves.length === 0) return;

        // 狼人行动（后台进行，不显示具体过程）

        // 检查是否有用户狼人
        const userWerewolf = aliveWerewolves.find(w => w.is_user);
        
        if (userWerewolf) {
            // 如果用户是狼人，显示操作界面，等待用户选择
            this.showUserNightAction('werewolf');
            // 用户狼人的选择将通过UI提交，不在这里处理AI逻辑
        } else {
            // 只有在没有用户狼人时，AI狼人才自动选择目标
            const target = await this.selectWerewolfTarget(aliveWerewolves[0], alivePlayers);
            if (target) {
                // AI狼人团队决定
                await this.addNightAction(aliveWerewolves[0].id, 'werewolf_kill', target.id);
                // 狼人行动后台记录，不在游戏日志中显示
            }
        }
    }

    // 处理预言家行动（第一阶段）
    async handleProphetAction(alivePlayers) {
        const prophet = alivePlayers.find(p => p.role === 'prophet');
        
        if (!prophet) {
            return; // 预言家不在场，跳过查验阶段
        }

        // 预言家行动（后台进行，不显示具体过程）

        if (prophet.is_user) {
            this.showUserNightAction('prophet');
        } else {
            // AI预言家自动选择查验目标
            const target = await this.selectProphetTarget(prophet, alivePlayers);
            if (target) {
                const result = target.role === 'werewolf' ? '狼人' : '好人';
                await this.addNightAction(prophet.id, 'prophet_check', target.id, result);
                // AI预言家查验结果后台记录，不在游戏日志中显示
            }
        }
    }

    // 处理女巫行动（第三阶段）
    async handleWitchAction(alivePlayers) {
        const witch = alivePlayers.find(p => p.role === 'witch');
        
        if (!witch) {
            return; // 女巫不在场，跳过药剂阶段
        }

        // 女巫行动（后台进行，不显示具体过程）

        // 获取今晚被狼人袭击的玩家
        const killedPlayer = await this.getKilledPlayerTonight();

        if (witch.is_user) {
            this.showUserNightAction('witch', killedPlayer);
        } else {
            // AI女巫自动决策
            await this.handleAIWitchAction(witch, killedPlayer, alivePlayers);
        }
    }

    // 添加夜晚行动
    async addNightAction(actorId, actionType, targetId, result = null) {
        // 验证玩家ID有效性
        const actor = this.getPlayer(actorId);
        const target = targetId ? this.getPlayer(targetId) : null;
        
        if (!actor) {
            console.error('无效的行动者ID，拒绝存储夜晚行动:', actorId);
            return null;
        }
        
        if (targetId && !target) {
            console.error('无效的目标ID，拒绝存储夜晚行动:', targetId);
            return null;
        }

        // 验证ID格式
        if (!actorId || typeof actorId !== 'string' || (targetId && typeof targetId !== 'string')) {
            console.error('夜晚行动ID格式无效:', { actorId, targetId });
            return null;
        }

        const actionData = {
            id: this.generateId(),
            game_id: this.gameId,
            day_count: this.dayCount,
            actor_id: actorId,
            action_type: actionType,
            target_id: targetId,
            result: result || ''
        };

        try {
            const response = await fetch('tables/night_actions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(actionData)
            });

            const action = await response.json();
            this.nightActionQueue.push(action);
            return action;
        } catch (error) {
            console.error('夜晚行动存储失败:', error, actionData);
            return null;
        }
    }

    // 等待某个角色的行动阶段完成
    async waitForActionPhase(roleType) {
        return new Promise(resolve => {
            const checkInterval = setInterval(() => {
                let phaseComplete = false;
                
                switch (roleType) {
                    case 'prophet':
                        const prophet = this.getAlivePlayers().find(p => p.role === 'prophet');
                        if (!prophet) {
                            phaseComplete = true; // 预言家不在场
                        } else if (prophet.is_user) {
                            // 用户预言家需要等待手动完成或强制进入下阶段
                            phaseComplete = this.forceNextPhase || this.nightActionQueue.some(a => a.action_type === 'prophet_check');
                        } else {
                            // AI预言家自动完成
                            phaseComplete = this.nightActionQueue.some(a => a.action_type === 'prophet_check');
                        }
                        break;
                    case 'werewolf':
                        const werewolves = this.getAlivePlayers().filter(p => p.role === 'werewolf');
                        if (werewolves.length === 0) {
                            phaseComplete = true; // 狼人不在场
                        } else if (werewolves.some(w => w.is_user)) {
                            // 有用户狼人需要等待手动完成
                            phaseComplete = this.forceNextPhase || this.nightActionQueue.some(a => a.action_type === 'werewolf_kill');
                        } else {
                            // 全是AI狼人自动完成
                            phaseComplete = this.nightActionQueue.some(a => a.action_type === 'werewolf_kill');
                        }
                        break;
                    case 'witch':
                        const witch = this.getAlivePlayers().find(p => p.role === 'witch');
                        if (!witch) {
                            phaseComplete = true; // 女巫不在场
                        } else if (witch.is_user) {
                            // 用户女巫需要等待手动完成
                            phaseComplete = this.forceNextPhase || this.witchActionCompleted || 
                                          this.nightActionQueue.some(a => a.action_type === 'witch_save' || a.action_type === 'witch_poison');
                        } else {
                            // AI女巫自动完成
                            phaseComplete = this.witchActionCompleted || 
                                          this.nightActionQueue.some(a => a.action_type === 'witch_save' || a.action_type === 'witch_poison');
                        }
                        break;
                }
                
                if (phaseComplete || this.forceNextPhase) {
                    clearInterval(checkInterval);
                    this.forceNextPhase = false;
                    resolve();
                }
            }, 1000);
            
            // 最大等待时间30秒，防止卡死
            setTimeout(() => {
                clearInterval(checkInterval);
                resolve();
            }, 30000);
        });
    }

    // 获取今晚被狼人袭击的玩家
    async getKilledPlayerTonight() {
        const killActions = this.nightActionQueue.filter(action => 
            action.action_type === 'werewolf_kill' && action.day_count === this.dayCount
        );
        
        if (killActions.length > 0) {
            const targetId = killActions[0].target_id;
            return this.getPlayer(targetId);
        }
        
        return null;
    }

    // 开始白天阶段
    async startDay() {
        this.currentPhase = 'day_discussion';
        
        // 处理夜晚结果
        await this.processNightResults();
        
        // 刷新玩家数据确保同步
        await this.refreshPlayersData();
        
        // 更新游戏状态
        await this.updateGameStatus('day_discussion', `第${this.dayCount}天白天讨论`);
        
        this.logMessage(`--- 第${this.dayCount}天白天开始 ---`, 'day');
        await this.addGameLog('day_start', `第${this.dayCount}天白天开始`);
        
        // 主持人公布夜间结果（只公布死亡，不透露具体原因）
        await this.announceNightResults();
        
        // 检查胜负
        const gameResult = await this.checkGameEnd();
        if (gameResult) {
            await this.endGame(gameResult);
            return;
        }
        
        // 开始讨论阶段
        await this.startDiscussion();
    }

    // 处理夜晚结果 - 按照正确的结算规则（后台进行）
    async processNightResults() {
        let killedByWerewolf = null;
        let savedByWitch = false;  
        let poisonedByWitch = null;

        console.log(`===== 开始处理第${this.dayCount}天夜晚结果 =====`);

        // 从数据库加载当天的夜晚行动（确保数据完整性）
        try {
            const response = await fetch(`tables/night_actions?search=${this.gameId}&limit=100`);
            if (!response.ok) {
                throw new Error(`获取夜晚行动数据失败: ${response.status}`);
            }
            const actionsData = await response.json();
            const todayActions = actionsData.data.filter(a => a.day_count === this.dayCount);
            
            console.log('夜晚结算调试信息:', {
                gameId: this.gameId,
                dayCount: this.dayCount,
                totalActions: actionsData.data.length,
                todayActions: todayActions.length,
                actions: todayActions.map(a => ({
                    type: a.action_type,
                    player: this.getPlayer(a.player_id)?.name || 'unknown',
                    target: this.getPlayer(a.target_id)?.name || 'unknown',
                    day: a.day_count
                }))
            });

            if (todayActions.length === 0) {
                console.log(`第${this.dayCount}天没有任何夜晚行动记录`);
            }

            // 后台分析夜晚行动（不显示具体过程）
            // 先找出所有狼人击杀行动
            for (let action of todayActions) {
                if (action.action_type === 'werewolf_kill') {
                    const target = this.getPlayer(action.target_id);
                    if (target) {
                        killedByWerewolf = target;
                    }
                }
            }
            
            // 再处理其他行动（女巫救人需要知道狼人击杀目标）
            for (let action of todayActions) {
                const target = this.getPlayer(action.target_id);
                
                switch (action.action_type) {
                    case 'witch_save':
                        // 女巫只能救被狼人击杀的目标
                        if (killedByWerewolf && target && target.id === killedByWerewolf.id) {
                            savedByWitch = true;
                        }
                        break;
                    case 'witch_poison':
                        if (target) {
                            poisonedByWitch = target;
                        }
                        break;
                }
            }

            // 按照规则结算死亡
            const finalDeaths = [];
            
            // 规则：若被狼人袭击的目标未被女巫使用解药，则该目标死亡
            if (killedByWerewolf && !savedByWitch) {
                finalDeaths.push(killedByWerewolf);
            }
            
            // 规则：若女巫使用了毒药，被毒目标也会死亡
            if (poisonedByWitch) {
                finalDeaths.push(poisonedByWitch);
            }

            console.log('夜晚死亡结算结果:', {
                killedByWerewolf: killedByWerewolf ? killedByWerewolf.name : null,
                savedByWitch: savedByWitch,
                poisonedByWitch: poisonedByWitch ? poisonedByWitch.name : null,
                finalDeaths: finalDeaths.map(p => p.name)
            });

            // 更新玩家状态并公布结果（只公布死亡，不透露原因）
            if (finalDeaths.length > 0) {
                for (let player of finalDeaths) {
                    await this.updatePlayer(player.id, { is_alive: false });
                    
                    // 正确判断死亡原因
                    let deathCause = 'unknown';
                    if (player === killedByWerewolf) {
                        deathCause = 'werewolf_kill';
                    } else if (player === poisonedByWitch) {
                        deathCause = 'witch_poison';
                    }
                    
                    await this.addGameLog('player_death', `${player.name} 在夜里死去了`, {
                        player: player,
                        day: this.dayCount,
                        cause: deathCause
                    });
                }
                // 更新界面显示死亡状态
                await this.updateUI();
            } else {
                console.log('夜晚无人死亡，可能原因：无狼人击杀或被女巫救下');
            }

        } catch (error) {
            console.error('处理夜晚结果时出错:', error);
            this.logMessage('处理夜晚结果时出现错误', 'system');
        }

        // 清空夜晚行动队列
        this.nightActionQueue = [];
        this.witchActionCompleted = false;
        this.forceNextPhase = false;
    }

    // 主持人公布夜间结果（只公布死亡情况，不透露具体原因）
    async announceNightResults() {
        const currentDeadPlayers = this.players.filter(p => !p.is_alive);
        const lastNightDeaths = []; // 获取昨夜死亡的玩家
        
        // 初始化previouslyDead（如果未设置）
        if (!this.previouslyDead) {
            this.previouslyDead = [];
        }
        
        // 调试信息
        console.log('夜晚结果统计调试:', {
            dayCount: this.dayCount,
            currentDeadIds: currentDeadPlayers.map(p => p.id),
            currentDeadNames: currentDeadPlayers.map(p => p.name),
            previouslyDeadIds: this.previouslyDead,
            previouslyDeadNames: this.previouslyDead.map(id => {
                const p = this.getPlayer(id);
                return p ? p.name : `未知(${id})`;
            })
        });
        
        // 通过比较状态找出昨夜死亡的玩家（排除之前已死亡的玩家）
        for (let player of this.players) {
            if (!player.is_alive && !this.previouslyDead.includes(player.id)) {
                lastNightDeaths.push(player);
            }
        }
        
        if (lastNightDeaths.length > 0) {
            const deadNames = lastNightDeaths.map(p => p.name).join('、');
            this.logMessage(`📢 主持人宣布：昨夜 ${deadNames} 死去了`, 'day');
        } else {
            this.logMessage('📢 主持人宣布：昨夜平安无事', 'day');
        }
        
        // 记录当前死亡状态，用于下次比较
        this.previouslyDead = this.players.filter(p => !p.is_alive).map(p => p.id);
    }

    // 公布投票统计结果
    async announceVotingResults(voteCount, maxVotes) {
        this.logMessage('📊 === 投票统计结果 ===', 'vote');
        
        // 显示每个玩家的得票情况
        const sortedVotes = Object.entries(voteCount).sort((a, b) => b[1] - a[1]);
        
        if (sortedVotes.length > 0) {
            for (const [playerId, votes] of sortedVotes) {
                const player = this.getPlayer(playerId);
                if (player) {
                    // 使用更兼容的字符来显示投票条
                    const filledBars = '■'.repeat(votes);
                    const emptyBars = '□'.repeat(Math.max(0, maxVotes - votes));
                    const voteBar = filledBars + emptyBars;
                    this.logMessage(`${player.name}: ${votes}票 ${voteBar}`, 'vote');
                } else {
                    console.error('找不到玩家ID:', playerId);
                    // 无效投票不显示给用户，只记录到控制台
                }
            }
        } else {
            this.logMessage('⚠️ 异常：没有收到任何投票', 'vote');
        }
    }

    // 开始讨论阶段
    async startDiscussion() {
        this.currentPhase = 'day_discussion';
        this.logMessage('讨论阶段开始，每人必须发言一次', 'day');

        // 显示用户发言界面
        if (this.userPlayer && this.userPlayer.is_alive) {
            this.showUserDayAction('speech');
            // 给用户明确的发言提示
            this.logMessage(`🎤 ${this.userPlayer.name}，现在是讨论阶段，请在下方输入框中发表你的观点和推理！`, 'user_prompt');
        }

        // AI玩家自动发言（给用户更多时间）
        const alivePlayers = this.getAlivePlayers();
        let aiIndex = 0;
        for (let player of alivePlayers) {
            if (!player.is_user && !player.has_spoken_today) {
                // 让AI分批发言，每批间隔更长，给用户更多参与时间
                setTimeout(async () => {
                    // 再次检查用户是否已经发言，如果没有则给用户优先机会
                    const currentUser = this.getPlayer(this.userPlayer.id);
                    if (!currentUser.has_spoken_today && aiIndex === 0) {
                        this.logMessage(`💭 ${this.userPlayer.name}，你可以先发言，其他玩家会等待你的观点`, 'user_prompt');
                        // 给用户30秒优先发言时间
                        setTimeout(async () => {
                            const stillNotSpoken = this.getPlayer(this.userPlayer.id);
                            if (!stillNotSpoken.has_spoken_today) {
                                await this.generateAISpeech(player);
                            }
                        }, 30000);
                    } else {
                        await this.generateAISpeech(player);
                    }
                }, (aiIndex + 1) * 5000 + Math.random() * 3000);
                aiIndex++;
            }
        }
    }

    // 生成AI发言
    async generateAISpeech(player) {
        try {
            if (this.useAIModel) {
                // 获取最近的游戏消息作为上下文
                const recentMessages = this.getRecentGameContext();
                
                // 使用AI模型服务生成发言
                const speech = await this.aiService.generateSpeech(
                    player, 
                    this.players, 
                    this.dayCount, 
                    recentMessages
                );
                
                await this.submitSpeech(player.id, speech);
            } else {
                // 使用原有的AI逻辑
                const speech = await AIPlayers.generateSpeech(player, this.players, this.dayCount);
                await this.submitSpeech(player.id, speech);
            }
        } catch (error) {
            console.error(`AI玩家 ${player.name} 发言生成失败，使用降级方案:`, error);
            // 降级到原有的AI逻辑
            const fallbackSpeech = await AIPlayers.generateSpeech(player, this.players, this.dayCount);
            await this.submitSpeech(player.id, fallbackSpeech);
        }
    }

    // 提交发言
    async submitSpeech(playerId, content) {
        const player = this.getPlayer(playerId);
        if (!player || !player.is_alive || player.has_spoken_today) {
            console.warn('提交发言被拒绝:', {
                playerId,
                playerExists: !!player,
                isAlive: player?.is_alive,
                hasSpoken: player?.has_spoken_today
            });
            return;
        }

        // 验证玩家ID是否有效
        if (!playerId || typeof playerId !== 'string') {
            console.error('无效的玩家ID，拒绝存储发言:', playerId);
            return;
        }

        // 记录发言
        const speechData = {
            id: this.generateId(),
            game_id: this.gameId,
            day_count: this.dayCount,
            player_id: playerId,
            content: content,
            timestamp: Date.now()
        };

        try {
            await fetch('tables/speeches', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(speechData)
            });
        } catch (error) {
            console.error('发言存储失败:', error, speechData);
        }

        // 更新玩家状态
        await this.updatePlayer(playerId, { has_spoken_today: true });

        // 显示发言
        this.logMessage(`${player.name}: ${content}`, 'speech');

        // 检查是否所有人都发言完毕
        await this.checkDiscussionComplete();
    }

    // 检查讨论是否完成
    async checkDiscussionComplete() {
        const alivePlayers = this.getAlivePlayers();
        const hasSpoken = alivePlayers.filter(p => p.has_spoken_today);
        
        // 移除发言进度显示，减少日志噪音

        if (hasSpoken.length === alivePlayers.length) {
            // 所有人都发言完毕，开始投票
            this.logMessage('✅ 所有人发言完毕，即将开始投票阶段...', 'system');
            setTimeout(() => {
                this.startVoting();
            }, 2000);
        } else {
            // 显示还未发言的玩家
            const notSpoken = alivePlayers.filter(p => !p.has_spoken_today);
            const userNotSpoken = notSpoken.find(p => p.is_user);
            
            if (userNotSpoken && notSpoken.length === 1) {
                // 只剩用户没有发言，给予特别提示
                this.logMessage(`🎤 轮到你发言了！请在下方输入框中发表你的观点`, 'user_prompt');
                // 确保用户能看到发言界面
                this.showUserDayAction('speech');
                // 给用户更多时间，60秒后再次提醒
                setTimeout(() => {
                    if (!this.userPlayer.has_spoken_today && this.currentPhase === 'day_discussion') {
                        this.logMessage(`⚠️ 请尽快发言，其他玩家都在等待你的观点！`, 'user_prompt');
                    }
                }, 60000);
            } else {
                // 移除等待发言提示，减少日志噪音
                // const notSpokeNames = notSpoken.map(p => p.name).join('、');
                // this.logMessage(`⏳ 等待玩家发言：${notSpokeNames}`, 'system');
            }
        }
    }

    // 开始投票阶段
    async startVoting() {
        this.currentPhase = 'day_voting';
        await this.updateGameStatus('day_voting', `第${this.dayCount}天投票阶段`);
        
        this.logMessage('投票阶段开始，请选择要淘汰的玩家', 'day');

        // 显示用户投票界面
        if (this.userPlayer && this.userPlayer.is_alive) {
            this.showUserDayAction('voting');
            // 给用户明确的投票提示
            this.logMessage(`🗳️ ${this.userPlayer.name}，现在是投票阶段，请选择你认为的狼人进行投票！`, 'user_prompt');
        }

        // AI玩家自动投票（给用户更多时间）
        const alivePlayers = this.getAlivePlayers();
        let aiVoteIndex = 0;
        for (let player of alivePlayers) {
            if (!player.is_user && !player.has_voted_today) {
                setTimeout(async () => {
                    // 再次检查用户是否已经投票，如果没有则给用户优先机会
                    const currentUser = this.getPlayer(this.userPlayer.id);
                    if (!currentUser.has_voted_today && aiVoteIndex === 0) {
                        this.logMessage(`🗳️ ${this.userPlayer.name}，你可以先投票，其他玩家会等待你的决定`, 'user_prompt');
                        // 给用户30秒优先投票时间
                        setTimeout(async () => {
                            const stillNotVoted = this.getPlayer(this.userPlayer.id);
                            if (!stillNotVoted.has_voted_today) {
                                const target = await this.generateAIVote(player);
                                if (target) {
                                    await this.submitVote(player.id, target.id);
                                }
                            }
                        }, 30000);
                    } else {
                        const target = await this.generateAIVote(player);
                        if (target) {
                            await this.submitVote(player.id, target.id);
                        }
                    }
                }, (aiVoteIndex + 1) * 3000 + Math.random() * 2000);
                aiVoteIndex++;
            }
        }
    }

    // 生成AI投票
    async generateAIVote(player) {
        try {
            // 获取最近的游戏消息作为上下文
            const recentMessages = this.getRecentGameContext();
            
            // 使用AI模型服务生成投票决策
            const target = await this.aiService.generateVote(
                player, 
                this.getAlivePlayers(), 
                this.dayCount, 
                recentMessages
            );
            
            return target;
        } catch (error) {
            console.error(`AI玩家 ${player.name} 投票决策失败，使用降级方案:`, error);
            // 降级到原有的AI逻辑
            return await AIPlayers.generateVote(player, this.getAlivePlayers(), this.dayCount);
        }
    }

    // 提交投票
    async submitVote(voterId, targetId) {
        const voter = this.getPlayer(voterId);
        const target = this.getPlayer(targetId);
        
        if (!voter || !target || !voter.is_alive || !target.is_alive || voter.has_voted_today) {
            console.warn('提交投票被拒绝:', {
                voterId,
                targetId,
                voterExists: !!voter,
                targetExists: !!target,
                voterAlive: voter?.is_alive,
                targetAlive: target?.is_alive,
                hasVoted: voter?.has_voted_today
            });
            return;
        }

        // 验证ID有效性
        if (!voterId || !targetId || typeof voterId !== 'string' || typeof targetId !== 'string') {
            console.error('无效的投票ID，拒绝存储:', { voterId, targetId });
            return;
        }

        // 记录投票
        const voteData = {
            id: this.generateId(),
            game_id: this.gameId,
            day_count: this.dayCount,
            voter_id: voterId,
            target_id: targetId,
            timestamp: Date.now()
        };

        try {
            await fetch('tables/votes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(voteData)
            });
        } catch (error) {
            console.error('投票存储失败:', error, voteData);
        }

        // 更新玩家状态
        await this.updatePlayer(voterId, { has_voted_today: true });

        this.logMessage(`${voter.name} 投票给了 ${target.name}`, 'vote');

        // 检查是否所有人都投票完毕
        await this.checkVotingComplete();
    }

    // 检查投票是否完成
    async checkVotingComplete() {
        // 确保玩家数据是最新的
        await this.refreshPlayersData();
        
        const alivePlayers = this.getAlivePlayers();
        const hasVoted = alivePlayers.filter(p => p.has_voted_today);
        
        // 移除投票进度显示，减少日志噪音

        if (hasVoted.length === alivePlayers.length) {
            // 所有人都投票完毕，统计结果
            this.logMessage('✅ 所有人投票完毕，正在统计结果...', 'system');
            
            // 确保投票结果处理能正确执行
            const self = this;
            setTimeout(async () => {
                try {
                    await self.processVotingResults();
                } catch (error) {
                    console.error('处理投票结果时出错:', error);
                    self.logMessage('处理投票结果时出现错误', 'system');
                }
            }, 1000);
        } else {
            // 显示还未投票的玩家
            const notVoted = alivePlayers.filter(p => !p.has_voted_today);
            const userNotVoted = notVoted.find(p => p.is_user);
            
            if (userNotVoted && notVoted.length === 1) {
                // 只剩用户没有投票，给予特别提示
                this.logMessage(`🗳️ 轮到你投票了！请选择要淘汰的玩家`, 'user_prompt');
                // 确保用户能看到投票界面
                this.showUserDayAction('voting');
                // 给用户更多时间，60秒后再次提醒
                setTimeout(() => {
                    if (!this.userPlayer.has_voted_today && this.currentPhase === 'day_voting') {
                        this.logMessage(`⚠️ 请尽快投票，其他玩家都在等待你的决定！`, 'user_prompt');
                    }
                }, 60000);
            } else {
                // 移除等待投票提示，减少日志噪音
                // const notVotedNames = notVoted.map(p => p.name).join('、');
                // this.logMessage(`⏳ 等待玩家投票：${notVotedNames}`, 'system');
            }
        }
    }

    // 处理投票结果
    async processVotingResults() {
        try {
            // 首先刷新玩家数据确保同步
            await this.refreshPlayersData();
            
            // 获取今天的所有投票
            const response = await fetch(`tables/votes?search=${this.gameId}&limit=100`);
            if (!response.ok) {
                throw new Error(`获取投票数据失败: ${response.status}`);
            }
            const votesData = await response.json();
            const todayVotes = votesData.data.filter(v => v.day_count === this.dayCount);

            console.log('投票数据调试:', {
                gameId: this.gameId,
                dayCount: this.dayCount,
                totalVotes: votesData.data.length,
                todayVotes: todayVotes.length,
                votes: todayVotes,
                currentPlayers: this.players.map(p => ({id: p.id, name: p.name}))
            });

            // 统计票数，并验证目标玩家是否存在
            const voteCount = {};
            const invalidVotes = [];
            
            todayVotes.forEach(vote => {
                const targetPlayer = this.getPlayer(vote.target_id);
                if (targetPlayer) {
                    voteCount[vote.target_id] = (voteCount[vote.target_id] || 0) + 1;
                } else {
                    invalidVotes.push(vote);
                    console.warn('发现无效投票，目标玩家不存在:', vote);
                }
            });
            
            if (invalidVotes.length > 0) {
                // 无效投票只记录到控制台，不显示给用户
                console.log(`发现${invalidVotes.length}张无效投票已被忽略`);
            }

            // 找出得票最多的玩家
            let maxVotes = 0;
            let eliminatedPlayers = [];

            Object.entries(voteCount).forEach(([playerId, votes]) => {
                if (votes > maxVotes) {
                    maxVotes = votes;
                    eliminatedPlayers = [playerId];
                } else if (votes === maxVotes) {
                    eliminatedPlayers.push(playerId);
                }
            });

            // 处理平票情况（规则：若出现平票，由主持人随机选择一个人淘汰）
            if (eliminatedPlayers.length > 1) {
                const randomIndex = Math.floor(Math.random() * eliminatedPlayers.length);
                const selectedPlayer = this.getPlayer(eliminatedPlayers[randomIndex]);
                if (selectedPlayer) {
                    this.logMessage(`⚡ 出现平票（${maxVotes}票），主持人随机选择淘汰 ${selectedPlayer.name}`, 'system');
                    eliminatedPlayers = [eliminatedPlayers[randomIndex]];
                } else {
                    console.error('处理平票时找不到玩家ID:', eliminatedPlayers[randomIndex]);
                    this.logMessage('❌ 处理平票时出现错误', 'system');
                    eliminatedPlayers = [];
                }
            }

            // 公布投票统计结果
            await this.announceVotingResults(voteCount, maxVotes);
            
            // 淘汰玩家
            if (eliminatedPlayers.length > 0 && maxVotes > 0) {
                const eliminatedPlayer = this.getPlayer(eliminatedPlayers[0]);
                if (eliminatedPlayer) {
                    await this.updatePlayer(eliminatedPlayer.id, { is_alive: false });
                    
                    // 主持人正式宣布淘汰结果
                    this.logMessage(`📢 主持人宣布：经过投票，${eliminatedPlayer.name} 被淘汰！`, 'death');
                    await this.addGameLog('player_death', `${eliminatedPlayer.name} 被投票淘汰`, {
                        player: eliminatedPlayer,
                        votes: maxVotes,
                        day: this.dayCount
                    });
                    
                    // 更新界面显示
                    await this.updateUI();
                    
                    // 立即更新previouslyDead状态，确保投票死亡玩家不被计入下次夜晚死亡统计
                    this.previouslyDead = this.players.filter(p => !p.is_alive).map(p => p.id);
                } else {
                    console.error('找不到要淘汰的玩家ID:', eliminatedPlayers[0]);
                    this.logMessage('❌ 处理淘汰结果时出现错误：找不到目标玩家', 'system');
                }
                
            } else {
                this.logMessage(`📢 主持人宣布：今天的投票没有淘汰任何人`, 'day');
            }

            // 白天结束总结
            this.logMessage(`--- 第${this.dayCount}天白天结束 ---`, 'day');
            // 移除存活玩家数量显示，用户可通过界面查看

            // 检查胜负
            const gameResult = await this.checkGameEnd();
            
            if (gameResult) {
                await this.endGame(gameResult);
            } else {
                // 给玩家时间查看结果，然后继续下一个夜晚
                this.dayCount++; // 在这里增加天数，准备进入下一天
                this.logMessage(`🌙 准备进入第${this.dayCount}天夜晚...`, 'system');
                
                // 确保this绑定正确
                const self = this;
                setTimeout(async () => {
                    try {
                        await self.startNight();
                    } catch (error) {
                        console.error('startNight() 执行出错:', error);
                    }
                }, 4000);
            }
            
        } catch (error) {
            console.error('processVotingResults 执行出错:', error);
            this.logMessage('处理投票结果时出现错误', 'system');
        }
    }

    // 检查游戏结束条件
    async checkGameEnd() {
        const alivePlayers = this.getAlivePlayers();
        const aliveWerewolves = alivePlayers.filter(p => p.role === 'werewolf');
        const aliveVillagers = alivePlayers.filter(p => p.role !== 'werewolf');

        if (aliveWerewolves.length === 0) {
            return { winner: 'villager', reason: '所有狼人已被淘汰' };
        }

        if (aliveWerewolves.length >= aliveVillagers.length) {
            return { winner: 'werewolf', reason: '狼人数量超过或等于村民数量' };
        }

        return null;
    }

    // 结束游戏
    async endGame(result) {
        this.currentPhase = 'ended';
        await this.updateGameStatus('ended', '游戏结束');
        await this.updateGame({ winner: result.winner });

        const winnerText = result.winner === 'werewolf' ? '狼人' : '村民';
        this.logMessage(`🎉 游戏结束！${winnerText}阵营获胜！`, 'system');
        this.logMessage(`胜利原因：${result.reason}`, 'system');

        await this.addGameLog('game_end', `游戏结束，${winnerText}阵营获胜`, result);

        // 显示复盘按钮
        document.getElementById('show-recap-btn').style.display = 'inline-block';
        
        await this.updateUI();
    }

    // 重置游戏
    async resetGame() {
        this.gameId = null;
        this.currentGame = null;
        this.players = [];
        this.userPlayer = null;
        this.currentPhase = 'init';
        this.dayCount = 1; // 游戏从第1天开始
        this.nightActionQueue = [];

        // 清空界面
        document.getElementById('game-log').innerHTML = '<p class="text-gray-400 text-center">游戏还未开始...</p>';
        document.getElementById('players-list').innerHTML = '';
        document.getElementById('user-actions').style.display = 'none';
        document.getElementById('show-recap-btn').style.display = 'none';

        await this.updateUI();
        this.logMessage('游戏已重置', 'system');
    }

    // 工具方法
    async updateGameStatus(status, phase) {
        await this.updateGame({ status, phase });
        this.currentPhase = status;
    }

    async updateGame(data) {
        if (!this.currentGame) return;
        
        const response = await fetch(`tables/games/${this.currentGame.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...this.currentGame, ...data })
        });
        
        this.currentGame = await response.json();
    }

    async updatePlayer(playerId, data) {
        const player = this.getPlayer(playerId);
        if (!player) return;

        const response = await fetch(`tables/players/${player.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...player, ...data })
        });

        const updatedPlayer = await response.json();
        const index = this.players.findIndex(p => p.id === playerId);
        this.players[index] = updatedPlayer;

        if (player.is_user) {
            this.userPlayer = updatedPlayer;
        }
    }

    async addGameLog(eventType, message, data = null) {
        const logData = {
            id: this.generateId(),
            game_id: this.gameId,
            day_count: this.dayCount,
            event_type: eventType,
            message: message,
            data: data ? JSON.stringify(data) : '',
            timestamp: Date.now()
        };

        await fetch('tables/game_logs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(logData)
        });
    }

    // 添加游戏消息到历史记录
    addGameMessage(message, type = 'system') {
        this.gameMessages.push({
            type: type,
            content: message,
            timestamp: Date.now(),
            day: this.dayCount
        });
        
        // 只保留最近50条消息，避免上下文过长
        if (this.gameMessages.length > 50) {
            this.gameMessages = this.gameMessages.slice(-50);
        }
    }

    // 获取最近的游戏上下文信息
    getRecentGameContext() {
        return this.gameMessages
            .filter(msg => msg.type !== 'system') // 过滤掉系统消息
            .slice(-10) // 只取最近10条
            .map(msg => {
                const time = new Date(msg.timestamp).toLocaleTimeString();
                return `[第${msg.day}天 ${time}] ${msg.content}`;
            });
    }

    // 显示消息
    logMessage(message, type = 'system') {
        // 记录到消息历史
        this.addGameMessage(message, type);
        
        const logElement = document.getElementById('game-log');
        const messageElement = document.createElement('div');
        messageElement.className = `log-message log-${type} fade-in`;
        
        const timestamp = new Date().toLocaleTimeString();
        messageElement.innerHTML = `<span class="text-gray-400 text-sm">[${timestamp}]</span> ${message}`;
        
        logElement.appendChild(messageElement);
        logElement.scrollTop = logElement.scrollHeight;
    }

    // 更新界面
    async updateUI() {
        // 更新游戏状态
        document.getElementById('game-phase').textContent = this.currentGame ? this.currentGame.phase : '等待开始';
        document.getElementById('day-count').textContent = `第${this.dayCount}天`;
        
        const aliveCount = this.getAlivePlayers().length;
        document.getElementById('alive-count').textContent = aliveCount;

        // 更新用户信息
        if (this.userPlayer) {
            const roleNames = {
                werewolf: '狼人',
                prophet: '预言家', 
                witch: '女巫',
                villager: '村民'
            };
            
            const roleText = roleNames[this.userPlayer.role] || '未知';
            document.getElementById('user-role').textContent = roleText;
            
            // 显示狼人队友
            if (this.userPlayer.role === 'werewolf') {
                const teammates = this.getWerewolfTeammates(this.userPlayer.id);
                const teammateNames = teammates.map(p => p.name).join(', ');
                document.getElementById('werewolf-teammates').textContent = teammateNames || '无队友';
            } else {
                document.getElementById('werewolf-teammates').textContent = '-';
            }
        } else {
            document.getElementById('user-role').textContent = '未分配';
            document.getElementById('werewolf-teammates').textContent = '-';
        }

        // 更新玩家列表
        this.updatePlayersList();
    }

    // 更新玩家列表显示
    updatePlayersList() {
        const playersListElement = document.getElementById('players-list');
        playersListElement.innerHTML = '';

        this.players.forEach(player => {
            const playerCard = document.createElement('div');
            playerCard.className = `player-card bg-gray-700 p-4 rounded-lg relative ${player.is_alive ? 'alive' : 'dead'} ${player.is_user ? 'user' : ''}`;
            
            const roleNames = {
                werewolf: '狼人',
                prophet: '预言家',
                witch: '女巫', 
                villager: '村民'
            };

            const statusIcon = player.is_alive ? 
                '<i class="fas fa-heart text-green-400"></i>' : 
                '<i class="fas fa-skull text-red-400"></i>';

            // 只对用户显示真实身份，对其他玩家显示"未知"（除非游戏结束）
            const displayRole = (player.is_user || this.currentPhase === 'ended') ? 
                roleNames[player.role] : '未知';

            playerCard.innerHTML = `
                <div class="status-indicator ${player.is_alive ? 'status-alive' : 'status-dead'}"></div>
                <div class="text-center">
                    <h3 class="font-semibold text-lg mb-2">${player.name}</h3>
                    <p class="text-sm text-gray-300 mb-2">${displayRole}</p>
                    <div class="flex justify-center items-center space-x-2">
                        ${statusIcon}
                        <span class="text-sm">${player.is_alive ? '存活' : '死亡'}</span>
                    </div>
                    ${player.is_user ? '<div class="mt-2 text-yellow-400 text-sm"><i class="fas fa-user"></i> 你</div>' : ''}
                </div>
            `;

            playersListElement.appendChild(playerCard);
        });
    }

    // 显示用户操作界面
    showUserNightAction(actionType, additionalData = null) {
        const userActionsElement = document.getElementById('user-actions');
        const nightActionsElement = document.getElementById('night-actions');
        
        userActionsElement.style.display = 'block';
        nightActionsElement.style.display = 'block';

        // 隐藏所有夜晚行动
        document.getElementById('werewolf-action').style.display = 'none';
        document.getElementById('prophet-action').style.display = 'none';
        document.getElementById('witch-action').style.display = 'none';

        const alivePlayers = this.getAlivePlayers().filter(p => p.id !== this.userPlayer.id);

        switch (actionType) {
            case 'werewolf':
                document.getElementById('werewolf-action').style.display = 'block';
                this.populateTargetSelect('kill-target', alivePlayers);
                break;
            
            case 'prophet':
                document.getElementById('prophet-action').style.display = 'block';
                this.populateTargetSelect('check-target', alivePlayers);
                break;
            
            case 'witch':
                document.getElementById('witch-action').style.display = 'block';
                const killedPlayer = additionalData;
                
                if (killedPlayer) {
                    document.getElementById('witch-kill-info').textContent = `今晚被杀的玩家：${killedPlayer.name}`;
                    if (!this.userPlayer.witch_antidote_used) {
                        document.getElementById('witch-save').disabled = false;
                    }
                } else {
                    document.getElementById('witch-kill-info').textContent = '今晚被杀的玩家：无';
                    document.getElementById('witch-save').disabled = true;
                }

                if (!this.userPlayer.witch_poison_used) {
                    this.populateTargetSelect('poison-target', alivePlayers);
                    document.getElementById('witch-poison').disabled = false;
                }
                break;
        }
    }

    showUserDayAction(actionType) {
        const userActionsElement = document.getElementById('user-actions');
        userActionsElement.style.display = 'block';

        // 隐藏夜晚行动
        document.getElementById('night-actions').style.display = 'none';

        // 隐藏所有白天行动
        document.getElementById('day-speech').style.display = 'none';
        document.getElementById('day-voting').style.display = 'none';

        switch (actionType) {
            case 'speech':
                if (!this.userPlayer.has_spoken_today) {
                    document.getElementById('day-speech').style.display = 'block';
                }
                break;
            
            case 'voting':
                if (!this.userPlayer.has_voted_today) {
                    document.getElementById('day-voting').style.display = 'block';
                    const alivePlayers = this.getAlivePlayers().filter(p => p.id !== this.userPlayer.id);
                    this.populateTargetSelect('vote-target', alivePlayers);
                }
                break;
        }
    }

    // 填充目标选择下拉框
    populateTargetSelect(selectId, players) {
        const selectElement = document.getElementById(selectId);
        selectElement.innerHTML = '<option value="">请选择...</option>';
        
        players.forEach(player => {
            const option = document.createElement('option');
            option.value = player.id;
            option.textContent = player.name;
            selectElement.appendChild(option);
        });
    }

    // AI决策方法（简化版本）
    async selectWerewolfTarget(werewolf, alivePlayers) {
        try {
            // 使用AI模型服务进行狼人击杀决策
            const result = await this.aiService.generateNightAction(
                werewolf,
                alivePlayers,
                'werewolf_kill'
            );
            return result.target;
        } catch (error) {
            console.error(`狼人 ${werewolf.name} 击杀决策失败，使用随机选择:`, error);
            // 降级到随机选择
            const targets = alivePlayers.filter(p => p.role !== 'werewolf');
            return targets[Math.floor(Math.random() * targets.length)];
        }
    }

    async selectProphetTarget(prophet, alivePlayers) {
        try {
            // 使用AI模型服务进行预言家查验决策
            const result = await this.aiService.generateNightAction(
                prophet,
                alivePlayers,
                'prophet_check'
            );
            return result.target;
        } catch (error) {
            console.error(`预言家 ${prophet.name} 查验决策失败，使用随机选择:`, error);
            // 降级到随机选择
            const targets = alivePlayers.filter(p => p.id !== prophet.id);
            return targets[Math.floor(Math.random() * targets.length)];
        }
    }

    async handleAIWitchAction(witch, killedPlayer, alivePlayers) {
        let actionTaken = false;
        
        // 女巫后台获得袭击信息（不在游戏日志中显示）
        
        try {
            // AI女巫决策：是否使用解药救人
            if (killedPlayer && !witch.witch_antidote_used) {
                const saveResult = await this.aiService.generateNightAction(
                    witch,
                    alivePlayers,
                    'witch_save',
                    { killedPlayer: killedPlayer }
                );
                
                if (saveResult.action === 'save' && saveResult.target) {
                    await this.addNightAction(witch.id, 'witch_save', killedPlayer.id);
                    await this.updatePlayer(witch.id, { witch_antidote_used: true });
                    actionTaken = true;
                }
            }
            
            // AI女巫决策：是否使用毒药毒杀
            if (!witch.witch_poison_used) {
                const poisonResult = await this.aiService.generateNightAction(
                    witch,
                    alivePlayers,
                    'witch_poison',
                    { killedPlayer: killedPlayer }
                );
                
                if (poisonResult.action === 'poison' && poisonResult.target) {
                    await this.addNightAction(witch.id, 'witch_poison', poisonResult.target.id);
                    await this.updatePlayer(witch.id, { witch_poison_used: true });
                    actionTaken = true;
                }
            }
        } catch (error) {
            console.error(`女巫 ${witch.name} AI决策失败，使用降级方案:`, error);
            
            // 降级到原有逻辑
            if (killedPlayer && !witch.witch_antidote_used) {
                const shouldSave = killedPlayer.role === 'prophet' ? Math.random() > 0.2 : Math.random() > 0.5;
                if (shouldSave) {
                    await this.addNightAction(witch.id, 'witch_save', killedPlayer.id);
                    await this.updatePlayer(witch.id, { witch_antidote_used: true });
                    actionTaken = true;
                }
            }
            
            if (!witch.witch_poison_used && Math.random() > 0.7) {
                const targets = alivePlayers.filter(p => p.id !== witch.id && p !== killedPlayer);
                if (targets.length > 0) {
                    const target = targets[Math.floor(Math.random() * targets.length)];
                    await this.addNightAction(witch.id, 'witch_poison', target.id);
                    await this.updatePlayer(witch.id, { witch_poison_used: true });
                    actionTaken = true;
                }
            }
        }
        
        // 女巫行动完成（具体选择后台记录，不显示）
        
        // 标记女巫行动完成
        this.witchActionCompleted = true;
    }
}