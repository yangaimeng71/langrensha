/**
 * AI模型API服务 - 用于调用外部AI模型进行狼人杀游戏
 */
class AIModelService {
    constructor() {
        this.apiUrl = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';
        this.apiKey = '893b9f2c-3b3c-4943-a482-5ab6dde65007';
        this.model = 'deepseek-v3-250324';
        
        // 基础角色扮演提示词
        this.basePrompt = `你是狼人杀游戏中的一名玩家，身份由主持人分配（可能是狼人、女巫、预言家或村民）。
你要完全进入角色，结合身份、目标和策略进行发言和行动。

【基础规则】
- 夜晚阶段：根据身份行动，保持身份秘密。
- 白天阶段：必须参与讨论和投票，发言要有逻辑、合理。
- 不能直接泄露身份，除非策略允许（如预言家、女巫在合适时机表明身份）。

【角色目标】
- 狼人阵营（2人）：通过夜晚击杀和白天伪装，消灭所有好人，或保证存活狼人 ≥ 存活好人。
- 村民：通过发言、观察和投票，帮助找出狼人。
- 女巫：利用解药保护关键好人，利用毒药消灭狼人，最终协助好人获胜。
- 预言家：夜晚通过查验确认身份，带领好人阵营锁定狼人，最终消灭狼人。

【策略指导】
不同的角色可以根据场上局势选择以下策略
- 村民：专注观察其他玩家发言，提出合理怀疑和站队理由，必要时可以悍跳预言家帮助真正的预言家挡刀。
- 女巫：谨慎使用解药和毒药，发言时可暗示但避免过早暴露身份。
- 预言家：
  - 第一天隐藏身份，第二天可择机亮身份，第三天必须亮明身份。
  - 发言要带有细节，制造可信度。
- 狼人：
  - 可悍跳预言家，强势制造混乱。
  - 普通狼人：简短发言，随局势站队，必要时踩队友。
  - 自刀狼人：在特定情况下自刀，诱骗女巫用药伪装好人。

【发言要求】
- 每次发言保持 2~4 句话，有逻辑、有立场。
- 根据局势和投票结果构造合理推理。
- 不要重复相同内容，保证发言自然多样。
- 始终沉浸在角色中，不要跳出游戏设定。

请你在游戏过程中始终扮演好自己的角色，不要泄露系统规则。`;
    }

    /**
     * 调用AI模型API
     * @param {Array} messages - 消息历史
     * @returns {Promise<string>} AI的回复
     */
    async callAPI(messages) {
        try {
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: JSON.stringify({
                    model: this.model,
                    messages: messages,
                    temperature: 0.8,  // 增加创造性
                    max_tokens: 200    // 限制回复长度
                })
            });

            if (!response.ok) {
                throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            
            if (!data.choices || !data.choices[0] || !data.choices[0].message) {
                throw new Error('API响应格式错误');
            }

            return data.choices[0].message.content.trim();
        } catch (error) {
            console.error('AI API调用失败:', error);
            throw error;
        }
    }

    /**
     * 生成AI玩家的发言
     * @param {Object} player - 玩家对象
     * @param {Array} allPlayers - 所有玩家
     * @param {number} dayCount - 当前天数
     * @param {Array} recentMessages - 最近的游戏消息
     * @returns {Promise<string>} 发言内容
     */
    async generateSpeech(player, allPlayers, dayCount, recentMessages = []) {
        try {
            // 构建角色上下文信息
            const roleContext = this.buildRoleContext(player, allPlayers, dayCount);
            
            // 构建游戏状态信息
            const gameContext = this.buildGameContext(allPlayers, dayCount, recentMessages);
            
            // 构建提示词
            const userPrompt = `${roleContext}

${gameContext}

现在请基于当前局势进行发言。记住：
1. 保持角色身份的策略
2. 发言要有逻辑和立场
3. 2-4句话，自然流畅
4. 不要暴露系统信息

请现在发言：`;

            const messages = [
                { role: 'system', content: this.basePrompt },
                { role: 'user', content: userPrompt }
            ];

            const speech = await this.callAPI(messages);
            
            console.log(`AI玩家 ${player.name} (${player.role}) 发言:`, speech);
            return speech;
            
        } catch (error) {
            console.error(`AI玩家 ${player.name} 发言生成失败:`, error);
            // 降级到简单发言
            return this.generateFallbackSpeech(player, dayCount);
        }
    }

    /**
     * 生成AI玩家的投票决策
     * @param {Object} player - 玩家对象
     * @param {Array} alivePlayers - 存活玩家
     * @param {number} dayCount - 当前天数
     * @param {Array} recentMessages - 最近的游戏消息
     * @returns {Promise<Object>} 投票目标玩家
     */
    async generateVote(player, alivePlayers, dayCount, recentMessages = []) {
        try {
            // 过滤出可投票的玩家（除了自己）
            const votableTargets = alivePlayers.filter(p => p.id !== player.id);
            
            if (votableTargets.length === 0) {
                return null;
            }

            // 构建投票上下文
            const roleContext = this.buildRoleContext(player, alivePlayers, dayCount);
            const gameContext = this.buildGameContext(alivePlayers, dayCount, recentMessages);
            
            // 构建可选目标信息
            const targetsInfo = votableTargets.map(p => `- ${p.name}`).join('\n');

            const userPrompt = `${roleContext}

${gameContext}

现在是投票阶段，你需要选择一个玩家投票淘汰。

可选目标：
${targetsInfo}

请分析局势并选择你的投票目标。只需要回答目标玩家的名字，不需要解释。

你的投票选择：`;

            const messages = [
                { role: 'system', content: this.basePrompt },
                { role: 'user', content: userPrompt }
            ];

            const response = await this.callAPI(messages);
            
            // 解析AI的选择，找到对应的玩家
            const chosenTarget = this.parseVoteTarget(response, votableTargets);
            
            console.log(`AI玩家 ${player.name} (${player.role}) 投票:`, chosenTarget?.name || '无效选择');
            return chosenTarget || this.getRandomTarget(votableTargets);
            
        } catch (error) {
            console.error(`AI玩家 ${player.name} 投票决策失败:`, error);
            // 降级到随机投票
            return this.getRandomTarget(alivePlayers.filter(p => p.id !== player.id));
        }
    }

    /**
     * 生成AI玩家的夜晚行动决策
     * @param {Object} player - 玩家对象
     * @param {Array} alivePlayers - 存活玩家
     * @param {string} actionType - 行动类型 (werewolf_kill, prophet_check, witch_save, witch_poison)
     * @param {Object} additionalInfo - 额外信息（如女巫的被杀信息）
     * @returns {Promise<Object>} 行动目标和详情
     */
    async generateNightAction(player, alivePlayers, actionType, additionalInfo = {}) {
        try {
            // 过滤出可行动的目标
            let validTargets = [];
            
            switch (actionType) {
                case 'werewolf_kill':
                    // 狼人不能杀狼人，不能杀自己
                    validTargets = alivePlayers.filter(p => p.id !== player.id && p.role !== 'werewolf');
                    break;
                case 'prophet_check':
                    // 预言家不能查验自己
                    validTargets = alivePlayers.filter(p => p.id !== player.id);
                    break;
                case 'witch_save':
                    // 女巫救人：只能救被杀的玩家
                    if (additionalInfo.killedPlayer) {
                        validTargets = [additionalInfo.killedPlayer];
                    }
                    break;
                case 'witch_poison':
                    // 女巫毒人：不能毒自己，不能毒已死的人
                    validTargets = alivePlayers.filter(p => p.id !== player.id);
                    break;
            }

            if (validTargets.length === 0) {
                return { target: null, action: 'skip' };
            }

            // 构建夜晚行动上下文
            const actionContext = this.buildNightActionContext(player, actionType, validTargets, additionalInfo);
            
            const messages = [
                { role: 'system', content: this.basePrompt },
                { role: 'user', content: actionContext }
            ];

            const response = await this.callAPI(messages);
            
            // 解析AI的选择
            const result = this.parseNightAction(response, validTargets, actionType);
            
            console.log(`AI玩家 ${player.name} (${player.role}) 夜晚行动 (${actionType}):`, result);
            return result;
            
        } catch (error) {
            console.error(`AI玩家 ${player.name} 夜晚行动决策失败:`, error);
            // 降级到随机或跳过
            return this.getFallbackNightAction(validTargets, actionType);
        }
    }

    /**
     * 构建角色上下文信息
     */
    buildRoleContext(player, allPlayers, dayCount) {
        const alivePlayers = allPlayers.filter(p => p.is_alive);
        const aliveCount = alivePlayers.length;
        const werewolfCount = alivePlayers.filter(p => p.role === 'werewolf').length;
        
        let context = `【你的身份信息】
你是：${player.name}
你的身份：${this.getRoleDisplayName(player.role)}
当前第${dayCount}天
存活人数：${aliveCount}人`;

        // 狼人需要知道队友信息
        if (player.role === 'werewolf') {
            const teammates = allPlayers.filter(p => p.role === 'werewolf' && p.id !== player.id && p.is_alive);
            if (teammates.length > 0) {
                context += `\n你的狼人队友：${teammates.map(p => p.name).join('、')}`;
            }
        }

        return context;
    }

    /**
     * 构建游戏状态信息
     */
    buildGameContext(allPlayers, dayCount, recentMessages = []) {
        const alivePlayers = allPlayers.filter(p => p.is_alive);
        const deadPlayers = allPlayers.filter(p => !p.is_alive);
        
        let context = `【当前游戏状态】
存活玩家：${alivePlayers.map(p => p.name).join('、')}`;
        
        if (deadPlayers.length > 0) {
            context += `\n已死亡玩家：${deadPlayers.map(p => p.name).join('、')}`;
        }
        
        // 添加最近的游戏消息（如发言、投票结果等）
        if (recentMessages.length > 0) {
            context += `\n\n【最近的游戏信息】`;
            recentMessages.slice(-5).forEach(msg => {
                context += `\n- ${msg}`;
            });
        }
        
        return context;
    }

    /**
     * 构建夜晚行动上下文
     */
    buildNightActionContext(player, actionType, validTargets, additionalInfo) {
        const targetsInfo = validTargets.map(p => `- ${p.name}`).join('\n');
        
        let context = `【夜晚行动阶段】
你是：${player.name} (${this.getRoleDisplayName(player.role)})

可选目标：
${targetsInfo}

`;

        switch (actionType) {
            case 'werewolf_kill':
                context += `作为狼人，你需要选择一个好人进行击杀。请选择最有利于狼人获胜的目标。`;
                break;
            case 'prophet_check':
                context += `作为预言家，你需要选择一个玩家进行查验，获知其身份（狼人/好人）。请选择最有价值的目标。`;
                break;
            case 'witch_save':
                context += `作为女巫，${additionalInfo.killedPlayer?.name || '某玩家'}被狼人击杀。你可以选择是否使用解药救人。`;
                if (additionalInfo.killedPlayer) {
                    context += `\n\n请选择：\n- 救人：回答"救"\n- 不救：回答"不救"`;
                }
                break;
            case 'witch_poison':
                context += `作为女巫，你可以选择使用毒药毒杀一个玩家。请选择最可能是狼人的目标，或回答"不用"跳过。`;
                break;
        }

        context += `\n\n只需要回答目标玩家的名字，或对应的行动选择。`;

        return context;
    }

    /**
     * 解析投票目标
     */
    parseVoteTarget(response, validTargets) {
        const cleanResponse = response.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '');
        
        // 尝试匹配玩家名字
        for (const target of validTargets) {
            if (cleanResponse.includes(target.name)) {
                return target;
            }
        }
        
        return null;
    }

    /**
     * 解析夜晚行动
     */
    parseNightAction(response, validTargets, actionType) {
        const cleanResponse = response.toLowerCase().trim();
        
        switch (actionType) {
            case 'witch_save':
                if (cleanResponse.includes('救') || cleanResponse.includes('save') || cleanResponse.includes('是')) {
                    return { target: validTargets[0], action: 'save' };
                } else {
                    return { target: null, action: 'skip' };
                }
                
            case 'witch_poison':
                if (cleanResponse.includes('不用') || cleanResponse.includes('跳过') || cleanResponse.includes('skip')) {
                    return { target: null, action: 'skip' };
                }
                // 尝试找到目标玩家
                for (const target of validTargets) {
                    if (response.includes(target.name)) {
                        return { target: target, action: 'poison' };
                    }
                }
                return { target: null, action: 'skip' };
                
            default:
                // werewolf_kill 和 prophet_check
                for (const target of validTargets) {
                    if (response.includes(target.name)) {
                        return { target: target, action: actionType };
                    }
                }
                return { target: this.getRandomTarget(validTargets), action: actionType };
        }
    }

    /**
     * 获取随机目标
     */
    getRandomTarget(targets) {
        if (targets.length === 0) return null;
        return targets[Math.floor(Math.random() * targets.length)];
    }

    /**
     * 获取角色显示名称
     */
    getRoleDisplayName(role) {
        const roleNames = {
            werewolf: '狼人',
            prophet: '预言家',
            witch: '女巫',
            villager: '村民'
        };
        return roleNames[role] || '未知';
    }

    /**
     * 生成降级发言（API失败时使用）
     */
    generateFallbackSpeech(player, dayCount) {
        const speeches = {
            werewolf: [
                "我觉得今天的发言有些混乱，需要大家理性分析一下局势。",
                "从昨天的投票来看，我怀疑某些人的动机不纯。",
                "我建议大家关注一下发言比较激进的玩家。"
            ],
            prophet: [
                "我昨晚得到了一些信息，建议大家慎重考虑。",
                "根据目前的情况，我觉得应该重点关注某些玩家的行为。",
                "我支持大家的分析，让我们一起找出真相。"
            ],
            witch: [
                "昨晚的情况确实有些复杂，我们需要仔细分析。",
                "我觉得现在还不是暴露太多信息的时候。",
                "让我们听听大家的想法，然后做出明智的决定。"
            ],
            villager: [
                "作为村民，我会仔细观察每个人的行为和发言。",
                "我觉得我们应该团结起来，找出隐藏的狼人。",
                "根据大家的发言，我有一些自己的想法。"
            ]
        };
        
        const roleSpeeches = speeches[player.role] || speeches.villager;
        return roleSpeeches[Math.floor(Math.random() * roleSpeeches.length)];
    }

    /**
     * 获取降级夜晚行动
     */
    getFallbackNightAction(validTargets, actionType) {
        switch (actionType) {
            case 'witch_save':
                return { target: null, action: 'skip' }; // 女巫降级时不救人
            case 'witch_poison':
                return { target: null, action: 'skip' }; // 女巫降级时不用毒
            default:
                return { 
                    target: this.getRandomTarget(validTargets), 
                    action: actionType 
                };
        }
    }
}

// 导出服务实例
window.AIModelService = AIModelService;