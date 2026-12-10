/**
 * Pictures for concrete HSK 1-4 words and characters.
 *
 * CURATED BY HAND, like topics.ts: from a word's or character's hanzi to the
 * file code of a Twemoji graphic (https://github.com/jdecked/twemoji,
 * CC BY 4.0), whose SVG is in public/word-images/. Only meanings a learner
 * reads at a glance from one picture are mapped: when in doubt, a word stays
 * out, because a wrong picture is worse than none. Every entry carries its
 * meaning, for the review.
 *
 * After changing the map: npm run data:word-images (copies the SVGs).
 */
export const WORD_IMAGES: Readonly<Record<string, string>> = {
  // Numbers
  零: '30-20e3', // zero
  一: '31-20e3', // one
  二: '32-20e3', // two
  三: '33-20e3', // three
  四: '34-20e3', // four
  五: '35-20e3', // five
  六: '36-20e3', // six
  七: '37-20e3', // seven
  八: '38-20e3', // eight
  九: '39-20e3', // nine
  十: '1f51f', // ten

  // Colours
  红: '1f7e5', // red
  黄: '1f7e8', // yellow
  绿: '1f7e9', // green
  蓝: '1f7e6', // blue
  黑: '2b1b', // black
  白: '2b1c', // white
  颜色: '1f3a8', // colour

  // Food and drink
  茶: '1f375', // tea
  咖啡: '2615', // coffee
  米饭: '1f35a', // cooked rice
  饭: '1f35a', // cooked rice; meal
  苹果: '1f34e', // apple
  西瓜: '1f349', // watermelon
  香蕉: '1f34c', // banana
  蕉: '1f34c', // banana
  葡萄: '1f347', // grape
  西红柿: '1f345', // tomato
  鸡蛋: '1f95a', // (chicken) egg
  蛋: '1f95a', // egg
  牛奶: '1f95b', // milk
  奶: '1f95b', // milk
  面包: '1f35e', // bread
  面条: '1f35c', // noodles
  饺子: '1f95f', // dumpling
  饺: '1f95f', // dumpling
  蛋糕: '1f370', // cake
  饼干: '1f36a', // biscuit; cookie
  巧克力: '1f36b', // chocolate
  糖: '1f36c', // sugar; sweets
  肉: '1f969', // meat
  盐: '1f9c2', // salt
  辣: '1f336', // hot (spicy)
  冰: '1f9ca', // ice
  啤酒: '1f37a', // beer
  啤: '1f37a', // beer
  酒: '1f377', // wine; liquor
  果汁: '1f9c3', // fruit juice
  饮料: '1f964', // drink; beverage
  好吃: '1f60b', // tasty; delicious
  干杯: '1f942', // cheers! (a toast)

  // Animals
  狗: '1f415', // dog
  猫: '1f408', // cat
  鸟: '1f426', // bird
  鱼: '1f41f', // fish
  马: '1f40e', // horse
  牛: '1f404', // cow; ox
  羊: '1f411', // sheep; goat
  鸡: '1f414', // chicken
  猪: '1f416', // pig
  熊猫: '1f43c', // panda
  熊: '1f43b', // bear
  老虎: '1f405', // tiger
  虎: '1f405', // tiger
  狮子: '1f981', // lion
  狮: '1f981', // lion
  猴子: '1f412', // monkey
  猴: '1f412', // monkey
  象: '1f418', // elephant; shape

  // People and family
  人: '1f9cd', // person
  男人: '1f468', // man
  男: '1f468', // male
  女人: '1f469', // woman
  女: '1f469', // female; woman
  孩子: '1f9d2', // child
  儿童: '1f9d2', // child
  儿子: '1f466', // son
  女儿: '1f467', // daughter
  爸爸: '1f468-200d-1f467', // father; dad
  爸: '1f468-200d-1f467', // father; dad
  妈妈: '1f469-200d-1f467', // mother; mom
  妈: '1f469-200d-1f467', // mother; mom
  爷爷: '1f474', // grandpa (father's father)
  爷: '1f474', // grandpa
  奶奶: '1f475', // grandma (father's mother)
  老师: '1f9d1-200d-1f3eb', // teacher
  学生: '1f9d1-200d-1f393', // student
  医生: '1f9d1-200d-2695-fe0f', // doctor
  大夫: '1f9d1-200d-2695-fe0f', // doctor
  警察: '1f46e', // police officer

  // Body
  眼睛: '1f441', // eye
  眼: '1f441', // eye
  睛: '1f441', // eye; eyeball
  鼻子: '1f443', // nose
  鼻: '1f443', // nose
  耳朵: '1f442', // ear
  耳: '1f442', // ear
  嘴: '1f444', // mouth
  牙: '1f9b7', // tooth
  手: '270b', // hand
  脚: '1f9b6', // foot
  腿: '1f9b5', // leg
  脑: '1f9e0', // brain
  心: '2764', // heart
  血: '1fa78', // blood

  // Clothes
  衣服: '1f455', // clothes
  衣: '1f455', // clothes
  衬衫: '1f454', // shirt
  裤子: '1f456', // trousers
  裙子: '1f457', // skirt; dress
  裙: '1f457', // skirt
  鞋: '1f45f', // shoe
  帽子: '1f9e2', // hat; cap
  帽: '1f9e2', // hat; cap
  袜子: '1f9e6', // socks
  袜: '1f9e6', // socks
  眼镜: '1f453', // glasses

  // Objects
  电脑: '1f4bb', // computer
  电视: '1f4fa', // television
  电影: '1f3ac', // movie
  手机: '1f4f1', // mobile phone
  打电话: '1f4de', // to make a phone call
  手表: '231a', // wristwatch
  椅子: '1fa91', // chair
  椅: '1fa91', // chair
  书: '1f4d6', // book
  报纸: '1f4f0', // newspaper
  笔记本: '1f4d3', // notebook
  铅笔: '270f', // pencil
  笔: '1f58a', // pen; writing implement
  信: '2709', // letter (mail)
  门: '1f6aa', // door
  窗户: '1fa9f', // window
  窗: '1fa9f', // window
  床: '1f6cf', // bed
  沙发: '1f6cb', // sofa
  灯: '1f4a1', // lamp; light
  伞: '2602', // umbrella
  钥匙: '1f511', // key
  钥: '1f511', // key
  刀: '1f52a', // knife
  筷子: '1f962', // chopsticks
  筷: '1f962', // chopstick
  碗: '1f963', // bowl
  镜子: '1fa9e', // mirror
  镜: '1fa9e', // mirror
  照相机: '1f4f7', // camera
  地图: '1f5fa', // map
  礼物: '1f381', // gift
  行李箱: '1f9f3', // suitcase
  信用卡: '1f4b3', // credit card
  钱: '1f4b0', // money
  票: '1f3ab', // ticket
  盒子: '1f4e6', // box
  垃圾桶: '1f5d1', // rubbish bin
  桶: '1faa3', // bucket
  座位: '1f4ba', // seat
  药: '1f48a', // medicine
  鼓: '1f941', // drum
  羽: '1fab6', // feather

  // Transport and places
  车: '1f697', // car; vehicle
  出租车: '1f695', // taxi
  公共汽车: '1f68c', // bus
  自行车: '1f6b2', // bicycle
  飞机: '2708', // airplane
  船: '1f6a2', // boat; ship
  地铁: '1f687', // subway
  火车站: '1f689', // train station
  加油站: '26fd', // gas station
  电梯: '1f6d7', // elevator
  路: '1f6e3', // road
  桥: '1f309', // bridge
  家: '1f3e0', // home
  学校: '1f3eb', // school
  医院: '1f3e5', // hospital
  商店: '1f3ea', // store; shop
  银行: '1f3e6', // bank
  城市: '1f3d9', // city
  洗手间: '1f6bb', // toilet; restroom
  中国: '1f1e8-1f1f3', // China
  世界: '1f30d', // world
  地球: '1f30f', // the earth
  山: '26f0', // mountain
  海: '1f30a', // sea
  海洋: '1f30a', // ocean

  // Weather and nature
  下雨: '1f327', // to rain
  雨: '1f327', // rain
  雪: '2744', // snow
  云: '2601', // cloud
  风: '1f32c', // wind
  晴: '2600', // sunny; clear
  太阳: '2600', // sun
  月亮: '1f319', // the moon
  星: '2b50', // star
  火: '1f525', // fire
  电: '26a1', // lightning; electricity
  冷: '1f976', // cold
  热: '1f975', // hot
  花: '1f338', // flower
  树: '1f333', // tree
  叶子: '1f343', // leaf
  叶: '1f343', // leaf
  植物: '1fab4', // plant

  // Actions and feelings
  睡觉: '1f634', // to sleep
  睡: '1f634', // to sleep
  说话: '1f5e3', // to speak
  写: '270d', // to write
  再见: '1f44b', // goodbye
  唱歌: '1f3a4', // to sing (a song)
  唱: '1f3a4', // to sing
  跳舞: '1f483', // to dance
  舞: '1f483', // to dance
  跑步: '1f3c3', // to run; to jog
  跑: '1f3c3', // to run
  走: '1f6b6', // to walk
  游泳: '1f3ca', // to swim
  洗澡: '1f6c0', // to take a bath
  打扫: '1f9f9', // to clean; to sweep
  理发: '1f487', // to get a haircut
  打针: '1f489', // to get an injection
  抽烟: '1f6ac', // to smoke
  握手: '1f91d', // to shake hands
  鼓掌: '1f44f', // to applaud
  结婚: '1f492', // to get married
  生日: '1f382', // birthday
  笑: '1f604', // to laugh; to smile
  哭: '1f62d', // to cry
  高兴: '1f60a', // happy; glad
  快乐: '1f60a', // happy; joyful
  生气: '1f620', // angry
  累: '1f62b', // tired
  生病: '1f912', // to fall ill
  病: '1f912', // illness
  发烧: '1f912', // to have a fever
  感冒: '1f927', // to catch a cold

  // Leisure
  音乐: '1f3b5', // music
  画: '1f5bc', // picture; painting
  游戏: '1f3ae', // game
  乒乓球: '1f3d3', // table tennis
  网球: '1f3be', // tennis
  羽毛球: '1f3f8', // badminton

  // Directions
  左边: '2b05', // left side
  右边: '27a1', // right side
}

/** URL of the picture for a word or character, if it has one. */
export function wordImageUrl(hanzi: string): string | undefined {
  const code = WORD_IMAGES[hanzi]
  return code === undefined ? undefined : `${import.meta.env.BASE_URL}word-images/${code}.svg`
}
