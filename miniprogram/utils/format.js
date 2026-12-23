const WEEK_DAYS = ['日', '一', '二', '三', '四', '五', '六'];

function todayLabel() {
  const now = new Date();
  return `${now.getMonth() + 1}月${now.getDate()}日 · 星期${WEEK_DAYS[now.getDay()]}`;
}

function dayOfYear() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  return Math.floor((now - start) / 86400000);
}

function countChars(text) {
  return Array.from(String(text || '').replace(/\s/g, '')).length;
}

function getTextLength(text) {
  return Array.from(String(text || '')).length;
}

const TEMPLATES = [
  { label: '诗意写景', text: '清晨推开窗，眼前是一片{w}的景象，让人忍不住驻足细看。' },
  { label: '成长感悟', text: '走过风雨才明白，{w}从来不是一句口号，而是日复一日的坚持。' },
  { label: '温暖日常', text: '每当我想起那个午后，{w}便成了记忆里最温柔的底色。' },
  { label: '论述说理', text: '真正的{w}，不在于声势有多大，而在于能否经得起时间的检验。' },
  { label: '抒情表达', text: '我心中所向往的，正是那份{w}与从容。' },
  { label: '故事开篇', text: '故事开始的那天，谁也没有料到，{w}会改变所有人的命运。' }
];

const COMPOSE_PROMPTS = [
  { title: '写一幅山水小品', hint: '试着调动视觉与听觉，让这个词语出现在一幅有画面感的句子里。' },
  { title: '给亲友写一句寄语', hint: '把这个词语放进一句真诚自然的话里，送给正在努力的人。' },
  { title: '描写校园或街头一角', hint: '用一个具体的场景来承载这个词，而不只是解释它的意思。' },
  { title: '写一句哲理短句', hint: '尝试用对比或因果句式，写出你对这个词的思考。' }
];

module.exports = {
  todayLabel,
  dayOfYear,
  countChars,
  getTextLength,
  TEMPLATES,
  COMPOSE_PROMPTS
};
