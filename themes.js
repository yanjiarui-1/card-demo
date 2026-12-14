(function (root) {
  "use strict";

  // Item variants are WebP filename stems in themes/<id>/. Trays use the names in items.
  const defaultVariants = Object.fromEntries(Array.from("abcdef", (color) => [color, [color, `${color}-2`]]));
  // Additional hand-authored forms for categories that recur within a level.
  const extraForms = {
    "christmas": "ab", "cups": "b", "bakery": "cd",
    "seaside": "acde", "stationery": "ade", "garden": "cde",
    "breakfast": "abcde", "camping": "abde", "frozen-treats": "abcdef",
    "winter-warmth": "b", "tea-time": "abcde", "music": "bce",
    "retro-tech": "abcd", "space": "abcde", "vegetables": "abcdf",
    "desert": "abcde", "sushi": "abcde", "forest": "abcde",
    "birthday": "bd", "autumn": "abcd", "desk": "bcdef",
    "patisserie": "abcd", "rainy-day": "cde", "underwater": "abcde",
    "bathroom": "abcde", "transit": "abcde", "flowers": "abcde",
    "lantern-festival": "abc", "coffee-shop": "abcd", "pets": "abcde",
    "picnic": "abcde", "market": "abcde", "sailing": "abcde",
    "kitchen": "abcdef", "snow-mountain": "abcdef", "travel": "abcde",
    "minerals": "abcdef", "night-market": "ab", "art-class": "abcd",
    "tropical": "ac", "toolbox": "abcde", "halloween": "abcde",
    "aquarium": "abcde", "juice-bar": "abcde", "toy-garage": "abcde",
    "natural-history": "abcde", "terrace": "abcde", "bedtime": "abc",
    "railway": "bcd", "laboratory": "abcde", "celebration": "abcde",
    "four-seasons": "abcde",
  };
  const themes = [
    { id: "christmas", name: "圣诞", items: ["圣诞树", "礼物盒", "拐杖糖", "铃铛", "圣诞袜", "姜饼人"],
      variants: { a: ["a-1", "a-2"], b: ["b-1", "b-2"] } },
    { id: "cups", name: "杯子", items: ["马克杯", "高脚杯", "保温杯", "茶杯", "玻璃水杯", "纸咖啡杯"],
      variants: {
        a: ["a-1", "a-teal", "a-2"],
        b: ["b-1", "b-2"],
        c: ["c-1", "c-rose", "c-2"]
      } },
    { id: "fruit", name: "水果", items: ["苹果", "香蕉", "橙子", "西瓜", "葡萄", "草莓"],
      variants: {
        a: ["a-1", "a-cut", "a-2"],
        b: ["b-2", "b-peeled", "b-single"],
        c: ["c-1", "c-2", "c-peeled"],
        d: ["f-wedge", "f-whole", "f-half"],
        e: ["e", "e-green"],
        f: ["d-1", "d-cut"]
      } },
    { id: "bakery", name: "烘焙", items: ["羊角面包", "甜甜圈", "纸杯蛋糕", "蝴蝶酥", "法棍", "曲奇"],
      variants: {
        a: ["a", "a-pair", "a-2"],
        b: ["b", "b-chocolate", "b-2"]
      } },
    { id: "seaside", name: "海边", items: ["贝壳", "遮阳伞", "沙桶", "海星", "泳圈", "冲浪板"],
      variants: {
        b: ["b", "b-striped", "b-2"],
        f: ["f", "f-orange"]
      } },
    { id: "stationery", name: "文具", items: ["铅笔", "剪刀", "订书机", "橡皮", "直尺", "胶带"],
      variants: {
        b: ["b", "b-open", "b-2"],
        c: ["c", "c-open", "c-2"]
      } },
    { id: "garden", name: "花园", items: ["浇水壶", "花盆", "小铲子", "手套", "花篮", "修枝剪"],
      variants: {
        a: ["a", "a-yellow", "a-2"],
        b: ["b", "b-cobalt", "b-2"]
      } },
    { id: "breakfast", name: "早餐", items: ["煎蛋", "吐司", "牛奶", "华夫饼", "燕麦碗", "果酱瓶"] },
    { id: "camping", name: "露营", items: ["帐篷", "提灯", "睡袋", "指南针", "篝火", "随行水壶"],
      variants: {
        a: ["a", "a-blue"],
        b: ["b-2", "b-copper"],
        c: ["c", "c-teal", "c-2"],
        d: ["d", "d-open"]
      } },
    { id: "frozen-treats", name: "夏日冰品", items: ["冰淇淋球", "冰棍", "冰沙", "雪糕筒", "刨冰", "冰棒夹心"] },
    { id: "winter-warmth", name: "暖冬", items: ["针织帽", "围巾", "雪地靴", "耳罩", "热水袋", "滑雪镜"],
      variants: {
        a: ["a", "a-earflap", "a-2"],
        c: ["c", "c-pair", "c-2"]
      } },
    { id: "tea-time", name: "茶点", items: ["茶壶", "茶杯与碟", "抹茶碗", "方糖罐", "曲奇罐", "茶滤"] },
    { id: "music", name: "乐器", items: ["尤克里里", "小鼓", "长号", "手风琴", "沙锤", "铃鼓"],
      variants: {
        a: ["a", "a-mint", "a-2"],
        d: ["d", "d-open", "d-2"]
      } },
    { id: "retro-tech", name: "复古数码", items: ["磁带", "软盘", "游戏手柄", "收音机", "拍立得", "像素钟"] },
    { id: "space", name: "太空观测", items: ["火箭", "土星", "太空头盔", "望远镜", "卫星", "登月车"] },
    { id: "vegetables", name: "蔬菜篮", items: ["胡萝卜", "茄子", "西兰花", "番茄", "玉米", "洋葱"],
      variants: {
        a: ["a", "a-pair"],
        b: ["b", "b-cut"],
        c: ["c", "c-florets"],
        d: ["d", "d-halves"],
        e: ["e", "e-slice", "e-husk"],
        f: ["f", "f-cut"]
      } },
    { id: "desert", name: "沙漠", items: ["仙人掌", "陶瓶", "沙丘", "蜥蜴", "绿洲", "旅人帽"] },
    { id: "sushi", name: "寿司吧", items: ["三文鱼握寿司", "海苔卷", "饭团", "寿司船", "酱油瓶", "鳗鱼卷"] },
    { id: "forest", name: "森林散步", items: ["蘑菇", "松果", "橡果", "树桩", "野莓枝", "蕨叶"] },
    { id: "sports", name: "运动场", items: ["篮球", "网球拍", "球鞋", "跳绳", "滑板", "哑铃"],
      variants: {
        a: ["a", "a-green", "a-gold"],
        b: ["b", "b-red", "b-cream", "b-junior"],
        c: ["c", "c-yellow", "c-blue-pair"],
        d: ["d", "d-loop", "d-eight", "d-aqua"],
        e: ["e", "e-teal", "e-orange", "e-navy"]
      } },
    { id: "crafts", name: "手作角", items: ["毛线团", "针插", "缝纫机", "顶针", "线轴", "布剪"],
      variants: {
        a: ["a-red", "a-green", "a-violet", "a-gold", "a-blue"],
        b: ["b-tomato", "b-square", "b-flower", "b-cup", "b-orange"]
      } },
    { id: "birthday", name: "生日派对", items: ["生日蛋糕", "派对帽", "气球束", "吹龙", "礼品袋", "生日蜡烛"] },
    { id: "autumn", name: "秋日", items: ["南瓜", "枫叶", "栗子", "围脖", "橡子盘", "银杏叶"] },
    { id: "desk", name: "书桌", items: ["台灯", "笔筒", "翻页日历", "眼镜", "记事本", "镇纸"],
      variants: {
        a: ["a", "a-red", "a-2"],
        e: ["e", "e-open"]
      } },
    { id: "patisserie", name: "甜品店", items: ["马卡龙", "可丽饼", "泡芙", "布丁", "果挞", "提拉米苏"] },
    { id: "rainy-day", name: "雨天", items: ["折叠雨伞", "雨鞋", "雨衣", "云与雨", "雨量筒", "雨帽"],
      variants: {
        a: ["a", "a-folded", "a-2"],
        b: ["b", "b-pair", "b-2"]
      } },
    { id: "underwater", name: "海底", items: ["水母", "章鱼", "潜水面镜", "鹦鹉螺", "小丑鱼", "珊瑚"] },
    { id: "bathroom", name: "洗漱台", items: ["牙刷", "肥皂", "洗发水", "浴球", "电吹风", "梳子"] },
    { id: "transit", name: "地铁旅行", items: ["地铁车", "票卡", "行李箱", "站钟", "折叠地图", "路线牌"] },
    { id: "flowers", name: "花束", items: ["向日葵", "郁金香", "玫瑰", "薰衣草", "绣球", "虞美人"] },
    { id: "lantern-festival", name: "灯会", items: ["红灯笼", "荷花灯", "纸扇", "糖葫芦", "福袋", "花灯兔"] },
    { id: "coffee-shop", name: "咖啡馆", items: ["摩卡壶", "磨豆器", "咖啡杯", "手冲壶", "咖啡豆袋", "滴漏架"] },
    { id: "pets", name: "宠物窝", items: ["爪印垫", "磨牙骨", "毛绒小鱼", "逗猫球", "喂食碗", "飞盘"] },
    { id: "picnic", name: "春游野餐", items: ["藤篮", "三明治", "柠檬水", "野餐毯", "蛋沙拉盒", "便携餐具"] },
    { id: "market", name: "杂货摊", items: ["纸袋面包", "鸡蛋盒", "蜂蜜罐", "葱束", "牛皮纸包", "称重秤"] },
    { id: "sailing", name: "航海", items: ["帆船", "船锚", "望远镜筒", "救生圈", "舵轮", "海图"] },
    { id: "kitchen", name: "厨房工具", items: ["打蛋器", "平底锅", "量杯", "擀面杖", "漏勺", "计时器"] },
    { id: "snow-mountain", name: "雪山", items: ["雪板", "雪镜", "缆车", "登山杖", "雪橇", "雪靴"] },
    { id: "travel", name: "旅行箱", items: ["护照套", "飞机", "行李牌", "枕头", "相机包", "旅行背包"] },
    { id: "minerals", name: "矿石收藏", items: ["紫水晶", "黄铁矿", "孔雀石", "琥珀", "玫瑰晶", "萤石"] },
    { id: "night-market", name: "夜市小吃", items: ["章鱼烧", "煎饺", "丸子串", "珍珠茶", "炸鸡纸盒", "玉子烧"] },
    { id: "art-class", name: "艺术教室", items: ["调色板", "画刷筒", "颜料管", "画架", "蜡笔盒", "墨水瓶"] },
    { id: "tropical", name: "海岛热带", items: ["菠萝", "椰子饮", "芒果", "火龙果", "鹦鹉", "绿芭蕉"],
      variants: {
        a: ["a", "a-half"],
        b: ["b", "b-open"],
        c: ["c-whole", "c-cubes"],
        d: ["d-whole", "d-half"]
      } },
    { id: "toolbox", name: "小小工具箱", items: ["卷尺", "螺丝刀", "木槌", "钳子", "六角扳手", "电钻"] },
    { id: "halloween", name: "怪趣万圣节", items: ["南瓜灯", "幽灵", "女巫帽", "药水瓶", "糖果篮", "小蝙蝠"] },
    { id: "aquarium", name: "水族馆", items: ["孔雀鱼", "海马", "水草", "过滤泵", "金鱼碗", "宝箱"] },
    { id: "juice-bar", name: "果汁吧", items: ["橙汁瓶", "草莓奶昔", "青提苏打", "芒果冰饮", "莓果汽水", "多色果冻"] },
    { id: "toy-garage", name: "模型车库", items: ["模型跑车", "叉车", "消防车", "双层巴士", "拖拉机", "滑板车"] },
    { id: "natural-history", name: "博物桌", items: ["蝴蝶标本", "菊石", "鸟蛋窝", "贝壳切片", "琥珀虫", "放大镜"] },
    { id: "terrace", name: "露台早茶", items: ["玻璃茶罐", "柠檬蛋糕", "花茶壶", "绿植杯", "小喷瓶", "柳条托盘"] },
    { id: "bedtime", name: "星夜入眠", items: ["月亮抱枕", "星星夜灯", "眼罩", "床头闹钟", "小熊", "拖鞋"] },
    { id: "railway", name: "火车旅行", items: ["蒸汽火车", "红色车厢", "铁路灯", "站牌", "旧皮箱", "信号旗"] },
    { id: "laboratory", name: "未来实验室", items: ["锥形瓶", "显微镜", "试管架", "芯片", "小机器人", "培养皿"] },
    { id: "celebration", name: "节庆礼盒", items: ["蝴蝶结", "礼物筒", "纸彩屑炮", "丝带卷", "手摇铃", "蜡封信"] },
    { id: "four-seasons", name: "四季收纳", items: ["春苗", "夏扇", "秋南瓜", "冬雪球", "木收纳盒", "藤提篮"] },
  ].map(theme => {
    const variants = { ...defaultVariants, ...theme.variants };
    for (const color of extraForms[theme.id] ?? "") {
      const [first, ...others] = variants[color];
      variants[color] = [first, color + "-studio", ...others];
    }
    return { ...theme, variants };
  });

  // Revisit familiar collections in the advanced combination chapters.
  const revisits = [17,34,25,16,4,47,9,26,43,5,22,39,33,18,35,52,14,31,48,45,27,44,6,23,46,8,19,36,53,15,32,49,11,28,54,7,37,41,38,29,3,12,16,33,53];
  themes.push(...revisits.map(index => themes[index]));

  if (typeof module !== "undefined" && module.exports) module.exports = themes;
  else root.CardThemes = themes;
})(globalThis);
