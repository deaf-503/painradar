// 品类候选池：解决「任意生活场景都能给出可查的货」这件事。
// 这里刻意不写售价/成本——没有逐条核过的数字不装成数据。每个条目只给：
// 中文品类名、英文品类名、归属场景、海外渗透度（粗判）、检索关键词、国内怎么用、海外为什么还没有。
// 命中之后，界面会明确说「这是线索，不是评分」，要评分得进 35 个已核价的品。

// [zh, en, scene, pen, kw, cn, gap]
const RAW = [
  ['多功能切菜器', 'multi-function vegetable chopper', 'kitchen', 2,
    '切菜 切丝 刨丝 擦丝 切丁 刀工 chopper slicer shredder',
    '国内一个盆配七种刀片，切丝切片一次成型，下面还带接菜盒',
    '欧美多用单功能刨刀，切丝、切片、切丁要买三四件，收纳反而更麻烦'],

  ['折叠沥水篮', 'collapsible colander basket', 'kitchen', 2,
    '沥水 洗菜 过水 漏盆 colander strainer drain',
    '洗菜过水直接在篮里冲，折起来只占一条缝',
    '欧美多用固定尺寸的塑料沥水盆，橱柜小的家庭没地方塞'],

  ['磁吸冰箱侧挂架', 'magnetic fridge side rack', 'kitchen', 1,
    '冰箱侧面 磁吸 置物架 收纳 保鲜膜 fridge magnet rack',
    '冰箱侧面一块空地，磁吸挂架放保鲜膜、锡纸、厨房纸',
    '欧美冰箱多为外凸嵌入式，侧面没有可用平面，也没形成「侧挂」这个习惯'],

  ['水槽沥水挂篮', 'over-sink sponge holder', 'kitchen', 1,
    '水槽 挂篮 海绵 洗碗布 沥水 sink caddy sponge',
    '洗碗海绵挂在水龙头上，水直接滴回池子，台面不积水',
    '欧美多用台面立式皂液架，海绵平放，池边常年一滩水'],

  ['厨房多用剪', 'kitchen shears multi-tool', 'kitchen', 2,
    '厨房剪 剪刀 剪鸡骨 剪菜 shears scissors',
    '一把剪子剪鸡骨、开包装、剪葱花，还能夹核桃',
    '欧美厨房剪刀多为两片式简单款，不带夹核桃/开瓶这类复合结构'],

  ['洗衣袋分装网袋', 'laundry wash bags set', 'laundry', 2,
    '洗衣袋 网袋 分装 内衣 袜子 wash bag mesh',
    '内衣袜子分袋装，洗完不用分拣，也不会缠在一起',
    '欧美多用整筒混洗，分装概念弱，也没有「按人分袋」的习惯'],

  ['多头晾衣夹盘', 'round clothespin hanger', 'laundry', 1,
    '晾衣夹 夹盘 袜子 内衣 圆盘 clothespin hanger',
    '一个圆盘挂 16 个夹子，袜子内衣一次挂完，收起来是一根杆',
    '欧美多为单排夹子或晾衣绳，阳台概念弱，烘干机普及'],

  ['洗衣机槽清洁块', 'washing machine cleaner tablets', 'laundry', 2,
    '洗衣机 清洁 槽 除垢 霉味 washer cleaner tablet',
    '每月泡一片，把内筒夹层的皂垢和霉味清掉',
    '欧美滚筒机型结构不同，清洗剂以液体为主，块状这种形态少见'],

  ['粘毛滚筒（可撕式）', 'lint roller refillable', 'laundry', 2,
    '粘毛 滚筒 除毛 猫毛 衣服 lint roller',
    '出门前滚两下，猫毛、头皮屑一次带走，撕一层继续用',
    '欧美同类多为一次性胶纸筒，可撕式补充装渠道少，单价高一截'],

  ['翼型折叠晾衣架', 'winged folding drying rack', 'laundry', 2,
    '晾衣架 折叠 翼型 晒衣 阳台 drying rack',
    '两翼展开能挂十几件，收起来靠墙立着不占地',
    '欧美烘干机为主，晾衣架偏「户外用」，室内折叠款选择少'],

  ['静电除尘纸拖把', 'electrostatic dust mop', 'floor', 2,
    '除尘纸 静电 拖把 一次性 灰尘 dust mop',
    '干巾走一遍把灰和头发都吸住，用完就扔，不用洗拖把',
    '欧美以吸尘器为主，一次性干巾拖把属于小众品类，价格偏高'],

  ['缝隙清洁刷', 'crevice cleaning brush set', 'floor', 1,
    '缝隙 清洁刷 死角 瓷砖缝 窗轨 crevice brush',
    '窗轨、瓷砖缝、水龙头根部，一把细刷子进去就干净',
    '欧美清洁工具偏「大件」，细缝刷多归在汽车美容类目里'],

  ['玻璃刮（短柄）', 'short-handle squeegee', 'floor', 2,
    '玻璃刮 刮水 镜子 淋浴房 squeegee',
    '洗完澡刮一遍，淋浴房玻璃不留水垢印',
    '欧美长柄刮水器多，短柄刮镜子/台面的小号款反而不常见'],

  ['免手洗平板拖把', 'hands-free flat mop with bucket', 'floor', 2,
    '平板拖把 免手洗 拧水 拖地 flat mop bucket',
    '拖把在桶里一压就拧干，全程不脏手',
    '欧美拖把以海绵头为主，免手洗平板结构少见'],

  ['带盖硅胶冰格', 'silicone ice cube tray with lid', 'ice', 3,
    '冰格 制冰 硅胶 带盖 ice tray',
    '冻好一按就脱模，带盖不串味，叠着放不洒',
    '欧美多为硬塑开盖款，硅胶带盖款在超市渠道少见'],

  ['家用刨冰机', 'home ice shaver', 'ice', 2,
    '刨冰 碎冰 冰沙 沙冰 ice shaver crusher',
    '冻好的冰块丢进去，十秒出一碗绵冰，兑饮料就行',
    '欧美冰饮文化靠制冰机与商用冰沙机，家用刨冰机几乎没有货架位'],

  ['保温冰桶（家用）', 'insulated ice bucket', 'ice', 3,
    '冰桶 保温 冰块 桶 ice bucket insulated',
    '聚会时装满冰块，两小时不化，还带沥水架',
    '欧美冰桶偏酒吧用具，带沥水与保温的家用款选择少'],

  ['抽屉分隔盒（可调）', 'adjustable drawer dividers', 'smallspace', 2,
    '抽屉 分隔 收纳 整理 drawer divider organizer',
    '隔板可移动，袜子、内衣、餐具各归一格',
    '欧美多用固定尺寸的收纳盒，可调隔板这种「按抽屉改」的思路少见'],

  ['门后挂钩排', 'over-door hook rack', 'smallspace', 1,
    '门后 挂钩 挂衣 免打孔 打孔 免钉 粘钩 租房 over door hook',
    '门后一挂，外套、包、拖把全上墙，不占地面',
    '欧美租房同样不能打孔，但「门后整排挂钩」这个形态没有形成品类'],

  ['真空压缩袋', 'vacuum storage bags', 'smallspace', 3,
    '压缩袋 真空 收纳 被子 vacuum bag',
    '换季被子抽真空，体积压到三分之一，塞床底',
    '欧美有同类，但多为手卷式，带电泵的套装渠道少、单价高'],

  ['床下收纳箱（带轮）', 'under-bed storage with wheels', 'smallspace', 2,
    '床下 收纳 箱 带轮 under bed storage',
    '床底那 20 公分做成抽屉，带轮一拉就出',
    '欧美床架多为高脚或箱体床，床下空间要么浪费要么没留缝'],

  ['转角置物架', 'corner shelf organizer', 'smallspace', 2,
    '转角 置物架 墙角 corner shelf',
    '墙角那块三角地，一层层架上去能放调料、洗护',
    '欧美厨房多为整墙橱柜，墙角被柜体吃掉，没有「补角」需求'],

  ['硅藻土脚垫', 'diatomite bath mat', 'bathroom', 3,
    '硅藻土 脚垫 速干 浴室 mat diatomite',
    '出浴踩两下就干，不发霉不用洗',
    '欧美以布面浴垫为主，硅藻土这种硬质速干垫货架位少'],

  ['免打孔浴室置物架', 'no-drill shower caddy', 'bathroom', 1,
    '免打孔 置物架 浴室 淋浴 三角架 打孔 免钉 粘钩 租房 no drill caddy',
    '一根撑杆撑住，洗发水全上墙，退租一拧就带走',
    '欧美租房同样禁打孔，但撑杆式置物架在连锁家居店里选择很少'],

  ['牙刷消毒架', 'uv toothbrush sanitizer holder', 'bathroom', 1,
    '牙刷 消毒 架 紫外线 toothbrush sanitizer',
    '牙刷插进去自动风干消毒，杯底不积水垢',
    '欧美把牙刷当低单价快消，消毒架属于「没听说过」的品类'],

  ['长柄洗澡刷', 'long handle back scrubber', 'bathroom', 3,
    '洗澡刷 搓澡 长柄 后背 back scrubber',
    '搓后背不用求人，刷头可换，挂起来就干',
    '欧美沐浴以浴球为主，长柄刷多见于 spa 用品，家用少'],

  ['镜柜收纳盒', 'medicine cabinet organizer', 'bathroom', 2,
    '镜柜 收纳 盒 分层 medicine cabinet organizer',
    '镜柜那层 10 公分高，加个分层盒能放两排瓶罐',
    '欧美镜柜多为浅层设计，配套的分层内胆没有形成商品'],

  ['折叠桌椅套装', 'folding table chair set', 'camping', 3,
    '折叠 桌椅 露营 户外 camping table chair',
    '一箱拎走，桌子椅子各两把，收起来塞后备箱角落',
    '欧美露营装备偏「大件耐操」，轻量折叠套装价格带偏高'],

  ['便携卡式炉', 'portable gas stove', 'camping', 3,
    '卡式炉 便携 燃气 露营 stove camping',
    '巴掌大的炉子，气罐一插就能烧水煮面',
    '欧美露营多用柴火炉或大型双头炉，卡式炉受气罐规格限制'],

  ['硅胶折叠碗', 'collapsible silicone bowl', 'camping', 1,
    '折叠碗 硅胶 便携 露营 collapsible bowl',
    '压扁只有两公分厚，装热水不变形，洗完一擦就收',
    '欧美露营餐具以硬质钛/铝为主，硅胶折叠碗在户外店少见'],

  ['营地灯（可充电）', 'rechargeable camping lantern', 'camping', 3,
    '营地灯 露营灯 充电 lantern camping',
    '挂在帐篷顶，三档亮度，还能当充电宝给手机回血',
    '欧美营地灯以电池款为主，带反向充电的型号少、价格高'],

  ['车载垃圾桶', 'car trash can', 'car', 2,
    '车载 垃圾桶 车用 收纳 car trash can',
    '挂在挡把旁边，纸巾、果皮随手丢，满了整袋提走',
    '欧美车内收纳偏「后备箱整理箱」，前排小垃圾桶没形成品类'],

  ['前挡遮阳挡', 'windshield sun shade', 'car', 2,
    '遮阳挡 前挡 防晒 车内 sun shade windshield',
    '停车展开挡住前挡，方向盘不再烫手',
    '欧美同类多为卷帘式，折叠伞式这种形态少见'],

  ['后备箱收纳箱（可折叠）', 'collapsible trunk organizer', 'car', 2,
    '后备箱 收纳 折叠 整理箱 trunk organizer',
    '三格分开，菜和工具不打架，不用时压扁',
    '欧美后备箱整理箱多为硬塑固定款，折叠款选择少'],

  ['车载手机支架（出风口）', 'vent car phone mount', 'car', 4,
    '手机支架 车载 出风口 phone mount',
    '卡在出风口，单手就能放取，不挡视线',
    '欧美同类已经很多，属于成熟红海，只能拼价格与设计'],

  ['竹蒸笼', 'bamboo steamer basket', 'chinesecook', 2,
    '蒸笼 竹 蒸包子 蒸饺 steamer bamboo',
    '两层竹屉叠着蒸，包子不塌、不滴水',
    '欧美蒸制以电蒸锅/不锈钢屉为主，竹蒸笼多为亚洲超市渠道'],

  ['不锈钢炒锅铲', 'stainless wok spatula', 'chinesecook', 2,
    '锅铲 炒锅 不锈钢 铲子 wok spatula',
    '铲头带弧度，贴着锅壁刮，炒饭不粘底',
    '欧美以硅胶铲为主（怕刮伤不粘锅），铁锅配金属铲的习惯没有'],

  ['硅胶揉面垫', 'silicone dough mat', 'chinesecook', 2,
    '揉面 垫 硅胶 面食 dough mat',
    '铺在台面上揉面，带刻度圈，收起来一卷',
    '欧美烘焙用硅胶烤垫多，带尺寸刻度的揉面垫少见'],

  ['调料罐套装（带勺）', 'spice jar set with spoon', 'chinesecook', 2,
    '调料罐 调料盒 带勺 spice jar',
    '一罐一勺，盐糖味精分装，灶台一排看着清爽',
    '欧美调料罐多为撒孔盖，配勺的「中式调料罐」形态没有'],

  ['五谷杂粮密封罐', 'airtight grain container', 'pantry', 2,
    '密封罐 杂粮 米 收纳 grain container airtight',
    '豆子杂粮分罐装，透明看得见，底部带刻度',
    '欧美多用玻璃储物罐，带计量刻度与防潮圈的组合少见'],

  ['挂面收纳盒', 'pasta storage box', 'pantry', 1,
    '挂面 面条 收纳 盒 pasta box',
    '长条盒立着放，挂面不折不断，还能当量面器',
    '欧美意面盒多为短款，中式挂面这种长度没有对应容器'],

  ['面粉筛（手摇）', 'hand-crank flour sifter', 'pantry', 2,
    '面粉筛 筛子 手摇 flour sifter',
    '手摇两下就筛好一盆，做蛋糕不结块',
    '欧美烘焙多用杯式量筛，手摇式在主流渠道少见'],

  ['保鲜盒套装（可叠）', 'stackable food containers', 'pantry', 3,
    '保鲜盒 套装 叠放 food container',
    '同尺寸可叠，盖子通用，冰箱里码得整整齐齐',
    '欧美保鲜盒品牌分散，同规格可互换的套装少'],

  ['厨房电子秤', 'digital kitchen scale', 'pantry', 3,
    '厨房秤 电子秤 称重 kitchen scale',
    '烘焙、控糖都靠它，一克起称',
    '欧美同类已成熟，属于红海，只能拼精度与外观'],

  ['防蚊门帘（磁吸）', 'magnetic mosquito door net', 'summer', 2,
    '门帘 防蚊 磁吸 纱门 mosquito net door',
    '磁条自动闭合，端着菜进出不用手掀',
    '欧美以纱窗为主（窗户结构不同），整幅磁吸门帘没有形成商品'],

  ['便携小风扇（挂脖）', 'neck fan portable', 'summer', 3,
    '小风扇 挂脖 便携 降温 neck fan',
    '挂在脖子上，走路做饭都能吹，不占手',
    '欧美同类已经起量，属于快速变红的赛道'],

  ['冰丝凉席', 'cooling mat ice silk', 'summer', 2,
    '凉席 冰丝 夏天 降温 cooling mat',
    '铺在床上不粘身，空调温度能调高两度',
    '欧美夏季以棉质床品为主，凉席这种「硬降温」品类几乎没有'],

  ['防蚊手环', 'mosquito repellent bracelet', 'summer', 1,
    '防蚊 手环 驱蚊 bracelet repellent',
    '戴在手腕上，户外遛娃不用全身喷药',
    '欧美驱蚊以喷雾与电蚊香为主，手环在药妆渠道少见'],

  ['婴儿理发器（静音）', 'quiet baby hair clipper', 'baby', 3,
    '婴儿 理发器 静音 剃头 baby clipper',
    '声音小，娃睡着也能剃，带限位梳不怕剃秃',
    '欧美多买成人理发器代用，专为婴儿设计的静音款选择少'],

  ['儿童餐椅坐垫', 'high chair cushion insert', 'baby', 2,
    '餐椅 坐垫 儿童 high chair cushion',
    '硬塑料餐椅加一层垫，娃坐得住，脏了直接冲',
    '欧美餐椅多自带软垫，配件市场反而没有「补垫」需求'],

  ['辅食研磨碗', 'baby food grinding bowl', 'baby', 2,
    '辅食 研磨 碗 宝宝 baby food mill',
    '蒸熟的南瓜放进去磨两下就是泥，不用买料理棒',
    '欧美辅食以成品罐装与料理机为主，手磨碗几乎不见'],

  ['推车挂钩', 'stroller hook clip', 'baby', 1,
    '推车 挂钩 挂包 stroller hook',
    '挂在推车把手上，购物袋、妈妈包一挂就走',
    '欧美推车多自带储物篮，挂钩这种小配件没有形成品类'],

  ['宠物饮水机（循环）', 'pet water fountain', 'pet', 3,
    '宠物 饮水机 循环 猫喝水 water fountain',
    '流动水猫才肯喝，滤芯一月一换',
    '欧美同类已起量，属于正在变红的赛道'],

  ['猫咪梳毛器（去浮毛）', 'pet deshedding brush', 'pet', 2,
    '梳毛 去毛 猫毛 浮毛 deshedding brush',
    '一梳一把浮毛，按一下把毛推出来，不用手抠',
    '欧美宠物梳以针梳为主，带一键退毛结构的款式少'],

  ['宠物尿垫（加厚）', 'pet pee pads thick', 'pet', 4,
    '尿垫 宠物 加厚 pee pad',
    '小狗定点训练铺一张，吸水不返渗',
    '欧美同类已铺满，只能拼厚度与价格'],

  ['自动喂食器', 'automatic pet feeder', 'pet', 3,
    '喂食器 自动 定时 pet feeder',
    '出门一天也不怕，定时出粮，还能录音喊猫',
    '欧美同类已起量，品牌集中，新进入者难'],

  ['键盘托架（桌下）', 'under-desk keyboard tray', 'desk', 2,
    '键盘 托架 桌下 keyboard tray',
    '桌下抽一层，键盘鼠标降 10 公分，肩膀就松了',
    '欧美办公桌多为整体式设计，后装托架在零售渠道少见'],

  ['显示器支架臂', 'monitor arm mount', 'desk', 3,
    '显示器 支架 悬臂 monitor arm',
    '一根臂把屏幕抬到视线高度，桌面空出一大块',
    '欧美同类已成熟（Ergotron 等品牌强势），只能拼价格'],

  ['桌面收纳抽屉', 'desk drawer organizer', 'desk', 2,
    '桌面 收纳 抽屉 文具 工位 办公 桌子 乱 desk organizer',
    '显示器下面塞两层小抽屉，笔、充电线、便签各归一处',
    '欧美桌面收纳以笔筒+托盘为主，抽屉式模块少'],

  ['理线管（包线）', 'cable management sleeve', 'desk', 2,
    '理线 包线 线材 走线 cable sleeve',
    '五六根线套进一根管，桌下立刻清爽',
    '欧美理线以扎带与线夹为主，整根包线管在零售渠道少见'],

  ['防油溅挡板', 'splatter screen guard', 'kitchen', 2,
    '防油 溅油 挡板 油烟 挡油板 splatter screen',
    '炒菜时挡住灶台前面，油不溅墙、不溅手',
    '欧美多用防溅网（splatter screen），立式挡油板这个形态少见'],

  ['壁挂折叠晾衣架', 'wall-mounted folding dryer', 'laundry', 2,
    '晾衣架 壁挂 折叠 阳台 没地方晾 wall dryer',
    '贴在阳台墙上，展开挂十件，收起来只有十公分厚',
    '欧美以落地晾衣架为主，壁挂折叠款多归到商用五金渠道'],

  ['多层鞋架（可拆）', 'stackable shoe rack', 'smallspace', 2,
    '鞋架 鞋子 玄关 多层 收纳 shoe rack',
    '门口竖着一排，一层两双，能拆能加，搬家带走',
    '欧美玄关多为入墙柜或长凳，独立鞋架在主流家居店选择少'],

  ['换鞋凳（带收纳）', 'shoe bench with storage', 'smallspace', 2,
    '换鞋 凳 玄关 坐 收纳 shoe bench',
    '坐着换鞋，凳子里塞拖鞋，门口不再一地鞋',
    '欧美把换鞋当「走廊家具」，带储物的矮凳价格带偏高'],

  ['拖鞋沥水架', 'slipper drying rack', 'bathroom', 1,
    '拖鞋 沥水 架 浴室 收纳 slipper rack',
    '洗过澡拖鞋往架上一挂，底面不积水、不发黑',
    '欧美室内多穿袜或赤脚，拖鞋不是必需品，配套收纳没需求'],

  ['脏衣篮（可折叠）', 'collapsible laundry hamper', 'laundry', 2,
    '脏衣 篮 折叠 收纳 hamper laundry',
    '不用时压扁塞洗衣机侧面，装满拎去洗衣房',
    '欧美多为独立洗衣房+固定篮子，折叠款在公寓场景没被推起来'],

  ['植绒衣架（防滑）', 'flocked hangers thin', 'laundry', 2,
    '衣架 植绒 防滑 省空间 hanger flocked',
    '一根只占一公分，衣柜里能多挂三分之一，毛衣不往下掉',
    '欧美衣架以木质与塑料为主，植绒超薄款渠道少'],

  ['旅行收纳袋（分装）', 'packing cubes set', 'smallspace', 3,
    '旅行 收纳 分装 行李箱 packing cubes',
    '衣服卷起来分格放，箱子打开不乱，脏衣服单独一袋',
    '欧美同类已成熟（Eagle Creek 等），属于红海'],

  ['垃圾袋收纳盒', 'trash bag dispenser', 'kitchen', 1,
    '垃圾袋 收纳 盒 抽取 dispenser',
    '一卷垃圾袋塞进去，从底部抽，柜子里不再滚成一团',
    '欧美垃圾袋多为盒装抽取式，专用收纳盒这个中间件不存在'],

  ['冰箱收纳盒（透明）', 'fridge organizer bins', 'kitchen', 3,
    '冰箱 收纳 盒 透明 分层 fridge bin',
    '一层一个盒，鸡蛋、酱料、水果分区，找东西不用翻',
    '欧美同类已很多（好市多渠道强势），拼的是尺寸组合'],

  ['硅胶保鲜盖（可复用）', 'reusable silicone lids', 'kitchen', 2,
    '保鲜盖 硅胶 剩菜 碗盖 silicone lid',
    '半个西瓜、剩半碗汤，一张盖按上去就密封，不用保鲜膜',
    '欧美以保鲜膜与保鲜盒为主，多尺寸硅胶盖套装少见'],

  ['加绒洗碗手套', 'lined rubber gloves', 'kitchen', 2,
    '洗碗 手套 加绒 保暖 gloves dish',
    '冬天洗碗不冻手，内层加绒，外面防滑',
    '欧美洗碗手套多为薄款单层，加绒保暖款少见（洗碗机普及）'],

  ['夹缝收纳架（带轮）', 'slim gap storage cart', 'smallspace', 2,
    '夹缝 缝隙 收纳 架 带轮 gap cart',
    '冰箱和墙之间那 15 公分，塞个带轮架子放调料和纸巾',
    '欧美厨房多为一字型整体柜，夹缝尺寸不标准，配件难通用'],

  ['床头收纳挂袋', 'bedside caddy', 'smallspace', 1,
    '床头 挂袋 收纳 遥控器 bedside caddy',
    '挂在床沿，手机、眼镜、遥控器都在手边，不用床头柜',
    '欧美床头柜是标配，挂袋这种「省家具」的方案没有市场位'],

  ['儿童防撞角', 'baby proofing corner guards', 'baby', 3,
    '防撞 角 桌角 婴儿 安全 corner guard',
    '茶几四角贴上，娃学走路不磕头',
    '欧美同类已成熟（安全认证门槛），属于红海'],

  ['插座保护盖', 'outlet covers child safety', 'baby', 3,
    '插座 保护 盖 儿童 outlet cover',
    '空着的插孔插上盖，娃的手指伸不进去',
    '欧美有法规强制与成熟品牌，新进入者难'],

  ['旅行分装瓶套装', 'travel bottles set', 'smallspace', 2,
    '分装 瓶 旅行 洗漱 travel bottle',
    '洗发水按次分装，登机不被扣，标签一贴就认得出',
    '欧美机场安检同样限制，但套装渠道被少数品牌占住'],

  ['便携药盒（分格）', 'weekly pill organizer', 'smallspace', 2,
    '药盒 分格 便携 一周 pill box',
    '一天一格，早中晚分开，出门一周不用带瓶瓶罐罐',
    '欧美同类很成熟（老龄化市场），属于存量竞争'],

  ['首饰收纳盒（分层）', 'layered jewelry box', 'smallspace', 2,
    '首饰 收纳 盒 分层 jewelry organizer',
    '耳钉一格、项链一格，盖子一合不缠绕',
    '欧美以展示型首饰架为主，带分层的旅行盒选择少'],

  ['洗衣机置物架', 'washing machine rack', 'laundry', 2,
    '洗衣机 上方 置物架 收纳 washer rack',
    '滚筒上方架一层，洗衣液、柔顺剂都上墙，地面空出来',
    '欧美多为独立洗衣房+吊柜，单机上方置物架没形成品类'],
];

let seq = 0;
export const catalog = RAW.map(([zh, en, scene, pen, kw, cn, gap]) => ({
  id: `g${String(++seq).padStart(2, '0')}`,
  zh, en, scene, pen,
  kw: kw.split(/\s+/).filter(Boolean),
  cn, gap,
}));
