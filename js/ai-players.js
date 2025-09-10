/**
 * AI玩家逻辑
 * 为不同身份的AI玩家生成发言和投票策略
 */

class AIPlayers {
    // 生成AI发言
    static async generateSpeech(player, allPlayers, dayCount) {
        const alivePlayers = allPlayers.filter(p => p.is_alive);
        const deadPlayers = allPlayers.filter(p => !p.is_alive);
        
        // 基于身份生成不同的发言策略
        switch (player.role) {
            case 'werewolf':
                return this.generateWerewolfSpeech(player, alivePlayers, deadPlayers, dayCount);
            case 'prophet':
                return this.generateProphetSpeech(player, alivePlayers, deadPlayers, dayCount);
            case 'witch':
                return this.generateWitchSpeech(player, alivePlayers, deadPlayers, dayCount);
            case 'villager':
                return this.generateVillagerSpeech(player, alivePlayers, deadPlayers, dayCount);
            default:
                return this.generateGenericSpeech(player, alivePlayers, deadPlayers, dayCount);
        }
    }

    // 狼人发言策略
    static generateWerewolfSpeech(player, alivePlayers, deadPlayers, dayCount) {
        const speeches = [];
        
        if (dayCount === 1) {
            // 第一天，狼人通常装村民或引导方向
            speeches.push(
                "昨晚居然死了人，看来狼人已经开始行动了。我们要仔细分析每个人的发言。",
                "我觉得我们需要找出狼人的破绽，大家都要认真观察。",
                "作为一个村民，我希望能帮助大家找到真相。"
            );
        } else {
            // 后续天数，狼人可能会：
            // 1. 指向无辜玩家
            // 2. 质疑真正的神职
            // 3. 混淆视听
            const innocentTargets = alivePlayers.filter(p => p.role !== 'werewolf' && p.id !== player.id);
            if (innocentTargets.length > 0) {
                const target = innocentTargets[Math.floor(Math.random() * innocentTargets.length)];
                speeches.push(
                    `我觉得${target.name}的发言有些可疑，昨天的表现不太像好人。`,
                    `${target.name}一直在转移话题，这种行为很像狼人在混淆视听。`,
                    `建议大家重点关注${target.name}，我感觉他可能就是我们要找的狼人。`
                );
            }
            
            speeches.push(
                "我们要保持冷静，不能被狼人牵着鼻子走。",
                "现在形势很严峻，必须找到正确的投票目标。"
            );
        }

        return speeches[Math.floor(Math.random() * speeches.length)];
    }

    // 预言家发言策略
    static generateProphetSpeech(player, alivePlayers, deadPlayers, dayCount) {
        const speeches = [];
        
        if (dayCount === 1) {
            // 预言家第一天可能选择跳身份或隐藏
            if (Math.random() > 0.6) {
                // 跳预言家
                speeches.push(
                    "我是预言家！昨晚我验了一个人，现在要告诉大家结果。",
                    "各位，我必须告诉大家一个重要信息，我是预言家。"
                );
            } else {
                // 隐藏身份
                speeches.push(
                    "我觉得现在信息还不够，我们需要更多的线索。",
                    "大家要仔细观察，狼人一定会露出破绽的。",
                    "我支持有经验的玩家来引导讨论。"
                );
            }
        } else {
            // 后续天数，预言家可能会公布查验结果
            const werewolves = alivePlayers.filter(p => p.role === 'werewolf');
            if (werewolves.length > 0 && Math.random() > 0.4) {
                const werewolf = werewolves[Math.floor(Math.random() * werewolves.length)];
                speeches.push(
                    `我必须告诉大家，${werewolf.name}是狼人！我昨晚验了他！`,
                    `各位听我说，我是预言家，${werewolf.name}的身份是狼人！`,
                    `重要信息：${werewolf.name}是狼人，这是我的查验结果！`
                );
            } else {
                speeches.push(
                    "根据我的观察，我觉得狼人可能在误导我们。",
                    "大家要相信逻辑，不要被表面现象迷惑。",
                    "我觉得真相离我们不远了，继续分析。"
                );
            }
        }

        return speeches[Math.floor(Math.random() * speeches.length)];
    }

    // 女巫发言策略
    static generateWitchSpeech(player, alivePlayers, deadPlayers, dayCount) {
        const speeches = [];
        
        if (dayCount === 1) {
            speeches.push(
                "昨晚的死亡情况让我很担心，我们必须找到狼人。",
                "我觉得狼人昨晚的选择很有针对性，我们要分析原因。",
                "作为村民，我会尽力帮助大家分析局势。"
            );
        } else {
            // 女巫可能会暗示自己掌握了某些信息
            if (Math.random() > 0.5) {
                speeches.push(
                    "我觉得昨晚发生的事情不简单，可能有神职介入了。",
                    "根据昨晚的情况，我觉得场上可能还有隐藏的神职。",
                    "昨晚的死亡情况给了我一些线索，但我还需要确认。"
                );
            } else {
                speeches.push(
                    "我们要保护好神职，不能让狼人得逞。",
                    "现在最重要的是找出狼人，保护好人。",
                    "我支持逻辑清晰的玩家来引导投票。"
                );
            }
        }

        return speeches[Math.floor(Math.random() * speeches.length)];
    }

    // 村民发言策略
    static generateVillagerSpeech(player, alivePlayers, deadPlayers, dayCount) {
        const speeches = [];
        
        if (dayCount === 1) {
            speeches.push(
                "作为一个普通村民，我希望能帮助大家找到狼人。",
                "我没有特殊能力，只能通过观察和分析来帮助大家。",
                "希望神职能给我们一些指引，我们村民要团结起来。"
            );
        } else {
            // 村民主要通过逻辑分析发言
            speeches.push(
                "我觉得我们要仔细分析每个人的发言逻辑。",
                "根据昨天的投票情况，我觉得有些人的行为很可疑。",
                "我们村民要保持清醒的头脑，不能被狼人误导。",
                "我支持投票给最可疑的人，不能让狼人继续潜伏。"
            );

            // 随机怀疑某个玩家
            if (Math.random() > 0.6) {
                const targets = alivePlayers.filter(p => p.id !== player.id);
                if (targets.length > 0) {
                    const target = targets[Math.floor(Math.random() * targets.length)];
                    speeches.push(
                        `我觉得${target.name}今天的发言有问题，建议大家关注一下。`,
                        `${target.name}的逻辑让我感觉不对劲，可能需要重点考虑。`
                    );
                }
            }
        }

        return speeches[Math.floor(Math.random() * speeches.length)];
    }

    // 通用发言策略
    static generateGenericSpeech(player, alivePlayers, deadPlayers, dayCount) {
        const speeches = [
            "我觉得我们需要更仔细地分析局势。",
            "大家要冷静，不能让狼人钻空子。",
            "希望我们能做出正确的选择。",
            "我会支持最有逻辑的分析。"
        ];

        return speeches[Math.floor(Math.random() * speeches.length)];
    }

    // 生成AI投票
    static async generateVote(player, alivePlayers, dayCount) {
        const otherPlayers = alivePlayers.filter(p => p.id !== player.id);
        if (otherPlayers.length === 0) return null;

        // 基于身份的投票策略
        switch (player.role) {
            case 'werewolf':
                return this.generateWerewolfVote(player, otherPlayers);
            case 'prophet':
                return this.generateProphetVote(player, otherPlayers);
            case 'witch':
                return this.generateWitchVote(player, otherPlayers);
            case 'villager':
                return this.generateVillagerVote(player, otherPlayers);
            default:
                return this.generateRandomVote(otherPlayers);
        }
    }

    // 狼人投票策略
    static generateWerewolfVote(player, otherPlayers) {
        // 狼人优先投神职，其次投村民
        const prophets = otherPlayers.filter(p => p.role === 'prophet');
        const witches = otherPlayers.filter(p => p.role === 'witch');
        const villagers = otherPlayers.filter(p => p.role === 'villager');

        if (prophets.length > 0 && Math.random() > 0.3) {
            return prophets[Math.floor(Math.random() * prophets.length)];
        }
        
        if (witches.length > 0 && Math.random() > 0.5) {
            return witches[Math.floor(Math.random() * witches.length)];
        }
        
        if (villagers.length > 0) {
            return villagers[Math.floor(Math.random() * villagers.length)];
        }

        return otherPlayers[Math.floor(Math.random() * otherPlayers.length)];
    }

    // 预言家投票策略
    static generateProphetVote(player, otherPlayers) {
        // 预言家优先投已知的狼人
        const werewolves = otherPlayers.filter(p => p.role === 'werewolf');
        
        if (werewolves.length > 0 && Math.random() > 0.2) {
            return werewolves[Math.floor(Math.random() * werewolves.length)];
        }

        // 否则随机投票
        return otherPlayers[Math.floor(Math.random() * otherPlayers.length)];
    }

    // 女巫投票策略
    static generateWitchVote(player, otherPlayers) {
        // 女巫基于逻辑分析投票，略微倾向于投可疑的人
        const werewolves = otherPlayers.filter(p => p.role === 'werewolf');
        
        if (werewolves.length > 0 && Math.random() > 0.4) {
            return werewolves[Math.floor(Math.random() * werewolves.length)];
        }

        return otherPlayers[Math.floor(Math.random() * otherPlayers.length)];
    }

    // 村民投票策略
    static generateVillagerVote(player, otherPlayers) {
        // 村民随机投票，但稍微倾向于投狼人
        const werewolves = otherPlayers.filter(p => p.role === 'werewolf');
        
        if (werewolves.length > 0 && Math.random() > 0.6) {
            return werewolves[Math.floor(Math.random() * werewolves.length)];
        }

        return otherPlayers[Math.floor(Math.random() * otherPlayers.length)];
    }

    // 随机投票
    static generateRandomVote(otherPlayers) {
        return otherPlayers[Math.floor(Math.random() * otherPlayers.length)];
    }

    // 获取AI玩家的夜晚行动目标选择
    static selectNightTarget(actor, alivePlayers, actionType) {
        const otherPlayers = alivePlayers.filter(p => p.id !== actor.id);
        
        switch (actionType) {
            case 'werewolf_kill':
                // 狼人击杀优先选择神职
                const godRoles = otherPlayers.filter(p => ['prophet', 'witch'].includes(p.role));
                if (godRoles.length > 0 && Math.random() > 0.3) {
                    return godRoles[Math.floor(Math.random() * godRoles.length)];
                }
                break;
                
            case 'prophet_check':
                // 预言家随机查验
                return otherPlayers[Math.floor(Math.random() * otherPlayers.length)];
                
            case 'witch_poison':
                // 女巫毒死优先选择可疑的人（这里简化为随机）
                return otherPlayers[Math.floor(Math.random() * otherPlayers.length)];
        }

        return otherPlayers[Math.floor(Math.random() * otherPlayers.length)];
    }

    // 女巫是否使用技能的决策
    static shouldWitchUseSave(witch, killedPlayer, alivePlayers) {
        if (!killedPlayer || witch.witch_antidote_used) return false;
        
        // 如果被杀的是神职，更倾向于救
        if (['prophet', 'witch'].includes(killedPlayer.role)) {
            return Math.random() > 0.2;
        }
        
        // 否则50%概率救人
        return Math.random() > 0.5;
    }

    static shouldWitchUsePoison(witch, alivePlayers) {
        if (witch.witch_poison_used) return false;
        
        // 30%概率使用毒药
        return Math.random() > 0.7;
    }

    // 根据游戏进程调整AI行为
    static adjustBehaviorByPhase(player, phase, dayCount) {
        const aggressiveness = Math.min(dayCount * 0.2, 1.0); // 随天数增加攻击性
        
        // 根据存活人数调整策略
        const conservativeness = phase === 'late' ? 0.8 : 0.5;
        
        return {
            aggressiveness,
            conservativeness,
            shouldBluff: Math.random() < aggressiveness * 0.3,
            shouldHide: Math.random() < conservativeness
        };
    }
}

// 导出供其他模块使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AIPlayers;
}