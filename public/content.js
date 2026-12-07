export const audiences = ['老师', '同学', '房东', '店员', '其他'];
export const purposes = ['请求', '询问进度', '催促', '拒绝', '道歉', '其他'];
export const settings = ['微信消息', '当面交流', '邮件', '其他'];

export const exampleInput = Object.freeze({
  sentence: '老师，你快点给我发推荐信', audience: '老师', purpose: '询问进度', setting: '微信消息', context: ''
});

export const exampleResult = Object.freeze({
  recommended: '老师您好，想问一下推荐信目前的进度，您方便告诉我大概什么时候能发给我吗？谢谢老师！',
  listening: '在发给老师的微信里，「你快点」可能听起来像是在下指令。老师不一定知道你只是想确认进度和时间。',
  changes: '用「您」和「方便告诉我」把催促变成询问，同时保留了两个问题：现在进度如何，以及大概什么时候能收到。',
  alternative: '老师您好，请问推荐信大概什么时候可以发给我？谢谢！',
  condition: '如果你和老师已经聊过进度，这次只想确认预计发送时间，可以用这个更短的版本。',
  alreadySuitable: false
});

export const scenarios = Object.freeze({
  teacher: { title: '给老师发消息', en: 'Message a teacher', icon: 'school', color: 'blue', user: '学生', ai: '老师', goal: '礼貌地询问推荐信进度，并确认预计发送时间。', opening: '你好，有什么事吗？', starter: '老师您好，想问一下推荐信目前的进度，您方便告诉我大概什么时候能发给我吗？谢谢老师！' },
  shop: { title: '购物退换货', en: 'Return or exchange', icon: 'bag', color: 'peach', user: '顾客', ai: '店员', goal: '说明退换原因，确认能否退换以及接下来怎么做。', opening: '您好，有什么可以帮您的吗？', starter: '您好，我想问一下这件商品能不能换，应该怎么办理呢？' },
  rent: { title: '和房东沟通维修', en: 'Ask for a repair', icon: 'house', color: 'mint', user: '租客', ai: '房东', goal: '描述需要维修的问题，并约定下一步或上门时间。', opening: '你好，房子那边有什么事吗？', starter: '您好，房子里有个地方需要维修，想和您商量一下怎么处理。' },
  custom: { title: '练习刚才的场景', en: 'Practise your rewrite', icon: 'chat', color: 'blue', user: '你', ai: '对话对象', goal: '在刚才选择的场合，用合适的语气表达自己的原意。', opening: '你好，你想和我聊什么？', starter: '' }
});

export const demoPractice = Object.freeze({
  turns: [
    { reply: '我还在整理材料。这周四下午应该能发给你，这个时间可以吗？', next: '可以的，谢谢老师！那我就等您周四下午发给我。', hint: '先称呼老师，再问「目前的进度」和「大概什么时候」。' },
    { reply: '好，那我写完后就发给你。', next: '', hint: '可以重复一遍刚约好的时间，再简短地道谢。' }
  ],
  feedback: { outcome: 'achieved', summary: '你问到了推荐信的进度，也确认了预计发送时间。', tip: '对方给出时间后，可以像刚才一样复述关键时间，例如「那我就等您周四下午发给我」，这样双方更容易确认。' },
  partial: { outcome: 'partial', summary: '你问到了进度，老师也给了时间，但你还没有确认这个时间是否合适。', tip: '可以回一句「可以的，谢谢老师！」，再带上刚才听到的时间。' },
  notYet: { outcome: 'not_yet', summary: '你还没有在对话里提出想问的问题。', tip: '用「想问一下……目前的进度」开头，再问大概什么时候能收到。' }
});
