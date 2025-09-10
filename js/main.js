/**
 * 主要界面交互逻辑
 */

// 全局游戏实例
let game = null;

// DOM元素引用
const elements = {
    startGameBtn: null,
    resetGameBtn: null,
    showRecapBtn: null,
    recapModal: null,
    closeRecapBtn: null,
    
    // 夜晚行动按钮
    killSubmitBtn: null,
    checkSubmitBtn: null,
    witchSaveBtn: null,
    witchPoisonBtn: null,
    witchSkipBtn: null,
    
    // 白天行动按钮
    speechSubmitBtn: null,
    voteSubmitBtn: null
};

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    initializeElements();
    bindEventListeners();
    game = new WerewolfGame();
    
    console.log('狼人杀游戏初始化完成');
});

// 初始化DOM元素引用
function initializeElements() {
    elements.startGameBtn = document.getElementById('start-game-btn');
    elements.resetGameBtn = document.getElementById('reset-game-btn');
    elements.showRecapBtn = document.getElementById('show-recap-btn');
    elements.recapModal = document.getElementById('recap-modal');
    elements.closeRecapBtn = document.getElementById('close-recap');
    
    // 夜晚行动按钮
    elements.killSubmitBtn = document.getElementById('kill-submit');
    elements.checkSubmitBtn = document.getElementById('check-submit');
    elements.witchSaveBtn = document.getElementById('witch-save');
    elements.witchPoisonBtn = document.getElementById('witch-poison');
    elements.witchSkipBtn = document.getElementById('witch-skip');
    
    // 白天行动按钮
    elements.speechSubmitBtn = document.getElementById('speech-submit');
    elements.voteSubmitBtn = document.getElementById('vote-submit');
}

// 绑定事件监听器
function bindEventListeners() {
    // 控制按钮事件
    if (elements.startGameBtn) {
        elements.startGameBtn.addEventListener('click', handleStartGame);
    }
    
    if (elements.resetGameBtn) {
        elements.resetGameBtn.addEventListener('click', handleResetGame);
    }
    
    if (elements.showRecapBtn) {
        elements.showRecapBtn.addEventListener('click', handleShowRecap);
    }
    
    if (elements.closeRecapBtn) {
        elements.closeRecapBtn.addEventListener('click', handleCloseRecap);
    }

    // AI模型开关
    const aiModelToggle = document.getElementById('ai-model-toggle');
    const aiModelStatus = document.getElementById('ai-model-status');
    
    if (aiModelToggle) {
        aiModelToggle.addEventListener('change', function() {
            if (game) {
                game.useAIModel = this.checked;
                
                if (this.checked) {
                    aiModelStatus.innerHTML = '<span class="text-green-400">● AI模型已启用</span>';
                    console.log('AI模型已启用');
                } else {
                    aiModelStatus.innerHTML = '<span class="text-gray-400">● 使用简单AI逻辑</span>';
                    console.log('AI模型已禁用，使用简单AI逻辑');
                }
            }
        });
    }

    // AI连接测试
    const testAiBtn = document.getElementById('test-ai-btn');
    if (testAiBtn) {
        testAiBtn.addEventListener('click', async function() {
            if (!game || !game.aiService) {
                alert('游戏未初始化');
                return;
            }

            this.textContent = '测试中...';
            this.disabled = true;

            try {
                const testMessages = [
                    { role: 'system', content: '你是一个AI助手。' },
                    { role: 'user', content: '请简短回答：你好' }
                ];

                const response = await game.aiService.callAPI(testMessages);
                alert('AI连接成功！\n回复：' + response);
                aiModelStatus.innerHTML = '<span class="text-green-400">● AI模型连接正常</span>';
            } catch (error) {
                console.error('AI连接测试失败:', error);
                alert('AI连接失败：' + error.message);
                aiModelStatus.innerHTML = '<span class="text-red-400">● AI模型连接失败</span>';
            }

            this.textContent = '测试AI连接';
            this.disabled = false;
        });
    }

    // 夜晚行动事件
    if (elements.killSubmitBtn) {
        elements.killSubmitBtn.addEventListener('click', handleWerewolfKill);
    }
    
    if (elements.checkSubmitBtn) {  
        elements.checkSubmitBtn.addEventListener('click', handleProphetCheck);
    }
    
    if (elements.witchSaveBtn) {
        elements.witchSaveBtn.addEventListener('click', handleWitchSave);
    }
    
    if (elements.witchPoisonBtn) {
        elements.witchPoisonBtn.addEventListener('click', handleWitchPoison);
    }
    
    if (elements.witchSkipBtn) {
        elements.witchSkipBtn.addEventListener('click', handleWitchSkip);
    }

    // 白天行动事件
    if (elements.speechSubmitBtn) {
        elements.speechSubmitBtn.addEventListener('click', handleSpeechSubmit);
    }
    
    if (elements.voteSubmitBtn) {
        elements.voteSubmitBtn.addEventListener('click', handleVoteSubmit);
    }

    // 模态框点击外部关闭
    if (elements.recapModal) {
        elements.recapModal.addEventListener('click', function(e) {
            if (e.target === elements.recapModal) {
                handleCloseRecap();
            }
        });
    }
}

// 处理开始游戏
async function handleStartGame() {
    if (game.isProcessing) return;
    
    try {
        elements.startGameBtn.disabled = true;
        elements.startGameBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>初始化中...';
        
        const success = await game.initGame();
        
        if (success) {
            elements.startGameBtn.style.display = 'none';
            game.logMessage('点击下方按钮开始第一个夜晚', 'system');
            
            // 显示开始夜晚按钮
            const startNightBtn = document.createElement('button');
            startNightBtn.className = 'bg-indigo-600 hover:bg-indigo-700 px-6 py-3 rounded-lg font-semibold transition-colors';
            startNightBtn.innerHTML = '<i class="fas fa-moon mr-2"></i>开始夜晚';
            startNightBtn.onclick = () => {
                game.startNight();
                startNightBtn.remove();
            };
            
            document.querySelector('#control-panel .flex').appendChild(startNightBtn);
        }
    } catch (error) {
        console.error('开始游戏失败:', error);
        game.logMessage('开始游戏失败，请重试', 'system');
    } finally {
        elements.startGameBtn.disabled = false;
        elements.startGameBtn.innerHTML = '<i class="fas fa-play mr-2"></i>开始游戏';
    }
}

// 处理重置游戏
async function handleResetGame() {
    if (confirm('确定要重置游戏吗？所有进度将会丢失。')) {
        try {
            elements.resetGameBtn.disabled = true;
            elements.resetGameBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>重置中...';
            
            await game.resetGame();
            
            // 恢复开始游戏按钮
            elements.startGameBtn.style.display = 'inline-block';
            
            // 移除可能存在的开始夜晚按钮
            const startNightBtn = document.querySelector('button[onclick*="startNight"]');
            if (startNightBtn) {
                startNightBtn.remove();
            }
            
        } catch (error) {
            console.error('重置游戏失败:', error);
            game.logMessage('重置游戏失败', 'system');
        } finally {
            elements.resetGameBtn.disabled = false;
            elements.resetGameBtn.innerHTML = '<i class="fas fa-redo mr-2"></i>重置游戏';
        }
    }
}

// 处理显示复盘
async function handleShowRecap() {
    try {
        await generateRecap();
        elements.recapModal.style.display = 'flex';
        document.body.style.overflow = 'hidden'; // 防止背景滚动
    } catch (error) {
        console.error('显示复盘失败:', error);
        game.logMessage('复盘加载失败', 'system');
    }
}

// 处理关闭复盘
function handleCloseRecap() {
    elements.recapModal.style.display = 'none';
    document.body.style.overflow = 'auto';
}

// 处理狼人击杀
async function handleWerewolfKill() {
    const targetId = document.getElementById('kill-target').value;
    if (!targetId) {
        alert('请选择击杀目标');
        return;
    }

    try {
        elements.killSubmitBtn.disabled = true;
        elements.killSubmitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>提交中...';
        
        await game.addNightAction(game.userPlayer.id, 'werewolf_kill', targetId);
        
        const target = game.getPlayer(targetId);
        game.logMessage(`你选择击杀 ${target.name}`, 'night');
        
        // 隐藏狼人行动界面
        document.getElementById('werewolf-action').style.display = 'none';
        
        // 更新界面状态
        await game.updateUI();
        
        // 允许进入下一阶段
        game.forceNextPhase = true;
        
    } catch (error) {
        console.error('提交击杀行动失败:', error);
        alert('提交行动失败，请重试');
    } finally {
        elements.killSubmitBtn.disabled = false;
        elements.killSubmitBtn.innerHTML = '确认击杀';
    }
}

// 处理预言家查验
async function handleProphetCheck() {
    const targetId = document.getElementById('check-target').value;
    if (!targetId) {
        alert('请选择查验目标');
        return;
    }

    try {
        elements.checkSubmitBtn.disabled = true;
        elements.checkSubmitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>查验中...';
        
        const target = game.getPlayer(targetId);
        const result = target.role === 'werewolf' ? '狼人' : '好人';
        
        await game.addNightAction(game.userPlayer.id, 'prophet_check', targetId, result);
        
        game.logMessage(`你查验了 ${target.name}，结果是：${result}`, 'night');
        
        // 隐藏预言家行动界面
        document.getElementById('prophet-action').style.display = 'none';
        
        // 更新界面状态
        await game.updateUI();
        
        // 允许进入下一阶段
        game.forceNextPhase = true;
        
    } catch (error) {
        console.error('提交查验行动失败:', error);
        alert('查验失败，请重试');
    } finally {
        elements.checkSubmitBtn.disabled = false;
        elements.checkSubmitBtn.innerHTML = '确认查验';
    }
}

// 处理女巫救人
async function handleWitchSave() {
    try {
        elements.witchSaveBtn.disabled = true;
        elements.witchSaveBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>使用中...';
        
        const killedPlayer = await game.getKilledPlayerTonight();
        if (killedPlayer) {
            await game.addNightAction(game.userPlayer.id, 'witch_save', killedPlayer.id);
            await game.updatePlayer(game.userPlayer.id, { witch_antidote_used: true });
            
            game.logMessage(`你使用解药救了 ${killedPlayer.name}`, 'night');
        }
        
        // 隐藏女巫行动界面
        document.getElementById('witch-action').style.display = 'none';
        
        // 更新界面状态
        await game.updateUI();
        
        // 标记女巫行动完成
        game.witchActionCompleted = true;
        game.forceNextPhase = true;
        
    } catch (error) {
        console.error('使用解药失败:', error);
        alert('使用解药失败');
    } finally {
        elements.witchSaveBtn.disabled = false;
        elements.witchSaveBtn.innerHTML = '使用解药救人';
    }
}

// 处理女巫毒杀
async function handleWitchPoison() {
    const targetId = document.getElementById('poison-target').value;
    if (!targetId) {
        alert('请选择毒杀目标');
        return;
    }

    try {
        elements.witchPoisonBtn.disabled = true;
        elements.witchPoisonBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>使用中...';
        
        await game.addNightAction(game.userPlayer.id, 'witch_poison', targetId);
        await game.updatePlayer(game.userPlayer.id, { witch_poison_used: true });
        
        const target = game.getPlayer(targetId);
        game.logMessage(`你使用毒药毒杀了 ${target.name}`, 'night');
        
        // 隐藏女巫行动界面
        document.getElementById('witch-action').style.display = 'none';
        
        // 标记女巫行动完成
        game.witchActionCompleted = true;
        game.forceNextPhase = true;
        
    } catch (error) {
        console.error('使用毒药失败:', error);
        alert('使用毒药失败');
    } finally {
        elements.witchPoisonBtn.disabled = false;
        elements.witchPoisonBtn.innerHTML = '使用毒药';
    }
}

// 处理女巫跳过行动
function handleWitchSkip() {
    game.logMessage('你选择跳过夜晚行动', 'night');
    document.getElementById('witch-action').style.display = 'none';
    
    // 标记女巫行动完成，允许进入下一阶段
    game.witchActionCompleted = true;
    game.forceNextPhase = true;
}

// 处理发言提交
async function handleSpeechSubmit() {
    const content = document.getElementById('speech-input').value.trim();
    if (!content) {
        alert('请输入发言内容');
        return;
    }

    try {
        elements.speechSubmitBtn.disabled = true;
        elements.speechSubmitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>提交中...';
        
        await game.submitSpeech(game.userPlayer.id, content);
        
        // 清空输入框并隐藏发言界面
        document.getElementById('speech-input').value = '';
        document.getElementById('day-speech').style.display = 'none';
        
    } catch (error) {
        console.error('提交发言失败:', error);
        alert('提交发言失败');
    } finally {
        elements.speechSubmitBtn.disabled = false;
        elements.speechSubmitBtn.innerHTML = '提交发言';
    }
}

// 处理投票提交
async function handleVoteSubmit() {
    const targetId = document.getElementById('vote-target').value;
    if (!targetId) {
        alert('请选择投票目标');
        return;
    }

    try {
        elements.voteSubmitBtn.disabled = true;
        elements.voteSubmitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>投票中...';
        
        await game.submitVote(game.userPlayer.id, targetId);
        
        // 隐藏投票界面
        document.getElementById('day-voting').style.display = 'none';
        
    } catch (error) {
        console.error('提交投票失败:', error);
        alert('投票失败');
    } finally {
        elements.voteSubmitBtn.disabled = false;
        elements.voteSubmitBtn.innerHTML = '确认投票';
    }
}

// 生成复盘内容
async function generateRecap() {
    if (!game || !game.gameId) {
        console.error('复盘失败：游戏对象或游戏ID不存在', { game: !!game, gameId: game?.gameId });
        document.getElementById('recap-content').innerHTML = '<p class="text-red-400">❌ 没有游戏数据可供复盘</p>';
        return;
    }

    console.log('开始生成复盘，游戏ID:', game.gameId);

    try {
        // 显示加载状态
        const recapContent = document.getElementById('recap-content');
        recapContent.innerHTML = '<div class="text-center"><p class="text-blue-400">📊 正在加载复盘数据...</p></div>';

        // 获取所有相关数据，包括玩家数据
        console.log('开始获取复盘数据...');
        const requests = [
            fetch(`tables/game_logs?search=${game.gameId}&limit=1000`),
            fetch(`tables/speeches?search=${game.gameId}&limit=1000`),
            fetch(`tables/votes?search=${game.gameId}&limit=1000`),
            fetch(`tables/night_actions?search=${game.gameId}&limit=1000`),
            fetch(`tables/players?search=${game.gameId}&limit=10`)  // 添加玩家数据获取
        ];

        const responses = await Promise.all(requests);
        
        // 检查所有请求是否成功
        for (let i = 0; i < responses.length; i++) {
            if (!responses[i].ok) {
                throw new Error(`请求失败: ${['游戏日志', '发言记录', '投票记录', '夜晚行动', '玩家数据'][i]} (状态: ${responses[i].status})`);
            }
        }

        const [gameLogsData, speechesData, votesData, nightActionsData, playersData] = await Promise.all(
            responses.map(r => r.json())
        );

        // 获取当前游戏的玩家数据
        const gamePlayers = playersData.data.filter(p => p.game_id === game.gameId);
        
        // 创建玩家查找映射
        const playerMap = {};
        gamePlayers.forEach(player => {
            playerMap[player.id] = player;
        });

        // 统计有效数据
        const validSpeeches = speechesData.data.filter(s => playerMap[s.player_id]);
        const validVotes = votesData.data.filter(v => playerMap[v.voter_id] && playerMap[v.target_id]);
        const validNightActions = nightActionsData.data.filter(a => playerMap[a.actor_id] && (a.target_id ? playerMap[a.target_id] : true));

        console.log('复盘数据统计:', {
            gameLogs: gameLogsData.data?.length || 0,
            speeches: {
                total: speechesData.data?.length || 0,
                valid: validSpeeches.length,
                filtered: (speechesData.data?.length || 0) - validSpeeches.length
            },
            votes: {
                total: votesData.data?.length || 0,
                valid: validVotes.length,
                filtered: (votesData.data?.length || 0) - validVotes.length
            },
            nightActions: {
                total: nightActionsData.data?.length || 0,
                valid: validNightActions.length,
                filtered: (nightActionsData.data?.length || 0) - validNightActions.length
            },
            players: gamePlayers.length
        });

        // 验证数据结构
        if (!gameLogsData.data || !speechesData.data || !votesData.data || !nightActionsData.data || !playersData.data) {
            throw new Error('数据格式错误：某些数据集缺少data字段');
        }

        console.log('复盘玩家数据:', gamePlayers.map(p => ({id: p.id, name: p.name, role: p.role})));

        recapContent.innerHTML = generateRecapHTML(
            gameLogsData.data,
            speechesData.data,
            votesData.data,
            nightActionsData.data,
            gamePlayers  // 传入正确的玩家数据
        );

        console.log('复盘内容生成完成');

    } catch (error) {
        console.error('生成复盘失败:', error);
        const errorMsg = error.message || '未知错误';
        document.getElementById('recap-content').innerHTML = `
            <div class="text-center text-red-400 p-6">
                <h3 class="text-lg font-semibold mb-2">❌ 复盘数据加载失败</h3>
                <p class="text-sm mb-4">错误信息：${errorMsg}</p>
                <button onclick="generateRecap()" class="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded">
                    🔄 重试加载
                </button>
            </div>
        `;
    }
}

// 生成复盘HTML内容
function generateRecapHTML(gameLogs, speeches, votes, nightActions, players) {
    try {
        let html = '';

        // 验证必要数据
        if (!players || !Array.isArray(players)) {
            throw new Error('玩家数据无效');
        }

        // 创建玩家查找映射以提高性能
        const playerMap = {};
        players.forEach(player => {
            playerMap[player.id] = player;
        });

        console.log('玩家映射创建完成:', Object.keys(playerMap).length, '个玩家');

        // 游戏基本信息
        html += `
            <div class="recap-section">
                <h3 class="text-xl font-semibold mb-4 text-yellow-400">
                    <i class="fas fa-info-circle mr-2"></i>游戏基本信息
                </h3>
                <div class="recap-players">
        `;

        // 显示所有玩家身份
        players.forEach(player => {
            const roleNames = {
                werewolf: '狼人',
                prophet: '预言家',
                witch: '女巫',
                villager: '村民'
            };
            
            // 安全地检查获胜者
            const gameWinner = game.currentGame?.winner;
            const isWinner = gameWinner ? 
                ((gameWinner === 'werewolf' && player.role === 'werewolf') ||
                 (gameWinner === 'villager' && player.role !== 'werewolf')) : false;

            html += `
                <div class="recap-player-card ${isWinner ? 'winner' : ''}">
                    <h4 class="font-semibold">${player.name || '未知玩家'}</h4>
                    <p class="role-${player.role}">${roleNames[player.role] || player.role}</p>
                    <p class="text-sm ${player.is_alive ? 'text-green-400' : 'text-red-400'}">
                        ${player.is_alive ? '存活' : '死亡'}
                    </p>
                    ${player.is_user ? '<p class="text-yellow-400 text-sm mt-1">👤 真人玩家</p>' : ''}
                </div>
            `;
        });

        // 游戏结果信息
        const gameResult = game.currentGame?.winner;
        const resultText = gameResult ? 
            `${gameResult === 'werewolf' ? '狼人' : '村民'}阵营获胜` : 
            '游戏进行中';

        html += `
                </div>
                <div class="mt-4 p-3 bg-gray-600 rounded">
                    <p><strong>游戏结果：</strong>${resultText}</p>
                    <p><strong>游戏天数：</strong>共${game.dayCount || 1}天</p>
                </div>
            </div>
        `;

        // 按天显示详细信息
        const totalDays = game.dayCount || 1;
        for (let day = 1; day <= totalDays; day++) {
            html += generateDayRecap(day, speeches, votes, nightActions, playerMap);
        }

        return html;
        
    } catch (error) {
        console.error('生成复盘HTML失败:', error);
        return `
            <div class="text-center text-red-400 p-6">
                <h3 class="text-lg font-semibold mb-2">❌ 复盘内容生成失败</h3>
                <p class="text-sm">错误信息：${error.message}</p>
            </div>
        `;
    }
}

// 生成单天复盘内容
function generateDayRecap(day, speeches, votes, nightActions, playerMap) {
    try {
        let html = `
            <div class="recap-section">
                <h3 class="text-xl font-semibold mb-4 text-blue-400">
                    <i class="fas fa-calendar-day mr-2"></i>第${day}天
                </h3>
        `;

        // 创建玩家查找函数
        const getPlayerById = (playerId) => {
            return playerMap[playerId] || null;
        };

        // 夜晚行动 - 过滤掉无效记录
        const dayNightActions = nightActions.filter(action => {
            if (action.day_count !== day) return false;
            // 验证行动者和目标是否存在
            const actor = getPlayerById(action.actor_id);
            const target = action.target_id ? getPlayerById(action.target_id) : true; // 有些行动可能没有目标
            return actor && target;
        });
        
        if (dayNightActions.length > 0) {
            html += `
                <div class="mb-6 p-4 bg-gray-600 rounded recap-night">
                    <h4 class="text-lg font-semibold mb-3 text-purple-400">
                        <i class="fas fa-moon mr-2"></i>夜晚行动
                    </h4>
            `;

            dayNightActions.forEach(action => {
                const actor = getPlayerById(action.actor_id);
                const target = getPlayerById(action.target_id);
                
                // 由于前面已经过滤，这里actor应该总是存在的
                const actorName = actor.name;
                const targetName = target ? target.name : '(无目标)';
                
                let actionText = '';
                switch (action.action_type) {
                    case 'werewolf_kill':
                        actionText = `${actorName} 选择击杀 ${targetName}`;
                        break;
                    case 'prophet_check':
                        actionText = `${actorName} 查验了 ${targetName}，结果：${action.result || '未知'}`;
                        break;
                    case 'witch_save':
                        actionText = `${actorName} 使用解药救了 ${targetName}`;
                        break;
                    case 'witch_poison':
                        actionText = `${actorName} 使用毒药毒杀了 ${targetName}`;
                        break;
                    default:
                        actionText = `${actorName} 执行了 ${action.action_type} 对 ${targetName}`;
                }
                
                html += `<p class="mb-2">• ${actionText}</p>`;
            });

            html += `</div>`;
        }

        // 白天发言 - 过滤掉无效记录
        const daySpeeches = speeches.filter(speech => {
            if (speech.day_count !== day) return false;
            // 验证发言者是否存在
            const speaker = getPlayerById(speech.player_id);
            return !!speaker;
        });
        
        if (daySpeeches.length > 0) {
            html += `
                <div class="mb-6 p-4 bg-gray-600 rounded recap-day">
                    <h4 class="text-lg font-semibold mb-3 text-yellow-400">
                        <i class="fas fa-comments mr-2"></i>白天发言
                    </h4>
            `;

            daySpeeches.forEach(speech => {
                const speaker = getPlayerById(speech.player_id);
                
                // 由于前面已经过滤，speaker应该总是存在的
                const speakerName = speaker.name;
                const timestamp = speech.timestamp ? new Date(speech.timestamp).toLocaleTimeString() : '未知时间';
                
                html += `
                    <div class="mb-3 p-3 bg-gray-700 rounded">
                        <div class="flex justify-between items-start mb-2">
                            <strong class="text-green-400">${speakerName}</strong>
                            <span class="text-gray-400 text-sm">${timestamp}</span>
                        </div>
                        <p class="text-gray-200">${speech.content || '(空发言)'}</p>
                    </div>
                `;
            });

            html += `</div>`;
        }

        // 投票结果 - 过滤掉无效记录
        const dayVotes = votes.filter(vote => {
            if (vote.day_count !== day) return false;
            // 验证投票者和目标是否存在
            const voter = getPlayerById(vote.voter_id);
            const target = getPlayerById(vote.target_id);
            return voter && target;
        });
        
        if (dayVotes.length > 0) {
            html += `
                <div class="mb-6 p-4 bg-gray-600 rounded recap-day">
                    <h4 class="text-lg font-semibold mb-3 text-red-400">
                        <i class="fas fa-vote-yea mr-2"></i>投票结果
                    </h4>
            `;

            // 统计投票
            const voteCount = {};
            const voteDetails = [];
            
            dayVotes.forEach(vote => {
                const voter = getPlayerById(vote.voter_id);
                const target = getPlayerById(vote.target_id);
                
                // 由于前面已经过滤，voter和target应该总是存在的
                const voterName = voter.name;
                const targetName = target.name;
                
                voteCount[targetName] = (voteCount[targetName] || 0) + 1;
                voteDetails.push(`${voterName} → ${targetName}`);
            });

            // 显示投票详情
            html += '<div class="mb-3">';
            voteDetails.forEach(detail => {
                html += `<p class="mb-1">• ${detail}</p>`;
            });
            html += '</div>';

            // 显示投票统计
            html += '<div class="p-3 bg-gray-700 rounded">';
            html += '<p class="font-semibold mb-2">票数统计：</p>';
            Object.entries(voteCount).forEach(([playerName, count]) => {
                html += `<p>• ${playerName}: ${count}票</p>`;
            });
            html += '</div>';

            html += `</div>`;
        }

        html += `</div>`;
        return html;
        
    } catch (error) {
        console.error(`生成第${day}天复盘失败:`, error);
        return `
            <div class="recap-section">
                <h3 class="text-xl font-semibold mb-4 text-red-400">
                    <i class="fas fa-exclamation-triangle mr-2"></i>第${day}天数据加载失败
                </h3>
                <p class="text-gray-400">错误信息：${error.message}</p>
            </div>
        `;
    }
}

// 工具函数：格式化时间
function formatTimestamp(timestamp) {
    return new Date(timestamp).toLocaleString('zh-CN');
}

// 工具函数：获取角色中文名
function getRoleDisplayName(role) {
    const roleNames = {
        werewolf: '狼人',
        prophet: '预言家',
        witch: '女巫',
        villager: '村民'
    };
    return roleNames[role] || '未知';
}

// 键盘快捷键支持
document.addEventListener('keydown', function(e) {
    // ESC键关闭模态框
    if (e.key === 'Escape' && elements.recapModal.style.display === 'flex') {
        handleCloseRecap();
    }
    
    // Enter键快速提交（在相应的输入框获得焦点时）
    if (e.key === 'Enter' && !e.shiftKey) {
        const activeElement = document.activeElement;
        
        if (activeElement.id === 'speech-input' && !elements.speechSubmitBtn.disabled) {
            e.preventDefault();
            handleSpeechSubmit();
        }
    }
});

// 页面可见性变化处理（防止用户切换标签页时错过重要信息）
document.addEventListener('visibilitychange', function() {
    if (!document.hidden && game && game.currentPhase !== 'init' && game.currentPhase !== 'ended') {
        // 页面重新获得焦点时，更新UI
        setTimeout(() => {
            game.updateUI();
        }, 500);
    }
});

// 网络错误处理
window.addEventListener('online', function() {
    console.log('网络连接已恢复');
    if (game) {
        game.logMessage('网络连接已恢复', 'system');
    }
});

window.addEventListener('offline', function() {
    console.log('网络连接已断开');
    if (game) {
        game.logMessage('网络连接已断开，请检查网络状态', 'system');
    }
});

// 导出全局函数供HTML调用
window.game = game;
window.handleStartGame = handleStartGame;
window.handleResetGame = handleResetGame;
// 暴露全局函数
window.handleShowRecap = handleShowRecap;
window.generateRecap = generateRecap;